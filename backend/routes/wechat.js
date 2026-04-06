const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../db");
const config = require("../config");
const authMiddleware = require("../middleware/auth");
const { currentYm } = require("../lib/wallet");
const { monthlyFreeDecibelAllowance } = require("../lib/vip");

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

function buildUserCode(id) {
  const rand = Math.floor(Math.random() * 900 + 100);
  return `N${String(id).padStart(6, "0")}${rand}`;
}

function userResponse(u) {
  return {
    id: u.id,
    user_code: u.user_code || "",
    username: u.username,
    email: u.email,
    phone: u.phone,
    role: u.role,
    avatar_url: u.avatar_url || "",
    decibel_balance: u.decibel_balance ?? 0,
    free_decibel_balance: u.free_decibel_balance ?? 0,
    vip_level: u.vip_level ?? 0,
    lifetime_spent_decibels: u.lifetime_spent_decibels ?? 0,
    creator_wallet: u.creator_wallet ?? 0,
    created_at: u.created_at
  };
}

async function wxCodeToSession(appId, secret, code) {
  const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${encodeURIComponent(appId)}&secret=${encodeURIComponent(secret)}&js_code=${encodeURIComponent(code)}&grant_type=authorization_code`;
  const resp = await fetch(url);
  return resp.json();
}

async function wxCodeToAccessToken(appId, secret, code) {
  const url = `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${encodeURIComponent(appId)}&secret=${encodeURIComponent(secret)}&code=${encodeURIComponent(code)}&grant_type=authorization_code`;
  const resp = await fetch(url);
  return resp.json();
}

async function autoCreateUser(openid, unionid, openidColumn) {
  const suffix = crypto.randomBytes(4).toString("hex");
  const username = `wx_${suffix}`;
  const phone = `wx_${Date.now()}_${suffix}`;
  const email = `${phone}@wechat.imnoise.local`;
  const hashed = await bcrypt.hash(crypto.randomBytes(16).toString("hex"), 10);

  const ym = currentYm();
  const initialDecibel = Number(config.initialCredits) || 0;
  const initialFreeDb = monthlyFreeDecibelAllowance(0);

  const [result] = await pool.execute(
    `INSERT INTO users (
      username, email, phone, password_hash,
      remaining_credits, decibel_balance, free_decibel_balance, free_quota_month,
      vip_level, lifetime_spent_decibels, free_image_remaining,
      security_question_1, security_answer_hash_1, security_question_2, security_answer_hash_2,
      ${openidColumn}, wechat_unionid
    ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 0, 0, 0, '', '', '', '', ?, ?)`,
    [username, email, phone, hashed, initialDecibel, initialFreeDb, ym, openid, unionid || null]
  );

  const userCode = buildUserCode(result.insertId);
  await pool.execute("UPDATE users SET user_code = ? WHERE id = ?", [userCode, result.insertId]);
  const [rows] = await pool.execute("SELECT * FROM users WHERE id = ? LIMIT 1", [result.insertId]);
  return rows[0];
}

async function findByUnionId(unionid, openid, openidColumn) {
  if (!unionid) return null;
  const [rows] = await pool.execute("SELECT * FROM users WHERE wechat_unionid = ? LIMIT 1", [unionid]);
  if (rows.length === 0) return null;
  await pool.execute(`UPDATE users SET ${openidColumn} = ? WHERE id = ?`, [openid, rows[0].id]);
  return rows[0];
}

// ─── 小程序登录 ───
router.post("/miniprogram-login", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ message: "缺少 code 参数" });

    const { miniAppId, miniSecret } = config.wechat;
    if (!miniAppId || !miniSecret) {
      return res.status(500).json({ message: "微信小程序配置缺失" });
    }

    const data = await wxCodeToSession(miniAppId, miniSecret, code);
    if (data.errcode && data.errcode !== 0) {
      return res.status(400).json({ message: `微信登录失败: ${data.errmsg || data.errcode}` });
    }

    const { openid, unionid } = data;
    if (!openid) return res.status(400).json({ message: "无法获取微信 openid" });

    const [rows] = await pool.execute("SELECT * FROM users WHERE wechat_openid = ? LIMIT 1", [openid]);
    if (rows.length > 0) {
      if (Number(rows[0].is_disabled) === 1) return res.status(403).json({ message: "账号已被禁用" });
      return res.json({ message: "登录成功", token: generateToken(rows[0]), user: userResponse(rows[0]) });
    }

    const byUnion = await findByUnionId(unionid, openid, "wechat_openid");
    if (byUnion) {
      if (Number(byUnion.is_disabled) === 1) return res.status(403).json({ message: "账号已被禁用" });
      return res.json({ message: "登录成功", token: generateToken(byUnion), user: userResponse(byUnion) });
    }

    const newUser = await autoCreateUser(openid, unionid, "wechat_openid");
    return res.json({ message: "微信注册并登录成功", is_new: true, token: generateToken(newUser), user: userResponse(newUser) });
  } catch (err) {
    console.error("微信小程序登录错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

// ─── 网页微信扫码登录 ───
router.post("/web-login", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ message: "缺少 code 参数" });

    const { webAppId, webSecret } = config.wechat;
    if (!webAppId || !webSecret) {
      return res.status(500).json({ message: "微信开放平台配置缺失" });
    }

    const data = await wxCodeToAccessToken(webAppId, webSecret, code);
    if (data.errcode) {
      return res.status(400).json({ message: `微信登录失败: ${data.errmsg || data.errcode}` });
    }

    const { openid, unionid } = data;

    let [rows] = await pool.execute("SELECT * FROM users WHERE wechat_web_openid = ? LIMIT 1", [openid]);
    if (rows.length === 0) {
      const byUnion = await findByUnionId(unionid, openid, "wechat_web_openid");
      if (byUnion) rows = [byUnion];
    }

    if (rows.length > 0) {
      if (Number(rows[0].is_disabled) === 1) return res.status(403).json({ message: "账号已被禁用" });
      return res.json({ message: "登录成功", token: generateToken(rows[0]), user: userResponse(rows[0]) });
    }

    const newUser = await autoCreateUser(openid, unionid, "wechat_web_openid");
    return res.json({ message: "微信注册并登录成功", is_new: true, token: generateToken(newUser), user: userResponse(newUser) });
  } catch (err) {
    console.error("微信网页登录错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

// ─── 绑定微信到已有账号 ───
router.post("/bind", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { code, platform } = req.body;
    if (!code) return res.status(400).json({ message: "缺少 code" });

    let openid, unionid;
    let col;

    if (platform === "miniprogram") {
      const data = await wxCodeToSession(config.wechat.miniAppId, config.wechat.miniSecret, code);
      if (data.errcode && data.errcode !== 0) return res.status(400).json({ message: "微信验证失败" });
      openid = data.openid;
      unionid = data.unionid;
      col = "wechat_openid";
    } else if (platform === "web") {
      const data = await wxCodeToAccessToken(config.wechat.webAppId, config.wechat.webSecret, code);
      if (data.errcode) return res.status(400).json({ message: "微信验证失败" });
      openid = data.openid;
      unionid = data.unionid;
      col = "wechat_web_openid";
    } else {
      return res.status(400).json({ message: "不支持的平台类型" });
    }

    const [dup] = await pool.execute(`SELECT id FROM users WHERE ${col} = ? AND id <> ? LIMIT 1`, [openid, userId]);
    if (dup.length > 0) return res.status(400).json({ message: "该微信已绑定其他账号" });

    await pool.execute(
      `UPDATE users SET ${col} = ?, wechat_unionid = COALESCE(wechat_unionid, ?) WHERE id = ?`,
      [openid, unionid || null, userId]
    );
    return res.json({ message: "微信绑定成功" });
  } catch (err) {
    console.error("微信绑定错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

// ─── 小程序内用已有账号登录（手机号+密码） ───
router.post("/miniprogram-bindlogin", async (req, res) => {
  try {
    const { wxCode, identifier, password } = req.body;
    if (!wxCode || !identifier || !password) {
      return res.status(400).json({ message: "请填写完整信息" });
    }

    const { miniAppId, miniSecret } = config.wechat;
    const wxData = await wxCodeToSession(miniAppId, miniSecret, wxCode);
    if (wxData.errcode && wxData.errcode !== 0) {
      return res.status(400).json({ message: "微信验证失败" });
    }

    const [rows] = await pool.execute(
      "SELECT * FROM users WHERE (username = ? OR email = ? OR phone = ?) LIMIT 1",
      [identifier, identifier, identifier]
    );
    if (rows.length === 0) return res.status(400).json({ message: "用户不存在或密码错误" });

    const user = rows[0];
    if (Number(user.is_disabled) === 1) return res.status(403).json({ message: "账号已被禁用" });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(400).json({ message: "用户不存在或密码错误" });

    if (!user.wechat_openid) {
      await pool.execute(
        "UPDATE users SET wechat_openid = ?, wechat_unionid = COALESCE(wechat_unionid, ?) WHERE id = ?",
        [wxData.openid, wxData.unionid || null, user.id]
      );
    }

    return res.json({ message: "登录成功", token: generateToken(user), user: userResponse(user) });
  } catch (err) {
    console.error("小程序绑定登录错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

// ─── 获取网页微信登录跳转 URL ───
router.get("/web-login-url", (req, res) => {
  const { webAppId } = config.wechat;
  if (!webAppId) {
    return res.status(500).json({ message: "微信开放平台未配置" });
  }
  const host = req.get("host");
  const proto = req.get("x-forwarded-proto") || req.protocol;
  const redirectUri = encodeURIComponent(`${proto}://${host}/wechat-callback`);
  const state = crypto.randomBytes(8).toString("hex");
  const url = `https://open.weixin.qq.com/connect/qrconnect?appid=${webAppId}&redirect_uri=${redirectUri}&response_type=code&scope=snsapi_login&state=${state}#wechat_redirect`;
  return res.json({ url, state });
});

module.exports = router;
