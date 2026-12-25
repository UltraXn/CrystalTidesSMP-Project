import { Request, Response } from 'express';
import supabase from '../services/supabaseService.js';
import * as logService from '../services/logService.js';
import { DEFAULT_ROADMAP, RoadmapConfigError } from '../services/roadmapCalendar.js';
import {
  claimStreakReward,
  DEFAULT_SHIELDS,
  fetchStreak,
  isCooldownOver,
  type ClaimOutcome,
} from '../services/roadmapClaimService.js';
import { fetchPendingClaims } from '../services/roadmapReceiptService.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';
import type { RoadmapDayConfigPayload, UpdateRoadmapConfigPayload } from '@crystaltides/shared';

const CONSTANTS = {
  ERROR_UNAUTHORIZED: 'UNAUTHORIZED',
  MSG_USER_ID_REQUIRED: 'User ID required',
  MSG_ALREADY_CLAIMED: 'La recompensa de hoy ya fue reclamada',
  MSG_COOLDOWN: 'Debes esperar 20 horas entre reclamos',
  TABLE_ROADMAP_CONFIG: 'monthly_roadmap_config',
  TABLE_USER_ACHIEVEMENTS: 'user_achievements',
  COL_USER_ID: 'user_id',
  COL_DAY: 'day',
  ACHIEVEMENT_ID_COL: 'achievement_id',
  LEGENDARY_ACHIEVEMENT_ID: 'legend_of_crystaltides',
  LOGRO_PREFIX: 'Logro: ',
} as const;

const PRESTIGE_TITLES: Readonly<Record<string, string>> = {
  prestige_bronce: `${CONSTANTS.LOGRO_PREFIX}Prestigio Bronce`,
  prestige_plata: `${CONSTANTS.LOGRO_PREFIX}Prestigio Plata`,
  prestige_oro: `${CONSTANTS.LOGRO_PREFIX}Prestigio Oro`,
  prestige_diamante: `${CONSTANTS.LOGRO_PREFIX}Prestigio Diamante`,
  prestige_esmeralda: `${CONSTANTS.LOGRO_PREFIX}Prestigio Esmeralda`,
  prestige_iridium: `${CONSTANTS.LOGRO_PREFIX}Prestigio Iridium Mítico`,
};

function buildRewardMessage(
  currentStreak: number,
  prestigeUp: boolean,
  achievementTitle: string,
  prestigeLevel: number,
  usedShield: boolean,
  streakShields: number,
): string {
  let msg = `¡Recompensa del Día ${currentStreak} reclamada!`;
  if (prestigeUp) {
    msg += ` 👑 ¡Avanzaste a ${achievementTitle} (+${prestigeLevel * 15}% KC)!`;
  }
  if (usedShield) {
    msg += ` 🛡️ (¡Escudo de Racha activado! Tu racha fue salvada, escudos restantes: ${streakShields})`;
  }
  return msg;
}

async function checkLegendaryAchievement(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from(CONSTANTS.TABLE_USER_ACHIEVEMENTS)
    .select('*')
    .eq(CONSTANTS.COL_USER_ID, userId)
    .eq(CONSTANTS.ACHIEVEMENT_ID_COL, CONSTANTS.LEGENDARY_ACHIEVEMENT_ID)
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
}

export const getRoadmapConfig = async (_req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from(CONSTANTS.TABLE_ROADMAP_CONFIG)
      .select('*')
      .order(CONSTANTS.COL_DAY, { ascending: true });

    if (error) throw error;

    // Only a calendar confirmed empty is the default one. After a failed read, clients
    // would cache it as real and the admin panel could save it over the stored one.
    return sendSuccess(res, data.length > 0 ? data : DEFAULT_ROADMAP);
  } catch (error) {
    console.error('[Roadmap] Error fetching config:', error);
    return sendError(res, 'Failed to fetch roadmap config', 'CONFIG_FETCH_FAILED', 500);
  }
};

export const getUserStreakStatus = async (req: Request, res: Response) => {
  try {
    // Only the caller's own streak: a `?userId=` lookup would expose anyone's claims.
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, CONSTANTS.MSG_USER_ID_REQUIRED, CONSTANTS.ERROR_UNAUTHORIZED, 401);
    }

    const streak = await fetchStreak(userId);
    const currentStreak = streak?.current_streak ?? 0;
    // A claim left half delivered can be finished at any time, whatever the cooldown says.
    const pendingClaim = (await fetchPendingClaims(userId)).length > 0;
    const canClaim = pendingClaim || isCooldownOver(streak?.last_claim_at);
    const hasLegendaryAchievement = await checkLegendaryAchievement(userId);

    return sendSuccess(res, {
      currentStreak: currentStreak === 0 ? 1 : currentStreak,
      canClaim,
      pendingClaim,
      lastClaimAt: streak?.last_claim_at ?? null,
      totalClaims: streak?.total_claims ?? 0,
      prestigeLevel: streak?.prestige_level ?? 0,
      streakShields: streak?.streak_shields ?? DEFAULT_SHIELDS,
      hasLegendaryAchievement,
    });
  } catch (error) {
    console.error('[Roadmap] Error fetching streak:', error);
    return sendError(res, 'Failed to fetch streak', 'STREAK_FETCH_FAILED', 500);
  }
};

function describeClaim({ claim, recovered, balance }: Extract<ClaimOutcome, { claim: unknown }>) {
  const prestigeId = claim.unlocked_achievements.find((id) => Object.hasOwn(PRESTIGE_TITLES, id));
  const achievementTitle = prestigeId ? PRESTIGE_TITLES[prestigeId] : '';
  return {
    claimedDay: claim.claim_day,
    rewardAmount: claim.spin_tier ? claim.spin_count : claim.coins,
    rewardTier: claim.spin_tier,
    prestigeLevel: claim.prestige_level,
    achievementTitle,
    streakShields: claim.streak_shields,
    usedShield: claim.used_shield,
    rewardType: claim.reward_type,
    newBalance: balance,
    unlockedAchievement: claim.unlocked_achievements.length > 0,
    unlockedAchievements: claim.unlocked_achievements,
    recovered,
    message: buildRewardMessage(
      claim.claim_day,
      Boolean(prestigeId),
      achievementTitle,
      claim.prestige_level,
      claim.used_shield,
      claim.streak_shields,
    ),
  };
}

export const claimDailyReward = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return sendError(res, CONSTANTS.MSG_USER_ID_REQUIRED, CONSTANTS.ERROR_UNAUTHORIZED, 401);
    }

    const outcome = await claimStreakReward(userId);
    if (outcome.status === 'cooldown') {
      return sendError(res, CONSTANTS.MSG_COOLDOWN, 'COOLDOWN_ACTIVE', 400);
    }
    if (outcome.status === 'already_claimed') {
      return sendError(res, CONSTANTS.MSG_ALREADY_CLAIMED, 'ALREADY_CLAIMED', 409);
    }
    return sendSuccess(res, describeClaim(outcome));
  } catch (error) {
    console.error('[Roadmap] Error claiming daily reward:', error);
    const code = error instanceof RoadmapConfigError ? 'ROADMAP_CONFIG_INVALID' : 'CLAIM_FAILED';
    return sendError(res, 'Failed to claim daily reward', code, 500);
  }
};

/** Older clients still send the surrogate `id`; the table is keyed by day and has no such column. */
const toConfigRow = (config: RoadmapDayConfigPayload) => ({
  day: config.day,
  title: config.title,
  reward_type: config.reward_type,
  reward_value: config.reward_value,
  multiplier: config.multiplier,
  is_jackpot: config.is_jackpot,
});

export const updateRoadmapAdminConfig = async (req: Request, res: Response) => {
  try {
    const { days } = req.body as UpdateRoadmapConfigPayload;

    const { error } = await supabase
      .from(CONSTANTS.TABLE_ROADMAP_CONFIG)
      .upsert(days.map(toConfigRow));

    if (error) {
      console.error('[Roadmap Admin] Supabase error:', error);
      return sendError(res, 'Failed to update roadmap config', 'UPDATE_FAILED', 500);
    }

    logService
      .createLog({
        user_id: req.user?.id,
        username: req.user?.username ?? 'Admin',
        action: 'UPDATE_ROADMAP_CONFIG',
        details: days
          .map((d) => `day ${d.day}: ${d.reward_value} x${d.multiplier ?? 1}`)
          .join(', '),
        source: 'web',
      })
      .catch(console.error);

    return sendSuccess(res, { message: 'Configuración de Roadmap actualizada correctamente' });
  } catch (error) {
    console.error('[Roadmap Admin] Error updating config:', error);
    return sendError(res, 'Failed to update roadmap config', 'UPDATE_FAILED', 500);
  }
};
