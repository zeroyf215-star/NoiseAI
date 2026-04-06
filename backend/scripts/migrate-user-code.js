const mysql = require("mysql2/promise");

async function run() {
  const conn = await mysql.createConnection({
    host: "localhost",
    user: "web",
    password: "6542860abc",
    database: "noise_ai_platform"
  });

  try {
    await conn.execute("ALTER TABLE users ADD COLUMN user_code VARCHAR(32) NULL");
  } catch (e) {
    if (e.code !== "ER_DUP_FIELDNAME") throw e;
  }

  try {
    await conn.execute("ALTER TABLE users ADD UNIQUE KEY uniq_user_code (user_code)");
  } catch (e) {
    if (e.code !== "ER_DUP_KEYNAME") throw e;
  }

  try {
    await conn.execute(
      "ALTER TABLE users ADD COLUMN is_disabled TINYINT(1) NOT NULL DEFAULT 0"
    );
  } catch (e) {
    if (e.code !== "ER_DUP_FIELDNAME") throw e;
  }

  await conn.execute(
    "UPDATE users SET user_code = CONCAT('N', LPAD(id, 6, '0'), LPAD(FLOOR(RAND(id)*1000),3,'0')) WHERE user_code IS NULL OR user_code = ''"
  );

  console.log("migration done");
  await conn.end();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

