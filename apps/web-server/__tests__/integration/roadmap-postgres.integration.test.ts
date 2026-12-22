import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PG_MIGRATION, RoadmapPostgres } from './roadmapDatabases.js';
import {
  completeSql,
  createPgUser,
  openSql,
  readClaim,
  readProfileBalance,
  readStreak,
  type Claim,
  type Reward,
} from './roadmapContract.js';

const COINS_25: Reward = { type: 'killucoins', coins: 25 };
const parallel = <T>(count: number, run: () => Promise<T>) =>
  Promise.all(Array.from({ length: count }, run));

let pg: RoadmapPostgres;

beforeAll(async () => {
  pg = await RoadmapPostgres.start();
  await pg.applyPrerequisites();
  await pg.apply(PG_MIGRATION);
}, 180_000);

afterAll(() => pg?.stop());

const open = (user: string, number: number, day: number, reward: Reward, shield = false) =>
  pg.json<Claim>(openSql(user, number, day, reward, shield));

describe('roadmap migration on PostgreSQL', () => {
  it('upgrades a database with streaks and keeps every row when applied again', async () => {
    await pg.run('CREATE DATABASE upgrade', 'postgres');
    // Roles are cluster-wide, so only the per-database part of the fixture is repeated.
    await pg.run(
      `CREATE SCHEMA auth; CREATE TABLE auth.users (id UUID PRIMARY KEY);
       CREATE TABLE public.profiles (id UUID PRIMARY KEY, gacha_balance BIGINT);
       GRANT ALL ON public.profiles TO service_role`,
      'postgres',
      'upgrade',
    );
    await expect(pg.apply(PG_MIGRATION, 'upgrade')).rejects.toThrow('user_daily_streaks');

    await pg.apply('tests/roadmap_pr37_schema.sql', 'upgrade');
    const user = randomUUID();
    await pg.run(
      `GRANT SELECT, INSERT, UPDATE ON public.user_daily_streaks TO service_role;
       INSERT INTO auth.users VALUES ('${user}');
       INSERT INTO public.user_daily_streaks VALUES ('${user}', 4, 2, 1, now() - interval '1 day', 34)`,
      'postgres',
      'upgrade',
    );
    const snapshot = `SELECT jsonb_build_object(
      'streaks', (SELECT jsonb_agg(s) FROM public.user_daily_streaks s),
      'claims', (SELECT jsonb_agg(c) FROM public.roadmap_reward_claims c))`;

    await pg.apply(PG_MIGRATION, 'upgrade');
    // Claims paid before the migration have no receipt and cannot be opened again.
    await expect(pg.run(openSql(user, 34, 4, COINS_25), 'service_role', 'upgrade')).rejects.toThrow(
      'ROADMAP_STALE_CLAIM',
    );
    const claim = await pg.json<Claim>(openSql(user, 35, 5, COINS_25), 'service_role', 'upgrade');
    expect(claim).toMatchObject({ claim_number: 35, prestige_level: 1, streak_shields: 2 });

    const before = await pg.run(snapshot, 'postgres', 'upgrade');
    await pg.apply(PG_MIGRATION, 'upgrade');
    expect(await pg.run(snapshot, 'postgres', 'upgrade')).toBe(before);
  });

  it.each(['anon', 'authenticated'] as const)('denies every path to %s', async (role) => {
    const user = await createPgUser(pg, 0);
    const claim = await open(user, 1, 1, COINS_25);
    const attempts = [
      'SELECT * FROM public.roadmap_reward_claims',
      `UPDATE public.roadmap_reward_claims SET status = 'completed'`,
      'DELETE FROM public.roadmap_reward_claims',
      openSql(user, 2, 2, COINS_25),
      completeSql(claim, 'profile'),
      `SELECT public.fail_roadmap_claim('${user}', '${claim.delivery_id}', 'X')`,
    ];
    for (const sql of attempts)
      await expect(pg.run(sql, role)).rejects.toThrow('permission denied');
    expect(await readClaim(pg, claim.delivery_id)).toMatchObject({ status: 'pending' });

    // The functions run as their caller, so the errors above could come from the
    // table alone. Check that the role cannot even execute them.
    const granted = await pg.json<string[]>(
      `SELECT coalesce(jsonb_agg(proname), '[]') FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace AND proname LIKE '%roadmap_claim'
         AND has_function_privilege('${role}', oid, 'EXECUTE')`,
      'postgres',
    );
    expect(granted).toEqual([]);
  });

  it('gives the server only what it needs and pins the search path', async () => {
    const user = await createPgUser(pg, 0);
    const { delivery_id: id } = await open(user, 1, 1, COINS_25);
    for (const sql of [
      `UPDATE public.roadmap_reward_claims SET coins = 9999 WHERE delivery_id = '${id}'`,
      `UPDATE public.roadmap_reward_claims SET user_id = '${user}' WHERE delivery_id = '${id}'`,
      `DELETE FROM public.roadmap_reward_claims WHERE delivery_id = '${id}'`,
    ]) {
      await expect(pg.run(sql)).rejects.toThrow('permission denied');
    }
    const functions = await pg.json<{ definer: boolean; config: string[] }[]>(
      `SELECT jsonb_agg(jsonb_build_object('definer', prosecdef, 'config', proconfig))
       FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname LIKE '%roadmap_claim'`,
      'postgres',
    );
    expect(functions).toHaveLength(3);
    for (const fn of functions) {
      expect(fn).toEqual({ definer: false, config: ['search_path=""'] });
    }
    const rls = `SELECT relrowsecurity FROM pg_class WHERE relname = 'roadmap_reward_claims'`;
    expect(await pg.run(rls, 'postgres')).toBe('t');
  });
});

describe('open_roadmap_claim', () => {
  it('registers one first claim and one following claim under concurrency', async () => {
    const user = await createPgUser(pg, 0);
    const first = await parallel(10, () => open(user, 1, 1, COINS_25));
    const second = await parallel(10, () => open(user, 2, 2, { type: 'killucoins', coins: 50 }));

    for (const batch of [first, second]) {
      expect(new Set(batch.map((claim) => claim.delivery_id)).size).toBe(1);
      expect(batch.filter((claim) => claim.created)).toHaveLength(1);
    }
    expect(first[0].delivery_id).not.toBe(second[0].delivery_id);
    expect(await readStreak(pg, user)).toMatchObject({ current_streak: 2, total_claims: 2 });
  });

  it('keeps the decided reward when the calendar changes before a retry', async () => {
    const user = await createPgUser(pg, 0);
    const { created, ...claim } = await open(user, 1, 1, COINS_25);
    const { created: again, ...retry } = await open(user, 1, 1, {
      type: 'gacha_spin',
      tier: 'gold',
      spins: 1,
    });
    expect([created, again]).toEqual([true, false]);
    expect(retry).toEqual(claim);
  });

  it('completes a zero reward without a destination or a balance change', async () => {
    const user = await createPgUser(pg, 70);
    const coins = await open(user, 1, 1, { type: 'killucoins', coins: 0 });
    const spins = await open(user, 2, 2, { type: 'gacha_spin', tier: 'bronze', spins: 0 });
    for (const claim of [coins, spins]) {
      expect(claim).toMatchObject({ status: 'completed', destination: 'none', coins: 0 });
    }
    await expect(pg.run(completeSql(coins, 'profile'))).rejects.toThrow(
      'ROADMAP_DESTINATION_CONFLICT',
    );
    expect(await readProfileBalance(pg, user)).toBe(70);
  });

  it('rejects incompatible claims without consuming the streak', async () => {
    const user = await createPgUser(pg, 0);
    await open(user, 1, 1, COINS_25);
    const before = await readStreak(pg, user);
    const rejected: [string, string][] = [
      ['ROADMAP_STALE_CLAIM', openSql(user, 3, 2, COINS_25)],
      ['ROADMAP_INVALID_DAY', openSql(user, 2, 30, COINS_25)],
      ['claim_reward_shape', openSql(user, 2, 2, { type: 'achievement' })],
      ['claim_reward_shape', openSql(user, 2, 2, { type: 'gacha_spin', spins: 1 })],
      ['claim_reward_shape', openSql(user, 2, 2, { ...COINS_25, tier: 'gold', spins: 1 })],
      ['claim_spin_tier', openSql(user, 2, 2, { type: 'gacha_spin', tier: 'ultra', spins: 1 })],
      ['claim_coins', openSql(user, 2, 2, { type: 'killucoins', coins: -1 })],
    ];
    for (const [reason, sql] of rejected) await expect(pg.run(sql)).rejects.toThrow(reason);
    expect(await readStreak(pg, user)).toEqual(before);

    const unknown = randomUUID();
    await expect(open(unknown, 1, 1, COINS_25)).rejects.toThrow('user_daily_streaks_user_id_fkey');
  });

  it('spends a shield once and refuses to go below zero', async () => {
    const user = await createPgUser(pg, 0);
    await open(user, 1, 1, COINS_25);
    await parallel(5, () => open(user, 2, 2, COINS_25, true));
    expect(await readStreak(pg, user)).toMatchObject({ streak_shields: 2 });
    await open(user, 3, 3, COINS_25, true);
    await open(user, 4, 4, COINS_25, true);
    await expect(open(user, 5, 5, COINS_25, true)).rejects.toThrow('streak_shields');
    expect(await open(user, 5, 1, COINS_25)).toMatchObject({ claim_day: 1, streak_shields: 0 });
  });

  it('grants each prestige, title and the legend badge once across seven cycles', async () => {
    const user = await createPgUser(pg, 0);
    const payouts = [143_750, 162_500, 181_250, 200_000, 218_750, 237_500, 237_500];
    const names = ['bronce', 'plata', 'oro', 'diamante', 'esmeralda', 'iridium'];
    const unlocked: string[][] = [];
    const grants = () =>
      pg.run(`SELECT jsonb_agg(a ORDER BY achievement_id) FROM public.user_achievements a
              WHERE user_id = '${user}'`);
    let afterSix = '';

    for (const [index, coins] of payouts.entries()) {
      const day29 = 30 * index + 29;
      await pg.run(
        `INSERT INTO public.user_daily_streaks (user_id, current_streak, total_claims)
         VALUES ('${user}', 29, ${day29})
         ON CONFLICT (user_id) DO UPDATE SET current_streak = 29, total_claims = ${day29}`,
        'postgres',
      );
      const reward: Reward = { type: 'achievement', coins };
      const claims = await parallel(3, () => open(user, day29 + 1, 30, reward));
      expect(claims[0]).toMatchObject({ prestige_level: Math.min(index + 1, 6), coins });
      unlocked.push(claims[0].unlocked_achievements);
      if (index === 5) afterSix = await grants();
    }

    const ids = names.map((name) => [`prestige_${name}`]);
    expect(unlocked).toEqual([
      ...ids.slice(0, 5),
      ['legend_of_crystaltides', 'prestige_iridium'],
      [],
    ]);
    expect(await grants()).toBe(afterSix);
    const titles = await pg.json<string[]>(
      `SELECT jsonb_agg(title_name ORDER BY unlocked_at) FROM public.user_titles
       WHERE user_id = '${user}'`,
    );
    expect(titles).toEqual([
      'Prestigio Bronce',
      'Prestigio Plata',
      'Prestigio Oro',
      'Prestigio Diamante',
      'Prestigio Esmeralda',
      'Prestigio Iridium Mítico',
    ]);
  });

  it('rolls the streak back when an achievement cannot be written', async () => {
    const user = await createPgUser(pg, 0);
    await pg.run(
      `INSERT INTO public.user_daily_streaks (user_id, current_streak, total_claims)
       VALUES ('${user}', 29, 29);
       REVOKE INSERT ON public.user_titles FROM service_role`,
      'postgres',
    );
    const jackpot: Reward = { type: 'achievement', coins: 143_750 };
    try {
      await expect(open(user, 30, 30, jackpot)).rejects.toThrow('permission denied');
    } finally {
      await pg.run('GRANT INSERT ON public.user_titles TO service_role', 'postgres');
    }
    expect(await readStreak(pg, user)).toMatchObject({ total_claims: 29, prestige_level: 0 });
    expect(await open(user, 30, 30, jackpot)).toMatchObject({
      created: true,
      unlocked_achievements: ['prestige_bronce'],
    });
  });
});

describe('complete_roadmap_claim', () => {
  it('credits the profile once under concurrency and replays the same result', async () => {
    const user = await createPgUser(pg, 100);
    const claim = await open(user, 1, 1, COINS_25);
    const results = await parallel(10, () => pg.json<Claim>(completeSql(claim, 'profile')));
    for (const result of results) {
      expect(result).toMatchObject({ status: 'completed', balance_after: 125 });
    }
    expect(await readProfileBalance(pg, user)).toBe(125);

    // The receipt keeps its result even if the balance moves afterwards.
    await pg.run(`UPDATE public.profiles SET gacha_balance = 5 WHERE id = '${user}'`);
    expect(await pg.json<Claim>(completeSql(claim, 'profile'))).toEqual(results[0]);
    expect(await readProfileBalance(pg, user)).toBe(5);
  });

  it('leaves the credit and the receipt untouched if the session dies before commit', async () => {
    const user = await createPgUser(pg, null);
    const claim = await open(user, 1, 1, COINS_25);
    await expect(
      pg.run(
        `BEGIN; ${completeSql(claim, 'profile')}; SELECT pg_terminate_backend(pg_backend_pid())`,
        'postgres',
      ),
    ).rejects.toThrow('terminating connection');
    expect(await readClaim(pg, claim.delivery_id)).toMatchObject({ status: 'pending' });
    expect(
      await pg.run(`SELECT gacha_balance IS NULL FROM public.profiles WHERE id = '${user}'`),
    ).toBe('t');

    expect(await pg.json<Claim>(completeSql(claim, 'profile'))).toMatchObject({
      balance_after: 25,
    });
    expect(await readProfileBalance(pg, user)).toBe(25);
  });

  it('refuses another destination, another owner and a missing profile', async () => {
    const [user, other] = [await createPgUser(pg, 0), await createPgUser(pg, 0)];
    const claim = await open(user, 1, 1, COINS_25);
    await expect(pg.run(completeSql({ ...claim, user_id: other }, 'profile'))).rejects.toThrow(
      'ROADMAP_CLAIM_NOT_FOUND',
    );
    for (const sql of [completeSql(claim, 'tokens'), completeSql(claim, 'linked')]) {
      await expect(pg.run(sql)).rejects.toThrow('claim_settlement');
    }
    await pg.run(completeSql(claim, 'linked', 25));
    await expect(pg.run(completeSql(claim, 'profile'))).rejects.toThrow(
      'ROADMAP_DESTINATION_CONFLICT',
    );
    expect(await readProfileBalance(pg, user)).toBe(0);

    const second = await open(user, 2, 2, COINS_25);
    await pg.run(`DELETE FROM public.profiles WHERE id = '${user}'`, 'postgres');
    await expect(pg.run(completeSql(second, 'profile'))).rejects.toThrow(
      'ROADMAP_PROFILE_NOT_FOUND',
    );
    expect(await readClaim(pg, second.delivery_id)).toMatchObject({ status: 'pending' });
  });

  it('keeps failures visible until the claim is settled', async () => {
    const user = await createPgUser(pg, 0);
    const claim = await open(user, 1, 1, COINS_25);
    const fail = (error: string) =>
      pg.run(`SELECT public.fail_roadmap_claim('${user}', '${claim.delivery_id}', '${error}')`);
    expect(await fail('ECONNREFUSED')).toBe('t');
    expect(await fail('E'.repeat(500))).toBe('t');
    const pending = await readClaim(pg, claim.delivery_id);
    expect(pending).toMatchObject({ status: 'pending', attempts: 2 });
    expect(pending.last_error).toHaveLength(200);

    await pg.run(completeSql(claim, 'profile'));
    expect(await fail('LATE')).toBe('f');
    expect(await readClaim(pg, claim.delivery_id)).toMatchObject({
      status: 'completed',
      attempts: 2,
    });
  });
});
