import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import * as balanceService from '../services/gachaBalanceService.js';
import { rollGacha, MAX_ROLLS_IN_FLIGHT } from '../services/gachaService.js';
import { FakeSupabase } from './helpers/fakeSupabase.js';

const outcomes = (results: PromiseSettledResult<unknown>[]) => ({
  fulfilled: results.filter((r) => r.status === 'fulfilled').length,
  inProgress: results.filter(
    (r) => r.status === 'rejected' && (r.reason as Error).message === 'ROLL_IN_PROGRESS',
  ).length,
});

describe('rollGacha per-user lock', () => {
  let heldLocks: Set<string>;
  let getConnection: ReturnType<typeof vi.spyOn>;
  let releasedConnections: number;
  let changeBalance: ReturnType<typeof vi.spyOn>;
  let db: FakeSupabase;

  beforeEach(() => {
    heldLocks = new Set();
    releasedConnections = 0;

    // MySQL named-lock semantics: one holder per name, shared by every connection.
    const query = async (sql: string, params: string[]) => {
      const [name] = params;
      if (sql.includes('RELEASE_LOCK')) {
        heldLocks.delete(name);
        return [[{ released: 1 }], []];
      }
      const acquired = heldLocks.has(name) ? 0 : 1;
      if (acquired) heldLocks.add(name);
      return [[{ acquired }], []];
    };
    getConnection = vi.spyOn(pool, 'getConnection').mockImplementation((async () => ({
      query,
      release: () => {
        releasedConnections += 1;
      },
    })) as never);

    db = new FakeSupabase({ gacha_history: [], gacha_free_roll_claims: [] });
    vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);

    vi.spyOn(balanceService, 'getLinkedMinecraftNick').mockResolvedValue('Steve');
    vi.spyOn(balanceService, 'getGachaBalance').mockResolvedValue(1000);
    vi.spyOn(balanceService, 'getUnlockedTiers').mockResolvedValue([]);
    // Charges the roll and enqueues its rewards in one MySQL transaction.
    changeBalance = vi.spyOn(balanceService, 'changeBalance').mockResolvedValue(1000);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives away a single free roll when ten requests arrive at once', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => rollGacha('user-1', 'bronze', 1)),
    );

    expect(outcomes(results)).toEqual({ fulfilled: 1, inProgress: 9 });
    // The one roll that ran was the free one: nothing charged, one claim taken.
    expect(changeBalance).toHaveBeenCalledTimes(1);
    expect(Math.abs(changeBalance.mock.calls[0][1] as number)).toBe(0);
    expect(db.rows('gacha_free_roll_claims')).toHaveLength(1);
  });

  it('reports a lock MySQL could not take as a failure, not as a roll in progress', async () => {
    getConnection.mockImplementation((async () => ({
      query: async () => [[{ acquired: null }], []],
      release: () => {},
    })) as never);

    await expect(rollGacha('user-1', 'bronze', 1)).rejects.toThrow('ROLL_LOCK_FAILED');
  });

  it('destroys the connection instead of pooling it when the lock cannot be released', async () => {
    const destroy = vi.fn();
    const release = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getConnection.mockImplementation((async () => ({
      query: async (sql: string) => {
        if (sql.includes('RELEASE_LOCK')) throw new Error('connection lost');
        return [[{ acquired: 1 }], []];
      },
      destroy,
      release,
    })) as never);

    await expect(rollGacha('user-1', 'bronze', 1)).resolves.toBeDefined();

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
  });

  it('does not make different users wait for each other', async () => {
    const results = await Promise.allSettled([
      rollGacha('user-1', 'bronze', 1),
      rollGacha('user-2', 'bronze', 1),
    ]);

    expect(outcomes(results)).toEqual({ fulfilled: 2, inProgress: 0 });
  });

  it('releases the lock and the connection when the roll fails', async () => {
    vi.spyOn(balanceService, 'getLinkedMinecraftNick').mockResolvedValueOnce(null);

    await expect(rollGacha('user-1', 'bronze', 1)).rejects.toThrow('ACCOUNT_NOT_LINKED');
    expect(heldLocks.size).toBe(0);
    expect(releasedConnections).toBe(1);

    await expect(rollGacha('user-1', 'bronze', 1)).resolves.toBeDefined();
  });

  it('refuses new rolls without taking a connection once too many are in flight', async () => {
    let finishRolls = () => {};
    const gate = new Promise<string>((resolve) => {
      finishRolls = () => resolve('Steve');
    });
    vi.spyOn(balanceService, 'getLinkedMinecraftNick').mockReturnValue(gate);

    const inFlight = Array.from({ length: MAX_ROLLS_IN_FLIGHT }, (_, i) =>
      rollGacha(`busy-${i}`, 'bronze', 1),
    );
    await vi.waitFor(() => expect(heldLocks.size).toBe(MAX_ROLLS_IN_FLIGHT));

    await expect(rollGacha('one-too-many', 'bronze', 1)).rejects.toThrow('ROLL_IN_PROGRESS');
    expect(getConnection).toHaveBeenCalledTimes(MAX_ROLLS_IN_FLIGHT);

    finishRolls();
    await Promise.all(inFlight);
    expect(heldLocks.size).toBe(0);
  });
});
