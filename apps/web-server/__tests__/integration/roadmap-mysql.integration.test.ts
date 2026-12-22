import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import type mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { planMinecraftLink, type LinkRow } from '../../controllers/minecraftController.js';
import { MYSQL_MIGRATION, RoadmapMySql } from './roadmapDatabases.js';
import {
  coinDelivery,
  deliver,
  inTransaction,
  linkAccount,
  readLinkedBalance,
  readSpins,
  spinDelivery,
  type DeliveryInput,
} from './roadmapContract.js';

// Only the pure planMinecraftLink is used; the module must not reach any database.
vi.mock('../../config/database.js', () => ({ default: {} }));
vi.mock('../../config/supabaseClient.js', () => ({ default: {} }));

let my: RoadmapMySql;
let db: mysql.Pool;

beforeAll(async () => {
  my = await RoadmapMySql.start();
  db = my.api;
  await my.applyPrerequisites();
  await my.apply(MYSQL_MIGRATION);
  await my.createApiUser();
}, 180_000);

afterAll(() => my?.stop(), 60_000);

const deliverOnce = (claim: DeliveryInput) => inTransaction(db, (conn) => deliver(conn, claim));

const countRows = async (table: string, id: string) => {
  const column = table === 'roadmap_reward_deliveries' ? 'delivery_id' : 'request_id';
  const [rows] = await my.admin.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS total FROM ?? WHERE ?? = ?',
    [table, column, id],
  );
  return Number(rows[0].total);
};

async function relink(user: string, minecraftUuid: string): Promise<void> {
  await inTransaction(db, async (conn) => {
    const find = async (column: string, value: string) => {
      const [rows] = await conn.query<(LinkRow & mysql.RowDataPacket)[]>(
        'SELECT * FROM linked_accounts WHERE ?? = ? FOR UPDATE',
        [column, value],
      );
      return rows[0] as LinkRow | undefined;
    };
    const current = await find('web_user_id', user);
    const account = await find('minecraft_uuid', minecraftUuid);
    for (const { sql, params } of planMinecraftLink(current, account, minecraftUuid, 'P1', user)) {
      await conn.query(sql, params);
    }
  });
}

describe('roadmap migration on MySQL', () => {
  it('needs the roll receipts and keeps every row when applied again', async () => {
    await my.admin.query('CREATE DATABASE upgrade');
    await my.apply('tests/roadmap_minecraft_base.sql', 'upgrade');
    await expect(my.apply(MYSQL_MIGRATION, 'upgrade')).rejects.toThrow('gacha_roll_receipts');

    const user = randomUUID();
    await linkAccount(my.admin, user, 40);
    await deliverOnce(coinDelivery(user, 5));
    await deliverOnce(spinDelivery(user, 'bronze'));
    await db.query('INSERT INTO web_balance_handoffs VALUES (?, 7, TRUE, NOW())', [randomUUID()]);
    const snapshot = async () =>
      Promise.all(
        [
          'linked_accounts',
          'roadmap_reward_deliveries',
          'roadmap_spin_balances',
          'web_balance_handoffs',
        ].map(async (table) => (await my.admin.query('SELECT * FROM ??', [table]))[0]),
      );
    const before = await snapshot();
    await my.apply(MYSQL_MIGRATION);
    expect(await snapshot()).toEqual(before);
    // Recreating the procedures drops their grants, as the migration header warns.
    await expect(deliverOnce(coinDelivery(user, 5))).rejects.toThrow('execute command denied');
    await my.regrantApi();
    expect(await deliverOnce(coinDelivery(user, 5))).toMatchObject({ balance_after: 50 });
  });
});

describe('deliver_roadmap_claim', () => {
  it('refuses to run outside a transaction', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, 10);
    const claim = coinDelivery(user, 5);
    await expect(deliver(db, claim)).rejects.toThrow('ROADMAP_TRANSACTION_REQUIRED');
    expect(await readLinkedBalance(db, user)).toBe(10);
    expect(await countRows('roadmap_reward_deliveries', claim.delivery_id)).toBe(0);
  });

  it('credits a linked account once under concurrency', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, null);
    const claim = coinDelivery(user, 143_750);
    const results = await Promise.all(Array.from({ length: 10 }, () => deliverOnce(claim)));
    for (const result of results) {
      expect(result).toMatchObject({ destination: 'linked', balance_after: 143_750 });
    }
    expect(results.filter((result) => !result.replayed)).toHaveLength(1);
    expect(await readLinkedBalance(db, user)).toBe(143_750);

    // The receipt keeps its result even if the balance moves afterwards.
    await db.query('UPDATE linked_accounts SET gacha_balance = 5 WHERE web_user_id = ?', [user]);
    expect(await deliverOnce(claim)).toMatchObject({ balance_after: 143_750, replayed: 1 });
    expect(await readLinkedBalance(db, user)).toBe(5);
  });

  it('waits for a link in progress instead of deciding there is none', async () => {
    const user = randomUUID();
    const linking = await my.admin.getConnection();
    await linking.beginTransaction();
    await linking.query(
      "INSERT INTO linked_accounts (minecraft_uuid, minecraft_name, web_user_id, gacha_balance) VALUES (?, 'Pending', ?, 10)",
      [randomUUID(), user],
    );
    const decision = deliverOnce(coinDelivery(user, 5));
    const first = await Promise.race([decision, setTimeout(500, 'waiting')]);
    await linking.commit();
    linking.release();
    expect(first).toBe('waiting');
    expect(await decision).toMatchObject({ destination: 'linked', balance_after: 15 });
  });

  it('adds different claims of the same user without losing any', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, 1);
    await Promise.all(Array.from({ length: 10 }, () => deliverOnce(coinDelivery(user, 7))));
    expect(await readLinkedBalance(db, user)).toBe(71);
  });

  it('undoes the credit when the connection dies before commit', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, 10);
    const claim = coinDelivery(user, 5);
    const conn = await db.getConnection();
    await conn.beginTransaction();
    expect(await deliver(conn, claim)).toMatchObject({ balance_after: 15 });
    conn.destroy();

    // Same call the service repeats when it never saw the COMMIT reply.
    expect(await deliverOnce(claim)).toMatchObject({ balance_after: 15, replayed: 0 });
    expect(await deliverOnce(claim)).toMatchObject({ balance_after: 15, replayed: 1 });
    expect(await readLinkedBalance(db, user)).toBe(15);
  });

  it('never decides the destination again when the link changes', async () => {
    const [unlinked, linked] = [randomUUID(), randomUUID()];
    const profileClaim = coinDelivery(unlinked, 5);
    expect(await deliverOnce(profileClaim)).toMatchObject({
      destination: 'profile',
      balance_after: null,
    });
    await linkAccount(my.admin, unlinked, 100);
    expect(await deliverOnce(profileClaim)).toMatchObject({ destination: 'profile', replayed: 1 });
    expect(await readLinkedBalance(db, unlinked)).toBe(100);

    await linkAccount(my.admin, linked, 100);
    const linkedClaim = coinDelivery(linked, 5);
    await deliverOnce(linkedClaim);
    await db.query('DELETE FROM linked_accounts WHERE web_user_id = ?', [linked]);
    expect(await deliverOnce(linkedClaim)).toMatchObject({
      destination: 'linked',
      balance_after: 105,
      replayed: 1,
    });
  });

  it('never reports a MySQL error as an account without a link', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, 10);
    const claim = coinDelivery(user, 5);
    const blocker = await my.admin.getConnection();
    await blocker.beginTransaction();
    await blocker.query('SELECT 1 FROM linked_accounts WHERE web_user_id = ? FOR UPDATE', [user]);
    try {
      const blocked = inTransaction(db, async (conn) => {
        await conn.query('SET SESSION innodb_lock_wait_timeout = 1');
        return deliver(conn, claim);
      });
      await expect(blocked).rejects.toMatchObject({ code: 'ER_LOCK_WAIT_TIMEOUT' });
    } finally {
      await blocker.rollback();
      blocker.release();
    }

    await my.admin.query('RENAME TABLE linked_accounts TO linked_accounts_away');
    try {
      await expect(deliverOnce(claim)).rejects.toThrow('linked_accounts');
    } finally {
      await my.admin.query('RENAME TABLE linked_accounts_away TO linked_accounts');
    }
    expect(await countRows('roadmap_reward_deliveries', claim.delivery_id)).toBe(0);
    expect(await deliverOnce(claim)).toMatchObject({ destination: 'linked', balance_after: 15 });
  });

  it('rejects a reused identity and malformed rewards', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, 0);
    const claim = coinDelivery(user, 5);
    await deliverOnce(claim);
    for (const changed of [
      { ...claim, coins: 6 },
      { ...claim, user_id: randomUUID() },
      { ...spinDelivery(user, 'gold'), delivery_id: claim.delivery_id },
    ]) {
      await expect(deliverOnce(changed)).rejects.toThrow('ROADMAP_DELIVERY_CONFLICT');
    }
    for (const invalid of [
      coinDelivery(user, 0),
      coinDelivery(user, -5),
      spinDelivery(user, 'ultra'),
      spinDelivery(user, 'gold', 0),
      { ...spinDelivery(user, 'gold'), coins: 5 },
    ]) {
      await expect(deliverOnce(invalid)).rejects.toThrow();
      expect(await countRows('roadmap_reward_deliveries', invalid.delivery_id)).toBe(0);
    }
    expect(await readLinkedBalance(db, user)).toBe(5);
    expect(await readSpins(db, user)).toEqual({});
  });
});

describe('spins', () => {
  it('stacks spins per web user and tier without a link', async () => {
    const [user, other] = [randomUUID(), randomUUID()];
    const repeated = spinDelivery(user, 'iridium', 2);
    const claims = [
      ...Array.from({ length: 6 }, () => spinDelivery(user, 'bronze')),
      ...Array.from({ length: 4 }, () => repeated),
      spinDelivery(other, 'bronze'),
    ];
    const results = await Promise.all(claims.map((claim) => deliverOnce(claim)));
    for (const result of results) expect(result).toMatchObject({ destination: 'tokens' });
    expect(await readSpins(db, user)).toEqual({ bronze: 6, iridium: 2 });
    expect(await readSpins(db, other)).toEqual({ bronze: 1 });
  });

  it('keeps spins with the web user when the Minecraft account changes hands', async () => {
    const [first, second] = [randomUUID(), randomUUID()];
    const minecraft = await linkAccount(my.admin, first, 30);
    await deliverOnce(spinDelivery(first, 'gold'));
    await relink(second, minecraft);
    expect(await readLinkedBalance(db, first)).toBeNull();
    expect(await readSpins(db, first)).toEqual({ gold: 1 });
    expect(await readSpins(db, second)).toEqual({});
    await expect(roll(second, 'gold')).rejects.toThrow('ROADMAP_INSUFFICIENT_SPINS');
    await expect(roll(first, 'gold')).rejects.toThrow('ACCOUNT_NOT_LINKED');
    expect(await readSpins(db, first)).toEqual({ gold: 1 });
  });

  it('spends with the roll receipt, leaving coins and event tiers alone', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user, 30);
    await my.admin.query('UPDATE linked_accounts SET unlocked_tiers = ? WHERE web_user_id = ?', [
      '["ultra"]',
      user,
    ]);
    await deliverOnce(spinDelivery(user, 'silver', 2));

    const undone = randomUUID();
    await expect(
      roll(user, 'silver', { request: undone, after: () => Promise.reject(new Error('QUEUE')) }),
    ).rejects.toThrow('QUEUE');
    expect(await countRows('gacha_roll_receipts', undone)).toBe(0);
    expect(await countRows('roadmap_spin_redemptions', undone)).toBe(0);
    expect(await readSpins(db, user)).toEqual({ silver: 2 });

    const request = randomUUID();
    expect(await roll(user, 'silver', { request })).toBe(1);
    // A finished roll replays its receipt, so it can never pay for another spin.
    await expect(roll(user, 'silver', { request })).rejects.toThrow('ROADMAP_ROLL_NOT_OPEN');
    expect(await readSpins(db, user)).toEqual({ silver: 1 });
    const [rows] = await db.query<mysql.RowDataPacket[]>(
      'SELECT gacha_balance, unlocked_tiers FROM linked_accounts WHERE web_user_id = ?',
      [user],
    );
    expect(rows).toEqual([{ gacha_balance: 30, unlocked_tiers: '["ultra"]' }]);
  });

  it('never overspends when rolls compete', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user);
    await deliverOnce(spinDelivery(user, 'bronze', 3));
    const rolls = await Promise.allSettled(Array.from({ length: 10 }, () => roll(user, 'bronze')));
    expect(rolls.filter((result) => result.status === 'fulfilled')).toHaveLength(3);
    for (const result of rolls) {
      if (result.status === 'rejected') {
        expect(String(result.reason)).toContain('ROADMAP_INSUFFICIENT_SPINS');
      }
    }
    expect(await readSpins(db, user)).toEqual({ bronze: 0 });
  });

  it('only pays for the user, tier and quantity recorded in the roll', async () => {
    const [owner, thief] = [randomUUID(), randomUUID()];
    await linkAccount(my.admin, owner);
    await linkAccount(my.admin, thief);
    await deliverOnce(spinDelivery(owner, 'gold', 5));
    for (const receipt of [{ user: thief }, { tier: 'bronze' }, { quantity: 1 }]) {
      await expect(roll(owner, 'gold', { spins: 2, quantity: 2, receipt })).rejects.toThrow(
        'ROADMAP_ROLL_NOT_OPEN',
      );
    }
    await expect(redeem(db, randomUUID(), owner, 'gold', 1)).rejects.toThrow(
      'ROADMAP_TRANSACTION_REQUIRED',
    );
    await expect(
      inTransaction(db, (conn) => redeem(conn, randomUUID(), owner, 'gold', 1)),
    ).rejects.toThrow('ROADMAP_ROLL_NOT_OPEN');
    expect(await roll(owner, 'gold', { spins: 2, quantity: 10 })).toBe(3);

    await my.admin.query('UPDATE linked_accounts SET minecraft_name = NULL WHERE web_user_id = ?', [
      owner,
    ]);
    await expect(roll(owner, 'gold')).rejects.toThrow('ACCOUNT_NOT_LINKED');
    expect(await readSpins(db, owner)).toEqual({ gold: 3 });
  });

  it('leaves no redemption behind an error, even if the caller commits', async () => {
    const user = randomUUID();
    await linkAccount(my.admin, user);
    await deliverOnce(spinDelivery(user, 'gold', 3));
    const request = randomUUID();
    const outcomes = await inTransaction(db, async (conn) => {
      await conn.execute(
        'INSERT INTO gacha_roll_receipts (actor_id, request_id, request_params) VALUES (?, ?, ?)',
        [user, request, JSON.stringify([user, 'gold', 5, false, null, false])],
      );
      const attempt = (spins: number) =>
        redeem(conn, request, user, 'gold', spins).catch((error: Error) => error.message);
      return [await attempt(5), await attempt(2), await attempt(1)];
    });
    expect(outcomes).toEqual(['ROADMAP_INSUFFICIENT_SPINS', 1, 'ROADMAP_ROLL_NOT_OPEN']);
    expect(await readSpins(db, user)).toEqual({ gold: 1 });
    expect(await countRows('roadmap_spin_redemptions', request)).toBe(1);
  });

  it('never lets an admin roll for someone else spend their spins', async () => {
    const [admin, owner] = [randomUUID(), randomUUID()];
    await linkAccount(my.admin, admin);
    await linkAccount(my.admin, owner);
    await deliverOnce(spinDelivery(owner, 'iridium', 2));

    const request = randomUUID();
    // Committed on purpose: a caller that swallows the error must not charge either.
    const seen = await inTransaction(db, async (conn) => {
      await conn.execute(
        'INSERT INTO gacha_roll_receipts (actor_id, request_id, request_params) VALUES (?, ?, ?)',
        [admin, request, JSON.stringify([owner, 'iridium', 1, true, null, true])],
      );
      const outcome = await redeem(conn, request, owner, 'iridium', 1, admin).then(
        (remaining) => `spent, ${remaining} left`,
        (error: Error) => error.message,
      );
      const [[state]] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT (SELECT available FROM roadmap_spin_balances WHERE web_user_id = ?) AS available,
                (SELECT COUNT(*) FROM roadmap_spin_redemptions WHERE request_id = ?) AS redemptions`,
        [owner, request],
      );
      return { outcome, ...state };
    });
    expect(seen).toEqual({ outcome: 'ROADMAP_NOT_SPIN_OWNER', available: 2, redemptions: 0 });
    expect(await readSpins(db, owner)).toEqual({ iridium: 2 });
    expect(await countRows('roadmap_spin_redemptions', request)).toBe(0);

    expect(await roll(owner, 'iridium')).toBe(1);
  });
});

async function redeem(
  conn: mysql.Pool | mysql.PoolConnection,
  request: string,
  user: string,
  tier: string,
  spins: number,
  actor = user,
): Promise<number> {
  const [sets] = await conn.query<[mysql.RowDataPacket[], mysql.ResultSetHeader]>(
    'CALL redeem_roadmap_spins(?, ?, ?, ?, ?)',
    [actor, request, user, tier, spins],
  );
  return Number(sets[0][0].remaining);
}

interface RollOptions {
  request?: string;
  spins?: number;
  quantity?: number;
  /** Receipt values that differ from what redeem is asked to charge. */
  receipt?: { user?: string; tier?: string; quantity?: number };
  after?: () => Promise<void>;
}

/** The receipt statements rollGacha already runs, with the redemption in between. */
function roll(user: string, tier: string, options: RollOptions = {}): Promise<number> {
  const { request = randomUUID(), spins = 1, quantity = spins, receipt, after } = options;
  const recorded = { user, tier, quantity, ...receipt };
  const params = [recorded.user, recorded.tier, recorded.quantity, false, undefined, false];
  return inTransaction(db, async (conn) => {
    await conn.execute(
      'INSERT INTO gacha_roll_receipts (actor_id, request_id, request_params) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE request_id = request_id',
      [user, request, JSON.stringify(params)],
    );
    const remaining = await redeem(conn, request, user, tier, spins);
    await after?.();
    await conn.execute(
      'UPDATE gacha_roll_receipts SET response = ? WHERE actor_id = ? AND request_id = ?',
      ['{}', user, request],
    );
    return remaining;
  });
}
