const pool = require("../db");

(async () => {
  try {
    try {
      await pool.execute(
        "ALTER TABLE community_apps ADD COLUMN like_count INT NOT NULL DEFAULT 0 AFTER usage_count"
      );
      console.log("community_apps.like_count added");
    } catch (e) {
      if (e.code !== "ER_DUP_FIELDNAME") throw e;
      console.log("community_apps.like_count exists");
    }

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS community_prompts (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        publisher_id INT UNSIGNED NOT NULL,
        title VARCHAR(200) NOT NULL,
        prompt_text TEXT NOT NULL,
        category VARCHAR(32) NOT NULL DEFAULT 'prompt',
        cover_url VARCHAR(500) NOT NULL DEFAULT '',
        usage_count INT NOT NULL DEFAULT 0,
        like_count INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_prompt_publisher (publisher_id),
        KEY idx_prompt_category (category),
        CONSTRAINT fk_prompt_publisher FOREIGN KEY (publisher_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    console.log("community_prompts ready");

    await pool.execute(
      `CREATE TABLE IF NOT EXISTS content_likes (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT UNSIGNED NOT NULL,
        target_type VARCHAR(20) NOT NULL,
        target_id INT UNSIGNED NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uniq_like (user_id, target_type, target_id),
        KEY idx_like_target (target_type, target_id),
        CONSTRAINT fk_like_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    console.log("content_likes ready");

    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();

