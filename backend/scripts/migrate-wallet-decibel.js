/**
 * 为 users 表增加 decibel_balance、free_image_remaining、free_quota_month，
 * 并将原 remaining_credits 迁移为 decibel_balance。
 * 执行：在 backend 目录 npm run migrate:wallet-decibel
 */
require("dotenv").config();
const mysql = require("mysql2/promise");
const config = require("../config");

async function main() {
  const conn = await mysql.createConnection({
    host: config.db.host,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database
  });

  const [ymRows] = await conn.execute("SELECT DATE_FORMAT(NOW(), '%Y-%m') AS ym");
  const ym = ymRows[0].ym;
  const cap = 5;

  const stmts = [
    "ALTER TABLE users ADD COLUMN decibel_balance INT NOT NULL DEFAULT 0 AFTER creator_wallet",
    "ALTER TABLE users ADD COLUMN free_image_remaining INT NOT NULL DEFAULT 5 AFTER decibel_balance",
    "ALTER TABLE users ADD COLUMN free_quota_month VARCHAR(7) NOT NULL DEFAULT '' AFTER free_image_remaining"
  ];

  for (const sql of stmts) {
    try {
      await conn.execute(sql);
      console.log("OK:", sql.slice(0, 72) + "…");
    } catch (e) {
      if (e.code === "ER_DUP_FIELDNAME") {
        console.log("Skip (column exists)");
      } else {
        throw e;
      }
    }
  }

  await conn.execute(
    `UPDATE users SET
      decibel_balance = COALESCE(remaining_credits, 0),
      free_image_remaining = ?,
      free_quota_month = ?`,
    [cap, ym]
  );

  await conn.execute("UPDATE users SET remaining_credits = 0");

  await conn.execute(
    `INSERT INTO app_config (cfg_key, cfg_value, description)
     VALUES
       ('initial_credits', '0', '新用户初始分贝（已用 decibel_balance）'),
       ('monthly_free_image_credits', '5', '每月免费生图次数')
     ON DUPLICATE KEY UPDATE cfg_value = VALUES(cfg_value), description = VALUES(description)`
  );

  await conn.end();
  console.log("migrate-wallet-decibel 完成");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
