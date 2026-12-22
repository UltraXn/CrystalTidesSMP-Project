-- Migration: delivery of daily streak rewards that live in the Minecraft database
-- Date: 2026-12-21
-- Target DB: MySQL 8.0.16+ (CHECK constraints) or MariaDB 11.4, which the development
-- server uses. Apply with the mysql or mariadb client (DELIMITER).
-- Requires: linked_accounts and 20261218_gacha_roll_receipts.sql
-- Counterpart: database/web-server/migrations/20261221_roadmap_reward_delivery.sql
--
-- Both procedures join the caller's transaction and refuse to run without one, so
-- the caller decides what commits together. Start it as REPEATABLE READ: READ COMMITTED
-- cannot lock the absence of a link. On any error, roll back. Deadlocks (1213)
-- and lock timeouts (1205) are safe to repeat with the same arguments.
--
-- Deploy the web server that uses this first, and then the CrystalCore of
-- https://github.com/UltraXn/Crystalcore/pull/3. Until that plugin runs, a player who
-- is online when the web pays them can lose those coins: older versions write back on
-- logout the gacha_balance they read on login, and their /link leaves coins behind.
--
-- Before calling them, lock the user's linked_accounts row and settle their row of
-- web_balance_handoffs, as withLockedAccount does in the web server. A claim decided
-- 'profile' while coins are still handed off would be overwritten by them.
--
-- Running it again keeps every row but recreates the procedures. MySQL drops the
-- EXECUTE grants of a dropped procedure, so grant them again to the API user:
--   GRANT SELECT, INSERT ON <db>.roadmap_reward_deliveries TO <api user>;
--   GRANT SELECT, INSERT, UPDATE ON <db>.roadmap_spin_balances TO <api user>;
--   GRANT SELECT, INSERT ON <db>.roadmap_spin_redemptions TO <api user>;
--   GRANT SELECT, INSERT, UPDATE, DELETE ON <db>.web_balance_handoffs TO <api user>;
--   GRANT EXECUTE ON PROCEDURE <db>.deliver_roadmap_claim TO <api user>;
--   GRANT EXECUTE ON PROCEDURE <db>.redeem_roadmap_spins TO <api user>;

-- Procedures keep the sql_mode they were created with: out-of-range values must fail.
SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION';

-- One immutable row per PostgreSQL claim. The row is the decision: 'linked' was paid
-- here, 'tokens' was added to roadmap_spin_balances, and 'profile' means the user had
-- no link at that moment and PostgreSQL has to pay.
CREATE TABLE IF NOT EXISTS roadmap_reward_deliveries (
  delivery_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  web_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  coins INT UNSIGNED NOT NULL,
  spin_tier VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
  spin_count INT UNSIGNED NOT NULL,
  destination VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  balance_after BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (delivery_id),
  CONSTRAINT roadmap_delivery_shape CHECK (
    (destination = 'tokens' AND coins = 0 AND spin_count > 0 AND spin_tier IS NOT NULL
      AND spin_tier IN ('bronze', 'silver', 'gold', 'iridium') AND balance_after IS NULL)
    OR (destination = 'linked' AND coins > 0 AND spin_count = 0 AND spin_tier IS NULL
      AND balance_after IS NOT NULL)
    OR (destination = 'profile' AND coins > 0 AND spin_count = 0 AND spin_tier IS NULL
      AND balance_after IS NULL)
  )
) ENGINE=InnoDB;

-- Spins belong to the web user, linked or not, and never follow a Minecraft account.
CREATE TABLE IF NOT EXISTS roadmap_spin_balances (
  web_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tier VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  available INT UNSIGNED NOT NULL,
  PRIMARY KEY (web_user_id, tier)
) ENGINE=InnoDB;

-- Which roll spent them. The key and the foreign key allow one charge per roll receipt.
CREATE TABLE IF NOT EXISTS roadmap_spin_redemptions (
  actor_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  request_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  web_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tier VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  spins INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (actor_id, request_id),
  CONSTRAINT roadmap_spin_redemption_receipt FOREIGN KEY (actor_id, request_id)
    REFERENCES gacha_roll_receipts (actor_id, request_id),
  CONSTRAINT roadmap_spin_redemption_spins CHECK (spins > 0)
) ENGINE=InnoDB;

-- Coins that a change of link left to move. CrystalCore creates the same table and
-- writes it when players link or unlink in game, where it cannot reach PostgreSQL.
-- The user's coins are `balance`, plus their profile if `include_profile`. They
-- belong in their linked_accounts row, or in their profile if they have none.
-- A row with include_profile FALSE replaces the profile: only write one for a user
-- who is losing their row, never to add coins to someone who has no link.
CREATE TABLE IF NOT EXISTS web_balance_handoffs (
  web_user_id VARCHAR(100) PRIMARY KEY,
  balance BIGINT NOT NULL,
  include_profile BOOLEAN NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

DROP PROCEDURE IF EXISTS deliver_roadmap_claim;
DROP PROCEDURE IF EXISTS redeem_roadmap_spins;

DELIMITER $$

-- Pays a pending claim here or records that PostgreSQL has to. Returns one row:
-- destination, balance_after and replayed (1 when the claim was already decided).
-- Parameters are ascii so they compare with linked_accounts under any collation.
CREATE PROCEDURE deliver_roadmap_claim(
  IN p_delivery_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_web_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_coins INT,
  IN p_spin_tier VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_spin_count INT
)
MODIFIES SQL DATA
SQL SECURITY INVOKER
BEGIN
  DECLARE v_links INT DEFAULT 0;
  DECLARE v_balance BIGINT DEFAULT NULL;
  DECLARE v_destination VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin DEFAULT 'tokens';
  DECLARE v_same BOOLEAN DEFAULT FALSE;
  DECLARE v_replayed BOOLEAN DEFAULT FALSE;

  -- Without an open transaction the savepoint is gone by the next statement.
  BEGIN
    DECLARE EXIT HANDLER FOR 1305
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ROADMAP_TRANSACTION_REQUIRED';
    SAVEPOINT roadmap_transaction_guard;
    RELEASE SAVEPOINT roadmap_transaction_guard;
  END;

  IF p_spin_tier IS NULL THEN
    -- Holds the link (or its absence) still until the caller commits the decision.
    SELECT COUNT(*), COALESCE(MAX(gacha_balance), 0) + p_coins INTO v_links, v_balance
      FROM linked_accounts WHERE web_user_id = p_web_user_id FOR UPDATE;
    IF v_links > 1 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'AMBIGUOUS_ACCOUNT';
    END IF;
    SET v_destination = IF(v_links = 1, 'linked', 'profile');
    SET v_balance = IF(v_links = 1, v_balance, NULL);
  END IF;

  BEGIN
    DECLARE CONTINUE HANDLER FOR 1062 SET v_replayed = TRUE;
    INSERT INTO roadmap_reward_deliveries
      (delivery_id, web_user_id, coins, spin_tier, spin_count, destination, balance_after)
      VALUES (p_delivery_id, p_web_user_id, p_coins, p_spin_tier, p_spin_count,
        v_destination, v_balance);
  END;

  IF v_replayed THEN
    -- A locking read sees the committed row even if this transaction has an older snapshot.
    SELECT destination, balance_after,
        web_user_id = p_web_user_id AND coins = p_coins
          AND spin_tier <=> p_spin_tier AND spin_count = p_spin_count
      INTO v_destination, v_balance, v_same
      FROM roadmap_reward_deliveries WHERE delivery_id = p_delivery_id LOCK IN SHARE MODE;
    IF NOT COALESCE(v_same, FALSE) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ROADMAP_DELIVERY_CONFLICT';
    END IF;
  ELSEIF v_destination = 'linked' THEN
    UPDATE linked_accounts SET gacha_balance = v_balance WHERE web_user_id = p_web_user_id;
  ELSEIF v_destination = 'tokens' THEN
    INSERT INTO roadmap_spin_balances (web_user_id, tier, available)
      VALUES (p_web_user_id, p_spin_tier, p_spin_count)
      ON DUPLICATE KEY UPDATE available = available + p_spin_count;
  END IF;

  SELECT v_destination AS destination, v_balance AS balance_after, v_replayed AS replayed;
END$$

-- Spends spins inside the roll transaction, between inserting the row of
-- gacha_roll_receipts and storing its response. Returns the spins that remain.
CREATE PROCEDURE redeem_roadmap_spins(
  IN p_actor_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_request_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_web_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_tier VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin,
  IN p_spins INT
)
MODIFIES SQL DATA
SQL SECURITY INVOKER
BEGIN
  DECLARE v_matches INT DEFAULT 0;

  BEGIN
    DECLARE EXIT HANDLER FOR 1305
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ROADMAP_TRANSACTION_REQUIRED';
    SAVEPOINT roadmap_transaction_guard;
    RELEASE SAVEPOINT roadmap_transaction_guard;
  END;

  -- An admin can roll for another user, but only the owner spends their own spins.
  IF NOT (p_actor_id <=> p_web_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ROADMAP_NOT_SPIN_OWNER';
  END IF;

  -- request_params is the array rollGacha stores: [userId, tier, quantity, ...].
  -- A receipt pays once: asking again in the same transaction finds its redemption.
  SELECT COUNT(*) INTO v_matches FROM gacha_roll_receipts
    WHERE actor_id = p_actor_id AND request_id = p_request_id AND response IS NULL
      AND NOT EXISTS (SELECT 1 FROM roadmap_spin_redemptions AS redemption
        WHERE redemption.actor_id = p_actor_id AND redemption.request_id = p_request_id)
      AND JSON_UNQUOTE(JSON_EXTRACT(request_params, '$[0]')) = p_web_user_id
      AND JSON_UNQUOTE(JSON_EXTRACT(request_params, '$[1]')) = p_tier
      AND CAST(JSON_UNQUOTE(JSON_EXTRACT(request_params, '$[2]')) AS UNSIGNED) >= p_spins
    FOR UPDATE;
  IF v_matches <> 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ROADMAP_ROLL_NOT_OPEN';
  END IF;

  SELECT COUNT(*) INTO v_matches FROM linked_accounts
    WHERE web_user_id = p_web_user_id AND minecraft_uuid <> '' AND minecraft_name <> ''
    FOR UPDATE;
  IF v_matches <> 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ACCOUNT_NOT_LINKED';
  END IF;

  UPDATE roadmap_spin_balances SET available = available - p_spins
    WHERE web_user_id = p_web_user_id AND tier = p_tier AND available >= p_spins;
  IF ROW_COUNT() <> 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ROADMAP_INSUFFICIENT_SPINS';
  END IF;
  INSERT INTO roadmap_spin_redemptions (actor_id, request_id, web_user_id, tier, spins)
    VALUES (p_actor_id, p_request_id, p_web_user_id, p_tier, p_spins);

  SELECT available AS remaining FROM roadmap_spin_balances
    WHERE web_user_id = p_web_user_id AND tier = p_tier;
END$$

DELIMITER ;
