import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Request, Response } from 'express';
import { createDonationSchema, updatePollSchema } from '@crystaltides/shared';
import supabase from '../config/supabaseClient.js';
import pool from '../config/database.js';
import {
  handleKofiWebhook,
  routeWebhookEvent,
  EVENT_ROUTING_DICTIONARY,
} from '../controllers/webhookController.js';
import { processDonationStats, createDonation } from '../controllers/donationController.js';
import { changeBalance } from '../services/gachaBalanceService.js';
import { enqueueBatch } from '../services/commandService.js';
import * as discord from '../services/discordService.js';

afterEach(() => vi.restoreAllMocks());

describe('donation integrity', () => {
  it('keeps private manual donations private and maps the name', async () => {
    const body = {
      donor_name: 'Demo',
      is_public: false,
      currency: 'USD',
      amount: 3,
      source: 'admin',
    };
    const insert = vi.fn().mockReturnValue({ select: () => ({ single: () => ({ data: body }) }) });
    vi.spyOn(supabase, 'from').mockReturnValue({ insert } as never);
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await createDonation(
      createDonationSchema.parse({ body }) as Request,
      res as unknown as Response,
    );
    expect(insert).toHaveBeenCalledWith([
      expect.objectContaining({ from_name: 'Demo', is_public: false }),
    ]);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('announces only the first insert of a public Ko-fi event', async () => {
    const notify = vi.spyOn(discord, 'sendDonationAlert').mockResolvedValue(undefined);
    const seen = new Set<string>();
    const upsert = vi.fn((row, config) => {
      const data = seen.has(row.message_id) && config.ignoreDuplicates ? [] : [row];
      seen.add(row.message_id);
      return { select: () => ({ data }) };
    });
    vi.spyOn(supabase, 'from').mockReturnValue({ upsert } as never);
    const res = { status: vi.fn().mockReturnThis(), send: vi.fn() };
    const send = (message_id: string, is_public?: boolean) =>
      handleKofiWebhook(
        {
          body: {
            message_id,
            verification_token: 'test-kofi-token',
            amount: 1,
            currency: 'USD',
            is_public,
          },
        } as Request,
        res as unknown as Response,
      );
    await send('private', false);
    await send('unknown');
    expect(notify).not.toHaveBeenCalled();
    await Promise.all([send('public', true), send('public', true)]);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledTimes(4);
  });

  it('keeps routing non-donation Ko-fi events whatever their is_public flag', async () => {
    const subscription = vi.fn().mockResolvedValue(undefined);
    const donation = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(EVENT_ROUTING_DICTIONARY, 'Subscription').mockImplementation(subscription);
    vi.spyOn(EVENT_ROUTING_DICTIONARY, 'Donation').mockImplementation(donation);

    await routeWebhookEvent({ type: 'Subscription', is_public: false } as never);
    await routeWebhookEvent({ type: 'Donation', is_public: false } as never);

    expect(subscription).toHaveBeenCalledTimes(1);
    expect(donation).not.toHaveBeenCalled();
  });

  it('separates years and currencies at the end of March', () => {
    const stats = processDonationStats(
      [
        { created_at: '2025-03-01', amount: 10, currency: 'USD' },
        { created_at: '2026-02-01', amount: 2, currency: 'USD' },
        { created_at: '2026-03-01', amount: 3, currency: 'USD' },
        { created_at: '2026-03-01', amount: 500, currency: 'CLP' },
      ],
      new Date('2026-03-31'),
    );
    expect(stats.USD).toMatchObject({ totalAmount: 15, percentChange: 50 });
    expect(stats.USD.monthlyStats).toHaveLength(3);
    expect(stats.CLP.totalAmount).toBe(500);
  });

  it('does not compare with a month that had no income', () => {
    const change = (rows: { created_at: string; amount: number }[]) =>
      processDonationStats(rows, new Date('2026-03-31')).USD.percentChange;
    const march = { created_at: '2026-03-01', amount: 3 };
    const february = { created_at: '2026-02-01', amount: 3 };

    expect(change([march])).toBeNull();
    expect(change([{ ...march, created_at: '2025-03-01' }])).toBeNull();
    // Zero this month, or the same as before, are results.
    expect(change([february])).toBe(-100);
    expect(change([march, february])).toBe(0);
  });
});

it('keeps option labels and closing dates in poll edits', () => {
  const body = { options: [{ label: 'A' }, { label: 'B' }], closes_at: null };
  expect(updatePollSchema.parse({ body }).body).toEqual(body);
});

describe('linked balance and delivery', () => {
  function setup() {
    const conn = {
      beginTransaction: vi.fn(),
      rollback: vi.fn().mockResolvedValue(undefined),
      commit: vi.fn(),
      release: vi.fn(),
      execute: vi.fn().mockResolvedValue([{ affectedRows: 1 }]),
      // The first query sets the isolation level.
      query: vi
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([[{ gacha_balance: 10 }]]),
    };
    vi.spyOn(pool, 'getConnection').mockResolvedValue(conn as never);
    const profile = vi.spyOn(supabase, 'from').mockImplementation(() => {
      throw new Error('unexpected fallback');
    });
    return { conn, profile };
  }
  it('rolls back the debit and entire batch on incomplete insertion', async () => {
    const { conn, profile } = setup();
    conn.query.mockResolvedValueOnce([{ affectedRows: 1 }]);
    await expect(
      changeBalance('demo', -5, (c) => enqueueBatch(c, ['first', 'second'])),
    ).rejects.toThrow('INCOMPLETE_COMMAND_BATCH');
    expect(conn.rollback).toHaveBeenCalledOnce();
    expect(conn.commit).not.toHaveBeenCalled();
    expect(profile).not.toHaveBeenCalled();
  });
  it('does not charge a stale mirror for insufficient funds', async () => {
    const { profile } = setup();
    await expect(changeBalance('demo', -11)).rejects.toThrow('INSUFFICIENT_BALANCE');
    expect(profile).not.toHaveBeenCalled();
  });
  it('fails closed when MySQL is unavailable', async () => {
    const { profile } = setup();
    vi.mocked(pool.getConnection).mockRejectedValueOnce(new Error('offline'));
    await expect(changeBalance('demo', -1)).rejects.toThrow('offline');
    expect(profile).not.toHaveBeenCalled();
  });
});
