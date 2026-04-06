const express = require("express");
const pool = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

/** 申请提取创作收益（仅 creator_wallet，与充值分贝无关） */
router.post("/withdrawals", authMiddleware, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.id;
    const amount = Number(req.body.amount);
    if (!Number.isInteger(amount) || amount < 1) {
      conn.release();
      return res.status(400).json({ message: "请输入正整数分贝" });
    }

    await conn.beginTransaction();

    const [uRows] = await conn.execute(
      "SELECT creator_wallet FROM users WHERE id = ? FOR UPDATE",
      [userId]
    );
    if (!uRows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "用户不存在" });
    }
    const w = Number(uRows[0].creator_wallet) || 0;
    if (amount > w) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ message: "创作收益余额不足" });
    }

    const [pend] = await conn.execute(
      "SELECT id FROM creator_withdrawals WHERE user_id = ? AND status = 'pending' LIMIT 1",
      [userId]
    );
    if (pend.length) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ message: "您已有待审核的提取申请，请等待处理后再提交" });
    }

    await conn.execute(
      "INSERT INTO creator_withdrawals (user_id, amount, status) VALUES (?, ?, 'pending')",
      [userId, amount]
    );
    await conn.commit();
    conn.release();
    return res.json({ message: "提交成功，请等待管理员审核" });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    console.error("申请提取错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

router.get("/withdrawals", authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, amount, status, admin_note, reviewed_at, created_at
       FROM creator_withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ withdrawals: rows });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE" || err.errno === 1146) {
      console.warn("creator_withdrawals 表不存在，请执行: npm run migrate:vip-withdraw");
      return res.json({ withdrawals: [] });
    }
    console.error("提取记录错误:", err);
    return res.status(500).json({ message: "服务器错误" });
  }
});

module.exports = router;
