import { randomUUID } from 'node:crypto';
import type mysql from 'mysql2/promise';
import type { PgRole, RoadmapPostgres } from './roadmapDatabases.js';

export interface Reward {
  type: 'killucoins' | 'gacha_spin' | 'achievement';
  coins?: number;
  tier?: string;
  spins?: number;
}

export interface Claim {
  delivery_id: string;
  user_id: string;
  claim_number: number;
  claim_day: number;
  reward_type: string;
  coins: number;
  spin_tier: string | null;
  spin_count: number;
  prestige_level: number;
  streak_shields: number;
  used_shield: boolean;
  unlocked_achievements: string[];
  status: 'pending' | 'completed';
  destination: string | null;
  balance_after: number | null;
  attempts: number;
  last_error: string | null;
  created?: boolean;
}

export interface Delivery extends mysql.RowDataPacket {
  destination: string;
  balance_after: number | null;
  replayed: number;
}

export interface Streak {
  current_streak: number;
  streak_shields: number;
  prestige_level: number;
  total_claims: number;
}

export async function createPgUser(pg: RoadmapPostgres, balance: number | null = null) {
  const id = randomUUID();
  await pg.run(
    `INSERT INTO auth.users VALUES ('${id}');
     INSERT INTO public.profiles VALUES ('${id}', ${balance ?? 'NULL'})`,
    'postgres',
  );
  return id;
}

export const openSql = (
  user: string,
  claimNumber: number,
  day: number,
  { type, coins = 0, tier, spins = 0 }: Reward,
  usedShield = false,
) => `SELECT public.open_roadmap_claim(
  p_user_id => '${user}', p_claim_number => ${claimNumber}, p_day => ${day},
  p_used_shield => ${usedShield}, p_reward_type => '${type}', p_coins => ${coins},
  p_spin_tier => ${tier ? `'${tier}'` : 'NULL'}, p_spin_count => ${spins})`;

export const completeSql = (claim: Claim, destination: string, balance?: number | null) =>
  `SELECT public.complete_roadmap_claim(
    p_user_id => '${claim.user_id}', p_delivery_id => '${claim.delivery_id}',
    p_destination => '${destination}', p_balance_after => ${balance ?? 'NULL'})`;

export const readClaim = (pg: RoadmapPostgres, id: string) =>
  pg.json<Claim>(
    `SELECT to_jsonb(c) FROM public.roadmap_reward_claims c WHERE delivery_id = '${id}'`,
  );

export const readStreak = (pg: RoadmapPostgres, user: string) =>
  pg.json<Streak>(`SELECT to_jsonb(s) FROM public.user_daily_streaks s WHERE user_id = '${user}'`);

export const readProfileBalance = async (pg: RoadmapPostgres, user: string, role?: PgRole) =>
  Number(await pg.run(`SELECT gacha_balance FROM public.profiles WHERE id = '${user}'`, role));

export async function inTransaction<T>(
  pool: mysql.Pool,
  run: (conn: mysql.PoolConnection) => Promise<T>,
): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await conn.beginTransaction();
    const result = await run(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export type DeliveryInput = Pick<
  Claim,
  'delivery_id' | 'user_id' | 'coins' | 'spin_tier' | 'spin_count'
>;

export async function deliver(
  conn: mysql.Pool | mysql.PoolConnection,
  claim: DeliveryInput,
): Promise<Delivery> {
  const [sets] = await conn.query<[Delivery[], mysql.ResultSetHeader]>(
    'CALL deliver_roadmap_claim(?, ?, ?, ?, ?)',
    [claim.delivery_id, claim.user_id, claim.coins, claim.spin_tier, claim.spin_count],
  );
  return sets[0][0];
}

export const coinDelivery = (user: string, coins: number): DeliveryInput => ({
  delivery_id: randomUUID(),
  user_id: user,
  coins,
  spin_tier: null,
  spin_count: 0,
});

export const spinDelivery = (user: string, tier: string, spins = 1): DeliveryInput => ({
  delivery_id: randomUUID(),
  user_id: user,
  coins: 0,
  spin_tier: tier,
  spin_count: spins,
});

export async function linkAccount(db: mysql.Pool, user: string, balance: number | null = 0) {
  const uuid = randomUUID();
  await db.query(
    'INSERT INTO linked_accounts (minecraft_uuid, minecraft_name, web_user_id, gacha_balance) VALUES (?, ?, ?, ?)',
    [uuid, `P${uuid.slice(0, 8)}`, user, balance],
  );
  return uuid;
}

export async function readLinkedBalance(db: mysql.Pool, user: string) {
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ?',
    [user],
  );
  return rows.length ? Number(rows[0].gacha_balance) : null;
}

export async function readSpins(db: mysql.Pool, user: string): Promise<Record<string, number>> {
  const [rows] = await db.query<mysql.RowDataPacket[]>(
    'SELECT tier, available FROM roadmap_spin_balances WHERE web_user_id = ? ORDER BY tier',
    [user],
  );
  return Object.fromEntries(rows.map((row) => [String(row.tier), Number(row.available)]));
}
