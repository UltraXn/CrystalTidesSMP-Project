import type { PoolConnection } from 'mysql2/promise';
import pool from '../config/database.js';

export const MYSQL_DEADLOCK = 1213;
export const MYSQL_DUPLICATE_KEY = 1062;
const ATTEMPTS = 3;

/**
 * Runs `run` in a REPEATABLE READ transaction, whatever the server default is: only
 * that level locks the absence of a row, which is how a missing link is held still.
 * Replays all of it on the errors in `retryOn`, by default being chosen as deadlock
 * victim, so anything `run` does outside MySQL must be safe to repeat.
 */
export async function withTransaction<T>(
  run: (conn: PoolConnection) => Promise<T>,
  retryOn: readonly number[] = [MYSQL_DEADLOCK],
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    const conn = await pool.getConnection();
    try {
      await conn.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await conn.beginTransaction();
      const result = await run(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback().catch(() => {});
      const { errno = 0 } = error as { errno?: number };
      if (!retryOn.includes(errno) || attempt >= ATTEMPTS) throw error;
    } finally {
      conn.release();
    }
  }
}
