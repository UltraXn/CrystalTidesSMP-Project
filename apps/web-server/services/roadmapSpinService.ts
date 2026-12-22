import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import pool from '../config/database.js';
import { SPIN_TIERS } from './roadmapCalendar.js';

interface SpinBalanceRow extends RowDataPacket {
  tier: string;
  available: number;
}

interface RedemptionRow extends RowDataPacket {
  remaining: number;
}

/** Spins the user can still use, with a zero for each tier they have none of. */
export async function fetchSpins(userId: string): Promise<Record<string, number>> {
  const [rows] = await pool.execute<SpinBalanceRow[]>(
    'SELECT tier, available FROM roadmap_spin_balances WHERE web_user_id = ?',
    [userId],
  );
  const available = new Map(rows.map((row) => [row.tier, Number(row.available)]));
  return Object.fromEntries(SPIN_TIERS.map((tier) => [tier, available.get(tier) ?? 0]));
}

/**
 * Pays up to `wanted` rolls with the user's spins, inside the roll transaction and
 * after its receipt is open. Returns how many were paid.
 */
export async function spendSpins(
  conn: PoolConnection,
  [actorId, requestId]: readonly [string, string],
  userId: string,
  tier: string,
  wanted: number,
): Promise<number> {
  // Admins can roll for others, but nobody spends spins that are not theirs.
  if (actorId !== userId || wanted <= 0) return 0;
  const [rows] = await conn.execute<SpinBalanceRow[]>(
    'SELECT available FROM roadmap_spin_balances WHERE web_user_id = ? AND tier = ? FOR UPDATE',
    [userId, tier],
  );
  const spins = Math.min(Number(rows[0]?.available ?? 0), wanted);
  if (spins > 0) {
    await conn.query<[RedemptionRow[], ResultSetHeader]>(
      'CALL redeem_roadmap_spins(?, ?, ?, ?, ?)',
      [actorId, requestId, userId, tier, spins],
    );
  }
  return spins;
}
