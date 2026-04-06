-- 完整初始化（需用 MySQL root 或具备 CREATE USER / GRANT 权限的账号在命令行执行）
-- 宝塔 phpMyAdmin 一般用「面板创建的数据库用户」登录，无权执行下面 CREATE USER / GRANT，
-- 会报 Access denied。请改用：在面板先创建空库 noise_ai_platform，再导入 db-schema-only.sql

-- 创建数据库和用户：web / 6542860abc

CREATE DATABASE IF NOT EXISTS noise_ai_platform
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'web'@'localhost' IDENTIFIED BY '6542860abc';
GRANT ALL PRIVILEGES ON noise_ai_platform.* TO 'web'@'localhost';
FLUSH PRIVILEGES;

USE noise_ai_platform;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_code VARCHAR(32) NULL,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  avatar_url VARCHAR(500) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user',
  is_disabled TINYINT(1) NOT NULL DEFAULT 0,
  remaining_credits INT NOT NULL DEFAULT 0,
  creator_wallet INT NOT NULL DEFAULT 0,
  decibel_balance INT NOT NULL DEFAULT 0,
  free_image_remaining INT NOT NULL DEFAULT 0,
  free_decibel_balance INT NOT NULL DEFAULT 5,
  free_quota_month VARCHAR(7) NOT NULL DEFAULT '',
  vip_level INT NOT NULL DEFAULT 0,
  lifetime_spent_decibels BIGINT NOT NULL DEFAULT 0,
  security_question_1 VARCHAR(255) NOT NULL DEFAULT '',
  security_answer_hash_1 VARCHAR(255) NOT NULL DEFAULT '',
  security_question_2 VARCHAR(255) NOT NULL DEFAULT '',
  security_answer_hash_2 VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_user_code (user_code),
  UNIQUE KEY uniq_username (username),
  UNIQUE KEY uniq_email (email),
  UNIQUE KEY uniq_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  type VARCHAR(20) NOT NULL,
  scene VARCHAR(32) NULL DEFAULT NULL,
  content TEXT NOT NULL,
  result TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'success',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user_id (user_id),
  CONSTRAINT fk_ai_logs_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_config (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cfg_key VARCHAR(100) NOT NULL UNIQUE,
  cfg_value VARCHAR(255) NOT NULL,
  description VARCHAR(255) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS home_banners (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(120) NOT NULL,
  subtitle VARCHAR(255) NOT NULL DEFAULT '',
  image_url VARCHAR(500) NOT NULL,
  button_text VARCHAR(50) NOT NULL DEFAULT '了解详情',
  button_link VARCHAR(255) NOT NULL DEFAULT '/ai',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_apps (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  publisher_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  description VARCHAR(2000) NOT NULL DEFAULT '',
  credits_per_use INT NOT NULL DEFAULT 1,
  ai_type VARCHAR(20) NOT NULL DEFAULT 'text',
  category VARCHAR(32) NOT NULL DEFAULT 'copy',
  cover_url VARCHAR(500) NOT NULL DEFAULT '',
  usage_count INT NOT NULL DEFAULT 0,
  like_count INT NOT NULL DEFAULT 0,
  is_vip TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_community_publisher (publisher_id),
  KEY idx_community_category (category),
  CONSTRAINT fk_community_publisher FOREIGN KEY (publisher_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS community_prompts (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS content_likes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  target_type VARCHAR(20) NOT NULL,
  target_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_like (user_id, target_type, target_id),
  KEY idx_like_target (target_type, target_id),
  CONSTRAINT fk_like_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS creator_withdrawals (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  amount INT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  admin_note VARCHAR(500) NOT NULL DEFAULT '',
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cw_user (user_id),
  KEY idx_cw_status (status),
  CONSTRAINT fk_cw_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO app_config (cfg_key, cfg_value, description)
VALUES
  ('initial_credits', '0', '新注册用户初始分贝（兼容旧键名）'),
  ('monthly_free_image_credits', '5', '兼容：等价于基础免费分贝'),
  ('monthly_base_free_decibels', '5', '每月基础免费分贝，VIP1～3 另有加成')
ON DUPLICATE KEY UPDATE cfg_value = VALUES(cfg_value), description = VALUES(description);

INSERT INTO home_banners (title, subtitle, image_url, button_text, button_link, is_active, sort_order)
VALUES
('米核 AI 平台生态', '全民 AI 能力提升', 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1800&q=80', '了解米核', '/ai', 1, 1),
('每日推荐工作流', '2D/3D 创作与电商素材智能生成', 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1800&q=80', '立即体验', '/ai', 1, 2)
ON DUPLICATE KEY UPDATE title = VALUES(title);

INSERT INTO home_workflows (title, description, image_url, button_text, button_link, is_active, sort_order)
VALUES
('电商爆款图工作流', '高质量，高效的完成您的工作', 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=600&q=80', '立即前往', '/ai', 1, 1),
('人像写真工作流', '高质量，高效的完成您的工作', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80', '立即前往', '/ai', 1, 2),
('短视频脚本工作流', '高质量，高效的完成您的工作', 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=600&q=80', '立即前往', '/ai', 1, 3)
ON DUPLICATE KEY UPDATE title = VALUES(title);

