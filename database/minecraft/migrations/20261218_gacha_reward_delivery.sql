CREATE TABLE IF NOT EXISTS gacha_reward_delivery (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  payload VARCHAR(512) NOT NULL,
  next_attempt_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  delivered_at TIMESTAMP(6) NULL,
  PRIMARY KEY (id),
  INDEX gacha_reward_due (delivered_at, next_attempt_at, id)
) ENGINE=InnoDB;
