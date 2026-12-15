import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Request, Response } from 'express';
import supabase from '../config/supabaseClient.js';
import { vote } from '../controllers/pollController.js';

afterEach(() => vi.restoreAllMocks());

const single = (data: unknown) => ({
  select: () => ({ eq: () => ({ single: () => Promise.resolve({ data, error: null }) }) }),
});

describe('poll vote', () => {
  it('answers 409 ALREADY_VOTED when the user already voted', async () => {
    vi.spyOn(supabase, 'from').mockImplementation(((table: string) => {
      if (table === 'poll_options') return single({ id: 7, poll_id: 1 });
      if (table === 'polls') return single({ is_active: true, closes_at: null });
      return { insert: () => Promise.resolve({ error: { code: '23505' } }) };
    }) as never);
    const req = { body: { pollId: 1, optionId: 7 }, user: { id: 'u1' }, signedCookies: {} };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), cookie: vi.fn() };

    await vote(req as unknown as Request, res as unknown as Response);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'ALREADY_VOTED' }) }),
    );
    expect(res.cookie).not.toHaveBeenCalled();
  });
});
