import crypto from 'node:crypto';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import {
  planMinecraftLink,
  syncMinecraftLink,
  type LinkRow,
} from '../controllers/minecraftController.js';
import { FakeSupabase } from './helpers/fakeSupabase.js';
import { signInAs } from './helpers/signInAs.js';

const USER = 'web-user-a';
const OTHER_USER = 'web-user-b';
const UUID_X = '11111111-1111-1111-1111-111111111111';
const UUID_Y = '22222222-2222-2222-2222-222222222222';

const row = (overrides: Partial<LinkRow>): LinkRow => ({
  minecraft_uuid: null,
  web_user_id: null,
  discord_id: null,
  discord_tag: null,
  gacha_balance: 0,
  unlocked_tiers: null,
  ...overrides,
});

const sqlOf = (plan: ReturnType<typeof planMinecraftLink>) => plan.map((s) => s.sql);

const INSERT_LINK =
  'INSERT INTO linked_accounts (minecraft_uuid, minecraft_name, web_user_id, discord_id, discord_tag, gacha_balance, unlocked_tiers) VALUES (?, ?, ?, ?, ?, ?, ?)';

describe('planMinecraftLink', () => {
  it('re-linking the same account only refreshes the name: no row is deleted, the balance is untouched', () => {
    const mine = row({ minecraft_uuid: UUID_X, web_user_id: USER, gacha_balance: 5000 });

    const plan = planMinecraftLink(mine, mine, UUID_X, 'Steve', USER);

    expect(plan).toEqual([
      {
        sql: 'UPDATE linked_accounts SET minecraft_name = ? WHERE minecraft_uuid = ?',
        params: ['Steve', UUID_X],
      },
    ]);
  });

  it('claims a plugin-only row in place, keeping its coins and Discord link', () => {
    const pluginRow = row({
      minecraft_uuid: UUID_X,
      discord_id: 'discord-x',
      discord_tag: 'steve',
      gacha_balance: 300,
    });

    const plan = planMinecraftLink(undefined, pluginRow, UUID_X, 'Steve', USER);

    expect(plan).toHaveLength(1);
    expect(plan[0].sql).toMatch(
      /^UPDATE linked_accounts SET minecraft_name = \?, web_user_id = \?/,
    );
    expect(plan[0].params).toEqual(['Steve', USER, 'discord-x', 'steve', 300, null, UUID_X]);
  });

  it("does not hand another web user's coins or Discord link to the new owner", () => {
    const theirs = row({
      minecraft_uuid: UUID_X,
      web_user_id: OTHER_USER,
      discord_id: 'discord-b',
      discord_tag: 'bob',
      gacha_balance: 900,
    });

    const plan = planMinecraftLink(undefined, theirs, UUID_X, 'Steve', USER);

    expect(plan).toHaveLength(1);
    expect(plan[0].params).toEqual(['Steve', USER, null, null, 0, null, UUID_X]);
  });

  it('switching Minecraft accounts releases the old row first and carries balance and Discord over', () => {
    const oldRow = row({
      minecraft_uuid: UUID_Y,
      web_user_id: USER,
      discord_id: 'discord-a',
      discord_tag: 'alice',
      gacha_balance: 1200,
    });
    const pluginRow = row({ minecraft_uuid: UUID_X, gacha_balance: 50 });

    const plan = planMinecraftLink(oldRow, pluginRow, UUID_X, 'Steve', USER);

    expect(sqlOf(plan)).toEqual([
      'UPDATE linked_accounts SET web_user_id = NULL, discord_id = NULL, discord_tag = NULL, gacha_balance = 0, unlocked_tiers = NULL WHERE web_user_id = ?',
      'DELETE FROM linked_accounts WHERE minecraft_uuid IS NULL AND discord_id IS NULL AND web_user_id IS NULL',
      'UPDATE linked_accounts SET minecraft_name = ?, web_user_id = ?, discord_id = ?, discord_tag = ?, gacha_balance = ?, unlocked_tiers = ? WHERE minecraft_uuid = ?',
    ]);
    expect(plan[0].params).toEqual([USER]);
    expect(plan[2].params).toEqual(['Steve', USER, 'discord-a', 'alice', 1250, null, UUID_X]);
  });

  it('switching Minecraft accounts carries the unlocked tiers over, merged with the claimed row', () => {
    const oldRow = row({
      minecraft_uuid: UUID_Y,
      web_user_id: USER,
      unlocked_tiers: '["bronze", "silver"]',
    });
    const pluginRow = row({ minecraft_uuid: UUID_X, unlocked_tiers: '["silver", "gold"]' });

    const plan = planMinecraftLink(oldRow, pluginRow, UUID_X, 'Steve', USER);

    expect(plan[2].params).toEqual([
      'Steve',
      USER,
      null,
      null,
      0,
      '["bronze","silver","gold"]',
      UUID_X,
    ]);
  });

  it('carries the unlocked tiers to a fresh row too', () => {
    const oldRow = row({ minecraft_uuid: UUID_Y, web_user_id: USER, unlocked_tiers: '["bronze"]' });

    const plan = planMinecraftLink(oldRow, undefined, UUID_X, 'Steve', USER);

    expect(plan[2].params).toEqual([UUID_X, 'Steve', USER, null, null, 0, '["bronze"]']);
  });

  it("does not hand another web user's unlocked tiers to the new owner", () => {
    const theirs = row({
      minecraft_uuid: UUID_X,
      web_user_id: OTHER_USER,
      unlocked_tiers: '["gold"]',
    });

    const plan = planMinecraftLink(undefined, theirs, UUID_X, 'Steve', USER);

    expect(plan[0].params).toEqual(['Steve', USER, null, null, 0, null, UUID_X]);
  });

  it('gives a Minecraft account without a row a fresh one, so the old account keeps its stats and tiers', () => {
    const oldRow = row({
      minecraft_uuid: UUID_Y,
      web_user_id: USER,
      discord_id: 'discord-a',
      discord_tag: 'alice',
      gacha_balance: 700,
    });

    const plan = planMinecraftLink(oldRow, undefined, UUID_X, 'Steve', USER);

    expect(sqlOf(plan)).toEqual([
      'UPDATE linked_accounts SET web_user_id = NULL, discord_id = NULL, discord_tag = NULL, gacha_balance = 0, unlocked_tiers = NULL WHERE web_user_id = ?',
      'DELETE FROM linked_accounts WHERE minecraft_uuid IS NULL AND discord_id IS NULL AND web_user_id IS NULL',
      INSERT_LINK,
    ]);
    expect(plan[2].params).toEqual([UUID_X, 'Steve', USER, 'discord-a', 'alice', 700, null]);
    // The old row is released by its web user, never re-pointed to the new UUID.
    expect(sqlOf(plan).join(' ')).not.toContain('SET minecraft_uuid');
  });

  it('inserts an empty row when neither side has one', () => {
    const plan = planMinecraftLink(undefined, undefined, UUID_X, 'Steve', USER);

    expect(plan).toEqual([
      { sql: INSERT_LINK, params: [UUID_X, 'Steve', USER, null, null, 0, null] },
    ]);
  });

  it('never deletes a row that holds an identifier', () => {
    const mine = row({ minecraft_uuid: UUID_Y, web_user_id: USER, gacha_balance: 10 });
    const theirs = row({ minecraft_uuid: UUID_X, web_user_id: OTHER_USER, gacha_balance: 20 });
    const plans = [
      planMinecraftLink(mine, mine, UUID_Y, 'Steve', USER),
      planMinecraftLink(mine, theirs, UUID_X, 'Steve', USER),
      planMinecraftLink(mine, undefined, UUID_X, 'Steve', USER),
      planMinecraftLink(undefined, theirs, UUID_X, 'Steve', USER),
    ];

    for (const sql of plans.flatMap(sqlOf)) {
      if (sql.startsWith('DELETE')) {
        expect(sql).toContain(
          'minecraft_uuid IS NULL AND discord_id IS NULL AND web_user_id IS NULL',
        );
      }
    }
  });
});

describe('syncMinecraftLink', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // A connection whose two locking SELECTs return the given rows and that records what runs on it.
  const connectionWith = (current: LinkRow | undefined, account: LinkRow | undefined) => {
    const writes: string[] = [];
    const events: string[] = [];
    const execute = async (sql: string) => {
      if (sql.includes('WHERE web_user_id = ? FOR UPDATE')) return [current ? [current] : [], []];
      if (sql.includes('WHERE minecraft_uuid = ? FOR UPDATE'))
        return [account ? [account] : [], []];
      writes.push(sql);
      return [{ affectedRows: 1 }, []];
    };
    vi.spyOn(pool, 'getConnection').mockResolvedValue({
      execute,
      query: async () => [[], []],
      beginTransaction: async () => void events.push('begin'),
      commit: async () => void events.push('commit'),
      rollback: async () => void events.push('rollback'),
      release: () => void events.push('release'),
    } as never);
    return { writes, events };
  };

  const otherUsersRow = () =>
    row({ minecraft_uuid: UUID_X, web_user_id: OTHER_USER, gacha_balance: 900 });

  it("saves the previous owner's coins to their Supabase balance before claiming their row", async () => {
    const db = new FakeSupabase({ profiles: [{ id: OTHER_USER, gacha_balance: 100 }] });
    vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);
    const { writes, events } = connectionWith(undefined, otherUsersRow());

    await syncMinecraftLink(UUID_X, 'Steve', USER);

    expect(db.rows('profiles')[0]).toMatchObject({ id: OTHER_USER, gacha_balance: 900 });
    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain('SET minecraft_name = ?, web_user_id = ?');
    expect(events).toEqual(['begin', 'commit', 'release']);
  });

  it("leaves the row alone when the previous owner's coins cannot be saved", async () => {
    const db = new FakeSupabase({ profiles: [{ id: OTHER_USER, gacha_balance: 100 }] });
    db.failWrites('profiles');
    vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);
    const { writes, events } = connectionWith(undefined, otherUsersRow());

    await expect(syncMinecraftLink(UUID_X, 'Steve', USER)).rejects.toBeDefined();

    expect(writes).toEqual([]);
    expect(events).toEqual(['begin', 'rollback', 'release']);
  });

  // Two users linking each other's accounts lock the same two rows in opposite
  // order; MySQL aborts one transaction with a deadlock (errno 1213).
  const deadlockingConnection = (failures: number) => {
    const events: string[] = [];
    let left = failures;
    const execute = async (sql: string) => {
      if (sql.includes('FOR UPDATE')) return [[], []];
      if (left > 0) {
        left -= 1;
        throw Object.assign(new Error('Deadlock found'), { errno: 1213 });
      }
      return [{ affectedRows: 1 }, []];
    };
    vi.spyOn(pool, 'getConnection').mockResolvedValue({
      execute,
      query: async () => [[], []],
      beginTransaction: async () => void events.push('begin'),
      commit: async () => void events.push('commit'),
      rollback: async () => void events.push('rollback'),
      release: () => void events.push('release'),
    } as never);
    return events;
  };

  it('retries the link when MySQL aborts it as a deadlock victim', async () => {
    const events = deadlockingConnection(1);

    await syncMinecraftLink(UUID_X, 'Steve', USER);

    expect(events).toEqual(['begin', 'rollback', 'release', 'begin', 'commit', 'release']);
  });

  it('gives up after a few deadlocks in a row', async () => {
    const events = deadlockingConnection(10);

    await expect(syncMinecraftLink(UUID_X, 'Steve', USER)).rejects.toMatchObject({ errno: 1213 });

    expect(events.filter((e) => e === 'begin')).toHaveLength(3);
    expect(events).not.toContain('commit');
  });
});

describe('GET /api/minecraft/link/check', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("only ever looks up the caller's own link, whatever ?userId= says", async () => {
    const victimId = crypto.randomUUID();
    const { headers, userId } = signInAs('user');
    const execute = vi.spyOn(pool, 'execute').mockResolvedValue([[], []] as never);

    const res = await request(app)
      .get('/api/minecraft/link/check')
      .query({ userId: victimId })
      .set(headers);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ linked: false });

    const queriedIds = execute.mock.calls.flatMap(([, params]) => (params as unknown[]) ?? []);
    expect(queriedIds).toContain(userId);
    expect(queriedIds).not.toContain(victimId);
  });
});

describe('POST /api/minecraft/link/init', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['helper', false],
    ['mod', false],
    ['moderator', true],
  ])('limits delegation for the %s role', async (role, canDelegate) => {
    const target = crypto.randomUUID();
    const { headers, userId } = signInAs(role);
    const execute = vi.spyOn(pool, 'execute').mockResolvedValue([{ affectedRows: 1 }, []] as never);

    const res = await request(app)
      .post('/api/minecraft/link/init')
      .set(headers)
      .send({ userId: target });

    expect(res.status).toBe(200);
    expect(execute).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO universal_links'), [
      res.body.code,
      'web',
      canDelegate ? target : userId,
      expect.any(Number),
      expect.any(Number),
    ]);
  });
});

describe('POST /api/minecraft/link', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rolls back the Discord release and code when the authenticated user has no row', async () => {
    const { headers, userId } = signInAs('moderator');
    const connection = {
      query: vi.fn(),
      beginTransaction: vi.fn(),
      execute: vi
        .fn()
        .mockResolvedValueOnce([
          [
            {
              source: 'discord',
              source_id: 'discord-1',
              player_name: 'alice',
              expires_at: Date.now() + 60_000,
            },
          ],
          [],
        ])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []])
        .mockResolvedValueOnce([{ affectedRows: 0 }, []]),
      commit: vi.fn(),
      rollback: vi.fn().mockResolvedValue(undefined),
      release: vi.fn(),
    };
    const getConnection = vi.spyOn(pool, 'getConnection').mockResolvedValue(connection as never);
    const res = await request(app)
      .post('/api/minecraft/link')
      .set(headers)
      .send({ code: '123456', userId: crypto.randomUUID() });

    expect(res.status).toBe(409);
    expect(connection.execute).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('DELETE FROM universal_links'),
      ['123456'],
    );
    expect(connection.execute).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('WHERE discord_id = ?'),
      ['discord-1'],
    );
    expect(connection.execute).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining('WHERE web_user_id = ?'),
      ['discord-1', 'alice', userId],
    );
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledOnce();
    expect(getConnection).toHaveBeenCalledOnce();
  });

  it('rolls back code consumption with the account write and retries both after a deadlock', async () => {
    const { headers, userId } = signInAs('moderator');
    const requestedUserId = crypto.randomUUID();
    const events: string[] = [];
    const linkedUserIds: unknown[] = [];
    const connection = (writeError: Error) => ({
      query: async () => [[], []],
      beginTransaction: async () => void events.push('begin'),
      commit: async () => void events.push('commit'),
      rollback: async () => void events.push('rollback'),
      release: () => void events.push('release'),
      execute: async (sql: string, params: unknown[]) => {
        if (sql.includes('FROM universal_links') && sql.endsWith('FOR UPDATE')) {
          events.push('lock code');
          return [
            [
              {
                source: 'minecraft',
                source_id: UUID_X,
                player_name: 'Steve',
                expires_at: Date.now() + 60_000,
              },
            ],
            [],
          ];
        }
        if (sql.startsWith('DELETE FROM universal_links')) {
          events.push('consume code');
          return [{ affectedRows: 1 }, []];
        }
        if (sql.includes('FROM linked_accounts') && sql.endsWith('FOR UPDATE')) {
          return [[], []];
        }
        if (sql === INSERT_LINK) {
          events.push('write link');
          linkedUserIds.push(params[2]);
          throw writeError;
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      },
    });
    const getConnection = vi
      .spyOn(pool, 'getConnection')
      .mockResolvedValueOnce(
        connection(Object.assign(new Error('Deadlock'), { errno: 1213 })) as never,
      )
      .mockResolvedValueOnce(connection(new Error('Could not persist account')) as never);

    const res = await request(app)
      .post('/api/minecraft/link')
      .set(headers)
      .send({ code: '123456', userId: requestedUserId });

    expect(res.status).toBe(500);
    expect(getConnection).toHaveBeenCalledTimes(2);
    expect(linkedUserIds).toEqual([userId, userId]);
    const attempt = ['begin', 'lock code', 'consume code', 'write link', 'rollback', 'release'];
    expect(events).toEqual([...attempt, ...attempt]);
  });
});
