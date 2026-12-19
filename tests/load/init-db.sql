-- Base schema bootstrap for k6 stress testing against MySQL 8.0
CREATE TABLE IF NOT EXISTS linked_accounts (
  web_user_id VARCHAR(64) PRIMARY KEY,
  gacha_balance INT NOT NULL DEFAULT 100000,
  minecraft_name VARCHAR(32) NULL,
  unlocked_tiers JSON NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reward_claims (
  claim_id VARCHAR(64) PRIMARY KEY,
  web_user_id VARCHAR(64) NOT NULL,
  reward_type VARCHAR(32) NOT NULL,
  reward_amount INT NOT NULL,
  claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (web_user_id) REFERENCES linked_accounts(web_user_id) ON DELETE CASCADE
);

-- Seed test users for k6 load testing with high balance
INSERT INTO linked_accounts (web_user_id, gacha_balance, minecraft_name)
VALUES
  ('mock-user-id', 100000, 'TestPlayer'),
  ('bot_system_id', 1000000, 'TestBotPlayer')
ON DUPLICATE KEY UPDATE gacha_balance = VALUES(gacha_balance);
