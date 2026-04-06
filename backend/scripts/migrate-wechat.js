/**
 * 微信登录字段迁移 —— 在 users 表中添加 wechat_openid / wechat_web_openid / wechat_unionid
 * 使用方法: cd backend && node scripts/migrate-wechat.js
 */
const pool = require("../db");

async function migrate() {
  const columns = [
    ["wechat_openid", "VARCHAR(64) DEFAULT NULL"],
    ["wechat_unionid", "VARCHAR(64) DEFAULT NULL"],
    ["wechat_web_openid", "VARCHAR(64) DEFAULT NULL"]
  ];

  for (const [col, def] of columns) {
    try {
      await pool.execute(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
      console.log(`✔ 已添加列: ${col}`);
    } catch (e) {
      if (e.code === "ER_DUP_FIELDNAME" || e.errno === 1060) {
        console.log(`- 列 ${col} 已存在，跳过`);
      } else {
        throw e;
      }
    }
  }

  const indexes = [
    ["idx_wechat_openid", "wechat_openid"],
    ["idx_wechat_web_openid", "wechat_web_openid"]
  ];

  for (const [name, col] of indexes) {
    try {
      await pool.execute(`CREATE UNIQUE INDEX ${name} ON users(${col})`);
      console.log(`✔ 已创建唯一索引: ${name}`);
    } catch (e) {
      if (e.errno === 1061 || e.message.includes("Duplicate")) {
        console.log(`- 索引 ${name} 已存在，跳过`);
      } else {
        console.warn(`⚠ 索引 ${name} 创建失败:`, e.message);
      }
    }
  }

  console.log("\n微信字段迁移完成。");
  process.exit(0);
}

migrate().catch((e) => {
  console.error("迁移失败:", e);
  process.exit(1);
});
