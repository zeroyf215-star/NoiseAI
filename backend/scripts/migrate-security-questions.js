const mysql = require("mysql2/promise");

async function run() {
  const conn = await mysql.createConnection({
    host: "localhost",
    user: "web",
    password: "6542860abc",
    database: "noise_ai_platform"
  });

  const alters = [
    "ADD COLUMN security_question_1 VARCHAR(255) NOT NULL DEFAULT ''",
    "ADD COLUMN security_answer_hash_1 VARCHAR(255) NOT NULL DEFAULT ''",
    "ADD COLUMN security_question_2 VARCHAR(255) NOT NULL DEFAULT ''",
    "ADD COLUMN security_answer_hash_2 VARCHAR(255) NOT NULL DEFAULT ''"
  ];

  try {
    for (const fragment of alters) {
      try {
        await conn.execute(`ALTER TABLE users ${fragment}`);
      } catch (e) {
        if (e.code !== "ER_DUP_FIELDNAME") throw e;
      }
    }
    console.log("security questions columns ok");
  } finally {
    await conn.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
