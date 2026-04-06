const express = require("express");
const pool = require("../db");
const authMiddleware = require("../middleware/auth");
const {
  refreshMonthlyFreeDecibels,
  refreshLegacyFreeImageQuota,
  monthlyFreeCap
} = require("../lib/wallet");
const { recordConsumptionForVip } = require("../lib/spend");
const {
  nextThresholdForLevel,
  monthlyFreeDecibelAllowance
} = require("../lib/vip");
const { generateMedia } = require("../lib/coze");
const { normalizeCategory } = require("../lib/appCategories");

const router = express.Router();

async function quotaResponseLegacy(req, res) {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.id;
    await conn.beginTransaction();
    await refreshLegacyFreeImageQuota(conn, userId);
    const [rows] = await conn.execute(
      "SELECT decibel_balance, free_image_remaining, free_quota_month FROM users WHERE id = ? LIMIT 1",
      [userId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "用户不存在" });
    }
    await conn.commit();
    conn.release();
    const r = rows[0];
    const dec = Number(r.decibel_balance) || 0;
    const freeLike = Number(r.free_image_remaining) || 0;
    const cap = monthlyFreeCap();
    return res.json({
      decibel_balance: dec,
      free_decibel_balance: freeLike,
      monthly_free_decibel_cap: cap,
      vip_level: 0,
      lifetime_spent_decibels: 0,
      next_vip_threshold: nextThresholdForLevel(0),
      remaining_credits: dec,
      free_image_remaining: freeLike
    });
  } catch (e) {
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    console.error("获取额度(兼容模式)错误:", e);
    return res.status(500).json({ message: "服务器错误" });
  }
}

function isImageOrVideo(type) {
  return type === "image" || type === "video";
}

router.get("/quota", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.id;
    await conn.beginTransaction();
    await refreshMonthlyFreeDecibels(conn, userId);
    const [rows] = await conn.execute(
      `SELECT decibel_balance, free_decibel_balance, vip_level, lifetime_spent_decibels,
        free_quota_month
       FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "用户不存在" });
    }
    await conn.commit();
    conn.release();
    const r = rows[0];
    const vipLevel = Number(r.vip_level) || 0;
    const spent = Number(r.lifetime_spent_decibels) || 0;
    const dec = Number(r.decibel_balance) || 0;
    const freeDb = Number(r.free_decibel_balance) || 0;
    const allowance = monthlyFreeDecibelAllowance(vipLevel);
    const nextAt = nextThresholdForLevel(vipLevel);
    return res.json({
      decibel_balance: dec,
      free_decibel_balance: freeDb,
      monthly_free_decibel_cap: allowance,
      vip_level: vipLevel,
      lifetime_spent_decibels: spent,
      next_vip_threshold: nextAt,
      remaining_credits: dec,
      free_image_remaining: freeDb
    });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    if (err.code === "ER_BAD_FIELD_ERROR" || err.errno === 1054) {
      return quotaResponseLegacy(req, res);
    }
    console.error("获取额度错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/use", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { type, content } = req.body;
    const userId = req.user.id;
    let scene = null;
    if (req.body.scene != null && String(req.body.scene).trim() !== "") {
      scene = normalizeCategory(req.body.scene);
    } else if (req.body.category != null && String(req.body.category).trim() !== "") {
      scene = normalizeCategory(req.body.category);
    }

    if (!type || !content) {
      conn.release();
      return res.status(400).json({ message: "类型和内容不能为空" });
    }

    const cost = 1;

    await conn.beginTransaction();
    await refreshMonthlyFreeDecibels(conn, userId);

    const [userRows] = await conn.execute(
      `SELECT decibel_balance, free_decibel_balance, vip_level FROM users WHERE id = ? FOR UPDATE`,
      [userId]
    );
    if (userRows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "用户不存在" });
    }

    let dec = Number(userRows[0].decibel_balance) || 0;
    let freeDb = Number(userRows[0].free_decibel_balance) || 0;

    if (isImageOrVideo(type)) {
      let fromFree = 0;
      let fromPaid = 0;
      if (freeDb >= cost) {
        fromFree = cost;
        await conn.execute(
          "UPDATE users SET free_decibel_balance = free_decibel_balance - ? WHERE id = ?",
          [cost, userId]
        );
      } else if (dec >= cost) {
        fromPaid = cost;
        await conn.execute(
          "UPDATE users SET decibel_balance = decibel_balance - ? WHERE id = ?",
          [cost, userId]
        );
      } else {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message:
            "本月免费分贝不足且充值分贝不足，请充值后使用（生图/视频每次消耗 1 分贝，优先扣免费分贝）"
        });
      }
      await recordConsumptionForVip(conn, userId, fromFree + fromPaid);
    } else {
      if (dec < cost) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message: "充值分贝不足（文本/链接仅消耗充值分贝，每次 1 分贝）"
        });
      }
      await conn.execute(
        "UPDATE users SET decibel_balance = decibel_balance - ? WHERE id = ?",
        [cost, userId]
      );
      await recordConsumptionForVip(conn, userId, cost);
    }

    let resultText = "";
    let imageUrl = null;
    let videoUrl = null;

    if (type === "text") {
      resultText =
        "【文本生成结果】\n赛博朋克霓虹闪烁，诺伊斯网络 AI 引擎已为你生成灵感文案：\n\n" +
        content;
    } else if (type === "image") {
      const out = await generateMedia("image", content);
      resultText = out.text;
      imageUrl = out.imageUrl;
    } else if (type === "video") {
      const out = await generateMedia("video", content);
      resultText = out.text;
      videoUrl = out.videoUrl;
    } else if (type === "link") {
      resultText =
        "【链接推荐结果】\n为你推荐一个 AI 相关资源链接（示例）：\nhttps://example.com/ai-resource-demo\n\n原始指令：" +
        content;
    } else {
      resultText = "【通用 AI 结果】\n" + content;
    }

    let storedResult = resultText;
    if (imageUrl) storedResult += `\n[image_url] ${imageUrl}`;
    if (videoUrl) storedResult += `\n[video_url] ${videoUrl}`;

    try {
      await conn.execute(
        "INSERT INTO ai_usage_logs (user_id, type, scene, content, result, status) VALUES (?, ?, ?, ?, ?, ?)",
        [userId, type, scene, content, storedResult, "success"]
      );
    } catch (insertErr) {
      if (insertErr.code === "ER_BAD_FIELD_ERROR" || insertErr.errno === 1054) {
        await conn.execute(
          "INSERT INTO ai_usage_logs (user_id, type, content, result, status) VALUES (?, ?, ?, ?, ?)",
          [userId, type, content, storedResult, "success"]
        );
      } else {
        throw insertErr;
      }
    }

    await conn.commit();
    conn.release();

    const payload = {
      message: "AI 请求成功",
      result: resultText
    };
    if (imageUrl) payload.image_url = imageUrl;
    if (videoUrl) payload.video_url = videoUrl;
    return res.json(payload);
  } catch (err) {
    console.error("AI 使用接口错误:", err);
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/logs", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    let rows;
    try {
      [rows] = await pool.execute(
        "SELECT id, type, scene, content, status, created_at FROM ai_usage_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
        [userId]
      );
    } catch (e) {
      if (e.code === "ER_BAD_FIELD_ERROR" || e.errno === 1054) {
        [rows] = await pool.execute(
          "SELECT id, type, content, status, created_at FROM ai_usage_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
          [userId]
        );
      } else {
        throw e;
      }
    }
    return res.json({ logs: rows });
  } catch (err) {
    console.error("获取 AI 记录错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

module.exports = router;
