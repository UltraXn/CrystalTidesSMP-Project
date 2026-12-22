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

/** What open_roadmap_claim answers; the SQL itself is covered by the integration suites. */
function answerOpenClaim(overrides: Record<string, unknown> = {}) {
  vi.mocked(supabase.rpc).mockImplementation((async (
    _name: string,
    args: Record<string, unknown>,
  ) => ({
    data: {
      delivery_id: '33333333-3333-4333-8333-333333333333',
      user_id: args.p_user_id,
      claim_day: args.p_day,
      reward_type: args.p_reward_type,
      coins: 0,
      spin_tier: null,
      spin_count: 0,
      used_shield: args.p_used_shield,
      streak_shields: 3,
      prestige_level: 0,
      unlocked_achievements: [],
      status: 'completed',
      balance_after: null,
      created: true,
      ...overrides,
    },
    error: null,
  })) as unknown as typeof supabase.rpc);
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
  vi.spyOn(supabase, 'rpc');
  answerOpenClaim();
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

  it('accepts the inherited id but never writes it', async () => {
    authenticateAs(ADMIN_ID, { two_factor_enabled: true });

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .set('x-admin-token', signAdminToken(ADMIN_ID, 'admin'))
      .send({ days: [{ id: 7, ...VALID_DAY }] });

    expect(res.status).toBe(200);
    expect(db.rows('monthly_roadmap_config')).toEqual([VALID_DAY]);
  });

  it.each([
    ['a repeated day', [VALID_DAY, { ...VALID_DAY, title: 'Otra vez' }]],
    ['an achievement before day 30', [{ ...VALID_DAY, reward_type: 'achievement' }]],
  ])('rejects %s', async (_case, days) => {
    authenticateAs(ADMIN_ID, { two_factor_enabled: true });

    const res = await request(app)
      .put('/api/roadmap/admin/config')
      .set('Authorization', `Bearer ${nextToken()}`)
      .set('x-admin-token', signAdminToken(ADMIN_ID, 'admin'))
      .send({ days });

    expect(res.status).toBe(400);
    expect(db.rows('monthly_roadmap_config')).toHaveLength(0);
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

  it('opens the next claim with the reward of the stored calendar', async () => {
    seedStreak();
    db.rows('monthly_roadmap_config').push({ ...VALID_DAY, day: 4, reward_value: 7 });

    expect((await claimAs(USER_ID)).statusCode).toBe(200);
    expect(supabase.rpc).toHaveBeenCalledExactlyOnceWith('open_roadmap_claim', {
      p_user_id: USER_ID,
      p_claim_number: 4,
      p_day: 4,
      p_used_shield: false,
      p_reward_type: 'killucoins',
      p_coins: 7,
      p_spin_tier: null,
      p_spin_count: 0,
    });
  });

  it.each([
    ['uses a shield after 48 hours', 2, { p_day: 4, p_used_shield: true }],
    ['starts over without shields', 0, { p_day: 1, p_used_shield: false }],
  ])('%s', async (_case, shields, expected) => {
    seedStreak({
      streak_shields: shields,
      last_claim_at: new Date(Date.now() - 49 * HOUR_MS).toISOString(),
    });

    await claimAs(USER_ID);

    expect(supabase.rpc).toHaveBeenCalledWith(
      'open_roadmap_claim',
      expect.objectContaining(expected),
    );
  });

  it('answers 409 when another request opened the claim first', async () => {
    seedStreak();
    answerOpenClaim({ created: false });
    expect((await claimAs(USER_ID)).statusCode).toBe(409);

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: null,
      error: { code: 'PT409', message: 'ROADMAP_STALE_CLAIM' },
    } as never);
    expect((await claimAs(USER_ID)).statusCode).toBe(409);
  });

  it('reports a delivered reward even if the balance cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(gachaBalanceService.getGachaBalance).mockRejectedValue(new Error('offline'));

    const result = await claimAs(USER_ID);

    expect(result.statusCode).toBe(200);
    expect(result.body).toMatchObject({ data: { claimedDay: 1, newBalance: null } });
  });

  it('keeps the cooldown between claims', async () => {
    seedStreak({ last_claim_at: new Date(Date.now() - HOUR_MS).toISOString() });

    const result = await claimAs(USER_ID);

    expect(result.statusCode).toBe(400);
    expect(supabase.rpc).not.toHaveBeenCalled();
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

  it.each(['user_daily_streaks', 'user_achievements', 'roadmap_reward_claims'])(
    'fails without streak data when %s cannot be read',
    async (table) => {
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
    expect(supabase.rpc).not.toHaveBeenCalled();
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
    expect(vi.mocked(supabase.rpc).mock.calls.map(([, args]) => args)).toEqual([
      expect.objectContaining({ p_user_id: USER_ID }),
    ]);
  });

  it('POST /claim does not pay when the streak cannot be read', async () => {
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

  it('returns the stored calendar', async () => {
    db.rows('monthly_roadmap_config').push(VALID_DAY);

    const res = await request(app).get('/api/roadmap/config');

    expect(res.body.data).toEqual([VALID_DAY]);
  });

  it.each([
    ['an error', () => failReads('monthly_roadmap_config')],
    [
      'an exception',
      () =>
        vi.mocked(supabase.from).mockImplementation(() => {
          throw new Error('forced read failure');
        }),
    ],
  ])('never passes the default calendar off as real after %s', async (_case, breakReads) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    breakReads();

    const res = await request(app).get('/api/roadmap/config');

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ success: false, error: { code: 'CONFIG_FETCH_FAILED' } });
    expect(res.body.data).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('forced read failure');
  });

  it('only announces coins and spins in the default titles', async () => {
    const { body } = await request(app).get('/api/roadmap/config');
    const titles = (body.data as { day: number; title: string }[])
      .filter(({ day }) => [7, 14, 21, 28, 29].includes(day))
      .map(({ title }) => title);

    expect(titles).toHaveLength(5);
    for (const title of titles.slice(0, 4)) expect(title).toMatch(/KC$/);
    expect(titles[4]).toMatch(/Giro Gacha/);
    expect(titles.join()).not.toMatch(/Botín|Bloque|Estrella/);
  });
});
