const mysql = require("mysql2/promise");

async function run() {
  const conn = await mysql.createConnection({
    host: "localhost",
    user: "web",
    password: "6542860abc",
    database: "noise_ai_platform"
  });

  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS home_workflows (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        title VARCHAR(120) NOT NULL,
        description VARCHAR(255) NOT NULL DEFAULT '',
        image_url VARCHAR(500) NOT NULL,
        button_text VARCHAR(50) NOT NULL DEFAULT '立即前往',
        button_link VARCHAR(255) NOT NULL DEFAULT '/ai',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        sort_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [rows] = await conn.execute("SELECT COUNT(*) AS total FROM home_workflows");
    const total = Number(rows[0]?.total || 0);

    if (total === 0) {
      await conn.execute(
        `INSERT INTO home_workflows
          (title, description, image_url, button_text, button_link, is_active, sort_order)
         VALUES
          (?, ?, ?, ?, ?, ?, ?),
          (?, ?, ?, ?, ?, ?, ?),
          (?, ?, ?, ?, ?, ?, ?)`,
        [
          "电商爆款图工作流",
          "高质量，高效的完成您的工作",
          "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=600&q=80",
          "立即前往",
          "/ai",
          1,
          1,
          "人像写真工作流",
          "高质量，高效的完成您的工作",
          "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80",
          "立即前往",
          "/ai",
          1,
          2,
          "短视频脚本工作流",
          "高质量，高效的完成您的工作",
          "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=600&q=80",
          "立即前往",
          "/ai",
          1,
          3
        ]
      );
      console.log("home_workflows 初始化数据已写入");
    } else {
      console.log("home_workflows 已有数据，跳过初始化插入");
    }

    console.log("migrate home workflows done");
  } finally {
    await conn.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
