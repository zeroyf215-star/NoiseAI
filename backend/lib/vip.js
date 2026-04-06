const config = require("../config");

/** 达到 VIP1、VIP2… 所需的累计消费分贝（终身） */
function vipSpendThresholds() {
  const raw = config.vipSpendThresholds;
  if (Array.isArray(raw) && raw.length) {
    return raw.map((n) => Math.max(0, Number(n) || 0));
  }
  return [200, 1000, 5000, 25000, 125000, 500000];
}

/**
 * @param {number} lifetimeSpent 累计消耗的分贝（含免费分贝与充值分贝）
 * @returns {number} 0–6，VIP0–VIP6
 */
function levelFromLifetimeSpent(lifetimeSpent) {
  const spent = Math.max(0, Number(lifetimeSpent) || 0);
  const t = vipSpendThresholds();
  let level = 0;
  for (let i = 0; i < t.length; i++) {
    if (spent >= t[i]) level = i + 1;
  }
  const maxLv = Math.min(t.length, Number(config.vipMaxLevel) || 6);
  return Math.min(level, maxLv);
}

/** 升到下一级所需的累计消费门槛；已满级返回 null */
function nextThresholdForLevel(currentLevel) {
  const t = vipSpendThresholds();
  const lv = Number(currentLevel) || 0;
  if (lv >= t.length) return null;
  return t[lv];
}

/** 每月免费分贝总额（月初重置）：基础 + VIP1～3 额外赠送 */
function monthlyFreeDecibelAllowance(vipLevel) {
  const base = Math.max(
    0,
    Number(config.monthlyBaseFreeDecibels) ||
      Number(config.monthlyFreeImageCredits) ||
      5
  );
  const lv = Math.max(0, Number(vipLevel) || 0);
  const b1 = Math.max(0, Number(config.vipBonusFreeDb1) || 5);
  const b2 = Math.max(0, Number(config.vipBonusFreeDb2) || 15);
  const b3 = Math.max(0, Number(config.vipBonusFreeDb3) || 35);
  if (lv <= 0) return base;
  if (lv === 1) return base + b1;
  if (lv === 2) return base + b2;
  return base + b3;
}

module.exports = {
  vipSpendThresholds,
  levelFromLifetimeSpent,
  nextThresholdForLevel,
  monthlyFreeDecibelAllowance
};
