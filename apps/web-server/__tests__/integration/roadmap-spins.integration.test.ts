import { randomUUID } from 'node:crypto';
import type mysql from 'mysql2/promise';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getGachaStatus, rollGacha } from '../../services/gachaService.js';
import { createPgUser, linkAccount, readLinkedBalance, readSpins } from './roadmapContract.js';
import type { RoadmapMySql, RoadmapPostgres } from './roadmapDatabases.js';
import { clearFaults, loseNextCommitReply, startEngines, stopEngines } from './roadmapServices.js';

vi.mock('../../config/database.js', async () => ({
  default: (await import('./roadmapServices.js')).testPool,
}));
vi.mock('../../config/supabaseClient.js', async () => ({
  default: (await import('./roadmapServices.js')).testSupabase,
}));
vi.mock('../../services/websocketService.js', () => ({ sendToAll: vi.fn() }));

let pg: RoadmapPostgres;
let my: RoadmapMySql;

beforeAll(async () => {
  ({ pg, my } = await startEngines());
}, 180_000);
beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => {
  clearFaults();
  vi.restoreAllMocks();
});
afterAll(stopEngines, 60_000);

const BRONZE_COST = 100;

/** Marks the free roll of `tier` as used `hours` ago. */
const spendFreeRoll = (user: string, tier = 'bronze', hours = 0) =>
  pg.run(
    `INSERT INTO public.gacha_free_roll_claims
     VALUES ('${user}', '${tier}', now() - interval '${hours} hours')
     ON CONFLICT (user_id, tier_id) DO UPDATE SET claimed_at = excluded.claimed_at`,
    'postgres',
  );

const giveSpins = (user: string, tier: string, available: number) =>
  my.admin.query('INSERT INTO roadmap_spin_balances VALUES (?, ?, ?)', [user, tier, available]);

interface PlayerOptions {
  balance?: number;
  spins?: number;
  freeRoll?: boolean;
}

async function player({ balance = 1000, spins = 0, freeRoll = false }: PlayerOptions = {}) {
  const user = await createPgUser(pg, balance);
  await linkAccount(my.admin, user, balance);
  if (spins) await giveSpins(user, 'bronze', spins);
  if (!freeRoll) await spendFreeRoll(user);
  return user;
}

const roll = (user: string, quantity: number, request = randomUUID(), tier = 'bronze') =>
  rollGacha({ actorId: user, requestId: request }, user, tier, quantity);

async function countRows(table: string, user: string) {
  const column = table === 'gacha_roll_receipts' ? 'actor_id' : 'web_user_id';
  const [rows] = await my.admin.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS total FROM ?? WHERE ?? = ?',
    [table, column, user],
  );
  return Number(rows[0].total);
}

const countFreeRolls = async (user: string) =>
  Number(
    await pg.run(`SELECT count(*) FROM public.gacha_free_roll_claims WHERE user_id = '${user}'`),
  );

describe('paying a roll', () => {
  it.each([
    ['enough spins', { spins: 5 }, 3, { spins: 2, balance: 1000, spinsUsed: 3 }],
    ['some spins', { spins: 2 }, 5, { spins: 0, balance: 700, spinsUsed: 2 }],
    ['no spins', {}, 3, { spins: undefined, balance: 700, spinsUsed: 0 }],
    [
      'a free roll, then spins, then coins',
      { spins: 2, freeRoll: true },
      5,
      { spins: 0, balance: 800, spinsUsed: 2 },
    ],
    [
      'only the free roll',
      { spins: 2, freeRoll: true },
      1,
      { spins: 2, balance: 1000, spinsUsed: 0 },
    ],
  ])('with %s', async (_name, options, quantity, expected) => {
    const user = await player(options);

    const result = await roll(user, quantity);

    expect(result.results).toHaveLength(quantity);
    expect(result).toMatchObject({ newBalance: expected.balance, spinsUsed: expected.spinsUsed });
    expect(await readLinkedBalance(my.api, user)).toBe(expected.balance);
    expect((await readSpins(my.api, user)).bronze).toBe(expected.spins);
  });

  it('repeats the stored result without spending again', async () => {
    const user = await player({ spins: 2 });
    const request = randomUUID();
    const first = await roll(user, 3, request);
    expect(await roll(user, 3, request)).toEqual(first);
    expect(first).toMatchObject({ newBalance: 1000 - BRONZE_COST, spinsUsed: 2 });
    expect(await readLinkedBalance(my.api, user)).toBe(900);
    expect(await countRows('roadmap_spin_redemptions', user)).toBe(1);
  });

  it('spends once when the commit reply is lost', async () => {
    const user = await player({ spins: 3 });
    const request = randomUUID();
    loseNextCommitReply();
    await expect(roll(user, 2, request)).rejects.toThrow('Connection lost');
    expect(await roll(user, 2, request)).toMatchObject({ newBalance: 1000, spinsUsed: 2 });
    expect(await readSpins(my.api, user)).toEqual({ bronze: 1 });
  });

  it('keeps spins and the free roll when the coins are not enough', async () => {
    const user = await player({ balance: 150, spins: 2, freeRoll: true });
    await expect(roll(user, 5)).rejects.toThrow('INSUFFICIENT_BALANCE');
    expect(await readSpins(my.api, user)).toEqual({ bronze: 2 });
    expect(await readLinkedBalance(my.api, user)).toBe(150);
    expect(await countRows('roadmap_spin_redemptions', user)).toBe(0);
    expect(await countRows('gacha_roll_receipts', user)).toBe(0);
    expect(await countFreeRolls(user)).toBe(0);
  });

  it('never spends the same spin twice when rolls compete', async () => {
    const user = await player({ balance: 0, spins: 2 });
    const rolls = await Promise.allSettled(Array.from({ length: 6 }, () => roll(user, 1)));
    const won = rolls.filter((result) => result.status === 'fulfilled').length;
    expect(won).toBeGreaterThanOrEqual(1);
    expect((await readSpins(my.api, user)).bronze).toBe(2 - won);
    expect(await countRows('roadmap_spin_redemptions', user)).toBe(won);
  });
});

describe('whose spins pay', () => {
  it('an admin rolling for someone else charges coins, as before', async () => {
    const [admin, owner] = [await player({ spins: 4 }), await player({ spins: 4 })];
    const result = await rollGacha(
      { actorId: admin, requestId: randomUUID() },
      owner,
      'bronze',
      2,
      true,
      undefined,
      true,
    );
    expect(result).toMatchObject({ newBalance: 800, spinsUsed: 0 });
    expect(await readSpins(my.api, owner)).toEqual({ bronze: 4 });
    expect(await readSpins(my.api, admin)).toEqual({ bronze: 4 });
  });

  it('an admin test that charges nothing spends nothing', async () => {
    const admin = await player({ spins: 4 });
    const receipt = { actorId: admin, requestId: randomUUID() };
    const result = await rollGacha(receipt, admin, 'bronze', 2, true, 'win');
    expect(result).toMatchObject({ newBalance: 1000, spinsUsed: 0 });
    expect(await readSpins(my.api, admin)).toEqual({ bronze: 4 });
  });

  it('needs a linked Minecraft account and the spins of that tier', async () => {
    const unlinked = await createPgUser(pg, 1000);
    await giveSpins(unlinked, 'bronze', 1);
    await expect(roll(unlinked, 1)).rejects.toThrow('ACCOUNT_NOT_LINKED');
    expect(await readSpins(my.api, unlinked)).toEqual({ bronze: 1 });

    const user = await player({ spins: 1 });
    await spendFreeRoll(user, 'silver');
    expect(await roll(user, 1, randomUUID(), 'silver')).toMatchObject({ newBalance: 0 });
    expect(await readSpins(my.api, user)).toEqual({ bronze: 1 });
  });

  it('ultra still needs its unlock', async () => {
    const user = await player({ spins: 1 });
    await expect(roll(user, 1, randomUUID(), 'ultra')).rejects.toThrow('TIER_LOCKED');
    await my.admin.query('UPDATE linked_accounts SET unlocked_tiers = ? WHERE web_user_id = ?', [
      '["ultra"]',
      user,
    ]);
    expect(await roll(user, 1, randomUUID(), 'ultra')).toMatchObject({ spinsUsed: 0 });
    await expect(roll(user, 1, randomUUID(), 'ultra')).rejects.toThrow('TIER_LOCKED');
    expect(await readSpins(my.api, user)).toEqual({ bronze: 1 });
  });
});

describe('gacha status', () => {
  it('adds the spins of each tier to what it already returned', async () => {
    const user = await player({ spins: 2 });
    await giveSpins(user, 'iridium', 1);
    expect(await getGachaStatus(user)).toEqual({
      balance: 1000,
      unlockedTiers: [],
      tiers: expect.objectContaining({ bronze: { hasFreeRoll: false, cooldownHours: 6 } }),
      spins: { bronze: 2, silver: 0, gold: 0, iridium: 1 },
    });
  });

  it('spending spins does not postpone the free roll', async () => {
    const user = await player({ spins: 3 });
    expect(await roll(user, 1)).toMatchObject({ spinsUsed: 1 });
    // The free roll was used 7 hours ago and comes back every 6.
    await spendFreeRoll(user, 'bronze', 7);

    expect((await getGachaStatus(user)).tiers.bronze.hasFreeRoll).toBe(true);
    expect(await roll(user, 1)).toMatchObject({ spinsUsed: 0, newBalance: 1000 });
    expect(await readSpins(my.api, user)).toEqual({ bronze: 2 });
  });
});
