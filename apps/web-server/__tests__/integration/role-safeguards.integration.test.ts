import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RoadmapPostgres } from './roadmapDatabases.js';

const MIGRATION = 'web-server/migrations/20261222_role_safeguards.sql';
const LAST_OWNER = /CT001/;
const [ALICE, BOB, CAROL] = ['a', 'b', 'c'].map(
  (c) => `${c.repeat(8)}-0000-4000-8000-000000000000`,
);

let pg: RoadmapPostgres;

const setPeople = async (roles: Record<string, string>) => {
  await pg.run('TRUNCATE auth.users CASCADE', 'postgres');
  for (const [id, role] of Object.entries(roles)) {
    await pg.run(
      `INSERT INTO auth.users VALUES ('${id}'); INSERT INTO public.profiles (id, role) VALUES ('${id}', '${role}')`,
      'postgres',
    );
  }
};
const setRole = (id: string, role: string) =>
  pg.run(`UPDATE public.profiles SET role = '${role}' WHERE id = '${id}'`);
const roleOf = (id: string) => pg.run(`SELECT role FROM public.profiles WHERE id = '${id}'`);
const countOwners = () =>
  pg.run("SELECT count(*) FROM public.profiles WHERE role IN ('owner', 'neroferno', 'killuwu')");

beforeAll(async () => {
  pg = await RoadmapPostgres.start();
  await pg.apply('tests/roadmap_supabase_base.sql');
  await pg.run(
    "ALTER TABLE public.profiles ADD COLUMN role TEXT NOT NULL DEFAULT 'user'",
    'postgres',
  );
  await pg.apply('web-server/migrations/20261017_align_profile_roles.sql');
});

afterAll(() => pg?.stop());

describe('20261222_role_safeguards.sql', () => {
  it('changes nothing while somebody still has the killu role', async () => {
    await setPeople({ [ALICE]: 'killu' });

    await expect(pg.apply(MIGRATION)).rejects.toThrow(/profiles_role_check/);

    await setRole(ALICE, 'user');
    await setRole(ALICE, 'killu');
    expect(await roleOf(ALICE)).toBe('killu');
  });

  describe('once applied', () => {
    beforeAll(async () => {
      await setPeople({ [ALICE]: 'neroferno' });
      await pg.apply(MIGRATION);
      // Running it twice must be harmless.
      await pg.apply(MIGRATION);
    });

    beforeEach(() => setPeople({ [ALICE]: 'neroferno', [BOB]: 'user', [CAROL]: 'helper' }));

    it('refuses the killu role and accepts killuwu', async () => {
      await expect(setRole(BOB, 'killu')).rejects.toThrow(/profiles_role_check/);
      await setRole(BOB, 'killuwu');
      expect(await roleOf(BOB)).toBe('killuwu');
    });

    it('refuses to demote the last owner, whatever the equivalent role', async () => {
      await expect(setRole(ALICE, 'admin')).rejects.toThrow(LAST_OWNER);
      await setRole(ALICE, 'owner');
      await expect(setRole(ALICE, 'user')).rejects.toThrow(LAST_OWNER);
      expect(await roleOf(ALICE)).toBe('owner');
    });

    it('refuses to delete the account of the last owner', async () => {
      const remove = () => pg.run(`DELETE FROM auth.users WHERE id = '${ALICE}'`, 'postgres');

      await expect(remove()).rejects.toThrow(LAST_OWNER);
      expect(await countOwners()).toBe('1');
    });

    it('lets an owner go once there is another one', async () => {
      await setRole(BOB, 'killuwu');
      await setRole(ALICE, 'user');

      expect(await roleOf(ALICE)).toBe('user');
      await expect(setRole(BOB, 'user')).rejects.toThrow(LAST_OWNER);
    });

    it('refuses to demote every owner in one statement', async () => {
      await setRole(BOB, 'owner');

      await expect(pg.run("UPDATE public.profiles SET role = 'user'")).rejects.toThrow(LAST_OWNER);
      expect(await countOwners()).toBe('2');
    });

    it('two owners demoting each other at once leave one of them', async () => {
      await setRole(BOB, 'owner');
      const demoteSlowly = (id: string) =>
        pg.run(
          `BEGIN; UPDATE public.profiles SET role = 'user' WHERE id = '${id}'; SELECT pg_sleep(1); COMMIT`,
        );

      const results = await Promise.allSettled([demoteSlowly(ALICE), demoteSlowly(BOB)]);

      expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(await countOwners()).toBe('1');
    });

    it('does not get in the way of any other role change', async () => {
      await setRole(CAROL, 'moderator');
      expect(await roleOf(CAROL)).toBe('moderator');
    });
  });
});
