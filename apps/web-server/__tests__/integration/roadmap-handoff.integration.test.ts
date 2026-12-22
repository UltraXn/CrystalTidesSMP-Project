import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type mysql from 'mysql2/promise';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimDailyReward } from '../../controllers/roadmapController.js';
import {
  changeBalance,
  deductGachaBalance,
  getGachaBalance,
  refundGachaBalance,
  syncSupabaseBalance,
} from '../../services/gachaBalanceService.js';
import { rollGacha } from '../../services/gachaService.js';
import {
  createPgUser,
  linkAccount,
  readLinkedBalance,
  readProfileBalance,
} from './roadmapContract.js';
import type { RoadmapMySql, RoadmapPostgres } from './roadmapDatabases.js';
import { pluginLink, pluginUnlink } from './roadmapPlugin.js';
import {
  callAs,
  clearFaults,
  interceptOnce,
  loseNextCommitReply,
  lostReply,
  startEngines,
  stopEngines,
  testPool,
  testSupabase,
} from './roadmapServices.js';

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

const claim = (user: string) => callAs(claimDailyReward, user);

async function readHandoff(user: string) {
  const [rows] = await my.admin.query<mysql.RowDataPacket[]>(
    'SELECT balance, include_profile FROM web_balance_handoffs WHERE web_user_id = ?',
    [user],
  );
  return rows[0];
}

const addInGame = (uuid: string, coins: number) =>
  my.admin.query(
    'UPDATE linked_accounts SET gacha_balance = gacha_balance + ? WHERE minecraft_uuid = ?',
    [coins, uuid],
  );

/** 500 KC in the profile, linked in game and not seen by the website since. */
async function linkedInGame(profile: number | null = 500) {
  const user = await createPgUser(pg, profile);
  const uuid = randomUUID();
  await pluginLink(my.admin, user, uuid);
  return { user, uuid };
}

/** 300 KC in the row and an old copy of 120 in the profile, unlinked in game. */
async function unlinkedInGame() {
  const user = await createPgUser(pg, 120);
  const uuid = await linkAccount(my.admin, user, 300);
  await pluginUnlink(my.admin, uuid);
  return { user, uuid };
}

/** Linked with 500 KC in the profile, earned 40 in game and unlinked before any web visit. */
async function linkedAndUnlinkedInGame() {
  const { user, uuid } = await linkedInGame();
  await addInGame(uuid, 40);
  await pluginUnlink(my.admin, uuid);
  return { user, uuid };
}

describe('settling what the plugin left to move', () => {
  it('a first link in game keeps the 500 KC of the profile, neither 0 nor 1000', async () => {
    const { user } = await linkedInGame();
    expect(await getGachaBalance(user)).toBe(500);
    expect(await getGachaBalance(user)).toBe(500);
    expect(await readLinkedBalance(my.api, user)).toBe(500);
    expect(await readHandoff(user)).toBeUndefined();
  });

  it('an unlink in game moves the coins of the row over the old copy', async () => {
    const { user } = await unlinkedInGame();
    expect(await getGachaBalance(user)).toBe(300);
    expect(await readProfileBalance(pg, user)).toBe(300);
    expect(await readHandoff(user)).toBeUndefined();
  });

  it('a link and unlink in game add the profile and the row', async () => {
    const { user } = await linkedAndUnlinkedInGame();
    expect(await getGachaBalance(user)).toBe(540);
    expect(await readProfileBalance(pg, user)).toBe(540);
    expect(await readHandoff(user)).toBeUndefined();
  });

  it('treats a NULL profile balance as zero', async () => {
    const { user, uuid } = await linkedInGame(null);
    await addInGame(uuid, 40);
    expect(await getGachaBalance(user)).toBe(40);
  });

  it('keeps the coins handed off when the profile does not exist', async () => {
    const { user } = await unlinkedInGame();
    await pg.run(`DELETE FROM public.profiles WHERE id = '${user}'`, 'postgres');
    await expect(getGachaBalance(user)).rejects.toThrow();
    expect(await readHandoff(user)).toMatchObject({ balance: 300 });
  });

  const situations = { linkedInGame, unlinkedInGame, linkedAndUnlinkedInGame };
  const expected = { linkedInGame: 500, unlinkedInGame: 300, linkedAndUnlinkedInGame: 540 };
  const names = Object.keys(situations) as (keyof typeof situations)[];

  it.each(names)('%s: simultaneous requests settle once', async (name) => {
    const { user } = await situations[name]();
    const balances = await Promise.all(Array.from({ length: 6 }, () => getGachaBalance(user)));
    expect(new Set(balances)).toEqual(new Set([expected[name]]));
    expect(await getGachaBalance(user)).toBe(expected[name]);
  });

  const interruptions: [string, () => void][] = [
    ['the first commit reply', loseNextCommitReply],
    [
      'the second commit',
      () => {
        let commits = 0;
        testPool.commit = async (run) => {
          commits += 1;
          if (commits === 2) throw Object.assign(new Error('down'), { code: 'ECONNRESET' });
          await run();
        };
      },
    ],
    ['the profile read', () => interceptOnce('select:profiles', async () => lostReply)],
    ['the profile write', () => interceptOnce('update:profiles', async () => lostReply)],
    [
      'the profile write reply',
      () => interceptOnce('update:profiles', (run) => run().then(() => lostReply)),
    ],
  ];

  it.each(
    names.flatMap((name) => interruptions.map(([step, fault]) => [name, step, fault] as const)),
  )('%s: recovers after losing %s', async (name, _step, interrupt) => {
    const { user } = await situations[name]();
    interrupt();
    await getGachaBalance(user).catch(() => {});
    clearFaults();
    expect(await getGachaBalance(user)).toBe(expected[name]);
    expect(await getGachaBalance(user)).toBe(expected[name]);
    expect(await readHandoff(user)).toBeUndefined();
  });
});

describe('nothing touches a balance before it is settled', () => {
  it('claims right after unlinking in game, before any other read', async () => {
    const { user } = await unlinkedInGame();
    expect((await claim(user)).body.data).toMatchObject({ newBalance: 325 });
    expect(await getGachaBalance(user)).toBe(325);
  });

  it('claims right after linking in game', async () => {
    const { user } = await linkedInGame();
    expect((await claim(user)).body.data).toMatchObject({ newBalance: 525 });
    expect(await readLinkedBalance(my.api, user)).toBe(525);
  });

  it.each([
    ['linked', linkedInGame, 500],
    ['unlinked', unlinkedInGame, 300],
  ])('charges and refunds over the whole balance (%s)', async (_name, situation, total) => {
    const { user } = await situation();
    expect(await deductGachaBalance(user, total)).toBe(0);
    await refundGachaBalance(user, 10);
    expect(await getGachaBalance(user)).toBe(10);
  });

  it('rolls with the coins that were in the profile', async () => {
    const { user } = await linkedInGame();
    const receipt = { actorId: user, requestId: randomUUID() };
    const result = await rollGacha(receipt, user, 'bronze', 3, true, 'loss', true);
    // One free roll and two paid ones.
    expect(result.newBalance).toBe(300);
    expect(await getGachaBalance(user)).toBe(300);
  });

  it('never copies MySQL over a profile that is still to be collected', async () => {
    const { user } = await linkedInGame();
    await syncSupabaseBalance(user);
    expect(await readProfileBalance(pg, user)).toBe(500);
    expect(await getGachaBalance(user)).toBe(500);
  });

  it('collects a claim that was already decided for the profile', async () => {
    const user = await createPgUser(pg, 500);
    interceptOnce('rpc:complete_roadmap_claim', async () => lostReply);
    expect((await claim(user)).status).toBe(500);
    await pluginLink(my.admin, user, randomUUID());

    expect(await getGachaBalance(user)).toBe(525);
    expect((await claim(user)).body.error?.code).toBe('COOLDOWN_ACTIVE');
    expect(await readLinkedBalance(my.api, user)).toBe(525);
  });

  it('settles an unlink that happens between opening and delivering a claim', async () => {
    const user = await createPgUser(pg, 120);
    const uuid = await linkAccount(my.admin, user, 300);
    interceptOnce('rpc:open_roadmap_claim', async (run) => {
      const opened = await run();
      await pluginUnlink(my.admin, uuid);
      return opened;
    });

    expect((await claim(user)).body.data).toMatchObject({ newBalance: 325 });
    expect(await getGachaBalance(user)).toBe(325);
  });

  it.each([
    ['links', false],
    ['links and unlinks', true],
  ])('keeps a profile claim when the player %s before it is paid', async (_name, unlinks) => {
    const user = await createPgUser(pg, 500);
    const uuid = randomUUID();
    let seen = 0;
    interceptOnce('rpc:complete_roadmap_claim', async (run) => {
      await pluginLink(my.admin, user, uuid);
      if (unlinks) await pluginUnlink(my.admin, uuid);
      // Another request settles while this one has not paid yet.
      seen = await getGachaBalance(user);
      return run();
    });

    expect((await claim(user)).status).toBe(200);
    expect(seen).toBe(525);
    expect(await getGachaBalance(user)).toBe(525);
  });

  it('pays once when a claim, a link and an unlink in game overlap', async () => {
    for (let round = 0; round < 5; round += 1) {
      const user = await createPgUser(pg, 500);
      const uuid = randomUUID();
      await Promise.all([
        claim(user),
        getGachaBalance(user),
        pluginLink(my.admin, user, uuid)
          .then(() => addInGame(uuid, 40))
          .then(() => pluginUnlink(my.admin, uuid)),
      ]);
      await claim(user);
      expect(await getGachaBalance(user)).toBe(565);
    }
  });
});

describe('accounts without anything to settle', () => {
  it('reads a linked balance without asking PostgreSQL', async () => {
    const user = await createPgUser(pg, 1);
    await linkAccount(my.admin, user, 80);
    const asked: string[] = [];
    testSupabase.intercept = (operation, run) => {
      asked.push(operation);
      return run();
    };
    expect(await getGachaBalance(user)).toBe(80);
    expect(asked).toEqual([]);
    await changeBalance(user, 5);
    expect(asked).toEqual(['update:profiles']);
  });
});

describe('sessions that start in READ COMMITTED', () => {
  it('a credit to the profile holds back a link that would miss it', async () => {
    const user = await createPgUser(pg, 500);
    let linked: Promise<unknown> = Promise.resolve();
    interceptOnce('update:profiles', async (run) => {
      linked = pluginLink(my.admin, user, randomUUID()).then(() => getGachaBalance(user));
      await Promise.race([linked, sleep(1500)]);
      return run();
    });
    await refundGachaBalance(user, 40);
    await linked;
    expect(await getGachaBalance(user)).toBe(540);
  });
});

describe('late copies', () => {
  it('a slow copy never overwrites coins credited after an unlink', async () => {
    const user = await createPgUser(pg, 0);
    const uuid = await linkAccount(my.admin, user, 100);
    let release = () => {};
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    let copying = () => {};
    const started = new Promise<void>((resolve) => {
      copying = resolve;
    });
    interceptOnce('update:profiles', async (run) => {
      copying();
      await slow;
      return run();
    });

    const spend = changeBalance(user, -30);
    await started;
    const unlinkAndClaim = pluginUnlink(my.admin, uuid).then(() => claim(user));
    // Without a lock the claim would finish first and the copy would erase it.
    await Promise.race([unlinkAndClaim, sleep(2500)]);
    release();
    await Promise.all([spend, unlinkAndClaim]);

    expect(await getGachaBalance(user)).toBe(95);
    expect(await readProfileBalance(pg, user)).toBe(95);
  });
});
