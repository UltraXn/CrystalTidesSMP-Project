import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import type { Request, Response } from 'express';
import type { AuthError, User } from '@supabase/supabase-js';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import * as gachaBalanceService from '../../services/gachaBalanceService.js';
import { signAdminToken } from '../../services/twoFactorService.js';
import { claimDailyReward } from '../../controllers/roadmapController.js';
import { FakeSupabase } from '../helpers/fakeSupabase.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const HOUR_MS = 60 * 60 * 1000;

const VALID_DAY = {
  day: 1,
  title: 'Día 1: Bienvenida',
  reward_type: 'killucoins',
  reward_value: 25,
  multiplier: 1,
};

let db: FakeSupabase;
let tokenCounter = 0;

// The auth middleware caches users per token for 60s, so every request gets its own token.
const nextToken = () => `roadmap-test-token-${++tokenCounter}`;

function authenticateAs(id: string, appMetadata: Record<string, unknown> = {}) {
  vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
    data: {
      user: {
        id,
        email: `${id}@test.dev`,
        user_metadata: {},
        app_metadata: appMetadata,
      } as unknown as User,
    },
    error: null,
  });
}

function expireSession() {
  vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
    data: { user: null },
    error: { message: 'token is expired', status: 403 } as unknown as AuthError,
  });
}

/** Every read on `table` fails like a database outage; the other tables keep working. */
function failReads(table: string) {
  const failure = { data: null, error: { code: 'XX000', message: 'forced read failure' } };
  const query = {
    select: () => query,
    eq: () => query,
    order: async () => failure,
    single: async () => failure,
    maybeSingle: async () => failure,
  };
  vi.mocked(supabase.from).mockImplementation(((name: string) =>
    name === table ? query : db.from(name)) as unknown as typeof supabase.from);
}

function mockResponse() {
  const res = { statusCode: 200, body: undefined as unknown };
  const api = {
    status(code: number) {
      res.statusCode = code;
      return api;
    },
    json(payload: unknown) {
      res.body = payload;
      return api;
    },
  };
  return { res, api: api as unknown as Response };
}

function claimAs(userId: string) {
  const { res, api } = mockResponse();
  const req = { user: { id: userId, role: 'user' }, query: {}, body: {} } as unknown as Request;
  return claimDailyReward(req, api).then(() => res);
}

beforeEach(() => {
  vi.restoreAllMocks();
  db = new FakeSupabase(
    {
      profiles: [
        { id: USER_ID, username: 'Player', role: 'user' },
        { id: ADMIN_ID, username: 'AdminUser', role: 'admin' },
      ],
    },
    { uniqueKeys: { user_daily_streaks: 'user_id', monthly_roadmap_config: 'day' } },
  );
  vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);
  vi.spyOn(gachaBalanceService, 'refundGachaBalance').mockResolvedValue(undefined);
  vi.spyOn(gachaBalanceService, 'getGachaBalance').mockResolvedValue(500);
});

describe('PUT /api/roadmap/admin/config', () => {
  it('rejects anonymous requests', async () => {
    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .send({ days: [VALID_DAY] });

    expect(res.status).toBe(401);
    expect(db.rows('monthly_roadmap_config')).toHaveLength(0);
  });

  it('rejects regular users even with a valid session', async () => {
    authenticateAs(USER_ID);

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .send({ days: [{ ...VALID_DAY, reward_value: 10_000, multiplier: 100 }] });

    expect(res.status).toBe(403);
    expect(db.rows('monthly_roadmap_config')).toHaveLength(0);
  });

  it('rejects admins that have not enrolled 2FA', async () => {
    authenticateAs(ADMIN_ID);

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .send({ days: [VALID_DAY] });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('2FA_REQUIRED');
  });

  it('rejects rewards outside the allowed range', async () => {
    authenticateAs(ADMIN_ID, { two_factor_enabled: true });

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .set('x-admin-token', signAdminToken(ADMIN_ID, 'admin'))
      .send({ days: [{ ...VALID_DAY, reward_value: 999_999 }] });

    expect(res.status).toBe(400);
    expect(db.rows('monthly_roadmap_config')).toHaveLength(0);
  });

  it('persists a valid config for a 2FA-verified admin and strips unknown columns', async () => {
    authenticateAs(ADMIN_ID, { two_factor_enabled: true });

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .set('x-admin-token', signAdminToken(ADMIN_ID, 'admin'))
      .send({ days: [{ ...VALID_DAY, created_at: '2026-01-01T00:00:00Z', injected: true }] });

    expect(res.status).toBe(200);
    expect(db.rows('monthly_roadmap_config')).toEqual([VALID_DAY]);
  });

  it('reports a failure instead of success when the database rejects the write', async () => {
    authenticateAs(ADMIN_ID, { two_factor_enabled: true });
    db.failWrites('monthly_roadmap_config');

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .set('x-admin-token', signAdminToken(ADMIN_ID, 'admin'))
      .send({ days: [VALID_DAY] });

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });
});

describe('claimDailyReward', () => {
  const seedStreak = (overrides: Record<string, unknown> = {}) => {
    db.rows('user_daily_streaks').push({
      user_id: USER_ID,
      current_streak: 3,
      streak_shields: 3,
      prestige_level: 0,
      total_claims: 3,
      last_claim_at: new Date(Date.now() - 25 * HOUR_MS).toISOString(),
      ...overrides,
    });
  };

  it('credits the reward exactly once when two claims race', async () => {
    seedStreak();

    const results = await Promise.all([claimAs(USER_ID), claimAs(USER_ID)]);

    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(gachaBalanceService.refundGachaBalance).toHaveBeenCalledTimes(1);
    expect(db.rows('user_daily_streaks')[0].total_claims).toBe(4);
  });

  it('credits a first-ever claim exactly once under concurrency', async () => {
    const results = await Promise.all([claimAs(USER_ID), claimAs(USER_ID)]);

    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(gachaBalanceService.refundGachaBalance).toHaveBeenCalledTimes(1);
    expect(db.rows('user_daily_streaks')).toHaveLength(1);
  });

  it('keeps the cooldown between claims', async () => {
    seedStreak({ last_claim_at: new Date(Date.now() - HOUR_MS).toISOString() });

    const result = await claimAs(USER_ID);

    expect(result.statusCode).toBe(400);
    expect(gachaBalanceService.refundGachaBalance).not.toHaveBeenCalled();
  });

  it('rolls the claim back when the reward cannot be credited', async () => {
    seedStreak();
    const before = { ...db.rows('user_daily_streaks')[0] };
    vi.mocked(gachaBalanceService.refundGachaBalance).mockRejectedValueOnce(new Error('db down'));

    const result = await claimAs(USER_ID);

    expect(result.statusCode).toBe(500);
    expect(db.rows('user_daily_streaks')[0]).toEqual(before);
  });
});

describe('GET /api/roadmap/streak', () => {
  beforeEach(() => {
    db.rows('user_daily_streaks').push(
      {
        user_id: USER_ID,
        current_streak: 5,
        streak_shields: 2,
        prestige_level: 1,
        total_claims: 9,
      },
      {
        user_id: ADMIN_ID,
        current_streak: 12,
        streak_shields: 0,
        prestige_level: 3,
        total_claims: 40,
      },
    );
  });

  it('rejects anonymous lookups by userId', async () => {
    const res = await request(app).get(`/api/roadmap/streak?userId=${USER_ID}`);

    expect(res.status).toBe(401);
    expect(res.body.data).toBeUndefined();
    expect(supabase.from).not.toHaveBeenCalledWith('user_daily_streaks');
  });

  it("returns the caller's own streak and ignores another userId", async () => {
    authenticateAs(USER_ID);

    const res = await request(app)
      .get(`/api/roadmap/streak?userId=${ADMIN_ID}`)
      .set('Authorization', `Bearer ${nextToken()}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ currentStreak: 5, prestigeLevel: 1, totalClaims: 9 });
  });

  it('starts a player without a stored streak from the initial state', async () => {
    db.setRows('user_daily_streaks', []);
    authenticateAs(USER_ID);

    const res = await request(app)
      .get('/api/roadmap/streak')
      .set('Authorization', `Bearer ${nextToken()}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ currentStreak: 1, canClaim: true, totalClaims: 0 });
  });

  it.each(['user_daily_streaks', 'user_achievements'])(
    'fails without streak data when %s cannot be read',
    async (table) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      authenticateAs(USER_ID);
      failReads(table);

      const res = await request(app)
        .get('/api/roadmap/streak')
        .set('Authorization', `Bearer ${nextToken()}`);

      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.data).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toMatch(/canClaim|forced read failure/);
    },
  );
});

describe('personal roadmap operations require a live human session', () => {
  const BOT_KEY = 'roadmap-test-bot-key';
  const operations = [
    ['GET /streak', (token: string) => request(app).get('/api/roadmap/streak').set(bearer(token))],
    ['POST /claim', (token: string) => request(app).post('/api/roadmap/claim').set(bearer(token))],
  ] as const;

  function bearer(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  function expectNothingClaimed() {
    expect(db.rows('user_daily_streaks')).toHaveLength(0);
    expect(gachaBalanceService.refundGachaBalance).not.toHaveBeenCalled();
  }

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(operations)('%s rejects an expired session', async (_name, send) => {
    expireSession();

    const res = await send(nextToken());

    expect(res.status).toBe(401);
    expect(res.body.data).toBeUndefined();
    expectNothingClaimed();
  });

  it.each(operations)(
    '%s rejects a session that expires while its identity is still cached',
    async (_name, send) => {
      const token = nextToken();
      authenticateAs(USER_ID);
      // Any other authenticated route fills the 60s identity cache for this token.
      const primed = await request(app).put('/api/roadmap/admin/config').set(bearer(token));
      expect(primed.status).toBe(403);
      expireSession();

      const res = await send(token);

      expect(res.status).toBe(401);
      expect(res.body.data).toBeUndefined();
      expectNothingClaimed();
    },
  );

  it.each(operations)('%s rejects the service identity', async (_name, send) => {
    vi.stubEnv('BOT_API_KEY', BOT_KEY);

    const res = await send(BOT_KEY);

    expect(res.status).toBe(403);
    expect(res.body.data).toBeUndefined();
    expectNothingClaimed();
  });

  it('POST /claim rejects guests even when the body names a user', async () => {
    const res = await request(app).post('/api/roadmap/claim').send({ userId: USER_ID });

    expect(res.status).toBe(401);
    expectNothingClaimed();
  });

  it('POST /claim credits the session owner and ignores the userId in the body', async () => {
    authenticateAs(USER_ID);

    const res = await request(app)
      .post('/api/roadmap/claim')
      .set(bearer(nextToken()))
      .send({ userId: ADMIN_ID });

    expect(res.status).toBe(200);
    expect(gachaBalanceService.refundGachaBalance).toHaveBeenCalledWith(USER_ID, expect.any(Number));
    expect(db.rows('user_daily_streaks')).toEqual([
      expect.objectContaining({ user_id: USER_ID }),
    ]);
  });

  it('POST /claim does not pay when the streak cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    authenticateAs(USER_ID);
    failReads('user_daily_streaks');

    const res = await request(app).post('/api/roadmap/claim').set(bearer(nextToken()));

    expect(res.status).toBe(500);
    expectNothingClaimed();
  });
});

describe('GET /api/roadmap/config', () => {
  it('stays public and offers the default calendar while none is stored', async () => {
    const res = await request(app).get('/api/roadmap/config');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(30);
  });
});
