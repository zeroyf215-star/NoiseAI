/**
 * 将旧版社区分类字段迁移为新 key（industry→ecommerce，tool→copy）
 */
const pool = require("../db");

(async () => {
  try {
    const [r1] = await pool.execute(
      "UPDATE community_apps SET category = 'ecommerce' WHERE category = 'industry'"
    );
    console.log("industry → ecommerce:", r1.affectedRows);
    const [r2] = await pool.execute(
      "UPDATE community_apps SET category = 'copy' WHERE category = 'tool'"
    );
    console.log("tool → copy:", r2.affectedRows);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
  process.exit(0);
})();
