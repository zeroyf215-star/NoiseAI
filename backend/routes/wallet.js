const express = require("express");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

/** 占位：对接真实支付后再实现入账逻辑 */
router.post("/recharge", authMiddleware, async (req, res) => {
  return res.status(503).json({ message: "充值失败" });
});

module.exports = router;
