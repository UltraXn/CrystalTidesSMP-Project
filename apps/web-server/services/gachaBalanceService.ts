import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { withTransaction } from '../utils/mysqlTransaction.js';
import { payProfileClaims } from './roadmapReceiptService.js';

export interface LinkedAccountRow extends RowDataPacket {
  gacha_balance: number | string | null;
  unlocked_tiers: string | null;
  minecraft_name: string | null;
  minecraft_uuid: string | null;
  web_user_id: string | null;
  discord_id: string | null;
  discord_tag: string | null;
}

/** Coins that a change of link left to move (web_balance_handoffs). */
interface BalanceHandoffRow extends RowDataPacket {
  balance: number | string;
  include_profile: number;
}

/**
 * Locks the user's row, or its absence. A search that had to wait for a change of
 * account can come back empty because the row it was waiting for moved to another
 * account, so only a second search, which has nothing to wait for, proves it.
 */
export async function lockAccount(
  conn: PoolConnection,
  userId: string,
): Promise<LinkedAccountRow | undefined> {
  const search = async () => {
    const [rows] = await conn.query<LinkedAccountRow[]>(
      'SELECT * FROM linked_accounts WHERE web_user_id = ? FOR UPDATE',
      [userId],
    );
    if (rows.length > 1) throw new Error('AMBIGUOUS_ACCOUNT');
    return rows[0];
  };
  const found = await search();
  if (found) return found;
  return search();
}

/**
 * Always after the linked_accounts row: CrystalCore locks in that order too. Its
 * absence is locked as well, so nobody hands off coins while they are being used.
 */
async function lockHandoff(
  conn: PoolConnection,
  userId: string,
): Promise<BalanceHandoffRow | undefined> {
  const [rows] = await conn.execute<BalanceHandoffRow[]>(
    'SELECT balance, include_profile FROM web_balance_handoffs WHERE web_user_id = ? FOR UPDATE',
    [userId],
  );
  return rows[0];
}

/**
 * Leaves the coins of a web user who loses their row for settleBalance to store in
 * their profile. The caller empties the row in the same transaction.
 */
export async function handOffBalance(
  conn: PoolConnection,
  userId: string,
  balance: number,
): Promise<void> {
  await conn.execute(
    'INSERT INTO web_balance_handoffs (web_user_id, balance, include_profile) VALUES (?, ?, FALSE) ON DUPLICATE KEY UPDATE balance = balance + ?',
    [userId, balance, balance],
  );
}

/**
 * First row of a web user, just written by the caller: takes the coins still handed
 * off and leaves those of the profile for settleBalance, which can reach PostgreSQL.
 */
export async function collectBalance(conn: PoolConnection, userId: string): Promise<void> {
  // Without a previous handoff all their coins are in the profile.
  await conn.execute(
    'INSERT INTO web_balance_handoffs (web_user_id, balance, include_profile) VALUES (?, 0, TRUE) ON DUPLICATE KEY UPDATE balance = balance',
    [userId],
  );
  await conn.execute(
    'UPDATE linked_accounts SET gacha_balance = COALESCE(gacha_balance, 0) + (SELECT balance FROM web_balance_handoffs WHERE web_user_id = ?) WHERE web_user_id = ?',
    [userId, userId],
  );
  await conn.execute('UPDATE web_balance_handoffs SET balance = 0 WHERE web_user_id = ?', [userId]);
  await conn.execute(
    'DELETE FROM web_balance_handoffs WHERE web_user_id = ? AND NOT include_profile',
    [userId],
  );
}

/** Everything the profile holds; NULL or no profile at all means no coins. */
async function readWholeProfile(conn: PoolConnection, userId: string): Promise<number> {
  await payProfileClaims(conn, userId);
  const { data, error } = await supabase
    .from('profiles')
    .select('gacha_balance')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return Number(data?.gacha_balance ?? 0);
}

/**
 * One MySQL transaction towards settling a handoff; false if another one is needed.
 * Each commit leaves the coins counted exactly once, so any step can be repeated.
 */
async function advanceHandoff(conn: PoolConnection, userId: string): Promise<boolean> {
  const account = await lockAccount(conn, userId);
  const handoff = await lockHandoff(conn, userId);
  if (!handoff) return true;

  const fromProfile = handoff.include_profile ? await readWholeProfile(conn, userId) : 0;
  const balance = Number(handoff.balance) + fromProfile;
  if (account) {
    await conn.execute(
      'UPDATE linked_accounts SET gacha_balance = COALESCE(gacha_balance, 0) + ? WHERE web_user_id = ?',
      [balance, userId],
    );
  } else if (handoff.include_profile) {
    // Adding to the profile could not be repeated: commit the total before writing it there.
    await conn.execute(
      'UPDATE web_balance_handoffs SET balance = ?, include_profile = FALSE WHERE web_user_id = ?',
      [balance, userId],
    );
    return false;
  } else {
    await setSupabaseBalance(userId, balance);
  }
  await conn.execute('DELETE FROM web_balance_handoffs WHERE web_user_id = ?', [userId]);
  return true;
}

async function settleHandoff(userId: string): Promise<void> {
  while (!(await withTransaction((conn) => advanceHandoff(conn, userId))));
}

/** Moves the coins that a change of link left pending, if any. True if there were some. */
export async function settleBalance(userId: string): Promise<boolean> {
  const [rows] = await pool.execute<BalanceHandoffRow[]>(
    'SELECT balance, include_profile FROM web_balance_handoffs WHERE web_user_id = ?',
    [userId],
  );
  if (!rows[0]) return false;
  await settleHandoff(userId);
  return true;
}

/**
 * Runs `run` in a transaction that holds the user's linked_accounts row, or its
 * absence, with nothing left to settle: no link can change until it commits.
 */
export async function withLockedAccount<T>(
  userId: string,
  run: (conn: PoolConnection, account: LinkedAccountRow | undefined) => Promise<T>,
): Promise<T> {
  for (;;) {
    const outcome = await withTransaction(async (conn) => {
      const account = await lockAccount(conn, userId);
      if (await lockHandoff(conn, userId)) return null;
      return { value: await run(conn, account) };
    });
    if (outcome) return outcome.value;
    await settleHandoff(userId);
  }
}

/**
 * Copies the MySQL balance to the profile while holding the row, so a slow copy
 * can never overwrite what an unlink or a later credit writes there.
 */
export async function syncSupabaseBalance(userId: string): Promise<void> {
  try {
    await withLockedAccount(userId, async (_conn, account) => {
      if (account) await setSupabaseBalance(userId, Number(account.gacha_balance ?? 0));
    });
  } catch (error) {
    // MySQL has committed. A failed mirror must never cause a second debit.
    console.error('[GachaBalance] Profile sync failed', error);
  }
}

/** Writes `balance` to the Supabase ledger and fails if it does not land. */
async function setSupabaseBalance(userId: string, balance: number): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ gacha_balance: balance })
    .eq('id', userId)
    .select('id');
  if (error) throw error;
  if (data?.length !== 1) throw new Error('PROFILE_NOT_FOUND');
}

async function getSupabaseRawBalance(
  userId: string,
): Promise<{ raw: number | string | null; numeric: number }> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('gacha_balance')
    .eq('id', userId)
    .single();

  if (error || !profile) throw new Error('BALANCE_READ_FAILED');
  const raw = (profile?.gacha_balance as number | string | null | undefined) ?? null;
  return { raw, numeric: Number(raw ?? 0) };
}

const readLinkedBalance = async (userId: string): Promise<LinkedAccountRow | undefined> => {
  const [rows] = await pool.execute<LinkedAccountRow[]>(
    'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ? LIMIT 1',
    [userId],
  );
  return rows[0];
};

export async function getGachaBalance(userId: string): Promise<number> {
  // The row first: if the player unlinks in between, its coins show up as a handoff.
  let account = await readLinkedBalance(userId);
  if (await settleBalance(userId)) account = await readLinkedBalance(userId);
  if (account) return Number(account.gacha_balance ?? 0);
  return (await getSupabaseRawBalance(userId)).numeric;
}

async function changeLinkedBalance(
  conn: PoolConnection,
  userId: string,
  account: LinkedAccountRow,
  delta: number,
): Promise<number> {
  const balance = Number(account.gacha_balance ?? 0) + delta;
  if (balance < 0) throw new Error('INSUFFICIENT_BALANCE');
  if (delta) {
    await conn.execute('UPDATE linked_accounts SET gacha_balance = ? WHERE web_user_id = ?', [
      balance,
      userId,
    ]);
  }
  return balance;
}

// Only a confirmed absent link permits using the profile balance.
export async function changeBalance(
  userId: string,
  delta: number,
  enqueue?: (conn: PoolConnection) => Promise<void>,
): Promise<number> {
  let linked = false;
  let profileChanged = false;
  let balance: number;
  try {
    balance = await withLockedAccount(userId, async (conn, account) => {
      linked = account !== undefined;
      const linkedBalance = account && (await changeLinkedBalance(conn, userId, account, delta));
      if (enqueue) await enqueue(conn);
      if (linkedBalance !== undefined) return linkedBalance;
      if (!delta) return (await getSupabaseRawBalance(userId)).numeric;
      const profileBalance = await changeProfileBalance(userId, delta);
      profileChanged = true;
      return profileBalance;
    });
  } catch (error) {
    if (profileChanged) {
      await changeProfileBalance(userId, -delta).catch((err) =>
        console.error('[GachaBalance] Profile compensation failed', err),
      );
    }
    throw error;
  }
  if (linked && delta) await syncSupabaseBalance(userId);
  return balance;
}

export async function deductGachaBalance(userId: string, amount: number): Promise<number> {
  return amount > 0 ? changeBalance(userId, -amount) : getGachaBalance(userId);
}

export async function refundGachaBalance(userId: string, amount: number): Promise<void> {
  if (amount > 0) await changeBalance(userId, amount);
}

async function changeProfileBalance(userId: string, delta: number): Promise<number> {
  const maxRetries = 3;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const { raw, numeric: currentBalance } = await getSupabaseRawBalance(userId);
    const newBalance = currentBalance + delta;
    if (newBalance < 0) throw new Error('INSUFFICIENT_BALANCE');
    let query = supabase.from('profiles').update({ gacha_balance: newBalance }).eq('id', userId);
    query = raw === null ? query.is('gacha_balance', null) : query.eq('gacha_balance', raw);
    const { data, error } = await query.select('gacha_balance').maybeSingle();
    if (!error && data) return Number(data.gacha_balance);
  }
  if (delta < 0) throw new Error('BALANCE_DEDUCTION_FAILED');
  console.error('[GachaBalance] Failed to credit balance after retries:', {
    userId,
    amount: delta,
  });
  throw new Error('BALANCE_CREDIT_FAILED');
}

export const parseUnlockedTiersValue = (raw: string | null | undefined): string[] => {
  if (!raw) return [];
  return raw
    .replace(/[[\]"]/g, '')
    .split(',')
    .map((tier) => tier.trim().toLowerCase())
    .filter(Boolean);
};

export async function getUnlockedTiers(userId: string): Promise<string[]> {
  try {
    const [rows] = await pool.execute<LinkedAccountRow[]>(
      'SELECT unlocked_tiers FROM linked_accounts WHERE web_user_id = ? LIMIT 1',
      [userId],
    );

    if (rows.length === 0) return [];
    return parseUnlockedTiersValue(rows[0].unlocked_tiers);
  } catch (error) {
    console.error('[GachaBalance] Failed to read unlocked tiers:', error);
    return [];
  }
}

export async function consumeUnlockedTier(userId: string, tierKey: string): Promise<boolean> {
  const normalized = tierKey.trim().toLowerCase();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute<LinkedAccountRow[]>(
      'SELECT unlocked_tiers FROM linked_accounts WHERE web_user_id = ? FOR UPDATE',
      [userId],
    );

    if (rows.length === 0) {
      await conn.rollback();
      return false;
    }

    const tiers = parseUnlockedTiersValue(rows[0].unlocked_tiers);
    if (!tiers.includes(normalized)) {
      await conn.rollback();
      return false;
    }

    const updated = tiers.filter((tier) => tier !== normalized);
    await conn.execute('UPDATE linked_accounts SET unlocked_tiers = ? WHERE web_user_id = ?', [
      JSON.stringify(updated),
      userId,
    ]);
    await conn.commit();
    return true;
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error('[GachaBalance] Failed to consume unlocked tier:', error);
    return false;
  } finally {
    conn.release();
  }
}

export async function restoreUnlockedTier(userId: string, tierKey: string): Promise<void> {
  const normalized = tierKey.trim().toLowerCase();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute<LinkedAccountRow[]>(
      'SELECT unlocked_tiers FROM linked_accounts WHERE web_user_id = ? FOR UPDATE',
      [userId],
    );
    if (rows.length === 0) {
      await conn.rollback();
      return;
    }

    const tiers = parseUnlockedTiersValue(rows[0].unlocked_tiers);
    if (!tiers.includes(normalized)) {
      tiers.push(normalized);
      await conn.execute('UPDATE linked_accounts SET unlocked_tiers = ? WHERE web_user_id = ?', [
        JSON.stringify(tiers),
        userId,
      ]);
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error('[GachaBalance] Failed to restore unlocked tier:', error);
  } finally {
    conn.release();
  }
}

export async function getLinkedMinecraftNick(userId: string): Promise<string | null> {
  try {
    const [rows] = await pool.execute<LinkedAccountRow[]>(
      'SELECT minecraft_name FROM linked_accounts WHERE web_user_id = ? LIMIT 1',
      [userId],
    );
    if (rows.length > 0 && rows[0].minecraft_name) {
      return rows[0].minecraft_name;
    }
  } catch (error) {
    console.error('[GachaBalance] MySQL nick lookup failed:', error);
  }

  return getProfileMinecraftNick(userId);
}

export async function getProfileMinecraftNick(userId: string): Promise<string | null> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('minecraft_nick')
    .eq('id', userId)
    .single();

  return profile?.minecraft_nick ?? null;
}
