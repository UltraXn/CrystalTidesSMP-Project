import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PG_MIGRATION, RoadmapPostgres } from './roadmapDatabases.js';

const MIGRATIONS = 'web-server/migrations';
const [PLAYER, RIVAL, OWNER] = ['a', 'b', 'c'].map(
  (c) => `${c.repeat(8)}-0000-4000-8000-000000000000`,
);

/** What a Supabase project has and the roadmap fixture does not need. */
const SUPABASE_EXTRAS = `
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE
    AS $$ SELECT current_setting('request.jwt.claim.role', true) $$;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

  ALTER TABLE public.profiles
    ADD COLUMN username TEXT,
    ADD COLUMN bio TEXT,
    ADD COLUMN role TEXT NOT NULL DEFAULT 'user',
    ADD COLUMN money BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN medals JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN reputation INT NOT NULL DEFAULT 0,
    ADD COLUMN prestige_constructor INT NOT NULL DEFAULT 0;

  CREATE TABLE public.player_stats (
    minecraft_username TEXT PRIMARY KEY,
    is_top1_constructor BOOLEAN NOT NULL DEFAULT false,
    is_top1_luchador BOOLEAN, is_top1_mercader BOOLEAN,
    is_top1_constancia BOOLEAN, is_top1_explorador BOOLEAN,
    prestige_constructor INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ
  );
  CREATE FUNCTION public.is_staff(uuid) RETURNS boolean LANGUAGE sql AS 'SELECT false';`;

/** Only the function: the rest of that migration needs tables of the whole site. */
const readPrestigeFunction = async () => {
  const file = new URL(
    `../../../../database/${MIGRATIONS}/20261004_fix_rls_idor_and_security_advisors.sql`,
    import.meta.url,
  );
  const sql = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n');
  const definition =
    /CREATE OR REPLACE FUNCTION public\.ascend_player_prestige[\s\S]*?\n\$\$;/.exec(sql);
  const grants = sql.match(/^(?:REVOKE|GRANT) .*ascend_player_prestige.*;$/gm);
  if (!definition || !grants) throw new Error('ascend_player_prestige is not where it was');
  return [definition[0], ...grants].join('\n');
};

let pg: RoadmapPostgres;

/** The same as supabase-js in the browser of `id`: it can send any statement. */
const asPlayer = (sql: string, id = PLAYER) =>
  pg.run(
    `SET request.jwt.claim.sub = '${id}'; SET request.jwt.claim.role = 'authenticated'; ${sql}`,
    'authenticated',
  );
const profileOf = (id: string) =>
  pg.json<Record<string, unknown>>(`SELECT to_jsonb(p) FROM public.profiles p WHERE id = '${id}'`);
const contentsOf = (table: string) =>
  pg.run(`SELECT coalesce(jsonb_agg(t ORDER BY t::text), '[]') FROM public.${table} t`, 'postgres');

beforeAll(async () => {
  pg = await RoadmapPostgres.start();
  await pg.apply('tests/roadmap_supabase_base.sql');
  await pg.run(SUPABASE_EXTRAS, 'postgres');
  for (const migration of [
    'create_karma_votes.sql',
    'security_hardening.sql',
    '20261017_align_profile_roles.sql',
    '20261017_protect_profile_economy_columns.sql',
    '20261017_user_totp_secrets.sql',
    '20261220_roadmap_streak_tables.sql',
  ]) {
    await pg.apply(`${MIGRATIONS}/${migration}`);
  }
  await pg.apply(PG_MIGRATION);
  await pg.apply(`${MIGRATIONS}/20261222_role_safeguards.sql`);
  await pg.run(await readPrestigeFunction(), 'postgres');
  await pg.apply(`${MIGRATIONS}/20261222_lock_reward_tables.sql`);
  // Running it twice must be harmless.
  await pg.apply(`${MIGRATIONS}/20261222_lock_reward_tables.sql`);
}, 180_000);

afterAll(() => pg?.stop());

beforeEach(async () => {
  await pg.run(
    `TRUNCATE auth.users, public.gacha_history, public.gacha_free_roll_claims, public.player_stats,
       public.system_logs, public.monthly_roadmap_config CASCADE;
     INSERT INTO auth.users VALUES ('${PLAYER}'), ('${RIVAL}'), ('${OWNER}');
     INSERT INTO public.profiles (id, username, role, gacha_balance) VALUES
       ('${PLAYER}', 'Player', 'user', 10), ('${RIVAL}', 'Rival', 'user', 20),
       ('${OWNER}', 'Owner', 'owner', 0);
     INSERT INTO public.player_stats (minecraft_username, is_top1_constructor) VALUES ('Best', true);
     INSERT INTO public.gacha_history (user_id, reward_id, reward_name, rarity, created_at)
       VALUES ('${PLAYER}', 'dirt', 'Dirt', 'common', now());
     INSERT INTO public.gacha_free_roll_claims VALUES ('${PLAYER}', 'bronze', now());
     INSERT INTO public.user_totp_secrets (user_id, secret_ciphertext) VALUES ('${PLAYER}', 'sealed');
     INSERT INTO public.system_logs (user_id, action) VALUES ('${PLAYER}', 'SECURITY/FORBIDDEN_ACTION')`,
    'postgres',
  );
});

describe('an ordinary account, writing to its own profile', () => {
  it.each([
    ['role', "'owner'"],
    ['role', "'helper'"],
    ['gacha_balance', '999999'],
    ['money', '999999'],
    ['medals', `'[1, 2]'`],
    ['reputation', '999'],
    ['prestige_constructor', '5'],
  ])('cannot change %s to %s', async (column, value) => {
    const before = await profileOf(PLAYER);

    await expect(
      asPlayer(`UPDATE public.profiles SET ${column} = ${value} WHERE id = '${PLAYER}'`),
    ).rejects.toThrow('42501');

    expect(await profileOf(PLAYER)).toEqual(before);
  });

  it('cannot hide the change behind one that is allowed', async () => {
    await expect(
      asPlayer(`UPDATE public.profiles SET bio = 'hi', role = 'owner' WHERE id = '${PLAYER}'`),
    ).rejects.toThrow('42501');
  });

  it('cannot start over with another role', async () => {
    await asPlayer(`DELETE FROM public.profiles WHERE id = '${PLAYER}'`).catch(() => {});
    await asPlayer(
      `INSERT INTO public.profiles (id, role) VALUES ('${PLAYER}', 'owner')
       ON CONFLICT (id) DO UPDATE SET role = 'owner'`,
    ).catch(() => {});

    expect(await profileOf(PLAYER)).toMatchObject({ role: 'user', gacha_balance: 10 });
  });

  it('can still edit the rest, and only there', async () => {
    await asPlayer(`UPDATE public.profiles SET bio = 'hello'`);

    expect(await profileOf(PLAYER)).toMatchObject({ bio: 'hello' });
    expect(await profileOf(RIVAL)).toMatchObject({ bio: null });
  });
});

describe('an ordinary account, granting itself rewards', () => {
  it.each([
    [
      'another prize',
      `INSERT INTO public.gacha_history (user_id, reward_id, reward_name, rarity, created_at)
       VALUES ('${PLAYER}', 'elytra', 'Elytra', 'mythic', now())`,
    ],
    ['a free roll again', `DELETE FROM public.gacha_free_roll_claims WHERE user_id = '${PLAYER}'`],
    ['an older free roll', `UPDATE public.gacha_free_roll_claims SET claimed_at = 'epoch'`],
    [
      'karma from another account',
      `INSERT INTO public.karma_votes VALUES ('${PLAYER}', '${RIVAL}')`,
    ],
    ['a streak', `INSERT INTO public.user_daily_streaks (user_id) VALUES ('${PLAYER}')`],
    ['an achievement', `INSERT INTO public.user_achievements (user_id) VALUES ('${PLAYER}')`],
    ['a title', `INSERT INTO public.user_titles (user_id) VALUES ('${PLAYER}')`],
    [
      'a daily reward',
      `SELECT public.open_roadmap_claim('${PLAYER}', 1, 1, false, 'killucoins', 500, null, 0)`,
    ],
    ['better daily rewards', 'INSERT INTO public.monthly_roadmap_config DEFAULT VALUES'],
    ['a prestige', `SELECT public.ascend_player_prestige('Player', 'constructor')`],
  ])('is refused %s', async (_what, sql) => {
    await expect(asPlayer(sql)).rejects.toThrow('42501');
  });

  it.each([
    ['gacha_history', 'DELETE FROM public.gacha_history'],
    ['user_totp_secrets', 'DELETE FROM public.user_totp_secrets'],
    ['system_logs', 'DELETE FROM public.system_logs'],
    ['system_logs', `INSERT INTO public.system_logs (action) VALUES ('forged')`],
  ])('cannot clean its trail in %s', async (table, sql) => {
    const before = await contentsOf(table);

    await asPlayer(sql).catch(() => {});

    expect(await contentsOf(table)).toBe(before);
  });

  it('is told that the gacha tables are not for clients, signed in or not', async () => {
    for (const table of ['gacha_history', 'gacha_free_roll_claims']) {
      await expect(asPlayer(`SELECT * FROM public.${table}`)).rejects.toThrow('42501');
      await expect(pg.run(`SELECT * FROM public.${table}`, 'anon')).rejects.toThrow('42501');
    }
  });

  it('cannot take the prestige of the best player by using their name', async () => {
    await asPlayer(`UPDATE public.profiles SET username = 'best' WHERE id = '${PLAYER}'`);

    await asPlayer(`SELECT public.ascend_player_prestige('Best', 'constructor')`).catch(() => {});

    expect(await profileOf(PLAYER)).toMatchObject({ prestige_constructor: 0 });
  });
});

describe('the web server', () => {
  it('keeps every operation it uses', async () => {
    await pg.run(
      `UPDATE public.profiles SET role = 'helper', medals = '[1]', gacha_balance = 30
         WHERE id = '${PLAYER}';
       INSERT INTO public.gacha_history (user_id, reward_id, reward_name, rarity, created_at)
         VALUES ('${PLAYER}', 'elytra', 'Elytra', 'mythic', now());
       UPDATE public.gacha_free_roll_claims SET claimed_at = now();
       DELETE FROM public.gacha_free_roll_claims WHERE user_id = '${PLAYER}';
       INSERT INTO public.gacha_free_roll_claims VALUES ('${PLAYER}', 'silver', now());
       INSERT INTO public.system_logs (user_id, action) VALUES ('${OWNER}', 'ADMIN/ACTION_EXECUTED')`,
    );

    expect(await profileOf(PLAYER)).toMatchObject({
      role: 'helper',
      medals: [1],
      gacha_balance: 30,
    });
    expect(await pg.run('SELECT count(*) FROM public.gacha_history')).toBe('2');
    expect(await pg.run('SELECT count(*) FROM public.gacha_free_roll_claims')).toBe('1');
  });

  it('may still raise a prestige', async () => {
    await pg.run(
      `SET request.jwt.claim.role = 'service_role';
       SELECT public.ascend_player_prestige('Best', 'constructor')`,
    );

    expect(await pg.run('SELECT prestige_constructor FROM public.player_stats')).toBe('1');
  });
});
