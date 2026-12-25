import { describe, it, expect, vi, beforeEach } from 'vitest';
import pool from '../config/database.js';
import supabase from '../config/supabaseClient.js';
import { FakeSupabase } from './helpers/fakeSupabase.js';
import { deductGachaBalance, refundGachaBalance } from '../services/gachaBalanceService.js';

describe('refundGachaBalance & deductGachaBalance (Supabase CAS + NULL handling)', () => {
  let db: FakeSupabase;

  beforeEach(() => {
    vi.restoreAllMocks();
    db = new FakeSupabase({
      profiles: [{ id: 'user-1', gacha_balance: 50 }],
    });

    vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);
    // MySQL confirms this account has no linked row.
    const emptyQuery = vi.fn().mockResolvedValue([[], []]);
    vi.spyOn(pool, 'execute').mockImplementation(emptyQuery as never);
    vi.spyOn(pool, 'getConnection').mockResolvedValue({
      execute: vi.fn().mockResolvedValue([{ affectedRows: 0 }, []]),
      query: emptyQuery,
      beginTransaction: vi.fn().mockResolvedValue(undefined),
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
      release: vi.fn(),
    } as never);
  });

  it('increments balance by exact amount when compare-and-swap succeeds', async () => {
    await refundGachaBalance('user-1', 25);

    const rows = db.rows('profiles') as { id: string; gacha_balance: number }[];
    expect(rows[0].gacha_balance).toBe(75);
  });

  it('credits balance when Supabase profile gacha_balance starts as NULL', async () => {
    db.setRows('profiles', [{ id: 'user-null', gacha_balance: null }]);

    await refundGachaBalance('user-null', 40);

    const rows = db.rows('profiles') as { id: string; gacha_balance: number | null }[];
    expect(rows[0].gacha_balance).toBe(40);
  });

  it('rejects deductGachaBalance with INSUFFICIENT_BALANCE when gacha_balance is NULL', async () => {
    db.setRows('profiles', [{ id: 'user-null', gacha_balance: null }]);

    await expect(deductGachaBalance('user-null', 10)).rejects.toThrow('INSUFFICIENT_BALANCE');
  });

  it('throws Error(BALANCE_CREDIT_FAILED) and logs error when CAS retries exhaust', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Force write failure on profiles table so CAS updates never apply
    db.failWrites('profiles');

    await expect(refundGachaBalance('user-1', 25)).rejects.toThrow('BALANCE_CREDIT_FAILED');

    expect(consoleSpy).toHaveBeenCalledWith(
      '[GachaBalance] Failed to credit balance after retries:',
      { userId: 'user-1', amount: 25 },
    );
  });
});
