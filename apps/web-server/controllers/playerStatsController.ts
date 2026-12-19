import { Request, Response } from 'express';
import * as playerStatsService from '../services/playerStatsService.js';
import type { LeaderboardCategory } from '../services/playerStatsService.js';
import { sendSuccess, sendError } from '../utils/responseHandler.js';
import { ensureString } from '../utils/typeUtils.js';

const VALID_CATEGORIES = new Set<LeaderboardCategory>(['playtime', 'kills', 'money', 'mob_kills']);

export const getLeaderboard = async (req: Request, res: Response) => {
  try {
    const rawCategory = ensureString(req.query.category as string | undefined) || 'playtime';
    const category: LeaderboardCategory = VALID_CATEGORIES.has(rawCategory as LeaderboardCategory)
      ? (rawCategory as LeaderboardCategory)
      : 'playtime';

    const rawLimit = Number(req.query.limit ?? 25);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 25;

    const entries = await playerStatsService.getLeaderboard(category, limit);
    return sendSuccess(res, {
      category,
      limit,
      entries,
    });
  } catch (error) {
    console.error('[PlayerStats] Leaderboard Error:', error);
    const message = error instanceof Error ? error.message : String(error);
    return sendError(res, 'Internal Server Error', 'INTERNAL_ERROR', 500, message);
  }
};

export const getPlayerStats = async (req: Request, res: Response) => {
  try {
    const username = ensureString(req.params.username);
    const stats = await playerStatsService.getPlayerStats(username);

    if (!stats) {
      return sendError(res, 'Player not found', 'PLAYER_NOT_FOUND', 404);
    }

    return sendSuccess(res, stats);
  } catch (error) {
    console.error('[PlayerStats] Error:', error);
    const message = error instanceof Error ? error.message : String(error);
    return sendError(res, 'Internal Server Error', 'INTERNAL_ERROR', 500, message);
  }
};
