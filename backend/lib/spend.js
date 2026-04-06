const { levelFromLifetimeSpent } = require("./vip");

/**
 * 记录用户消耗的分贝并刷新 VIP 等级（同一事务内）
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {number} userId
 * @param {number} decibelsConsumed 本次消耗的分贝数量（正数）
 */
async function recordConsumptionForVip(conn, userId, decibelsConsumed) {
  const d = Math.max(0, Number(decibelsConsumed) || 0);
  if (d <= 0) return;

  await conn.execute(
    "UPDATE users SET lifetime_spent_decibels = lifetime_spent_decibels + ? WHERE id = ?",
    [d, userId]
  );
  const [rows] = await conn.execute(
    "SELECT lifetime_spent_decibels FROM users WHERE id = ? LIMIT 1",
    [userId]
  );
  if (!rows.length) return;
  const spent = Number(rows[0].lifetime_spent_decibels) || 0;
  const lvl = levelFromLifetimeSpent(spent);
  await conn.execute("UPDATE users SET vip_level = ? WHERE id = ?", [lvl, userId]);
}

module.exports = { recordConsumptionForVip };
