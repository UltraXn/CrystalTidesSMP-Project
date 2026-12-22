-- Test fixture: the tables CrystalCore creates (DatabaseModule) that the web server uses.
-- Only for disposable databases. Never apply it to a real one.
-- The collation differs from the server default on purpose: the plugin owns these
-- tables, so the procedures cannot assume which one they use.

CREATE TABLE linked_accounts (
    minecraft_uuid VARCHAR(36) PRIMARY KEY,
    minecraft_name VARCHAR(16),
    discord_id VARCHAR(20) UNIQUE,
    discord_tag VARCHAR(100),
    web_user_id VARCHAR(100) UNIQUE,
    gacha_balance BIGINT DEFAULT 0,
    unlocked_tiers TEXT,
    blocks_mined INT DEFAULT 0,
    blocks_placed INT DEFAULT 0,
    kills INT DEFAULT 0,
    mob_kills INT DEFAULT 0,
    deaths INT DEFAULT 0,
    playtime_seconds BIGINT DEFAULT 0,
    streak_days INT DEFAULT 1,
    language VARCHAR(8) DEFAULT 'es',
    last_seen BIGINT DEFAULT 0,
    linked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE web_pending_commands (
    id INT AUTO_INCREMENT PRIMARY KEY,
    command VARCHAR(512) NOT NULL,
    executed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    executed_at TIMESTAMP NULL
) ENGINE = InnoDB;
