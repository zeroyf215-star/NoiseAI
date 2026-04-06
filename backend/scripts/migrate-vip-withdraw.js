/**
 * VIP 字段、免费分贝、创作收益提取表
 * 执行：npm run migrate:vip-withdraw
 */
require("dotenv").config();
const mysql = require("mysql2/promise");
const config = require("../config");
const { monthlyFreeDecibelAllowance } = require("../lib/vip");

async function main() {
  const conn = await mysql.createConnection({
    host: config.db.host,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database
  });

  const alters = [
    "ALTER TABLE users ADD COLUMN vip_level INT NOT NULL DEFAULT 0 AFTER free_quota_month",
    "ALTER TABLE users ADD COLUMN lifetime_spent_decibels BIGINT NOT NULL DEFAULT 0 AFTER vip_level",
    "ALTER TABLE users ADD COLUMN free_decibel_balance INT NOT NULL DEFAULT 0 AFTER lifetime_spent_decibels"
  ];

  for (const sql of alters) {
    try {
      await conn.execute(sql);
      console.log("OK:", sql.slice(0, 70) + "…");
    } catch (e) {
      if (e.code === "ER_DUP_FIELDNAME") console.log("Skip column exists");
      else throw e;
    }
  }

  const [ymRows] = await conn.execute("SELECT DATE_FORMAT(NOW(), '%Y-%m') AS ym");
  const ym = ymRows[0].ym;

  await conn.execute(
    `UPDATE users SET
      free_decibel_balance = GREATEST(COALESCE(free_decibel_balance, 0), COALESCE(free_image_remaining, 0)),
      vip_level = COALESCE(vip_level, 0),
      lifetime_spent_decibels = COALESCE(lifetime_spent_decibels, 0),
      free_quota_month = CASE WHEN free_quota_month = '' OR free_quota_month IS NULL THEN ? ELSE free_quota_month END`,
    [ym]
  );

  const base = monthlyFreeDecibelAllowance(0);
  await conn.execute(
    "UPDATE users SET free_decibel_balance = ? WHERE free_decibel_balance = 0",
    [base]
  );

  await conn.execute(
    `CREATE TABLE IF NOT EXISTS creator_withdrawals (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id INT UNSIGNED NOT NULL,
      amount INT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      admin_note VARCHAR(500) NOT NULL DEFAULT '',
      reviewed_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_cw_user (user_id),
      KEY idx_cw_status (status),
      CONSTRAINT fk_cw_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );

  await conn.execute(
    `INSERT INTO app_config (cfg_key, cfg_value, description)
     VALUES ('monthly_base_free_decibels', ?, '每月基础免费分贝（VIP 另有加成）')
     ON DUPLICATE KEY UPDATE description = VALUES(description)`,
    [String(base)]
  );

  await conn.end();
  console.log("migrate-vip-withdraw 完成");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
