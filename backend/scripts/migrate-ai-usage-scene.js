/**
 * 为已有库添加 ai_usage_logs.scene 列（若尚未存在）
 */
const pool = require("../db");

(async () => {
  try {
    await pool.execute(
      "ALTER TABLE ai_usage_logs ADD COLUMN scene VARCHAR(32) NULL DEFAULT NULL AFTER type"
    );
    console.log("已添加 ai_usage_logs.scene");
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") {
      console.log("ai_usage_logs.scene 已存在，跳过");
    } else {
      console.error(e);
      process.exit(1);
    }
  }
  process.exit(0);
})();
