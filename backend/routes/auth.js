const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const pool = require("../db");
const config = require("../config");
const authMiddleware = require("../middleware/auth");
const { currentYm } = require("../lib/wallet");
const { monthlyFreeDecibelAllowance } = require("../lib/vip");

const router = express.Router();

function removeLocalUploadFile(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith("/uploads/")) return;
  const filePath = path.join(__dirname, "..", fileUrl.replace("/uploads/", "uploads/"));
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.warn("删除旧文件失败:", filePath, e.message);
    }
  }
}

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

function buildUserCode(id) {
  const rand = Math.floor(Math.random() * 900 + 100);
  return `N${String(id).padStart(6, "0")}${rand}`;
}

function normalizeAnswer(s) {
  return String(s || "").trim();
}

router.post("/register", async (req, res) => {
  try {
    const {
      username,
      phone,
      password,
      confirmPassword,
    } = req.body;

    if (!username || !phone || !password || !confirmPassword) {
      return res.status(400).json({ message: "请填写完整注册信息（用户名/手机号/密码）" });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: "两次输入的密码不一致" });
    }
    const phoneStr = String(phone).trim();
    // users 表里 email 是 NOT NULL 且有 UNIQUE 约束；注册阶段用户未填写邮箱时生成占位邮箱
    const generatedEmail = `${phoneStr.replace(/\s+/g, "")}@imnoise.local`;

    const [existRows] = await pool.execute(
      "SELECT id FROM users WHERE username = ? OR phone = ? LIMIT 1",
      [username, phoneStr]
    );
    if (existRows.length > 0) {
      return res.status(400).json({ message: "用户名或手机号已被注册" });
    }

    const hashed = await bcrypt.hash(password, 10);

    const ym = currentYm();
    const initialDecibel = Number(config.initialCredits) || 0;
    const initialFreeDb = monthlyFreeDecibelAllowance(0);

    const [insertResult] = await pool.execute(
      `INSERT INTO users (
        username, email, phone, password_hash,
        remaining_credits, decibel_balance, free_decibel_balance, free_quota_month,
        vip_level, lifetime_spent_decibels, free_image_remaining,
        security_question_1, security_answer_hash_1, security_question_2, security_answer_hash_2
      ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?)`,
      [
        username,
        generatedEmail,
        phoneStr,
        hashed,
        initialDecibel,
        initialFreeDb,
        ym,
        "",
        "",
        "",
        ""
      ]
    );
    const userCode = buildUserCode(insertResult.insertId);
    await pool.execute("UPDATE users SET user_code = ? WHERE id = ?", [
      userCode,
      insertResult.insertId
    ]);

    return res.status(201).json({ message: "注册成功" });
  } catch (err) {
    console.error("注册接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ message: "请输入账号/邮箱和密码" });
    }

    const [rows] = await pool.execute(
      `SELECT id, user_code, username, email, phone, role, is_disabled, avatar_url, password_hash,
        remaining_credits, decibel_balance, free_decibel_balance, free_image_remaining,
        vip_level, lifetime_spent_decibels, creator_wallet, created_at
       FROM users WHERE username = ? OR email = ? LIMIT 1`,
      [identifier, identifier]
    );
    if (rows.length === 0) {
      return res.status(400).json({ message: "用户不存在或密码错误" });
    }

    const user = rows[0];
    if (Number(user.is_disabled) === 1) {
      return res.status(403).json({ message: "账号已被禁用，请联系管理员" });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(400).json({ message: "用户不存在或密码错误" });
    }

    if (user.role === "admin") {
      return res.status(400).json({ message: "用户不存在或密码错误" });
    }

    const token = generateToken(user);

    return res.json({
      message: "登录成功",
      token,
      user: {
        id: user.id,
        user_code: user.user_code || "",
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar_url: user.avatar_url || "",
        remaining_credits: user.decibel_balance ?? 0,
        decibel_balance: user.decibel_balance ?? 0,
        free_decibel_balance: user.free_decibel_balance ?? 0,
        free_image_remaining: user.free_image_remaining ?? 0,
        vip_level: user.vip_level ?? 0,
        lifetime_spent_decibels: user.lifetime_spent_decibels ?? 0,
        creator_wallet: user.creator_wallet ?? 0,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error("登录接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/recovery/questions", async (req, res) => {
  try {
    const { identifier } = req.body;
    if (!identifier || !String(identifier).trim()) {
      return res.status(400).json({ message: "请输入用户名或邮箱" });
    }

    const [rows] = await pool.execute(
      "SELECT id, role, is_disabled, security_question_1, security_question_2, security_answer_hash_1, security_answer_hash_2 FROM users WHERE username = ? OR email = ? LIMIT 1",
      [identifier, identifier]
    );
    if (rows.length === 0) {
      return res.status(400).json({ message: "用户不存在或信息有误" });
    }
    const u = rows[0];
    if (u.role === "admin") {
      return res.status(400).json({ message: "用户不存在或信息有误" });
    }
    if (Number(u.is_disabled) === 1) {
      return res.status(400).json({ message: "用户不存在或信息有误" });
    }
    if (
      !u.security_question_1 ||
      !u.security_question_2 ||
      !u.security_answer_hash_1 ||
      !u.security_answer_hash_2
    ) {
      return res.status(400).json({
        message: "该账号未设置安全问题，无法通过此方式找回密码"
      });
    }

    return res.json({
      security_question_1: u.security_question_1,
      security_question_2: u.security_question_2
    });
  } catch (err) {
    console.error("获取安全问题接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.post("/recovery/reset", async (req, res) => {
  try {
    const {
      identifier,
      answer_1,
      answer_2,
      newPassword,
      confirmPassword
    } = req.body;
    if (!identifier || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "请填写完整信息" });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "两次输入的新密码不一致" });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "新密码长度不能小于6位" });
    }

    const [rows] = await pool.execute(
      "SELECT id, role, is_disabled, security_answer_hash_1, security_answer_hash_2, password_hash FROM users WHERE username = ? OR email = ? LIMIT 1",
      [identifier, identifier]
    );
    if (rows.length === 0) {
      return res.status(400).json({ message: "验证失败，请检查后重试" });
    }
    const u = rows[0];
    if (u.role === "admin" || Number(u.is_disabled) === 1) {
      return res.status(400).json({ message: "验证失败，请检查后重试" });
    }
    if (!u.security_answer_hash_1 || !u.security_answer_hash_2) {
      return res.status(400).json({ message: "该账号未设置安全问题" });
    }

    const ok1 = await bcrypt.compare(normalizeAnswer(answer_1), u.security_answer_hash_1);
    const ok2 = await bcrypt.compare(normalizeAnswer(answer_2), u.security_answer_hash_2);
    if (!ok1 || !ok2) {
      return res.status(400).json({ message: "安全问题回答错误" });
    }

    const sameAsOld = await bcrypt.compare(newPassword, u.password_hash);
    if (sameAsOld) {
      return res.status(400).json({ message: "新密码不能与当前密码相同" });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [hashed, u.id]);
    return res.json({ message: "密码已重置，请使用新密码登录" });
  } catch (err) {
    console.error("找回密码重置接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.execute(
      `SELECT id, user_code, username, email, phone, role, avatar_url,
        remaining_credits, decibel_balance, free_decibel_balance, free_image_remaining, free_quota_month,
        vip_level, lifetime_spent_decibels, creator_wallet, created_at
       FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "用户不存在" });
    }
    return res.json({ user: rows[0] });
  } catch (err) {
    if (err.code === "ER_BAD_FIELD_ERROR" || err.errno === 1054) {
      try {
        const userId = req.user.id;
        const [rows] = await pool.execute(
          `SELECT id, user_code, username, email, phone, role, avatar_url,
            remaining_credits, decibel_balance, creator_wallet, created_at
           FROM users WHERE id = ? LIMIT 1`,
          [userId]
        );
        if (rows.length === 0) {
          return res.status(404).json({ message: "用户不存在" });
        }
        const u = rows[0];
        return res.json({
          user: {
            ...u,
            free_decibel_balance: 0,
            free_image_remaining: 0,
            free_quota_month: "",
            vip_level: 0,
            lifetime_spent_decibels: 0
          }
        });
      } catch (e2) {
        console.error("获取当前用户接口错误:", e2);
        return res.status(500).json({ message: "服务器错误" });
      }
    }
    console.error("获取当前用户接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.put("/profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { username, email, phone, avatar_url } = req.body;
    // 注册阶段邮箱可缺省（后续在个人中心补全）；但用户必须提供昵称和手机号
    if (!username || !phone) {
      return res.status(400).json({ message: "用户名和手机号不能为空" });
    }
    const safeEmail = email ?? "";

    const [dupRows] = await pool.execute(
      "SELECT id FROM users WHERE id <> ? AND (username = ? OR email = ? OR phone = ?) LIMIT 1",
      [userId, username, safeEmail, phone]
    );
    if (dupRows.length > 0) {
      return res.status(400).json({ message: "用户名、邮箱或手机号已被占用" });
    }

    const [oldRows] = await pool.execute(
      "SELECT avatar_url FROM users WHERE id = ? LIMIT 1",
      [userId]
    );

    await pool.execute(
      "UPDATE users SET username = ?, email = ?, phone = ?, avatar_url = ? WHERE id = ?",
      [username, safeEmail, phone, avatar_url || "", userId]
    );

    const oldAvatar = oldRows[0]?.avatar_url || "";
    if (oldAvatar && oldAvatar !== (avatar_url || "")) {
      removeLocalUploadFile(oldAvatar);
    }
    return res.json({ message: "资料更新成功" });
  } catch (err) {
    console.error("更新资料接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

// 获取当前用户安全问题（仅返回题目，不返回答案）
router.get("/security-questions", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.execute(
      "SELECT security_question_1, security_question_2 FROM users WHERE id = ? LIMIT 1",
      [userId]
    );
    if (rows.length === 0) return res.status(404).json({ message: "用户不存在" });
    return res.json({
      security_question_1: rows[0].security_question_1 || "",
      security_question_2: rows[0].security_question_2 || ""
    });
  } catch (err) {
    console.error("获取安全问题接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

// 更新当前用户安全问题与答案（答案会进行 bcrypt hash）
router.put("/security-questions", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { security_question_1, security_answer_1, security_question_2, security_answer_2 } = req.body;

    if (
      !security_question_1 ||
      !security_answer_1 ||
      !security_question_2 ||
      !security_answer_2
    ) {
      return res.status(400).json({ message: "请填写完整的安全问题与答案" });
    }

    if (
      String(security_question_1).trim().length < 2 ||
      String(security_question_2).trim().length < 2
    ) {
      return res.status(400).json({ message: "安全问题描述至少 2 个字符" });
    }

    const a1 = normalizeAnswer(security_answer_1);
    const a2 = normalizeAnswer(security_answer_2);
    if (a1.length < 2 || a2.length < 2) {
      return res.status(400).json({ message: "安全问题答案至少 2 个字符" });
    }

    const ans1Hash = await bcrypt.hash(a1, 10);
    const ans2Hash = await bcrypt.hash(a2, 10);

    await pool.execute(
      "UPDATE users SET security_question_1 = ?, security_answer_hash_1 = ?, security_question_2 = ?, security_answer_hash_2 = ? WHERE id = ?",
      [
        String(security_question_1).trim(),
        ans1Hash,
        String(security_question_2).trim(),
        ans2Hash,
        userId
      ]
    );

    return res.json({ message: "安全问题已更新" });
  } catch (err) {
    console.error("更新安全问题接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.put("/password", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: "旧密码和新密码不能为空" });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "新密码长度不能小于6位" });
    }

    const [rows] = await pool.execute(
      "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
      [userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "用户不存在" });
    }

    const ok = await bcrypt.compare(oldPassword, rows[0].password_hash);
    if (!ok) {
      return res.status(400).json({ message: "旧密码错误" });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [
      hashed,
      userId
    ]);
    return res.json({ message: "密码修改成功" });
  } catch (err) {
    console.error("修改密码接口错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

module.exports = router;

