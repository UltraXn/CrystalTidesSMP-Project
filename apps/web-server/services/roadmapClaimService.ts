import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ROADMAP_MAX_DAYS } from '@crystaltides/shared';
import supabase from '../config/supabaseClient.js';
import { withTransaction } from '../utils/mysqlTransaction.js';
import { getGachaBalance, syncSupabaseBalance } from './gachaBalanceService.js';
import { fetchDayConfig, resolveReward } from './roadmapCalendar.js';

const HOUR_MS = 60 * 60 * 1000;
const MIN_CLAIM_HOURS = 20;
const RESET_CLAIM_HOURS = 48;
const MAX_PRESTIGE = 6;
export const DEFAULT_SHIELDS = 3;

export interface UserStreakRow {
  current_streak?: number;
  streak_shields?: number;
  prestige_level?: number;
  last_claim_at?: string | null;
  total_claims?: number;
}

/** Receipt stored by open_roadmap_claim (20261221_roadmap_reward_delivery.sql). */
export interface RoadmapClaim {
  delivery_id: string;
  user_id: string;
  claim_day: number;
  reward_type: string;
  coins: number;
  spin_tier: string | null;
  spin_count: number;
  used_shield: boolean;
  streak_shields: number;
  prestige_level: number;
  unlocked_achievements: string[];
  status: 'pending' | 'completed';
  balance_after: number | null;
}

interface DeliveryRow extends RowDataPacket {
  destination: 'linked' | 'profile' | 'tokens';
  balance_after: number | null;
}

export type ClaimOutcome =
  | { status: 'cooldown' }
  | { status: 'already_claimed' }
  /** `recovered`: an earlier request opened this claim and this one finished it. */
  | { status: 'claimed'; claim: RoadmapClaim; recovered: boolean; balance: number | null };

const hoursSince = (date: string) => (Date.now() - new Date(date).getTime()) / HOUR_MS;

export const isCooldownOver = (lastClaimAt: string | null | undefined): boolean =>
  !lastClaimAt || hoursSince(lastClaimAt) >= MIN_CLAIM_HOURS;

/** Day the next claim belongs to, and whether a shield saves a streak that was about to reset. */
function nextStreakDay(streak: UserStreakRow | null): { day: number; usedShield: boolean } {
  const day = ((streak?.current_streak ?? 0) % ROADMAP_MAX_DAYS) + 1;
  const lapsed = streak?.last_claim_at
    ? hoursSince(streak.last_claim_at) > RESET_CLAIM_HOURS
    : false;
  if (!lapsed) return { day, usedShield: false };
  const usedShield = (streak?.streak_shields ?? DEFAULT_SHIELDS) > 0;
  return { day: usedShield ? day : 1, usedShield };
}

export async function fetchStreak(userId: string): Promise<UserStreakRow | null> {
  const { data, error } = await supabase
    .from('user_daily_streaks')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as UserStreakRow | null;
}

export async function fetchPendingClaims(userId: string): Promise<RoadmapClaim[]> {
  const { data, error } = await supabase
    .from('roadmap_reward_claims')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'pending')
    .order('claim_number', { ascending: true });
  if (error) throw error;
  return data as RoadmapClaim[];
}

async function callClaimFunction<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

/** Advances the streak and stores the reward, or returns null if another request did it first. */
async function openClaim(
  userId: string,
  streak: UserStreakRow | null,
): Promise<RoadmapClaim | null> {
  const { day, usedShield } = nextStreakDay(streak);
  const config = await fetchDayConfig(day);
  const prestige = streak?.prestige_level ?? 0;
  const reward = resolveReward(
    config,
    day === ROADMAP_MAX_DAYS ? Math.min(prestige + 1, MAX_PRESTIGE) : prestige,
  );
  try {
    const claim = await callClaimFunction<RoadmapClaim & { created: boolean }>(
      'open_roadmap_claim',
      {
        p_user_id: userId,
        p_claim_number: (streak?.total_claims ?? 0) + 1,
        p_day: day,
        p_used_shield: usedShield,
        p_reward_type: reward.type,
        p_coins: reward.coins,
        p_spin_tier: reward.spinTier,
        p_spin_count: reward.spinCount,
      },
    );
    return claim.created ? claim : null;
  } catch (error) {
    if ((error as { message?: string }).message === 'ROADMAP_STALE_CLAIM') return null;
    throw error;
  }
}

const deliverClaim = (claim: RoadmapClaim): Promise<DeliveryRow> =>
  withTransaction(async (conn) => {
    const [sets] = await conn.query<[DeliveryRow[], ResultSetHeader]>(
      'CALL deliver_roadmap_claim(?, ?, ?, ?, ?)',
      [claim.delivery_id, claim.user_id, claim.coins, claim.spin_tier, claim.spin_count],
    );
    return sets[0][0];
  });

const completeClaim = (
  claim: RoadmapClaim,
  { destination, balance_after }: Pick<DeliveryRow, 'destination' | 'balance_after'>,
): Promise<RoadmapClaim> =>
  callClaimFunction('complete_roadmap_claim', {
    p_user_id: claim.user_id,
    p_delivery_id: claim.delivery_id,
    p_destination: destination,
    p_balance_after: balance_after,
  });

/** Codes only: driver messages can carry SQL and personal data. */
function failureCode(error: unknown): string {
  const { code, sqlMessage } = (error ?? {}) as { code?: unknown; sqlMessage?: unknown };
  // Every SIGNAL shares one driver code; the procedures put their own in the message.
  const value = code === 'ER_SIGNAL_EXCEPTION' ? sqlMessage : code;
  return typeof value === 'string' && /^\w{1,64}$/.test(value) ? value : 'UNKNOWN';
}

async function recordFailure(claim: RoadmapClaim, failure: unknown): Promise<void> {
  try {
    await callClaimFunction('fail_roadmap_claim', {
      p_user_id: claim.user_id,
      p_delivery_id: claim.delivery_id,
      p_error: failureCode(failure),
    });
  } catch (error) {
    console.error('[Roadmap] Could not record a delivery failure:', failureCode(error));
  }
}

/**
 * Delivers a pending claim. MySQL commits where the reward goes before PostgreSQL
 * settles it: repeating either step returns what was already decided, even if a
 * reply was lost or the user linked or unlinked in between.
 */
async function settleClaim(claim: RoadmapClaim): Promise<RoadmapClaim> {
  if (claim.status === 'completed') return claim;
  try {
    const delivery = await deliverClaim(claim);
    const settled = await completeClaim(claim, delivery);
    if (delivery.destination === 'linked') {
      await syncSupabaseBalance(claim.user_id, Number(delivery.balance_after));
    }
    return settled;
  } catch (error) {
    await recordFailure(claim, error);
    throw error;
  }
}

/** The reward is already delivered: an unreadable balance must not turn it into an error. */
async function balanceAfter(claim: RoadmapClaim): Promise<number | null> {
  if (claim.balance_after !== null) return claim.balance_after;
  return getGachaBalance(claim.user_id).catch((error: unknown) => {
    console.error('[Roadmap] Could not read the balance after a claim:', failureCode(error));
    return null;
  });
}

async function finishClaim(pending: RoadmapClaim, recovered: boolean): Promise<ClaimOutcome> {
  const claim = await settleClaim(pending);
  return { status: 'claimed', claim, recovered, balance: await balanceAfter(claim) };
}

/** Claims today's reward, or finishes the one an earlier request left half delivered. */
export async function claimStreakReward(userId: string): Promise<ClaimOutcome> {
  // The streak goes first: a claim opened after this read is either found pending
  // below or makes open_roadmap_claim refuse the stale claim number.
  const streak = await fetchStreak(userId);
  const [pending] = await fetchPendingClaims(userId);
  if (pending) return finishClaim(pending, true);
  if (!isCooldownOver(streak?.last_claim_at)) return { status: 'cooldown' };

  const claim = await openClaim(userId, streak);
  return claim ? finishClaim(claim, false) : { status: 'already_claimed' };
}
