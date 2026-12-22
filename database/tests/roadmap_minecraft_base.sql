-- Test fixture: the slice of the Minecraft database that the roadmap migration touches.
-- Only for disposable databases. Never apply it to a real one.
-- The collation differs from the server default on purpose: the plugin owns this
-- table, so the procedures cannot assume which one it uses.

CREATE TABLE linked_accounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    minecraft_uuid VARCHAR(36) NULL UNIQUE,
    minecraft_name VARCHAR(16) NULL,
    web_user_id VARCHAR(64) NULL UNIQUE,
    discord_id VARCHAR(32) NULL UNIQUE,
    discord_tag VARCHAR(64) NULL,
    unlocked_tiers TEXT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE web_pending_commands (
    id INT AUTO_INCREMENT PRIMARY KEY,
    command VARCHAR(512) NOT NULL
) ENGINE = InnoDB;
