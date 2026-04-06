const mysql = require("mysql2/promise");

async function run() {
  const conn = await mysql.createConnection({
    host: "localhost",
    user: "web",
    password: "6542860abc",
    database: "noise_ai_platform"
  });

  try {
    try {
      await conn.execute(
        "ALTER TABLE users ADD COLUMN creator_wallet INT NOT NULL DEFAULT 0"
      );
    } catch (e) {
      if (e.code !== "ER_DUP_FIELDNAME") throw e;
    }

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS community_apps (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        publisher_id INT UNSIGNED NOT NULL,
        title VARCHAR(200) NOT NULL,
        description VARCHAR(2000) NOT NULL DEFAULT '',
        credits_per_use INT NOT NULL DEFAULT 1,
        ai_type VARCHAR(20) NOT NULL DEFAULT 'text',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_community_publisher (publisher_id),
        CONSTRAINT fk_community_publisher FOREIGN KEY (publisher_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS community_app_earnings (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        app_id INT UNSIGNED NOT NULL,
        consumer_id INT UNSIGNED NOT NULL,
        publisher_id INT UNSIGNED NOT NULL,
        credits_total INT NOT NULL,
        platform_fee INT NOT NULL,
        creator_net INT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_earn_publisher (publisher_id),
        KEY idx_earn_app (app_id),
        CONSTRAINT fk_earn_app FOREIGN KEY (app_id) REFERENCES community_apps (id) ON DELETE CASCADE,
        CONSTRAINT fk_earn_consumer FOREIGN KEY (consumer_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT fk_earn_publisher FOREIGN KEY (publisher_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    console.log("community migration ok");
  } finally {
    await conn.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
