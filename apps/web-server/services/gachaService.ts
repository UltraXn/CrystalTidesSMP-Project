import crypto from 'node:crypto';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import * as commandService from './commandService.js';
import {
  GACHA_TIERS_MAP,
  TIER_COOLDOWNS,
  TIER_PREFIXES,
  EVENT_ONLY_TIERS,
  selectWeightedReward,
  parseItemGiveValue,
  validateGachaTierWeights,
  type GachaRewardConfig,
} from '@crystaltides/shared';
import {
  getGachaBalance,
  getUnlockedTiers,
  parseUnlockedTiersValue,
  syncSupabaseBalance,
  withLockedAccount,
  type LinkedAccountRow,
} from './gachaBalanceService.js';
import { fetchSpins, spendSpins } from './roadmapSpinService.js';

validateGachaTierWeights();

const CONSTANTS = {
  DEFAULT_COOLDOWN_HOURS: 24,
  DEFAULT_PREFIX: 'b_',
  TRY_AGAIN_NAME: 'TRY AGAIN',
  TABLE_GACHA_HISTORY: 'gacha_history',
  TABLE_FREE_ROLL_CLAIMS: 'gacha_free_roll_claims',
  COL_USER_ID: 'user_id',
  COL_REWARD_ID: 'reward_id',
  COL_CREATED_AT: 'created_at',
} as const;

const GACHA_ERRORS = {
  INVALID_TIER: 'INVALID_TIER',
  TIER_LOCKED: 'TIER_LOCKED',
  ACCOUNT_NOT_LINKED: 'ACCOUNT_NOT_LINKED',
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  ROLL_IN_PROGRESS: 'ROLL_IN_PROGRESS',
  ROLL_LOCK_FAILED: 'ROLL_LOCK_FAILED',
} as const;

// Each roll in flight keeps one pooled connection for its lock while its
// transaction needs another: capped under half the pool (connectionLimit 10 in
// config/database.ts) so they never starve.
export const MAX_ROLLS_IN_FLIGHT = 4;
let rollsInFlight = 0;

/**
 * Runs `fn` while holding a MySQL named lock for `userId`, so one user's rolls
 * never overlap: the receipt lookup, the free-roll claim and the history row
 * that consumes it are otherwise separate steps, and parallel requests would
 * race for them. The lock lives in MySQL, so it also holds across instances.
 */
async function withRollLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  if (rollsInFlight >= MAX_ROLLS_IN_FLIGHT) throw new Error(GACHA_ERRORS.ROLL_IN_PROGRESS);

  rollsInFlight += 1;
  try {
    const conn = await pool.getConnection();
    let lockStillHeld = false;
    try {
      const lockName = `gacha_roll:${userId}`;
      // Timeout 0: a request that waited would sit on a pooled connection.
      const [rows] = await conn.query<RowDataPacket[]>('SELECT GET_LOCK(?, 0) AS acquired', [
        lockName,
      ]);
      // 1 = acquired, 0 = held by another roll, NULL = MySQL could not take the lock.
      const result: unknown = rows[0]?.acquired;
      const acquired = result == null ? null : Number(result);
      if (acquired === 0) throw new Error(GACHA_ERRORS.ROLL_IN_PROGRESS);
      if (acquired !== 1) throw new Error(GACHA_ERRORS.ROLL_LOCK_FAILED);

      try {
        return await fn();
      } finally {
        await conn.query('SELECT RELEASE_LOCK(?)', [lockName]).catch((releaseError: unknown) => {
          console.error('[Gacha] Failed to release roll lock:', releaseError);
          lockStillHeld = true;
        });
      }
    } finally {
      // The lock belongs to the MySQL session: a connection that still holds it
      // must die instead of going back to the pool, or the user stays locked out.
      if (lockStillHeld) conn.destroy();
      else conn.release();
    }
  } finally {
    rollsInFlight -= 1;
  }
}

interface GachaHistoryInsertRow {
  user_id: string;
  reward_id: string;
  reward_name: string;
  rarity: string;
  created_at: string;
}

interface RollExecutionPlan {
  allResults: GachaRewardConfig[];
  historyRows: GachaHistoryInsertRow[];
}

export type GachaTestResult = 'win' | 'loss' | 'random';

const sanitizeNick = (nick: string): string => nick.replace(/\W/g, '');

const isMissingClaimsTableError = (error: { code?: string; message?: string } | null): boolean =>
  Boolean(
    error &&
    (error.code === '42P01' ||
      error.code === 'PGRST205' ||
      error.message?.includes(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)),
  );

const checkCooldown = async (userId: string, tierId: string, hours: number): Promise<boolean> => {
  if (hours <= 0) return false;

  const cooldownPeriod = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const prefix = TIER_PREFIXES[tierId.toLowerCase()] ?? CONSTANTS.DEFAULT_PREFIX;

  const { data } = await supabase
    .from(CONSTANTS.TABLE_GACHA_HISTORY)
    .select(CONSTANTS.COL_CREATED_AT)
    .eq(CONSTANTS.COL_USER_ID, userId)
    .ilike(CONSTANTS.COL_REWARD_ID, `${prefix}%`)
    .gte(CONSTANTS.COL_CREATED_AT, cooldownPeriod)
    .limit(1);

  return !data || data.length === 0;
};

const isCooldownOver = (claimedAt: unknown, hours: number): boolean =>
  Date.now() - new Date(String(claimedAt)).getTime() >= hours * 60 * 60 * 1000;

const resolveHasFreeRoll = async (userId: string, tierKey: string): Promise<boolean> => {
  if (EVENT_ONLY_TIERS.has(tierKey)) return false;

  const cooldownHours = TIER_COOLDOWNS[tierKey] ?? CONSTANTS.DEFAULT_COOLDOWN_HOURS;
  if (cooldownHours <= 0) return false;

  const { data: claimRow, error: claimError } = await supabase
    .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
    .select('claimed_at')
    .eq(CONSTANTS.COL_USER_ID, userId)
    .eq('tier_id', tierKey)
    .maybeSingle();

  // The claim has its own clock: rolls paid with spins or coins do not postpone it.
  if (!claimError && claimRow?.claimed_at) {
    return isCooldownOver(claimRow.claimed_at, cooldownHours);
  }

  const prefix = TIER_PREFIXES[tierKey] ?? CONSTANTS.DEFAULT_PREFIX;
  const { data: hasEverRolled } = await supabase
    .from(CONSTANTS.TABLE_GACHA_HISTORY)
    .select('id')
    .eq(CONSTANTS.COL_USER_ID, userId)
    .ilike(CONSTANTS.COL_REWARD_ID, `${prefix}%`)
    .limit(1);

  const isFirstTime = !hasEverRolled || hasEverRolled.length === 0;
  if (isFirstTime) return true;

  return checkCooldown(userId, tierKey, cooldownHours);
};

interface FreeRollClaimHandle {
  claimed: boolean;
  rollback: () => Promise<void>;
}

const NOOP_CLAIM: FreeRollClaimHandle = { claimed: false, rollback: async () => {} };

const insertFreeRoll = async (userId: string, tierKey: string): Promise<FreeRollClaimHandle> => {
  const nowIso = new Date().toISOString();
  const { data: inserted, error } = await supabase
    .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
    .insert({ user_id: userId, tier_id: tierKey, claimed_at: nowIso })
    .select('claimed_at')
    .maybeSingle();

  if (isMissingClaimsTableError(error)) return { claimed: true, rollback: async () => {} };
  if (error || !inserted) return NOOP_CLAIM;
  return {
    claimed: true,
    rollback: async () => {
      await supabase
        .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
        .delete()
        .eq(CONSTANTS.COL_USER_ID, userId)
        .eq('tier_id', tierKey)
        .eq('claimed_at', nowIso);
    },
  };
};

const renewFreeRoll = async (
  userId: string,
  tierKey: string,
  previousClaimedAt: string,
): Promise<FreeRollClaimHandle> => {
  const nowIso = new Date().toISOString();
  const { data: updated, error } = await supabase
    .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
    .update({ claimed_at: nowIso })
    .eq(CONSTANTS.COL_USER_ID, userId)
    .eq('tier_id', tierKey)
    .eq('claimed_at', previousClaimedAt)
    .select('claimed_at')
    .maybeSingle();

  if (error || !updated) return NOOP_CLAIM;
  return {
    claimed: true,
    rollback: async () => {
      await supabase
        .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
        .update({ claimed_at: previousClaimedAt })
        .eq(CONSTANTS.COL_USER_ID, userId)
        .eq('tier_id', tierKey)
        .eq('claimed_at', nowIso);
    },
  };
};

const claimFreeRoll = async (userId: string, tierKey: string): Promise<FreeRollClaimHandle> => {
  if (EVENT_ONLY_TIERS.has(tierKey)) return NOOP_CLAIM;

  const cooldownHours = TIER_COOLDOWNS[tierKey] ?? CONSTANTS.DEFAULT_COOLDOWN_HOURS;
  if (cooldownHours <= 0) return NOOP_CLAIM;

  const { data: existingClaim, error } = await supabase
    .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
    .select('claimed_at')
    .eq(CONSTANTS.COL_USER_ID, userId)
    .eq('tier_id', tierKey)
    .maybeSingle();

  if (error) {
    if (!isMissingClaimsTableError(error)) return NOOP_CLAIM;
    return { claimed: await resolveHasFreeRoll(userId, tierKey), rollback: async () => {} };
  }
  if (existingClaim) {
    return isCooldownOver(existingClaim.claimed_at, cooldownHours)
      ? renewFreeRoll(userId, tierKey, String(existingClaim.claimed_at))
      : NOOP_CLAIM;
  }
  return (await resolveHasFreeRoll(userId, tierKey)) ? insertFreeRoll(userId, tierKey) : NOOP_CLAIM;
};

const resolveLossReward = (
  tier: (typeof GACHA_TIERS_MAP)[string],
  tierKey: string,
): GachaRewardConfig => {
  const fallbackPrefix = TIER_PREFIXES[tierKey] ?? CONSTANTS.DEFAULT_PREFIX;
  return (
    tier.rewards.find((r) => r.id.endsWith('_loss')) ?? {
      id: `${fallbackPrefix}loss`,
      name: CONSTANTS.TRY_AGAIN_NAME,
      rarity: 'common',
      type: 'xp',
      value: 0,
      chance: 0,
      color: '#666666',
    }
  );
};

const resolveWinReward = (tier: (typeof GACHA_TIERS_MAP)[string]): GachaRewardConfig => {
  const highRarity = tier.rewards.filter(
    (r) => r.rarity === 'legendary' || r.rarity === 'epic' || r.rarity === 'mythic',
  );
  const pool = highRarity.length > 0 ? highRarity : tier.rewards;
  return pool[crypto.randomInt(0, pool.length)];
};

const resolveAdminTestReward = (
  tier: (typeof GACHA_TIERS_MAP)[string],
  tierKey: string,
  testResult?: GachaTestResult,
): GachaRewardConfig | null => {
  if (!testResult || testResult === 'random') return null;
  return testResult === 'loss' ? resolveLossReward(tier, tierKey) : resolveWinReward(tier);
};

const generateSingleReward = (
  tier: (typeof GACHA_TIERS_MAP)[string],
  tierKey: string,
  isAdmin: boolean,
  testResult?: GachaTestResult,
): GachaRewardConfig => {
  if (isAdmin && testResult) {
    const adminReward = resolveAdminTestReward(tier, tierKey, testResult);
    if (adminReward) return adminReward;
  }
  return selectWeightedReward(tier.rewards);
};

const executeRolls = (
  tier: (typeof GACHA_TIERS_MAP)[string],
  tierKey: string,
  quantity: number,
  userId: string,
  isAdmin: boolean,
  testResult?: 'win' | 'loss' | 'random',
): RollExecutionPlan => {
  const allResults: GachaRewardConfig[] = [];
  const historyRows: GachaHistoryInsertRow[] = [];
  const now = new Date().toISOString();

  for (let i = 0; i < quantity; i++) {
    const selectedReward = generateSingleReward(tier, tierKey, isAdmin, testResult);
    allResults.push(selectedReward);

    if (selectedReward.name !== CONSTANTS.TRY_AGAIN_NAME) {
      historyRows.push({
        user_id: userId,
        reward_id: selectedReward.id,
        reward_name: selectedReward.name,
        rarity: selectedReward.rarity,
        created_at: now,
      });
    }
  }

  return { allResults, historyRows };
};

const recordHistory = async (rows: GachaHistoryInsertRow[]) => {
  if (!rows.length) return;
  try {
    const { error } = await supabase.from(CONSTANTS.TABLE_GACHA_HISTORY).insert(rows);
    if (error) throw error;
  } catch (error) {
    // Rewards are already queued. Do not refund or restore the claim.
    console.error('[Gacha] History write failed after commit', error);
  }
};

export const getGachaStatus = async (userId: string) => {
  const [balance, unlockedTiers, spins] = await Promise.all([
    getGachaBalance(userId),
    getUnlockedTiers(userId),
    fetchSpins(userId),
  ]);

  const tierStatus: Record<string, { hasFreeRoll: boolean; cooldownHours: number }> = {};

  await Promise.all(
    Object.keys(GACHA_TIERS_MAP).map(async (tierId) => {
      tierStatus[tierId] = {
        hasFreeRoll: await resolveHasFreeRoll(userId, tierId),
        cooldownHours: TIER_COOLDOWNS[tierId] ?? CONSTANTS.DEFAULT_COOLDOWN_HOURS,
      };
    }),
  );

  return { balance, unlockedTiers, tiers: tierStatus, spins };
};

type RollResult = GachaRewardConfig & {
  results: GachaRewardConfig[];
  newBalance: number;
  /** Rolls paid with streak spins. Receipts stored before they existed do not have it. */
  spinsUsed?: number;
};

interface RollReceiptRow extends RowDataPacket {
  request_params: string;
  response: string | null;
}

interface RollRequest {
  receiptKey: [actorId: string, requestId: string];
  requestParams: string;
  userId: string;
  tier: (typeof GACHA_TIERS_MAP)[string];
  tierKey: string;
  quantity: number;
  isAdmin: boolean;
  testResult?: GachaTestResult;
  /** Admin tests that charge nothing at all. */
  isFree: boolean;
}

interface RollOutcome {
  result: RollResult;
  charge: number;
  historyRows: GachaHistoryInsertRow[];
  commandCount: number;
}

/** Locks the receipt of this request and returns the stored result if it already ran. */
const openReceipt = async (
  conn: PoolConnection,
  { receiptKey, requestParams }: RollRequest,
): Promise<RollResult | null> => {
  await conn.execute(
    'INSERT INTO gacha_roll_receipts (actor_id, request_id, request_params) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE request_id = request_id',
    [...receiptKey, requestParams],
  );
  const [[receipt]] = await conn.execute<RollReceiptRow[]>(
    'SELECT CAST(request_params AS CHAR) AS request_params, CAST(response AS CHAR) AS response FROM gacha_roll_receipts WHERE actor_id = ? AND request_id = ? FOR UPDATE',
    receiptKey,
  );
  if (JSON.stringify(JSON.parse(receipt.request_params)) !== requestParams) {
    throw new Error('GACHA_REQUEST_CONFLICT');
  }
  return receipt.response === null ? null : (JSON.parse(receipt.response) as RollResult);
};

const requirePlayer = (account: LinkedAccountRow | undefined): string => {
  if (
    !account?.minecraft_uuid ||
    !account.minecraft_name ||
    !/^\w{3,16}$/.test(account.minecraft_name)
  ) {
    throw new Error(GACHA_ERRORS.ACCOUNT_NOT_LINKED);
  }
  return account.minecraft_name;
};

const spendEventTier = async (
  conn: PoolConnection,
  account: LinkedAccountRow,
  { userId, tierKey, quantity, isAdmin, isFree }: RollRequest,
): Promise<void> => {
  if (!isAdmin && quantity !== 1) throw new Error(GACHA_ERRORS.TIER_LOCKED);
  if (isFree) return;
  const tiers = parseUnlockedTiersValue(account.unlocked_tiers);
  if (!tiers.includes(tierKey)) throw new Error(GACHA_ERRORS.TIER_LOCKED);
  await conn.execute('UPDATE linked_accounts SET unlocked_tiers = ? WHERE web_user_id = ?', [
    JSON.stringify(tiers.filter((tier) => tier !== tierKey)),
    userId,
  ]);
};

const chargeRoll = async (
  conn: PoolConnection,
  account: LinkedAccountRow,
  userId: string,
  charge: number,
): Promise<number> => {
  const newBalance = Number(account.gacha_balance ?? 0) - charge;
  if (newBalance < 0) throw new Error(GACHA_ERRORS.INSUFFICIENT_BALANCE);
  if (charge) {
    await conn.execute('UPDATE linked_accounts SET gacha_balance = ? WHERE web_user_id = ?', [
      newBalance,
      userId,
    ]);
  }
  return newBalance;
};

const buildRewardCommands = (rewards: GachaRewardConfig[], player: string): string[] =>
  rewards.flatMap((reward) => {
    if (reward.id.endsWith('_loss') || Number(reward.value) === 0) return [];
    const command = getCommandForReward(reward, player);
    if (!command) throw new Error('INVALID_REWARD_COMMAND');
    return [command];
  });

/** Everything that commits together: charge, reward commands and receipt. */
const performRoll = async (
  conn: PoolConnection,
  account: LinkedAccountRow | undefined,
  roll: RollRequest,
): Promise<RollOutcome> => {
  const { userId, tier, tierKey, quantity, isAdmin, testResult, isFree } = roll;
  const previous = await openReceipt(conn, roll);
  if (previous) return { result: previous, charge: 0, historyRows: [], commandCount: 0 };

  const player = requirePlayer(account);
  const linked = account as LinkedAccountRow;
  const isEventTier = EVENT_ONLY_TIERS.has(tierKey);
  if (isEventTier) await spendEventTier(conn, linked, roll);
  const freeRoll = isEventTier || isFree ? NOOP_CLAIM : await claimFreeRoll(userId, tierKey);
  try {
    // The free roll goes first, then the spins of the tier, and coins pay for the rest.
    const toPay = isFree ? 0 : quantity - Number(freeRoll.claimed);
    const spinsUsed = isEventTier
      ? 0
      : await spendSpins(conn, roll.receiptKey, userId, tierKey, toPay);
    const charge = tier.cost * (toPay - spinsUsed);
    const newBalance = await chargeRoll(conn, linked, userId, charge);
    const plan = executeRolls(tier, tierKey, quantity, userId, isAdmin, testResult);
    const result: RollResult = {
      ...plan.allResults[0],
      results: plan.allResults,
      newBalance,
      spinsUsed,
    };
    // The pinned CrystalCore WebBridge consumes this queue. Commit it with the debit and receipt.
    const commands = buildRewardCommands(plan.allResults, player);
    await commandService.enqueueBatch(conn, commands);
    await conn.execute(
      'UPDATE gacha_roll_receipts SET response = ? WHERE actor_id = ? AND request_id = ?',
      [JSON.stringify(result), ...roll.receiptKey],
    );
    return { result, charge, historyRows: plan.historyRows, commandCount: commands.length };
  } catch (error) {
    // Only before COMMIT: a lost COMMIT reply can still mean the roll was persisted.
    await freeRoll.rollback().catch(() => {});
    throw error;
  }
};

export const rollGacha = async (
  { actorId, requestId }: { actorId: string; requestId: string },
  userId: string,
  tierId: string = 'bronze',
  quantity: number = 1,
  isAdmin: boolean = false,
  testResult?: 'win' | 'loss' | 'random',
  forceDeduction: boolean = false,
): Promise<RollResult> => {
  const tierKey = tierId.toLowerCase();
  if (!Object.hasOwn(GACHA_TIERS_MAP, tierKey)) throw new Error(GACHA_ERRORS.INVALID_TIER);
  const roll: RollRequest = {
    receiptKey: [actorId, requestId],
    requestParams: JSON.stringify([userId, tierKey, quantity, isAdmin, testResult, forceDeduction]),
    userId,
    tier: GACHA_TIERS_MAP[tierKey],
    tierKey,
    quantity,
    isAdmin,
    testResult,
    isFree: isAdmin && !forceDeduction,
  };

  return withRollLock(userId, async () => {
    const outcome = await withLockedAccount(userId, (conn, account) =>
      performRoll(conn, account, roll),
    );
    if (outcome.commandCount) commandService.notifyCommandQueue();
    if (outcome.charge) await syncSupabaseBalance(userId);
    await recordHistory(outcome.historyRows);
    return outcome.result;
  });
};

export const getCommandForReward = (
  reward: GachaRewardConfig,
  targetNick: string,
): string | null => {
  const safeNick = sanitizeNick(targetNick);
  if (!safeNick) return null;

  if (reward.id.endsWith('_loss') || reward.value === 0 || reward.value === '0') {
    return null;
  }

  switch (reward.type) {
    case 'currency':
      return `eco give ${safeNick} ${reward.value}`;
    case 'item': {
      const { itemSpec, count } = parseItemGiveValue(String(reward.value));
      return `give ${safeNick} ${itemSpec} ${count}`;
    }
    case 'xp':
      return `xp give ${safeNick} ${reward.value}`;
    default:
      return null;
  }
};

export const getHistory = async (userId: string) => {
  const { data, error } = await supabase
    .from(CONSTANTS.TABLE_GACHA_HISTORY)
    .select('*')
    .eq(CONSTANTS.COL_USER_ID, userId)
    .order(CONSTANTS.COL_CREATED_AT, { ascending: false })
    .limit(20);

  if (error) throw error;
  return data || [];
};
