import crypto from 'node:crypto';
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
  changeBalance,
  getUnlockedTiers,
  consumeUnlockedTier,
  restoreUnlockedTier,
  getLinkedMinecraftNick,
} from './gachaBalanceService.js';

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
} as const;

const userTierLocks = new Map<string, Promise<void>>();

async function withUserTierLock<T>(
  userId: string,
  tierKey: string,
  task: () => Promise<T>,
): Promise<T> {
  const lockKey = `${userId}:${tierKey}`;
  const prev = userTierLocks.get(lockKey) ?? Promise.resolve();
  let releaseLock: () => void = () => {};
  const next = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  const chained = prev.then(() => next);
  userTierLocks.set(lockKey, chained);

  await prev;
  try {
    return await task();
  } finally {
    releaseLock();
    if (userTierLocks.get(lockKey) === chained) {
      userTierLocks.delete(lockKey);
    }
  }
}

interface GachaHistoryInsertRow {
  user_id: string;
  reward_id: string;
  reward_name: string;
  rarity: string;
  created_at: string;
}

interface TierValidationResult {
  tierKey: string;
  tier: (typeof GACHA_TIERS_MAP)[string];
  minecraftNick: string;
}

interface RollExecutionPlan {
  allResults: GachaRewardConfig[];
  historyRows: GachaHistoryInsertRow[];
  commands: string[];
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

  if (!claimError && claimRow?.claimed_at) {
    const elapsedMs = Date.now() - new Date(String(claimRow.claimed_at)).getTime();
    if (elapsedMs < cooldownHours * 60 * 60 * 1000) {
      return false;
    }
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

const claimFreeRoll = async (userId: string, tierKey: string): Promise<FreeRollClaimHandle> => {
  if (EVENT_ONLY_TIERS.has(tierKey)) return NOOP_CLAIM;

  const cooldownHours = TIER_COOLDOWNS[tierKey] ?? CONSTANTS.DEFAULT_COOLDOWN_HOURS;
  if (cooldownHours <= 0) return NOOP_CLAIM;

  const nowIso = new Date().toISOString();
  const { data: existingClaim, error: selectError } = await supabase
    .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
    .select('claimed_at')
    .eq(CONSTANTS.COL_USER_ID, userId)
    .eq('tier_id', tierKey)
    .maybeSingle();

  if (selectError) {
    if (isMissingClaimsTableError(selectError)) {
      const legacyAllowed = await resolveHasFreeRoll(userId, tierKey);
      return { claimed: legacyAllowed, rollback: async () => {} };
    }
    return NOOP_CLAIM;
  }

  if (!existingClaim) {
    const allowed = await resolveHasFreeRoll(userId, tierKey);
    if (!allowed) return NOOP_CLAIM;

    const { data: inserted, error: insertError } = await supabase
      .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
      .insert({ user_id: userId, tier_id: tierKey, claimed_at: nowIso })
      .select('claimed_at')
      .maybeSingle();

    if (insertError) {
      if (isMissingClaimsTableError(insertError)) {
        return { claimed: true, rollback: async () => {} };
      }
      return NOOP_CLAIM;
    }

    if (!inserted) return NOOP_CLAIM;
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
  }

  const previousClaimedAt = String(existingClaim.claimed_at);
  const elapsedMs = Date.now() - new Date(previousClaimedAt).getTime();
  if (elapsedMs < cooldownHours * 60 * 60 * 1000) {
    return NOOP_CLAIM;
  }

  const historyOk = await checkCooldown(userId, tierKey, cooldownHours);
  if (!historyOk) return NOOP_CLAIM;

  const { data: updated, error: updateError } = await supabase
    .from(CONSTANTS.TABLE_FREE_ROLL_CLAIMS)
    .update({ claimed_at: nowIso })
    .eq(CONSTANTS.COL_USER_ID, userId)
    .eq('tier_id', tierKey)
    .eq('claimed_at', previousClaimedAt)
    .select('claimed_at')
    .maybeSingle();

  if (updateError || !updated) return NOOP_CLAIM;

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

const validateTierAndAccess = async (
  userId: string,
  tierId: string,
  isAdmin: boolean,
): Promise<TierValidationResult> => {
  const tierKey = tierId.toLowerCase();
  const tier = GACHA_TIERS_MAP[tierKey];
  if (!tier) throw new Error(GACHA_ERRORS.INVALID_TIER);

  if (EVENT_ONLY_TIERS.has(tierKey) && !isAdmin) {
    const unlockedTiers = await getUnlockedTiers(userId);
    if (!unlockedTiers.includes(tierKey)) {
      throw new Error(GACHA_ERRORS.TIER_LOCKED);
    }
  }

  const minecraftNick = await getLinkedMinecraftNick(userId);
  if (!minecraftNick) throw new Error(GACHA_ERRORS.ACCOUNT_NOT_LINKED);

  return { tierKey, tier, minecraftNick };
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
  minecraftNick: string,
  isAdmin: boolean,
  testResult?: 'win' | 'loss' | 'random',
): RollExecutionPlan => {
  const allResults: GachaRewardConfig[] = [];
  const historyRows: GachaHistoryInsertRow[] = [];
  const commands: string[] = [];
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

    const cmd = getCommandForReward(selectedReward, minecraftNick);
    if (cmd) commands.push(cmd);
    else if (!selectedReward.id.endsWith('_loss') && Number(selectedReward.value) !== 0) {
      throw new Error('INVALID_REWARD_COMMAND');
    }
  }

  return { allResults, historyRows, commands };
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
  const [balance, unlockedTiers] = await Promise.all([
    getGachaBalance(userId),
    getUnlockedTiers(userId),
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

  return { balance, unlockedTiers, tiers: tierStatus };
};

export const rollGacha = async (
  userId: string,
  tierId: string = 'bronze',
  quantity: number = 1,
  isAdmin: boolean = false,
  testResult?: 'win' | 'loss' | 'random',
  forceDeduction: boolean = false,
) => {
  const { tierKey, tier, minecraftNick } = await validateTierAndAccess(userId, tierId, isAdmin);

  return withUserTierLock(userId, tierKey, async () => {
    const isEventTier = EVENT_ONLY_TIERS.has(tierKey);
    if (isEventTier && !isAdmin && quantity !== 1) {
      throw new Error(GACHA_ERRORS.TIER_LOCKED);
    }

    const skipAllConsumption = isAdmin && !forceDeduction;
    let consumedEventTier = false;
    let freeRollHandle: FreeRollClaimHandle = NOOP_CLAIM;

    if (!skipAllConsumption && isEventTier) {
      const consumed = await consumeUnlockedTier(userId, tierKey);
      if (!consumed) {
        throw new Error(GACHA_ERRORS.TIER_LOCKED);
      }
      consumedEventTier = true;
    } else if (!skipAllConsumption) {
      freeRollHandle = await claimFreeRoll(userId, tierKey);
    }

    const effectiveRollsToCharge = freeRollHandle.claimed ? Math.max(0, quantity - 1) : quantity;
    const totalCost = tier.cost * effectiveRollsToCharge;

    try {
      const { allResults, historyRows, commands } = executeRolls(
        tier,
        tierKey,
        quantity,
        userId,
        minecraftNick,
        isAdmin,
        testResult,
      );

      const newBalance = await changeBalance(userId, skipAllConsumption ? 0 : -totalCost, (conn) =>
        commandService.enqueueBatch(conn, commands),
      );
      if (commands.length) commandService.notifyCommandQueue();
      await recordHistory(historyRows);
      return { ...allResults[0], results: allResults, newBalance };
    } catch (error) {
      await freeRollHandle.rollback().catch(() => {});
      if (consumedEventTier) {
        await restoreUnlockedTier(userId, tierKey).catch(() => {});
      }
      throw error;
    }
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
