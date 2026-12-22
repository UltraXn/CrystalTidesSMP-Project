import type { PoolConnection } from 'mysql2/promise';
import pool from '../config/database.js';

const MYSQL_DEADLOCK_ERRNO = 1213;
const ATTEMPTS = 3;

const isDeadlock = (error: unknown): boolean =>
  (error as { errno?: number } | null)?.errno === MYSQL_DEADLOCK_ERRNO;

/**
 * Runs `run` in a MySQL transaction and replays all of it when MySQL aborts it as
 * a deadlock victim, so anything `run` does outside MySQL must be safe to repeat.
 */
export async function withTransaction<T>(run: (conn: PoolConnection) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await run(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback().catch(() => {});
      if (!isDeadlock(error) || attempt >= ATTEMPTS) throw error;
    } finally {
      conn.release();
    }
  }
}
