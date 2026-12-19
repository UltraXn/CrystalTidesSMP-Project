import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import type { RowDataPacket, ResultSetHeader, PoolConnection } from 'mysql2/promise';

export interface LinkedAccountRow extends RowDataPacket {
  gacha_balance: number | string | null;
  unlocked_tiers: string | null;
  minecraft_name: string | null;
  minecraft_uuid: string | null;
}

export async function syncSupabaseBalance(userId: string, balance: number): Promise<void> {
  try {
    const { error } = await supabase
      .from('profiles')
      .update({ gacha_balance: balance })
      .eq('id', userId);
    if (error) throw error;
  } catch (error) {
    // MySQL has committed. A failed mirror must never cause a second debit.
    console.error('[GachaBalance] Profile sync failed', error);
  }
}

/** Writes `balance` to the Supabase ledger and fails if it does not land. */
export async function setSupabaseBalance(userId: string, balance: number): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ gacha_balance: balance })
    .eq('id', userId);
  if (error) throw error;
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

export async function getGachaBalance(userId: string): Promise<number> {
  const [rows] = await pool.execute<LinkedAccountRow[]>(
    'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ? LIMIT 1',
    [userId],
  );
  if (rows.length) return Number(rows[0].gacha_balance ?? 0);
  return (await getSupabaseRawBalance(userId)).numeric;
}

// Only a confirmed absent link permits using the profile balance.
export async function changeBalance(
  userId: string,
  delta: number,
  enqueue?: (conn: PoolConnection) => Promise<void>,
): Promise<number> {
  const conn = await pool.getConnection();
  let linked = false;
  let profileChanged = false;
  let balance = 0;
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<LinkedAccountRow[]>(
      'SELECT gacha_balance FROM linked_accounts WHERE web_user_id = ? FOR UPDATE',
      [userId],
    );
    if (rows.length > 1) throw new Error('AMBIGUOUS_ACCOUNT');
    linked = rows.length === 1;
    if (linked) {
      balance = Number(rows[0].gacha_balance ?? 0) + delta;
      if (balance < 0) throw new Error('INSUFFICIENT_BALANCE');
      if (delta) {
        const [result] = await conn.execute<ResultSetHeader>(
          'UPDATE linked_accounts SET gacha_balance = ? WHERE web_user_id = ?',
          [balance, userId],
        );
        if (result.affectedRows !== 1) throw new Error('BALANCE_WRITE_FAILED');
      }
    }
    if (enqueue) await enqueue(conn);
    if (!linked) {
      balance = delta
        ? await changeProfileBalance(userId, delta)
        : (await getSupabaseRawBalance(userId)).numeric;
      profileChanged = delta !== 0;
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback().catch(() => {});
    if (profileChanged) {
      await changeProfileBalance(userId, -delta).catch((err) =>
        console.error('[GachaBalance] Profile compensation failed', err),
      );
    }
    throw error;
  } finally {
    conn.release();
  }
  if (linked && delta) await syncSupabaseBalance(userId, balance);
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
