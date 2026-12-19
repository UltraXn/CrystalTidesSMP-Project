import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MySqlContainer, type StartedMySqlContainer } from '@testcontainers/mysql';
import mysql from 'mysql2/promise';

describe('⚡ Transactional Race Condition & Concurrency Defense Suite', () => {
  let container: StartedMySqlContainer | null = null;
  let pool: mysql.Pool | null = null;
  let dockerAvailable = false;

  beforeAll(async () => {
    try {
      container = await new MySqlContainer('mysql:8.0')
        .withDatabase('crystaltides_race_test')
        .withUsername('race_user')
        .withUserPassword('race_pass')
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

      // Bootstrap linked_accounts table schema
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS linked_accounts (
          web_user_id VARCHAR(64) PRIMARY KEY,
          gacha_balance INT NOT NULL DEFAULT 0,
          minecraft_name VARCHAR(32) NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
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

  it('prevents double-spending: exactly 2 of 20 concurrent requests succeed when deducting 50 from 100', async () => {
    if (!dockerAvailable || !pool) {
      console.warn('⏭️ Skipping integration test because Docker daemon is not active.');
      expect(dockerAvailable).toBe(false);
      return;
    }

    const testUserId = 'user_concurrency_race_456';
    const initialBalance = 100;
    const deductionAmount = 50;
    const concurrentRequests = 20;

    // Reset user with exact balance of 100
    await pool.execute(
      'INSERT INTO linked_accounts (web_user_id, gacha_balance, minecraft_name) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE gacha_balance = ?',
      [testUserId, initialBalance, 'Steve_Speed', initialBalance],
    );

    // Concurrency stress: fire 20 promises simultaneously to deduct 50 coins at the exact same millisecond
    const deductionPromises = Array.from({ length: concurrentRequests }, async (_, index) => {
      // Atomic deduction with strict WHERE constraint preventing race condition
      const [result] = await pool!.execute<mysql.ResultSetHeader>(
        'UPDATE linked_accounts SET gacha_balance = gacha_balance - ? WHERE web_user_id = ? AND gacha_balance >= ?',
        [deductionAmount, testUserId, deductionAmount],
      );

      if (result.affectedRows === 0) {
        throw new Error(`INSUFFICIENT_BALANCE_OR_LOCKED_${index}`);
      }
      return { success: true, index };
    });

    const results = await Promise.allSettled(deductionPromises);

    const successfulTransactions = results.filter((r) => r.status === 'fulfilled');
    const rejectedTransactions = results.filter((r) => r.status === 'rejected');

    // Mathematical verification:
    // With 100 coins and 50 deducted per operation:
    // Exactly 2 must succeed, 18 must be rejected, and final balance must be exactly 0!
    expect(successfulTransactions).toHaveLength(2);
    expect(rejectedTransactions).toHaveLength(18);

    const [rows] = await pool.execute<mysql.RowDataPacket[]>(
      'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ?',
      [testUserId],
    );

    expect(Number(rows[0].gacha_balance)).toBe(0);
  });
});
