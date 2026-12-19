import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockQuery = vi.fn();

vi.mock('../config/database.js', () => ({
  default: {
    query: (...args: unknown[]) => mockQuery(...args),
  },
}));

import { getLeaderboard, clearLeaderboardCache } from '../services/playerStatsService.js';

describe('playerStatsService.getLeaderboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearLeaderboardCache();
  });

  it('returns ranked playtime entries formatted properly and caches results', async () => {
    mockQuery.mockResolvedValueOnce([
      [
        { uuid: 'uuid-1', username: 'Nero', metric: 1000 * 60 * 60 * 12 + 1000 * 60 * 30 },
        { uuid: 'uuid-2', username: 'Killu', metric: 1000 * 60 * 60 * 5 },
      ],
    ]);

    const first = await getLeaderboard('playtime', 10);
    expect(first).toHaveLength(2);
    expect(first[0]).toMatchObject({
      rank: 1,
      username: 'Nero',
      uuid: 'uuid-1',
      formattedValue: '12h 30m',
    });
    expect(first[1].rank).toBe(2);

    // Second call should hit cache without re-querying MySQL
    const second = await getLeaderboard('playtime', 10);
    expect(second).toEqual(first);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  it('propagates database failures without caching them as an empty ranking', async () => {
    mockQuery.mockRejectedValueOnce(new Error('DB connection refused')).mockResolvedValueOnce([[]]);
    await expect(getLeaderboard('money', 10)).rejects.toThrow('DB connection refused');
    await expect(getLeaderboard('money', 10)).resolves.toEqual([]);
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });
});
