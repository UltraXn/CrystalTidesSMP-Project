import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type mysql from 'mysql2/promise';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  syncMinecraftLink,
  unlinkAccount,
  unlinkDiscord,
} from '../../controllers/minecraftController.js';
import { claimDailyReward } from '../../controllers/roadmapController.js';
import { getGachaBalance, refundGachaBalance } from '../../services/gachaBalanceService.js';
import { createPgUser, linkAccount, readLinkedBalance } from './roadmapContract.js';
import type { RoadmapMySql, RoadmapPostgres } from './roadmapDatabases.js';
import {
  callAs,
  clearFaults,
  loseNextCommitReply,
  lostReply,
  startEngines,
  stopEngines,
  testSupabase,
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
afterEach(() => {
  clearFaults();
  vi.restoreAllMocks();
});
afterAll(stopEngines, 60_000);

const link = (user: string, uuid: string) => syncMinecraftLink(uuid, 'Steve', user);

/** The row CrystalCore keeps for a Minecraft account, linked or not. */
async function minecraftRow(values: Record<string, unknown> = {}) {
  const row = { minecraft_uuid: randomUUID(), minecraft_name: 'Steve', kills: 7, blocks_mined: 90 };
  await my.admin.query('INSERT INTO linked_accounts SET ?', [{ ...row, ...values }]);
  return String(values.minecraft_uuid ?? row.minecraft_uuid);
}

async function readRow(uuid: string) {
  const [rows] = await my.admin.query<mysql.RowDataPacket[]>(
    `SELECT minecraft_name, web_user_id, discord_id, discord_tag, gacha_balance, kills, blocks_mined
     FROM linked_accounts WHERE minecraft_uuid = ?`,
    [uuid],
  );
  return rows[0];
}

describe('linking from the website', () => {
  it('a first link adds the profile to the coins the Minecraft account already had', async () => {
    const user = await createPgUser(pg, 500);
    const uuid = await minecraftRow({ gacha_balance: 50 });
    await link(user, uuid);
    expect(await getGachaBalance(user)).toBe(550);
    expect(await readLinkedBalance(my.api, user)).toBe(550);
    expect(await readRow(uuid)).toMatchObject({ kills: 7, blocks_mined: 90 });
  });

  it('linking the same account again does not add the copy of the profile', async () => {
    const user = await createPgUser(pg, 500);
    const uuid = randomUUID();
    await link(user, uuid);
    await getGachaBalance(user);
    await link(user, uuid);
    expect(await getGachaBalance(user)).toBe(500);
  });

  it('changing the Minecraft account carries the row and not the copy', async () => {
    const user = await createPgUser(pg, 500);
    const [first, second] = [await minecraftRow(), await minecraftRow({ gacha_balance: 5 })];
    await link(user, first);
    await getGachaBalance(user);
    await link(user, second);
    expect(await getGachaBalance(user)).toBe(505);
    expect(await readRow(first)).toMatchObject({ web_user_id: null, gacha_balance: 0, kills: 7 });
  });

  it('changing the account before the profile was collected loses nothing', async () => {
    const user = await createPgUser(pg, 500);
    await link(user, randomUUID());
    await link(user, await minecraftRow({ gacha_balance: 5 }));
    expect(await getGachaBalance(user)).toBe(505);
  });

  it("claiming another user's account leaves each with their own coins", async () => {
    const [previous, next] = [await createPgUser(pg, 1), await createPgUser(pg, 500)];
    const uuid = await linkAccount(my.admin, previous, 900);
    await link(next, uuid);
    expect(await getGachaBalance(next)).toBe(500);
    expect(await getGachaBalance(previous)).toBe(900);
  });

  it('survives a lost commit reply', async () => {
    const user = await createPgUser(pg, 500);
    const uuid = randomUUID();
    loseNextCommitReply();
    await expect(link(user, uuid)).rejects.toThrow('Connection lost');
    await link(user, uuid);
    expect(await getGachaBalance(user)).toBe(500);
  });

  it('two links of the same user at once keep one account and one balance', async () => {
    const user = await createPgUser(pg, 500);
    const uuids = [randomUUID(), randomUUID()];
    await Promise.all(uuids.map((uuid) => link(user, uuid)));
    const owners = await Promise.all(uuids.map(async (uuid) => (await readRow(uuid))?.web_user_id));
    expect(owners.filter(Boolean)).toEqual([user]);
    expect(await getGachaBalance(user)).toBe(500);
  });

  it('two users claiming the same new account at once keep their own coins', async () => {
    for (let round = 0; round < 10; round += 1) {
      const users = [await createPgUser(pg, 500), await createPgUser(pg, 700)];
      const uuid = randomUUID();
      await Promise.all(users.map((user) => link(user, uuid)));
      expect(await getGachaBalance(users[0])).toBe(500);
      expect(await getGachaBalance(users[1])).toBe(700);
      const owner = (await readRow(uuid)).web_user_id;
      expect(users).toContain(owner);
    }
  });

  // InnoDB makes a second search by web user wait for the first link and then find
  // nothing, because the row it was waiting for no longer belongs to that user.
  describe('while the user moves to another account', () => {
    /** Runs `during` once a link holds the user's row, and lets the link finish afterwards. */
    async function moveAccount(during: (user: string, target: string) => Promise<unknown>) {
      const user = await createPgUser(pg, 1);
      const suffix = randomUUID().slice(1);
      const discordId = String(Date.now());
      await minecraftRow({
        minecraft_uuid: `f${suffix}`,
        web_user_id: user,
        gacha_balance: 300,
        discord_id: discordId,
        unlocked_tiers: '["ultra"]',
      });
      const target = await minecraftRow({ minecraft_uuid: `a${suffix}` });
      const blocker = await my.admin.getConnection();
      await blocker.beginTransaction();
      await blocker.query('SELECT 1 FROM linked_accounts WHERE minecraft_uuid = ? FOR UPDATE', [
        target,
      ]);
      const moving = link(user, target);
      await sleep(300);
      const waiting = during(user, target);
      // Long enough for a claim, which talks to PostgreSQL before it reaches the lock.
      await sleep(2000);
      await blocker.commit();
      blocker.release();
      await Promise.all([moving, waiting]);
      return { user, discordId };
    }

    const readOwn = async (user: string) => {
      const [rows] = await my.admin.query<mysql.RowDataPacket[]>(
        'SELECT discord_id, unlocked_tiers, gacha_balance FROM linked_accounts WHERE web_user_id = ?',
        [user],
      );
      return rows;
    };

    it.each([
      ['the same account', (user: string, target: string) => link(user, target)],
      ['a third account', async (user: string) => link(user, await minecraftRow())],
    ])('a second code for %s keeps coins, Discord and tiers', async (_name, second) => {
      const { user, discordId } = await moveAccount(second);
      expect(await getGachaBalance(user)).toBe(300);
      expect(await readOwn(user)).toEqual([
        { discord_id: discordId, unlocked_tiers: '["ultra"]', gacha_balance: 300 },
      ]);
    });

    it.each([
      ['a refund', (user: string) => refundGachaBalance(user, 25)],
      ['a claim', (user: string) => callAs(claimDailyReward, user)],
    ])('%s still pays the linked row', async (_name, credit) => {
      const { user } = await moveAccount(credit);
      expect(await readLinkedBalance(my.api, user)).toBe(325);
    });

    it('an unlink does not leave the new link behind', async () => {
      const { user } = await moveAccount((id) => callAs(unlinkAccount, id));
      expect(await readLinkedBalance(my.api, user)).toBeNull();
      expect(await getGachaBalance(user)).toBe(300);
    });
  });

  it('recognises its own row when the stored identifiers use other letter case', async () => {
    const user = await createPgUser(pg, 1);
    const uuid = await minecraftRow({ web_user_id: user.toUpperCase(), gacha_balance: 300 });
    await link(user, uuid.toUpperCase());
    expect(await getGachaBalance(user)).toBe(300);
    await link(user, uuid);
    expect(await getGachaBalance(user)).toBe(300);
    expect(await readRow(uuid)).toMatchObject({ gacha_balance: 300, kills: 7 });
  });

  it('pays once a claim that races with the first link', async () => {
    for (let round = 0; round < 5; round += 1) {
      const user = await createPgUser(pg, 500);
      await Promise.all([callAs(claimDailyReward, user), link(user, randomUUID())]);
      await callAs(claimDailyReward, user);
      expect(await getGachaBalance(user)).toBe(525);
      expect(await readLinkedBalance(my.api, user)).toBe(525);
    }
  });
});

describe('unlinking from the website', () => {
  let nextDiscordId = 123_456_789_012;
  const newDiscord = () => {
    nextDiscordId += 1;
    return { discord_id: String(nextDiscordId), discord_tag: 'steve' };
  };

  it('keeps the coins, and leaves stats and Discord with the Minecraft account', async () => {
    const discord = newDiscord();
    const user = await createPgUser(pg, 1);
    const uuid = await minecraftRow({ web_user_id: user, gacha_balance: 300, ...discord });

    expect((await callAs(unlinkAccount, user)).status).toBe(200);

    expect(await readRow(uuid)).toEqual({
      minecraft_name: 'Steve',
      web_user_id: null,
      ...discord,
      gacha_balance: 0,
      kills: 7,
      blocks_mined: 90,
    });
    expect(await getGachaBalance(user)).toBe(300);

    await link(user, uuid);
    expect(await getGachaBalance(user)).toBe(300);
    expect(await readRow(uuid)).toMatchObject({ web_user_id: user, ...discord });
  });

  it('does not hand the coins to whoever links the account next', async () => {
    const [previous, next] = [await createPgUser(pg, 0), await createPgUser(pg, 10)];
    const uuid = await linkAccount(my.admin, previous, 300);
    await callAs(unlinkAccount, previous);
    await link(next, uuid);
    expect(await getGachaBalance(next)).toBe(10);
    expect(await getGachaBalance(previous)).toBe(300);
  });

  it('finishes later when the profile cannot be written', async () => {
    const user = await createPgUser(pg, 1);
    await linkAccount(my.admin, user, 300);
    testSupabase.intercept = async () => lostReply;
    expect((await callAs(unlinkAccount, user)).status).toBe(200);
    clearFaults();
    expect(await getGachaBalance(user)).toBe(300);
  });

  it('unlinks once when the request is repeated or its commit reply is lost', async () => {
    const user = await createPgUser(pg, 1);
    await linkAccount(my.admin, user, 300);
    loseNextCommitReply();
    expect((await callAs(unlinkAccount, user)).status).toBe(500);
    await Promise.all([callAs(unlinkAccount, user), callAs(unlinkAccount, user)]);
    expect(await getGachaBalance(user)).toBe(300);
  });

  it('removing only Discord keeps the account linked and the coins in MySQL', async () => {
    const discord = newDiscord();
    const user = await createPgUser(pg, 1);
    const uuid = await minecraftRow({ web_user_id: user, gacha_balance: 300, ...discord });
    expect((await callAs(unlinkDiscord, user)).status).toBe(200);
    expect(await readRow(uuid)).toMatchObject({ web_user_id: user, discord_id: null });
    expect(await readLinkedBalance(my.api, user)).toBe(300);
  });

  it('keeps the coins of a Discord-only row, which older databases allow', async () => {
    await my.admin.query(
      'ALTER TABLE linked_accounts DROP PRIMARY KEY, MODIFY minecraft_uuid VARCHAR(36) NULL UNIQUE',
    );
    const user = await createPgUser(pg, 1);
    await my.admin.query('INSERT INTO linked_accounts SET ?', [
      { web_user_id: user, gacha_balance: 300, ...newDiscord() },
    ]);

    expect((await callAs(unlinkAccount, user)).status).toBe(200);
    expect(await readLinkedBalance(my.api, user)).toBe(300);
    expect((await callAs(unlinkDiscord, user)).status).toBe(200);
    expect(await readLinkedBalance(my.api, user)).toBeNull();
    expect(await getGachaBalance(user)).toBe(300);
  });
});
