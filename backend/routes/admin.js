const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const pool = require("../db");
const config = require("../config");
const authMiddleware = require("../middleware/auth");
const adminMiddleware = require("../middleware/admin");
const { getCategories, ALLOWED } = require("../lib/appCategories");

const router = express.Router();

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone,
      avatar_url: user.avatar_url || "",
      role: user.role || "user"
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ message: "请输入账号/邮箱和密码" });
    }

    const [rows] = await pool.execute(
      "SELECT id, username, email, phone, role, is_disabled, avatar_url, password_hash, created_at FROM users WHERE (username = ? OR email = ?) AND role = 'admin' LIMIT 1",
      [identifier, identifier]
    );
    if (rows.length === 0) {
      return res.status(400).json({ message: "管理员账号不存在或密码错误" });
    }
    const admin = rows[0];
    if (Number(admin.is_disabled) === 1) {
      return res.status(403).json({ message: "管理员账号已被禁用" });
    }
    const ok = await bcrypt.compare(password, admin.password_hash);
    if (!ok) {
      return res.status(400).json({ message: "管理员账号不存在或密码错误" });
    }

    const token = generateToken(admin);
    return res.json({
      message: "管理员登录成功",
      token,
      user: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        phone: admin.phone,
        role: admin.role,
        avatar_url: admin.avatar_url || "",
        created_at: admin.created_at
      }
    });
  } catch (err) {
    console.error("管理员登录失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/users", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id, user_code, username, email, phone, role, is_disabled, decibel_balance, free_image_remaining, created_at FROM users ORDER BY id DESC"
    );
    return res.json({ users: rows });
  } catch (err) {
    console.error("获取用户列表失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.patch("/users/:id/role", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { role } = req.body;
    if (!id) return res.status(400).json({ message: "无效ID" });
    if (!["user", "admin"].includes(role)) {
      return res.status(400).json({ message: "角色只能是 user 或 admin" });
    }
    await pool.execute("UPDATE users SET role = ? WHERE id = ?", [role, id]);
    return res.json({ message: "角色更新成功" });
  } catch (err) {
    console.error("更新角色失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.patch("/users/:id/credits", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const raw = req.body.decibel_balance ?? req.body.remaining_credits;
    if (!id) return res.status(400).json({ message: "无效ID" });
    const credits = Number(raw);
    if (Number.isNaN(credits) || credits < 0) {
      return res.status(400).json({ message: "分贝必须是大于等于0的数字" });
    }
    await pool.execute("UPDATE users SET decibel_balance = ? WHERE id = ?", [credits, id]);
    return res.json({ message: "分贝额度更新成功" });
  } catch (err) {
    console.error("更新额度失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/withdrawals", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const status = String(req.query.status || "all").toLowerCase();
    let sql = `SELECT w.id, w.user_id, w.amount, w.status, w.admin_note, w.reviewed_at, w.created_at,
      u.username, u.user_code, u.creator_wallet
      FROM creator_withdrawals w
      INNER JOIN users u ON u.id = w.user_id`;
    const params = [];
    if (status !== "all" && ["pending", "approved", "rejected"].includes(status)) {
      sql += " WHERE w.status = ?";
      params.push(status);
    }
    sql += " ORDER BY w.id DESC LIMIT 300";
    const [rows] = await pool.execute(sql, params);
    return res.json({ withdrawals: rows });
  } catch (err) {
    console.error("获取提取申请失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.patch("/withdrawals/:id/approve", authMiddleware, adminMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const adminNote = String(req.body.admin_note || "").slice(0, 500);
    if (!id) {
      conn.release();
      return res.status(400).json({ message: "无效ID" });
    }

    await conn.beginTransaction();
    const [wRows] = await conn.execute(
      "SELECT user_id, amount, status FROM creator_withdrawals WHERE id = ? FOR UPDATE",
      [id]
    );
    if (!wRows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "记录不存在" });
    }
    const w = wRows[0];
    if (w.status !== "pending") {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ message: "该申请已处理" });
    }

    const uid = w.user_id;
    const amount = Number(w.amount) || 0;
    const [uRows] = await conn.execute(
      "SELECT creator_wallet FROM users WHERE id = ? FOR UPDATE",
      [uid]
    );
    if (!uRows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "用户不存在" });
    }
    const cw = Number(uRows[0].creator_wallet) || 0;
    if (cw < amount) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ message: "用户创作收益不足，无法通过" });
    }

    await conn.execute(
      "UPDATE users SET creator_wallet = creator_wallet - ? WHERE id = ?",
      [amount, uid]
    );
    await conn.execute(
      `UPDATE creator_withdrawals SET status = 'approved', reviewed_at = CURRENT_TIMESTAMP, admin_note = ?
       WHERE id = ?`,
      [adminNote, id]
    );
    await conn.commit();
    conn.release();
    return res.json({ message: "已通过，已从用户创作收益中扣除对应分贝" });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    console.error("审核通过失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.patch("/withdrawals/:id/reject", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const adminNote = String(req.body.admin_note || "").slice(0, 500);
    if (!id) return res.status(400).json({ message: "无效ID" });

    const [wRows] = await pool.execute(
      "SELECT status FROM creator_withdrawals WHERE id = ? LIMIT 1",
      [id]
    );
    if (!wRows.length) return res.status(404).json({ message: "记录不存在" });
    if (wRows[0].status !== "pending") {
      return res.status(400).json({ message: "该申请已处理" });
    }

    await pool.execute(
      `UPDATE creator_withdrawals SET status = 'rejected', reviewed_at = CURRENT_TIMESTAMP, admin_note = ?
       WHERE id = ?`,
      [adminNote, id]
    );
    return res.json({ message: "已拒绝" });
  } catch (err) {
    console.error("审核拒绝失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.patch("/users/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { is_disabled } = req.body;
    if (!id) return res.status(400).json({ message: "无效ID" });
    const disabled = Number(is_disabled) ? 1 : 0;
    await pool.execute("UPDATE users SET is_disabled = ? WHERE id = ?", [
      disabled,
      id
    ]);
    return res.json({ message: disabled ? "账号已禁用" : "账号已启用" });
  } catch (err) {
    console.error("更新账号状态失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

/** 与前台 AI 应用 / 社区 / 提示词库统一的分类 key（只读） */
router.get("/settings/app-categories", authMiddleware, adminMiddleware, async (req, res) => {
  return res.json({
    categories: getCategories(),
    note:
      "分类 key 与前台 frontend/src/constants/appCategories.js、后端 lib/appCategories.js 需保持一致；社区应用发布时选择其一。"
  });
});

/** AI 应用 Coze 接口（生图 / 生视频；Token 仅在 .env：COZE_API_TOKEN） */
router.get("/settings/coze-workflows", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const map = [
      ["coze_api_base", "coze_api_base"],
      ["coze_workflow_path", "coze_workflow_path"],
      ["coze_workflow_image", "image_workflow_id"],
      ["coze_workflow_video", "video_workflow_id"],
      ["coze_param_key", "param_key"],
      ["coze_param_key_image", "param_key_image"],
      ["coze_param_key_video", "param_key_video"]
    ];
    const out = {
      coze_api_base: "",
      coze_workflow_path: "/v1/workflow/run",
      image_workflow_id: "",
      video_workflow_id: "",
      param_key: "input",
      param_key_image: "",
      param_key_video: "",
      env_coze_api_base: config.coze?.apiBase || "https://api.coze.cn",
      has_coze_token: !!(config.coze && config.coze.apiToken)
    };
    for (const [dbKey, outKey] of map) {
      const [rows] = await pool.execute(
        "SELECT cfg_value FROM app_config WHERE cfg_key = ? LIMIT 1",
        [dbKey]
      );
      const v = rows[0]?.cfg_value != null ? String(rows[0].cfg_value).trim() : "";
      if (v) out[outKey] = v;
    }
    if (!out.image_workflow_id && config.coze?.workflowImage) {
      out.image_workflow_id = config.coze.workflowImage;
    }
    if (!out.video_workflow_id && config.coze?.workflowVideo) {
      out.video_workflow_id = config.coze.workflowVideo;
    }
    if (!out.coze_api_base) {
      out.coze_api_base = out.env_coze_api_base;
    }
    if (!out.coze_workflow_path) {
      out.coze_workflow_path = "/v1/workflow/run";
    }
    return res.json(out);
  } catch (err) {
    console.error("读取 Coze 配置失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

/** 社区提示词管理（审核 / 下架 / 删除） */
router.get("/community-prompts", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const status = String(req.query.status || "all").toLowerCase();
    const category = String(req.query.category || "all").toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(10, Number(req.query.page_size) || 20));
    const sort = String(req.query.sort || "heat").toLowerCase();

    let where = "1=1";
    const params = [];
    if (status === "active") {
      where += " AND p.is_active = 1";
    } else if (status === "inactive") {
      where += " AND p.is_active = 0";
    }
    if (category !== "all" && ALLOWED.has(category)) {
      where += " AND p.category = ?";
      params.push(category);
    }
    if (q) {
      where += " AND (p.title LIKE ? OR p.prompt_text LIKE ? OR u.username LIKE ?)";
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const orderBy =
      sort === "created"
        ? "p.created_at DESC, p.id DESC"
        : "(p.usage_count + p.like_count * 2) DESC, p.created_at DESC";

    const offset = (page - 1) * pageSize;

    const [rows] = await pool.execute(
      `SELECT p.id, p.publisher_id, p.title, p.prompt_text, p.category, p.cover_url,
              p.usage_count, p.like_count, p.is_active, p.created_at,
              u.username AS publisher_name,
              (p.usage_count + p.like_count * 2) AS heat
       FROM community_prompts p
       INNER JOIN users u ON u.id = p.publisher_id
       WHERE ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );
    const [countRow] = await pool.execute(
      `SELECT COUNT(*) AS total FROM community_prompts p
       INNER JOIN users u ON u.id = p.publisher_id
       WHERE ${where}`,
      params
    );
    return res.json({
      prompts: rows,
      total: Number(countRow[0]?.total || 0),
      page,
      page_size: pageSize
    });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE" || err.errno === 1146) {
      return res.json({ prompts: [], total: 0, page: 1, page_size: 20 });
    }
    console.error("管理员获取社区提示词失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.patch("/community-prompts/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "无效ID" });
    const { is_active } = req.body;
    if (is_active === undefined) {
      return res.status(400).json({ message: "缺少 is_active" });
    }
    const active = Number(is_active) ? 1 : 0;
    await pool.execute("UPDATE community_prompts SET is_active = ? WHERE id = ?", [active, id]);
    return res.json({ message: active ? "已上架" : "已下架" });
  } catch (err) {
    console.error("更新社区提示词状态失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.delete("/community-prompts/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "无效ID" });
    await pool.execute("DELETE FROM content_likes WHERE target_type = 'prompt' AND target_id = ?", [id]);
    const [r] = await pool.execute("DELETE FROM community_prompts WHERE id = ?", [id]);
    if (r.affectedRows === 0) {
      return res.status(404).json({ message: "记录不存在" });
    }
    return res.json({ message: "已永久删除" });
  } catch (err) {
    console.error("删除社区提示词失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.put("/settings/coze-workflows", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const {
      coze_api_base,
      coze_workflow_path,
      image_workflow_id,
      video_workflow_id,
      param_key,
      param_key_image,
      param_key_video
    } = req.body;
    const upsert = async (key, val, desc) => {
      const v = String(val ?? "").trim().slice(0, 250);
      await pool.execute(
        `INSERT INTO app_config (cfg_key, cfg_value, description)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE cfg_value = VALUES(cfg_value), description = VALUES(description)`,
        [key, v, desc]
      );
    };
    if (coze_api_base !== undefined) {
      await upsert("coze_api_base", coze_api_base, "Coze API 根地址");
    }
    if (coze_workflow_path !== undefined) {
      await upsert("coze_workflow_path", coze_workflow_path, "工作流调用路径");
    }
    await upsert("coze_workflow_image", image_workflow_id, "Coze 图片工作流");
    await upsert("coze_workflow_video", video_workflow_id, "Coze 视频工作流");
    if (param_key !== undefined) {
      await upsert("coze_param_key", param_key, "工作流入参默认键名");
    }
    if (param_key_image !== undefined) {
      await upsert("coze_param_key_image", param_key_image, "图片工作流入参键名");
    }
    if (param_key_video !== undefined) {
      await upsert("coze_param_key_video", param_key_video, "视频工作流入参键名");
    }
    return res.json({ message: "AI 应用接口配置已保存" });
  } catch (err) {
    console.error("保存 Coze 配置失败:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

module.exports = router;

