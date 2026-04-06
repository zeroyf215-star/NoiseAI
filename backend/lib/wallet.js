const config = require("../config");
const { monthlyFreeDecibelAllowance } = require("./vip");

function currentYm() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthlyFreeCap() {
  return Math.max(0, Number(config.monthlyFreeImageCredits) || 5);
}

/**
 * 若已跨月，按当前 VIP 重置「免费分贝」月度额度（在 FOR UPDATE 同一连接内调用）
 */
async function refreshMonthlyFreeDecibels(conn, userId) {
  const ym = currentYm();
  const [rows] = await conn.execute(
    "SELECT free_quota_month, vip_level FROM users WHERE id = ? FOR UPDATE",
    [userId]
  );
  if (!rows.length) return;
  if (rows[0].free_quota_month !== ym) {
    const allowance = monthlyFreeDecibelAllowance(Number(rows[0].vip_level) || 0);
    await conn.execute(
      "UPDATE users SET free_decibel_balance = ?, free_quota_month = ? WHERE id = ?",
      [allowance, ym, userId]
    );
  }
}

/** @deprecated 保留兼容旧代码引用，逻辑已合并到 refreshMonthlyFreeDecibels */
async function refreshFreeQuota(conn, userId) {
  return refreshMonthlyFreeDecibels(conn, userId);
}

/** 旧库仅有 free_image_remaining、无 free_decibel_balance / vip_level 时按月重置次数 */
async function refreshLegacyFreeImageQuota(conn, userId) {
  const ym = currentYm();
  const cap = monthlyFreeCap();
  const [rows] = await conn.execute(
    "SELECT free_quota_month FROM users WHERE id = ? FOR UPDATE",
    [userId]
  );
  if (!rows.length) return;
  if (rows[0].free_quota_month !== ym) {
    await conn.execute(
      "UPDATE users SET free_image_remaining = ?, free_quota_month = ? WHERE id = ?",
      [cap, ym, userId]
    );
  }
}

module.exports = {
  currentYm,
  monthlyFreeCap,
  refreshMonthlyFreeDecibels,
  refreshFreeQuota,
  refreshLegacyFreeImageQuota
};
