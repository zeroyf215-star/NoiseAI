const mysql = require("mysql2/promise");

async function run() {
  const conn = await mysql.createConnection({
    host: "localhost",
    user: "web",
    password: "6542860abc",
    database: "noise_ai_platform"
  });

  const alters = [
    "ADD COLUMN category VARCHAR(32) NOT NULL DEFAULT 'tool'",
    "ADD COLUMN cover_url VARCHAR(500) NOT NULL DEFAULT ''",
    "ADD COLUMN usage_count INT NOT NULL DEFAULT 0",
    "ADD COLUMN is_vip TINYINT(1) NOT NULL DEFAULT 0"
  ];

  try {
    for (const fragment of alters) {
      try {
        await conn.execute(`ALTER TABLE community_apps ${fragment}`);
      } catch (e) {
        if (e.code !== "ER_DUP_FIELDNAME") throw e;
      }
    }
    try {
      await conn.execute("ALTER TABLE community_apps ADD KEY idx_community_category (category)");
    } catch (e) {
      if (e.code !== "ER_DUP_KEYNAME") throw e;
    }
    console.log("community browse columns ok");
  } finally {
    await conn.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
