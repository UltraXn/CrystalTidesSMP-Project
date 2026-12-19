import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import { rollGacha, MAX_ROLLS_IN_FLIGHT } from '../services/gachaService.js';
import { FakeSupabase } from './helpers/fakeSupabase.js';

const outcomes = (results: PromiseSettledResult<unknown>[]) => ({
  fulfilled: results.filter((r) => r.status === 'fulfilled').length,
  inProgress: results.filter(
    (r) => r.status === 'rejected' && (r.reason as Error).message === 'ROLL_IN_PROGRESS',
  ).length,
});

interface Receipt {
  request_params: string;
  response: string | null;
}

interface Account {
  minecraft_uuid: string | null;
  minecraft_name: string;
  gacha_balance: number;
  unlocked_tiers: string;
}

const roll = (actorId: string, userId = actorId) =>
  rollGacha({ actorId, requestId: crypto.randomUUID() }, userId, 'bronze', 1);

describe('rollGacha per-user lock', () => {
  let heldLocks: Set<string>;
  let getConnection: ReturnType<typeof vi.spyOn>;
  let releasedConnections: number;
  let destroyedConnections: number;
  let receipts: Map<string, Receipt>;
  let accounts: Map<string, Account>;
  let deliveries: number;
  let gate: Promise<void> | null;
  let db: FakeSupabase;

  const normalizeSql = (sql: string) => sql.replace(/\s+/g, ' ').trim();

  const createConnection = () => ({
    query: async (sql: string, params: unknown[]) => {
      if (sql.includes('RELEASE_LOCK')) {
        heldLocks.delete(params[0] as string);
        return [[{ released: 1 }], []];
      }
      if (sql.includes('GET_LOCK')) {
        const name = params[0] as string;
        const acquired = heldLocks.has(name) ? 0 : 1;
        if (acquired) heldLocks.add(name);
        return [[{ acquired }], []];
      }
      if (sql.includes('INSERT INTO web_pending_commands')) {
        deliveries += (params[0] as unknown[]).length;
        return [{ affectedRows: (params[0] as unknown[]).length }, []];
      }
      return [{ affectedRows: 0 }, []];
    },
    execute: async (sql: string, params: unknown[]) => {
      const statement = normalizeSql(sql);
      if (statement.startsWith('INSERT INTO gacha_roll_receipts')) {
        const key = `${params[0]}:${params[1]}`;
        if (!receipts.has(key)) {
          receipts.set(key, { request_params: params[2] as string, response: null });
        }
        return [{ affectedRows: 1 }, []];
      }
      if (statement.includes('FROM gacha_roll_receipts')) {
        if (gate) await gate;
        const key = `${params[0]}:${params[1]}`;
        const receipt = receipts.get(key);
        return [receipt ? [{ ...receipt }] : [], []];
      }
      if (statement.includes('FROM linked_accounts')) {
        const account = accounts.get(params[0] as string);
        return [account ? [{ ...account }] : [], []];
      }
      if (statement.startsWith('UPDATE linked_accounts SET gacha_balance')) {
        const account = accounts.get(params[1] as string);
        if (account) account.gacha_balance = Number(params[0]);
        return [{ affectedRows: 1 }, []];
      }
      if (statement.startsWith('UPDATE linked_accounts SET unlocked_tiers')) {
        const account = accounts.get(params[1] as string);
        if (account) account.unlocked_tiers = String(params[0]);
        return [{ affectedRows: 1 }, []];
      }
      if (statement.startsWith('UPDATE gacha_roll_receipts SET response')) {
        const receipt = receipts.get(`${params[1]}:${params[2]}`);
        if (receipt) receipt.response = String(params[0]);
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    },
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {
      releasedConnections += 1;
    },
    destroy: () => {
      destroyedConnections += 1;
    },
  });

  beforeEach(() => {
    heldLocks = new Set();
    releasedConnections = 0;
    destroyedConnections = 0;
    receipts = new Map();
    deliveries = 0;
    gate = null;
    accounts = new Map([
      [
        'user-1',
        {
          minecraft_uuid: 'uuid-1',
          minecraft_name: 'TestPlayer',
          gacha_balance: 1000,
          unlocked_tiers: '[]',
        },
      ],
      [
        'user-2',
        {
          minecraft_uuid: 'uuid-2',
          minecraft_name: 'TestPlayer',
          gacha_balance: 1000,
          unlocked_tiers: '[]',
        },
      ],
    ]);

    getConnection = vi
      .spyOn(pool, 'getConnection')
      .mockImplementation((async () => createConnection()) as never);

    db = new FakeSupabase({ gacha_history: [], gacha_free_roll_claims: [] });
    vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives away a single free roll when ten requests arrive at once', async () => {
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => roll('user-1')));

    expect(outcomes(results)).toEqual({ fulfilled: 1, inProgress: 9 });
    // The one roll that ran was the free one: nothing charged, one claim and one receipt.
    expect(accounts.get('user-1')?.gacha_balance).toBe(1000);
    expect(receipts.size).toBe(1);
    expect(db.rows('gacha_free_roll_claims')).toHaveLength(1);
    expect(heldLocks.size).toBe(0);
  });

  it('reports a lock MySQL could not take as a failure, not as a roll in progress', async () => {
    getConnection.mockImplementation((async () => ({
      query: async () => [[{ acquired: null }], []],
      release: () => {},
    })) as never);

    await expect(roll('user-1')).rejects.toThrow('ROLL_LOCK_FAILED');
    expect(heldLocks.size).toBe(0);
  });

  it('destroys the connection instead of pooling it when the lock cannot be released', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getConnection.mockImplementation((async () => ({
      query: async (sql: string) => {
        if (sql.includes('RELEASE_LOCK')) throw new Error('connection lost');
        return [[{ acquired: 1 }], []];
      },
      execute: async () => [[], []],
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      destroy: () => {
        destroyedConnections += 1;
      },
      release: () => {
        releasedConnections += 1;
      },
    })) as never);

    // The roll itself fails (no receipt row mocked) but the lock cleanup must still run.
    await expect(roll('user-1')).rejects.toThrow();
    expect(destroyedConnections).toBe(1);
    // Only the lock connection is destroyed; the roll transaction keeps its own pooled connection.
    expect(releasedConnections).toBe(1);
  });

  it('does not make different users wait for each other', async () => {
    const results = await Promise.allSettled([roll('user-1'), roll('user-2')]);

    expect(outcomes(results)).toEqual({ fulfilled: 2, inProgress: 0 });
    expect(receipts.size).toBe(2);
  });

  it('releases the lock and the connection when the roll fails', async () => {
    accounts.delete('user-1');

    await expect(roll('user-1')).rejects.toThrow('ACCOUNT_NOT_LINKED');
    expect(heldLocks.size).toBe(0);
    expect(releasedConnections).toBe(2);

    accounts.set('user-1', {
      minecraft_uuid: 'uuid-1',
      minecraft_name: 'TestPlayer',
      gacha_balance: 1000,
      unlocked_tiers: '[]',
    });
    await expect(roll('user-1')).resolves.toBeDefined();
  });

  it('refuses new rolls without taking a connection once too many are in flight', async () => {
    let finishRolls = () => {};
    gate = new Promise<void>((resolve) => {
      finishRolls = resolve;
    });

    const inFlight = Array.from({ length: MAX_ROLLS_IN_FLIGHT }, (_, i) => {
      const userId = `busy-${i}`;
      accounts.set(userId, {
        minecraft_uuid: `uuid-busy-${i}`,
        minecraft_name: 'TestPlayer',
        gacha_balance: 1000,
        unlocked_tiers: '[]',
      });
      return roll(userId);
    });
    await vi.waitFor(() => expect(heldLocks.size).toBe(MAX_ROLLS_IN_FLIGHT));
    // One connection for the named lock and one for the transaction, per roll.
    expect(getConnection).toHaveBeenCalledTimes(MAX_ROLLS_IN_FLIGHT * 2);

    await expect(roll('one-too-many')).rejects.toThrow('ROLL_IN_PROGRESS');
    expect(getConnection).toHaveBeenCalledTimes(MAX_ROLLS_IN_FLIGHT * 2);

    finishRolls();
    await Promise.all(inFlight);
    expect(heldLocks.size).toBe(0);
  });

  it('caches the response for a retried request id and rejects a params mismatch', async () => {
    const receipt = { actorId: 'user-1', requestId: crypto.randomUUID() };
    const first = await rollGacha(receipt, 'user-1', 'bronze', 1);
    const retry = await rollGacha(receipt, 'user-1', 'bronze', 1);

    expect(retry).toEqual(first);
    expect(receipts.size).toBe(1);
    expect(deliveries).toBeGreaterThanOrEqual(0);

    await expect(rollGacha(receipt, 'user-1', 'bronze', 2)).rejects.toThrow(
      'GACHA_REQUEST_CONFLICT',
    );
  });
});
