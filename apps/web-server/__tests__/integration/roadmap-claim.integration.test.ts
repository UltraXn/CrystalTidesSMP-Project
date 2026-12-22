import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimDailyReward, getUserStreakStatus } from '../../controllers/roadmapController.js';
import {
  createPgUser,
  linkAccount,
  readLinkedBalance,
  readProfileBalance,
  readSpins,
  readStreak,
  type Claim,
} from './roadmapContract.js';
import type { RoadmapMySql, RoadmapPostgres } from './roadmapDatabases.js';
import {
  callAs,
  clearFaults,
  interceptOnce,
  loseNextCommitReply,
  lostReply,
  startEngines,
  stopEngines,
  testPool,
} from './roadmapServices.js';

vi.mock('../../config/database.js', async () => ({
  default: (await import('./roadmapServices.js')).testPool,
}));
vi.mock('../../config/supabaseClient.js', async () => ({
  default: (await import('./roadmapServices.js')).testSupabase,
}));

let pg: RoadmapPostgres;
let my: RoadmapMySql;

beforeAll(async () => {
  ({ pg, my } = await startEngines());
}, 180_000);
beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(async () => {
  clearFaults();
  vi.restoreAllMocks();
  await pg.run('DELETE FROM public.monthly_roadmap_config', 'postgres');
});
afterAll(stopEngines, 60_000);

const claim = (user: string) => callAs(claimDailyReward, user);

/** Leaves the user one claim away from `day`, with the cooldown already over. */
const standBefore = (user: string, day: number, prestige = 0, totalClaims = day - 1) =>
  pg.run(
    `INSERT INTO public.user_daily_streaks
       (user_id, current_streak, prestige_level, last_claim_at, total_claims)
     VALUES ('${user}', ${day - 1}, ${prestige}, now() - interval '24 hours', ${totalClaims})
     ON CONFLICT (user_id) DO UPDATE SET current_streak = excluded.current_streak,
       last_claim_at = excluded.last_claim_at, total_claims = excluded.total_claims`,
    'postgres',
  );

const configure = (day: number, type: string, value: number, multiplier = 1, jackpot = false) =>
  pg.run(
    `INSERT INTO public.monthly_roadmap_config
     VALUES (${day}, 'Giro Gacha Oro', '${type}', ${value}, ${multiplier}, ${jackpot})`,
    'postgres',
  );

const receipts = (user: string) =>
  pg.json<Claim[]>(
    `SELECT coalesce(jsonb_agg(c ORDER BY claim_number), '[]')
     FROM public.roadmap_reward_claims c WHERE user_id = '${user}'`,
    'postgres',
  );

async function linkedUser(balance = 0) {
  const user = await createPgUser(pg, balance);
  await linkAccount(my.admin, user, balance);
  return user;
}

describe('rewards', () => {
  it.each(['linked', 'unlinked'])('zeroRewardDoesNotCreditCoins (%s)', async (kind) => {
    const user = kind === 'linked' ? await linkedUser(70) : await createPgUser(pg, 70);
    await configure(1, 'killucoins', 0, 5);

    const { status, body } = await claim(user);

    expect(status).toBe(200);
    expect(body.data).toMatchObject({ claimedDay: 1, rewardAmount: 0, newBalance: 70 });
    expect(await readProfileBalance(pg, user)).toBe(70);
    if (kind === 'linked') expect(await readLinkedBalance(my.api, user)).toBe(70);
    expect(await readStreak(pg, user)).toMatchObject({ current_streak: 1, total_claims: 1 });
  });

  it('rewardTypeMatchesDelivery: killucoins pay value, multiplier and prestige', async () => {
    const user = await linkedUser(10);
    await standBefore(user, 8, 1);

    const { body } = await claim(user);

    // Day 8 pays 200 x 2, plus 15% for prestige 1.
    expect(body.data).toMatchObject({ rewardType: 'killucoins', rewardAmount: 460 });
    expect(await readLinkedBalance(my.api, user)).toBe(470);
    expect(await readSpins(my.api, user)).toEqual({});
  });

  it.each([
    [3, 'bronze', 1],
    [13, 'silver', 1],
    [20, 'gold', 1],
    [24, 'iridium', 1],
    [29, 'iridium', 2],
  ])('rewardTypeMatchesDelivery: day %i gives %s spins and no coins', async (day, tier, spins) => {
    const user = await linkedUser(10);
    await standBefore(user, day, 6);

    const { status, body } = await claim(user);

    expect(status).toBe(200);
    expect(body.data).toMatchObject({
      rewardType: 'gacha_spin',
      rewardAmount: spins,
      rewardTier: tier,
      newBalance: 10,
    });
    expect(await readSpins(my.api, user)).toEqual({ [tier]: spins });
    expect(await readLinkedBalance(my.api, user)).toBe(10);
  });

  it('takes the tier from the day, never from the title, and gives spins without a link', async () => {
    const user = await createPgUser(pg, 10);
    await configure(1, 'gacha_spin', 3, 50);

    const { body } = await claim(user);

    expect(body.data).toMatchObject({ rewardTier: 'bronze', rewardAmount: 3, newBalance: 10 });
    expect(await readSpins(my.api, user)).toEqual({ bronze: 3 });
  });

  it('rewardTypeMatchesDelivery: day 30 pays each prestige once and the legend once', async () => {
    const user = await linkedUser(0);
    const paid: unknown[] = [];
    const legends: unknown[] = [];
    for (let cycle = 1; cycle <= 7; cycle += 1) {
      await standBefore(user, 30, 0, cycle * 30 - 1);
      const { body } = await claim(user);
      paid.push(body.data?.rewardAmount);
      legends.push(
        (body.data?.unlockedAchievements as string[])?.includes('legend_of_crystaltides'),
      );
    }

    expect(paid).toEqual([143_750, 162_500, 181_250, 200_000, 218_750, 237_500, 237_500]);
    expect(legends).toEqual([false, false, false, false, false, true, false]);
    expect(await readLinkedBalance(my.api, user)).toBe(1_381_250);
    expect(await readStreak(pg, user)).toMatchObject({ prestige_level: 6 });
    const achievements = await pg.run(
      `SELECT count(*) FROM public.user_achievements WHERE user_id = '${user}'`,
    );
    expect(achievements).toBe('7');
  });

  it('ignores a jackpot flag outside day 30', async () => {
    const user = await linkedUser(0);
    await configure(1, 'killucoins', 25, 1, true);

    const { body } = await claim(user);

    expect(body.data).toMatchObject({
      rewardAmount: 25,
      prestigeLevel: 0,
      unlockedAchievement: false,
    });
    expect(await readStreak(pg, user)).toMatchObject({ prestige_level: 0 });
  });

  it('does not lose a coin to binary rounding', async () => {
    const user = await linkedUser(0);
    await configure(1, 'killucoins', 100, 1.15);
    expect((await claim(user)).body.data).toMatchObject({ rewardAmount: 115 });
  });
});

describe('claims that must not consume the streak', () => {
  it('rejects an achievement outside day 30', async () => {
    const user = await linkedUser(0);
    await configure(1, 'achievement', 500);

    const { status, body } = await claim(user);

    expect(status).toBe(500);
    expect(body.error?.code).toBe('ROADMAP_CONFIG_INVALID');
    expect(await receipts(user)).toEqual([]);
    expect(await readLinkedBalance(my.api, user)).toBe(0);
  });

  it('stops when the calendar cannot be read instead of paying the default', async () => {
    const user = await linkedUser(0);
    interceptOnce('select:monthly_roadmap_config', async () => lostReply);

    expect((await claim(user)).status).toBe(500);
    expect(await receipts(user)).toEqual([]);
    expect(await readLinkedBalance(my.api, user)).toBe(0);
    expect((await claim(user)).body.data).toMatchObject({ claimedDay: 1, rewardAmount: 25 });
  });

  it('keeps the cooldown once the reward is delivered', async () => {
    const user = await linkedUser(0);
    await claim(user);
    const { status, body } = await claim(user);
    expect([status, body.error?.code]).toEqual([400, 'COOLDOWN_ACTIVE']);
    expect(await readLinkedBalance(my.api, user)).toBe(25);
  });
});

describe('retryAfterInterruptedCredit', () => {
  const kinds = ['linked', 'unlinked', 'spins'] as const;
  type Kind = (typeof kinds)[number];

  const prepare = async (kind: Kind) => {
    if (kind === 'spins') await configure(1, 'gacha_spin', 2);
    return kind === 'unlinked' ? createPgUser(pg, 100) : linkedUser(100);
  };

  /** Everything the user owns, wherever it lives. */
  const holdings = async (kind: Kind, user: string) => {
    if (kind === 'spins') return (await readSpins(my.api, user)).bronze ?? 0;
    if (kind === 'linked') return readLinkedBalance(my.api, user);
    return readProfileBalance(pg, user);
  };
  const paid = { linked: 125, unlinked: 125, spins: 2 };

  const interruptions: [string, () => void][] = [
    ['open', () => interceptOnce('rpc:open_roadmap_claim', (run) => run().then(() => lostReply))],
    ['the MySQL commit', loseNextCommitReply],
    [
      'a MySQL failure before commit',
      () => {
        testPool.commit = async () => {
          testPool.commit = (run) => run();
          throw Object.assign(new Error('down'), { code: 'ECONNRESET' });
        };
      },
    ],
    [
      'an unavailable complete',
      () => interceptOnce('rpc:complete_roadmap_claim', async () => lostReply),
    ],
  ];

  it.each(
    kinds.flatMap((kind) => interruptions.map(([step, fault]) => [kind, step, fault] as const)),
  )('%s: finishes the same claim after %s is interrupted', async (kind, _step, interrupt) => {
    const user = await prepare(kind);
    interrupt();
    expect((await claim(user)).status).toBe(500);

    const { status, body } = await claim(user);

    expect(status).toBe(200);
    expect(body.data).toMatchObject({ claimedDay: 1 });
    expect(await holdings(kind, user)).toBe(paid[kind]);
    const [receipt, ...others] = await receipts(user);
    expect(others).toEqual([]);
    expect(receipt).toMatchObject({ status: 'completed', claim_number: 1 });
    expect(await readStreak(pg, user)).toMatchObject({ total_claims: 1 });
  });

  it.each(kinds)('%s: a lost complete reply never pays again', async (kind) => {
    const user = await prepare(kind);
    interceptOnce('rpc:complete_roadmap_claim', (run) => run().then(() => lostReply));
    await claim(user);
    await claim(user);
    expect(await holdings(kind, user)).toBe(paid[kind]);
    expect(await receipts(user)).toHaveLength(1);
  });

  it('shows the unfinished claim as claimable and keeps the error code, not the message', async () => {
    const user = await linkedUser(0);
    interceptOnce('rpc:complete_roadmap_claim', async () => ({
      data: null,
      error: { code: '57014', message: 'canceling statement for user secret@example.test' },
    }));
    await claim(user);

    const { body } = await callAs(getUserStreakStatus, user);
    expect(body.data).toMatchObject({ canClaim: true, pendingClaim: true });
    expect(await receipts(user)).toMatchObject([
      { status: 'pending', attempts: 1, last_error: '57014' },
    ]);

    await claim(user);
    const after = await callAs(getUserStreakStatus, user);
    expect(after.body.data).toMatchObject({ canClaim: false, pendingClaim: false });
  });

  it('finishes an old claim first and leaves the new day for the next request', async () => {
    const user = await linkedUser(0);
    interceptOnce('rpc:complete_roadmap_claim', async () => lostReply);
    await claim(user);
    await pg.run(
      `UPDATE public.user_daily_streaks SET last_claim_at = now() - interval '24 hours'
       WHERE user_id = '${user}'`,
      'postgres',
    );

    expect((await claim(user)).body.data).toMatchObject({ claimedDay: 1, recovered: true });
    expect((await claim(user)).body.data).toMatchObject({ claimedDay: 2, recovered: false });
    expect(await readLinkedBalance(my.api, user)).toBe(75);
  });

  it('never pays the profile when the link cannot be checked', async () => {
    const user = await linkedUser(100);
    await my.admin.query('RENAME TABLE linked_accounts TO linked_accounts_away');
    try {
      expect((await claim(user)).status).toBe(500);
    } finally {
      await my.admin.query('RENAME TABLE linked_accounts_away TO linked_accounts');
    }
    expect(await readProfileBalance(pg, user)).toBe(100);
    expect(await receipts(user)).toMatchObject([
      { status: 'pending', last_error: 'ER_NO_SUCH_TABLE' },
    ]);
    await claim(user);
    expect(await readLinkedBalance(my.api, user)).toBe(125);
  });
});

describe('simultaneous claims', () => {
  it.each(['linked', 'unlinked'])('pays once (%s)', async (kind) => {
    const user = kind === 'linked' ? await linkedUser(0) : await createPgUser(pg, 0);
    const replies = await Promise.all(Array.from({ length: 6 }, () => claim(user)));

    const winners = replies.filter((reply) => reply.status === 200);
    expect(winners.length).toBeGreaterThanOrEqual(1);
    for (const reply of replies) {
      if (reply.status !== 200) {
        expect(['ALREADY_CLAIMED', 'COOLDOWN_ACTIVE']).toContain(reply.body.error?.code);
      }
    }
    const balance =
      kind === 'linked'
        ? await readLinkedBalance(my.api, user)
        : await readProfileBalance(pg, user);
    expect(balance).toBe(25);
    expect(await receipts(user)).toHaveLength(1);
  });
});
