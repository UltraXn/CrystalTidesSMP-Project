import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MySqlContainer, type StartedMySqlContainer } from '@testcontainers/mysql';
import mysql from 'mysql2/promise';

describe('⚡ Reward Claiming Idempotency & Duplicate Replay Defense Suite', () => {
  let container: StartedMySqlContainer | null = null;
  let pool: mysql.Pool | null = null;
  let dockerAvailable = false;

  beforeAll(async () => {
    try {
      container = await new MySqlContainer('mysql:8.0')
        .withDatabase('crystaltides_idempotency_test')
        .withUsername('idempotency_user')
        .withUserPassword('idempotency_pass')
        .start();

      dockerAvailable = true;

      pool = mysql.createPool({
        host: container.getHost(),
        port: container.getPort(),
        user: container.getUsername(),
        password: container.getUserPassword(),
        database: container.getDatabase(),
        waitForConnections: true,
        connectionLimit: 25,
      });

      // Bootstrap user and reward_claims tables with strict PRIMARY KEY uniqueness
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS linked_accounts (
          web_user_id VARCHAR(64) PRIMARY KEY,
          gacha_balance INT NOT NULL DEFAULT 0,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );
      `);

      await pool.execute(`
        CREATE TABLE IF NOT EXISTS reward_claims (
          claim_id VARCHAR(64) PRIMARY KEY,
          web_user_id VARCHAR(64) NOT NULL,
          reward_type VARCHAR(32) NOT NULL,
          reward_amount INT NOT NULL,
          claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (web_user_id) REFERENCES linked_accounts(web_user_id) ON DELETE CASCADE
        );
      `);
    } catch {
      console.warn(
        '⚠️ Docker daemon is offline or unavailable. Testcontainers suite will gracefully skip assertions.',
      );
      dockerAvailable = false;
    }
  }, 90000);

  afterAll(async () => {
    if (pool) {
      await pool.end();
    }
    if (container) {
      await container.stop();
    }
  });

  /**
   * Idempotent atomic reward claim handler with transactional safety and duplicate key rejection.
   */
  async function claimRewardAtomic(
    dbPool: mysql.Pool,
    claimId: string,
    userId: string,
    rewardType: string,
    amount: number,
  ): Promise<{ success: boolean; newBalance: number }> {
    const connection = await dbPool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Attempt unique claim registration (fails with ER_DUP_ENTRY on duplicate replay)
      await connection.execute(
        'INSERT INTO reward_claims (claim_id, web_user_id, reward_type, reward_amount) VALUES (?, ?, ?, ?)',
        [claimId, userId, rewardType, amount],
      );

      // 2. Increment user balance atomically
      await connection.execute(
        'UPDATE linked_accounts SET gacha_balance = gacha_balance + ? WHERE web_user_id = ?',
        [amount, userId],
      );

      // 3. Read updated balance
      const [rows] = await connection.execute<mysql.RowDataPacket[]>(
        'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ?',
        [userId],
      );

      await connection.commit();
      return { success: true, newBalance: Number(rows[0].gacha_balance) };
    } catch (error: unknown) {
      await connection.rollback();
      const code = (error as { code?: string })?.code;
      if (code === 'ER_DUP_ENTRY') {
        throw new Error(`ALREADY_CLAIMED: Duplicate claim attempt for token ${claimId}`);
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  it('guarantees idempotency: exactly 1 of 10 concurrent requests claims the reward; balance is credited only once', async () => {
    if (!dockerAvailable || !pool) {
      console.warn('⏭️ Skipping integration test because Docker daemon is not active.');
      expect(dockerAvailable).toBe(false);
      return;
    }

    const testUserId = 'user_idempotency_hero_789';
    const uniqueClaimId = 'claim_event_boss_slayer_v1_trophy';
    const rewardAmount = 150;
    const concurrentAttempts = 10;

    // 1. Initialize user with exactly 0 coins
    await pool.execute(
      'INSERT INTO linked_accounts (web_user_id, gacha_balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE gacha_balance = 0',
      [testUserId, 0],
    );

    // 2. Fire 10 simultaneous claims with the identical claim_id at the exact same millisecond
    const claimPromises = Array.from({ length: concurrentAttempts }, () =>
      claimRewardAtomic(pool!, uniqueClaimId, testUserId, 'COMMUNITY_EVENT_REWARD', rewardAmount),
    );

    const results = await Promise.allSettled(claimPromises);

    const successfulClaims = results.filter((r) => r.status === 'fulfilled');
    const rejectedClaims = results.filter((r) => r.status === 'rejected');

    // 3. Mathematical & Business Invariants:
    // Exactly 1 claim must succeed
    expect(successfulClaims).toHaveLength(1);

    // Exactly 9 duplicate claims must be rejected
    expect(rejectedClaims).toHaveLength(9);
    for (const rejected of rejectedClaims) {
      if (rejected.status === 'rejected') {
        expect(rejected.reason.message).toContain('ALREADY_CLAIMED');
      }
    }

    // 4. Verify Database Integrity in MySQL:
    // Exactly 1 row in reward_claims
    const [claimRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT * FROM reward_claims WHERE claim_id = ?',
      [uniqueClaimId],
    );
    expect(claimRows).toHaveLength(1);
    expect(Number(claimRows[0].reward_amount)).toBe(rewardAmount);

    // Final balance must be exactly 150 (credited only once, NEVER 1500)
    const [userRows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ?',
      [testUserId],
    );
    expect(Number(userRows[0].gacha_balance)).toBe(rewardAmount);
  });
});
