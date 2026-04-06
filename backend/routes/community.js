const express = require("express");
const pool = require("../db");
const jwt = require("jsonwebtoken");
const config = require("../config");
const authMiddleware = require("../middleware/auth");
const { recordConsumptionForVip } = require("../lib/spend");
const {
  normalizeCategory,
  ALLOWED,
  getCountTemplate
} = require("../lib/appCategories");

const router = express.Router();

function buildAiResult(type, content) {
  let resultText = "";
  if (type === "text") {
    resultText =
      "【文本生成结果】\n赛博朋克霓虹闪烁，诺伊斯网络 AI 引擎已为你生成灵感文案：\n\n" + content;
  } else if (type === "image") {
    resultText =
      "【图片生成结果】\n假设这里返回了一张赛博朋克风格图片的链接（示例）：\nhttps://example.com/cyberpunk-image-demo.png\n\n原始指令：" +
      content;
  } else if (type === "video") {
    resultText =
      "【视频生成结果】\n假设这里返回了一段视频资源链接（示例）：\nhttps://example.com/demo-video.mp4\n\n原始指令：" +
      content;
  } else if (type === "link") {
    resultText =
      "【链接推荐结果】\n为你推荐一个 AI 相关资源链接（示例）：\nhttps://example.com/ai-resource-demo\n\n原始指令：" +
      content;
  } else {
    resultText = "【通用 AI 结果】\n" + content;
  }
  return resultText;
}

function splitFee(creditsTotal) {
  const c = Math.max(1, Number(creditsTotal) || 1);
  const platformFee = Math.floor((c * 5) / 100);
  const creatorNet = c - platformFee;
  return { platformFee, creatorNet };
}

const APP_SELECT = `a.id, a.publisher_id, a.title, a.description, a.credits_per_use, a.ai_type, a.category, a.cover_url, a.usage_count, a.like_count, a.is_vip, a.is_active, a.created_at,
              u.username AS publisher_name`;
const PROMPT_SELECT = `p.id, p.publisher_id, p.title, p.prompt_text, p.category, p.cover_url, p.usage_count, p.like_count, p.is_active, p.created_at,
              u.username AS publisher_name`;

function resolveUserId(req) {
  const authHeader = req.headers["authorization"];
  if (!authHeader) return null;
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") return null;
  try {
    const decoded = jwt.verify(parts[1], config.jwtSecret);
    return decoded?.id || null;
  } catch {
    return null;
  }
}

router.get("/apps/public/latest", async (req, res) => {
  try {
    const raw = Number(req.query.limit);
    const limit = Math.min(12, Math.max(1, Number.isFinite(raw) && raw > 0 ? raw : 4));
    let rows;
    try {
      [rows] = await pool.execute(
        `SELECT ${APP_SELECT}
         FROM community_apps a
         INNER JOIN users u ON u.id = a.publisher_id
         WHERE a.is_active = 1
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT ?`,
        [limit]
      );
    } catch (e) {
      if (e.code === "ER_BAD_FIELD_ERROR" || e.errno === 1054) {
        [rows] = await pool.execute(
          `SELECT a.id, a.publisher_id, a.title, a.description, a.credits_per_use, a.ai_type, a.category, a.cover_url, a.usage_count, a.is_vip, a.is_active, a.created_at,
                  u.username AS publisher_name
           FROM community_apps a
           INNER JOIN users u ON u.id = a.publisher_id
           WHERE a.is_active = 1
           ORDER BY a.created_at DESC, a.id DESC
           LIMIT ?`,
          [limit]
        );
        rows = rows.map((r) => ({ ...r, like_count: 0 }));
      } else {
        throw e;
      }
    }
    return res.json({ apps: rows });
  } catch (err) {
    console.error("社区最新应用（公开）错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

/** 公开浏览：无需登录；使用应用见 POST /apps/:id/use */
router.get("/apps/browse", async (req, res) => {
  try {
    const uid = resolveUserId(req);
    const q = String(req.query.q || "").trim();
    let category = String(req.query.category || "all").toLowerCase();
    const allowedFilter = ["all", ...Array.from(ALLOWED)];
    if (!allowedFilter.includes(category)) category = "all";

    let where = "a.is_active = 1";
    const params = [];
    if (category !== "all") {
      where += " AND a.category = ?";
      params.push(category);
    }
    if (q) {
      where += " AND (a.title LIKE ? OR a.description LIKE ?)";
      params.push(`%${q}%`, `%${q}%`);
    }

    let apps;
    try {
      [apps] = await pool.execute(
        `SELECT ${APP_SELECT}
         FROM community_apps a
         INNER JOIN users u ON u.id = a.publisher_id
         WHERE ${where}
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT 300`,
        params
      );
    } catch (e) {
      if (e.code === "ER_BAD_FIELD_ERROR" || e.errno === 1054) {
        [apps] = await pool.execute(
          `SELECT a.id, a.publisher_id, a.title, a.description, a.credits_per_use, a.ai_type, a.category, a.cover_url, a.usage_count, a.is_vip, a.is_active, a.created_at,
                  u.username AS publisher_name
           FROM community_apps a
           INNER JOIN users u ON u.id = a.publisher_id
           WHERE ${where}
           ORDER BY a.created_at DESC, a.id DESC
           LIMIT 300`,
          params
        );
        apps = apps.map((r) => ({ ...r, like_count: 0 }));
      } else {
        throw e;
      }
    }
    let likedSet = new Set();
    if (uid && apps.length) {
      const ids = apps.map((a) => Number(a.id)).filter(Boolean);
      if (ids.length) {
        const marks = ids.map(() => "?").join(",");
        const [likedRows] = await pool.execute(
          `SELECT target_id FROM content_likes
           WHERE user_id = ? AND target_type = 'app' AND target_id IN (${marks})`,
          [uid, ...ids]
        );
        likedSet = new Set(likedRows.map((r) => Number(r.target_id)));
      }
    }
    const appsOut = apps.map((a) => ({
      ...a,
      liked_by_me: likedSet.has(Number(a.id))
    }));

    const [totalRow] = await pool.execute(
      `SELECT COUNT(*) AS total FROM community_apps a WHERE ${where}`,
      params
    );

    const [catRows] = await pool.execute(
      "SELECT category, COUNT(*) AS c FROM community_apps WHERE is_active = 1 GROUP BY category"
    );
    const [allRow] = await pool.execute(
      "SELECT COUNT(*) AS t FROM community_apps WHERE is_active = 1"
    );
    const counts = getCountTemplate();
    counts.all = Number(allRow[0]?.t || 0);
    catRows.forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(counts, row.category)) {
        counts[row.category] = Number(row.c);
      }
    });

    return res.json({
      apps: appsOut,
      total: Number(totalRow[0]?.total || 0),
      counts
    });
  } catch (err) {
    console.error("社区浏览错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/apps", authMiddleware, async (req, res) => {
  try {
    let rows;
    try {
      [rows] = await pool.execute(
        `SELECT ${APP_SELECT}
         FROM community_apps a
         INNER JOIN users u ON u.id = a.publisher_id
         WHERE a.is_active = 1
         ORDER BY a.id DESC`
      );
    } catch (e) {
      if (e.code === "ER_BAD_FIELD_ERROR" || e.errno === 1054) {
        [rows] = await pool.execute(
          `SELECT a.id, a.publisher_id, a.title, a.description, a.credits_per_use, a.ai_type, a.category, a.cover_url, a.usage_count, a.is_vip, a.is_active, a.created_at,
                  u.username AS publisher_name
           FROM community_apps a
           INNER JOIN users u ON u.id = a.publisher_id
           WHERE a.is_active = 1
           ORDER BY a.id DESC`
        );
        rows = rows.map((r) => ({ ...r, like_count: 0 }));
      } else {
        throw e;
      }
    }
    return res.json({ apps: rows });
  } catch (err) {
    console.error("社区应用列表错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/apps/mine", authMiddleware, async (req, res) => {
  const uid = req.user.id;
  const fullSql =
    "SELECT id, publisher_id, title, description, credits_per_use, ai_type, category, cover_url, usage_count, like_count, is_vip, is_active, created_at FROM community_apps WHERE publisher_id = ? ORDER BY id DESC";
  try {
    const [rows] = await pool.execute(fullSql, [uid]);
    return res.json({ apps: rows });
  } catch (err) {
    if (err.code === "ER_BAD_FIELD_ERROR" || err.errno === 1054) {
      try {
        const [rows] = await pool.execute(
          "SELECT id, publisher_id, title, description, credits_per_use, ai_type, category, cover_url, is_vip, is_active, created_at FROM community_apps WHERE publisher_id = ? ORDER BY id DESC",
          [uid]
        );
        const apps = rows.map((r) => ({ ...r, usage_count: 0, like_count: 0 }));
        return res.json({ apps });
      } catch (e2) {
        console.error("我的社区应用错误:", e2);
        return res.status(500).json({ message: "服务器错误" });
      }
    }
    console.error("我的社区应用错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/apps", authMiddleware, async (req, res) => {
  try {
    const { title, description, credits_per_use, ai_type, category, cover_url, is_vip } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: "标题不能为空" });
    }
    const c = Number(credits_per_use);
    if (!Number.isFinite(c) || c < 1 || c > 10000) {
      return res.status(400).json({ message: "单次费用须为 1～10000 的整数" });
    }
    const type = ["text", "image", "video", "link"].includes(ai_type) ? ai_type : "text";
    const cat = normalizeCategory(category);
    const desc = description != null ? String(description).slice(0, 2000) : "";
    const cover = cover_url != null ? String(cover_url).slice(0, 500) : "";
    const vip = is_vip ? 1 : 0;

    await pool.execute(
      "INSERT INTO community_apps (publisher_id, title, description, credits_per_use, ai_type, category, cover_url, is_vip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [req.user.id, String(title).trim(), desc, Math.floor(c), type, cat, cover, vip]
    );
    return res.status(201).json({ message: "发布成功" });
  } catch (err) {
    console.error("创建社区应用错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.put("/apps/:id", authMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { title, description, credits_per_use, ai_type, is_active, category, cover_url, is_vip } =
      req.body;
    if (!id) return res.status(400).json({ message: "无效ID" });

    const [rows] = await pool.execute(
      "SELECT id FROM community_apps WHERE id = ? AND publisher_id = ? LIMIT 1",
      [id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "应用不存在或无权修改" });
    }

    const c = Number(credits_per_use);
    if (!Number.isFinite(c) || c < 1 || c > 10000) {
      return res.status(400).json({ message: "单次费用须为 1～10000 的整数" });
    }
    const t = String(title || "").trim();
    if (!t) {
      return res.status(400).json({ message: "标题不能为空" });
    }
    const type = ["text", "image", "video", "link"].includes(ai_type) ? ai_type : "text";
    const cat = normalizeCategory(category);
    const desc = description != null ? String(description).slice(0, 2000) : "";
    const cover = cover_url != null ? String(cover_url).slice(0, 500) : "";
    const vip = is_vip ? 1 : 0;

    await pool.execute(
      "UPDATE community_apps SET title = ?, description = ?, credits_per_use = ?, ai_type = ?, category = ?, cover_url = ?, is_vip = ?, is_active = ? WHERE id = ?",
      [t, desc, Math.floor(c), type, cat, cover, vip, is_active ? 1 : 0, id]
    );
    return res.json({ message: "已更新" });
  } catch (err) {
    console.error("更新社区应用错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.delete("/apps/:id", authMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "无效ID" });
    const [rows] = await pool.execute(
      "SELECT id FROM community_apps WHERE id = ? AND publisher_id = ? LIMIT 1",
      [id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "应用不存在或无权删除" });
    }
    await pool.execute("DELETE FROM community_apps WHERE id = ?", [id]);
    return res.json({ message: "已删除" });
  } catch (err) {
    console.error("删除社区应用错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/apps/:id/use", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const appId = Number(req.params.id);
    const { content } = req.body;
    const consumerId = req.user.id;

    if (!appId) {
      conn.release();
      return res.status(400).json({ message: "无效应用" });
    }
    if (!content || !String(content).trim()) {
      conn.release();
      return res.status(400).json({ message: "请输入请求内容" });
    }

    await conn.beginTransaction();

    const [appRows] = await conn.execute(
      "SELECT id, publisher_id, credits_per_use, ai_type, is_active FROM community_apps WHERE id = ? FOR UPDATE",
      [appId]
    );
    if (appRows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "应用不存在" });
    }
    const app = appRows[0];
    if (!app.is_active) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ message: "该应用已下架" });
    }

    const type = app.ai_type || "text";
    const credits = Number(app.credits_per_use) || 1;
    const resultText = buildAiResult(type, String(content).trim());

    const isSelf = Number(app.publisher_id) === Number(consumerId);

    if (!isSelf) {
      const [uRows] = await conn.execute(
        "SELECT decibel_balance FROM users WHERE id = ? FOR UPDATE",
        [consumerId]
      );
      if (uRows.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ message: "用户不存在" });
      }
      const bal = Number(uRows[0].decibel_balance) || 0;
      if (bal < credits) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ message: "分贝不足，无法使用该应用" });
      }

      const { platformFee, creatorNet } = splitFee(credits);

      await conn.execute(
        "UPDATE users SET decibel_balance = decibel_balance - ? WHERE id = ?",
        [credits, consumerId]
      );

      await recordConsumptionForVip(conn, consumerId, credits);

      await conn.execute(
        "UPDATE users SET creator_wallet = creator_wallet + ? WHERE id = ?",
        [creatorNet, app.publisher_id]
      );

      await conn.execute(
        `INSERT INTO community_app_earnings
          (app_id, consumer_id, publisher_id, credits_total, platform_fee, creator_net)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [appId, consumerId, app.publisher_id, credits, platformFee, creatorNet]
      );
    }

    await conn.execute(
      "INSERT INTO ai_usage_logs (user_id, type, content, result, status) VALUES (?, ?, ?, ?, ?)",
      [consumerId, type, `[社区应用#${appId}] ${String(content).trim()}`, resultText, "success"]
    );

    await conn.execute(
      "UPDATE community_apps SET usage_count = usage_count + 1 WHERE id = ?",
      [appId]
    );

    await conn.commit();
    conn.release();

    return res.json({
      message: isSelf ? "已使用（创作者免费）" : "使用成功",
      result: resultText,
      charged: isSelf ? 0 : credits,
      free_for_creator: isSelf
    });
  } catch (err) {
    console.error("使用社区应用错误:", err);
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/apps/:id/like", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const appId = Number(req.params.id);
    if (!appId) {
      conn.release();
      return res.status(400).json({ message: "无效应用" });
    }
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      "SELECT id, like_count FROM community_apps WHERE id = ? LIMIT 1 FOR UPDATE",
      [appId]
    );
    if (!rows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "应用不存在" });
    }
    const uid = req.user.id;
    const [likeRows] = await conn.execute(
      "SELECT id FROM content_likes WHERE user_id = ? AND target_type = 'app' AND target_id = ? LIMIT 1",
      [uid, appId]
    );
    let liked = false;
    if (likeRows.length) {
      await conn.execute("DELETE FROM content_likes WHERE id = ?", [likeRows[0].id]);
      await conn.execute(
        "UPDATE community_apps SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?",
        [appId]
      );
      liked = false;
    } else {
      await conn.execute(
        "INSERT INTO content_likes (user_id, target_type, target_id) VALUES (?, 'app', ?)",
        [uid, appId]
      );
      await conn.execute("UPDATE community_apps SET like_count = like_count + 1 WHERE id = ?", [appId]);
      liked = true;
    }
    const [r2] = await conn.execute("SELECT like_count FROM community_apps WHERE id = ? LIMIT 1", [appId]);
    await conn.commit();
    conn.release();
    return res.json({ liked, like_count: Number(r2[0]?.like_count || 0) });
  } catch (err) {
    console.error("应用点赞错误:", err);
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/prompts/browse", async (req, res) => {
  try {
    const uid = resolveUserId(req);
    const q = String(req.query.q || "").trim();
    let category = String(req.query.category || "all").toLowerCase();
    const allowedFilter = ["all", ...Array.from(ALLOWED)];
    if (!allowedFilter.includes(category)) category = "all";

    let where = "p.is_active = 1";
    const params = [];
    if (category !== "all") {
      where += " AND p.category = ?";
      params.push(category);
    }
    if (q) {
      where += " AND (p.title LIKE ? OR p.prompt_text LIKE ?)";
      params.push(`%${q}%`, `%${q}%`);
    }

    const [rows] = await pool.execute(
      `SELECT ${PROMPT_SELECT}
       FROM community_prompts p
       INNER JOIN users u ON u.id = p.publisher_id
       WHERE ${where}
       ORDER BY (p.usage_count + p.like_count * 2) DESC, p.created_at DESC
       LIMIT 300`,
      params
    );
    let likedSet = new Set();
    if (uid && rows.length) {
      const ids = rows.map((a) => Number(a.id)).filter(Boolean);
      if (ids.length) {
        const marks = ids.map(() => "?").join(",");
        const [likedRows] = await pool.execute(
          `SELECT target_id FROM content_likes
           WHERE user_id = ? AND target_type = 'prompt' AND target_id IN (${marks})`,
          [uid, ...ids]
        );
        likedSet = new Set(likedRows.map((r) => Number(r.target_id)));
      }
    }
    const prompts = rows.map((r) => ({
      ...r,
      heat: Number(r.usage_count || 0) + Number(r.like_count || 0) * 2,
      liked_by_me: likedSet.has(Number(r.id))
    }));
    const [totalRows] = await pool.execute(`SELECT COUNT(*) AS total FROM community_prompts p WHERE ${where}`, params);
    return res.json({
      prompts,
      total: Number(totalRows[0]?.total || 0)
    });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE" || err.errno === 1146) {
      return res.json({ prompts: [], total: 0 });
    }
    console.error("社区提示词浏览错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/prompts", authMiddleware, async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    const promptText = String(req.body.prompt_text || "").trim();
    const category = normalizeCategory(req.body.category || "prompt");
    const cover = String(req.body.cover_url || "").trim().slice(0, 500);
    if (!title) return res.status(400).json({ message: "标题不能为空" });
    if (!promptText) return res.status(400).json({ message: "提示词内容不能为空" });
    await pool.execute(
      "INSERT INTO community_prompts (publisher_id, title, prompt_text, category, cover_url) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, title.slice(0, 200), promptText.slice(0, 6000), category, cover]
    );
    return res.status(201).json({ message: "提示词已提交到社区提示词库" });
  } catch (err) {
    console.error("创建社区提示词错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/prompts/:id/use", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!id) {
      conn.release();
      return res.status(400).json({ message: "无效ID" });
    }
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      "SELECT id, title, prompt_text, usage_count FROM community_prompts WHERE id = ? AND is_active = 1 LIMIT 1 FOR UPDATE",
      [id]
    );
    if (!rows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "提示词不存在或已下架" });
    }
    await conn.execute("UPDATE community_prompts SET usage_count = usage_count + 1 WHERE id = ?", [id]);
    const usageCount = Number(rows[0].usage_count || 0) + 1;
    await conn.commit();
    conn.release();
    return res.json({
      message: "已记录使用热度",
      title: rows[0].title,
      prompt_text: rows[0].prompt_text,
      usage_count: usageCount
    });
  } catch (err) {
    console.error("使用社区提示词错误:", err);
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/prompts/:id/like", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const promptId = Number(req.params.id);
    if (!promptId) {
      conn.release();
      return res.status(400).json({ message: "无效提示词" });
    }
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      "SELECT id, like_count FROM community_prompts WHERE id = ? LIMIT 1 FOR UPDATE",
      [promptId]
    );
    if (!rows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "提示词不存在" });
    }
    const uid = req.user.id;
    const [likeRows] = await conn.execute(
      "SELECT id FROM content_likes WHERE user_id = ? AND target_type = 'prompt' AND target_id = ? LIMIT 1",
      [uid, promptId]
    );
    let liked = false;
    if (likeRows.length) {
      await conn.execute("DELETE FROM content_likes WHERE id = ?", [likeRows[0].id]);
      await conn.execute(
        "UPDATE community_prompts SET like_count = GREATEST(like_count - 1, 0) WHERE id = ?",
        [promptId]
      );
      liked = false;
    } else {
      await conn.execute(
        "INSERT INTO content_likes (user_id, target_type, target_id) VALUES (?, 'prompt', ?)",
        [uid, promptId]
      );
      await conn.execute("UPDATE community_prompts SET like_count = like_count + 1 WHERE id = ?", [promptId]);
      liked = true;
    }
    const [r2] = await conn.execute("SELECT like_count FROM community_prompts WHERE id = ? LIMIT 1", [promptId]);
    await conn.commit();
    conn.release();
    return res.json({ liked, like_count: Number(r2[0]?.like_count || 0) });
  } catch (err) {
    console.error("提示词点赞错误:", err);
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/creator/earnings", authMiddleware, async (req, res) => {
  try {
    const uid = req.user.id;
    const [walletRows] = await pool.execute(
      "SELECT creator_wallet FROM users WHERE id = ? LIMIT 1",
      [uid]
    );
    const wallet = walletRows[0]?.creator_wallet ?? 0;

    try {
      const [rows] = await pool.execute(
        `SELECT e.id, e.app_id, e.credits_total, e.platform_fee, e.creator_net, e.created_at,
              a.title AS app_title,
              u.username AS consumer_name
       FROM community_app_earnings e
       INNER JOIN community_apps a ON a.id = e.app_id
       INNER JOIN users u ON u.id = e.consumer_id
       WHERE e.publisher_id = ?
       ORDER BY e.created_at DESC
       LIMIT 200`,
        [uid]
      );
      return res.json({ creator_wallet: wallet, earnings: rows });
    } catch (inner) {
      if (inner.code === "ER_NO_SUCH_TABLE" || inner.errno === 1146) {
        console.warn("community_app_earnings 表不存在，请执行社区相关迁移脚本");
        return res.json({ creator_wallet: wallet, earnings: [] });
      }
      throw inner;
    }
  } catch (err) {
    console.error("创作者收益明细错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

module.exports = router;
