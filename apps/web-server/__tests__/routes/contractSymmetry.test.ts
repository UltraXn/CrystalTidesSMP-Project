import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import {
  adminAccessResponseSchema,
  apiErrorResponseSchema,
  donationStatsSchema,
  launcherVersionsResponseSchema,
  serverResourcesResponseSchema,
  staffPresenceResponseSchema,
  gachaTierContractSchema,
  taskListResponseSchema,
  ticketStatsResponseSchema,
} from '@crystaltides/shared';
import type { User } from '@supabase/supabase-js';
import supabase from '../../config/supabaseClient.js';
import { API_OPERATIONS } from '../../config/apiOperations.js';
import * as gachaBalanceService from '../../services/gachaBalanceService.js';
import * as r2Service from '../../services/r2Service.js';
import * as twoFactorService from '../../services/twoFactorService.js';
import { signInAs } from '../helpers/signInAs.js';
import { z } from 'zod';

describe('Zero-Cost Contract Symmetry Routes Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/launcher/versions', () => {
    it('returns 200 and matches launcherVersionsResponseSchema strictly', async () => {
      const res = await request(app).get('/api/launcher/versions');

      expect(res.status).toBe(200);
      expect(() => launcherVersionsResponseSchema.parse(res.body)).not.toThrow();
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0].id).toBe('1.20.1-fabric');
      expect(res.body[0].recommended).toBe(true);
    });
  });

  describe('GET /api/server/staff', () => {
    it('says that nothing measures the presence, instead of an empty list', async () => {
      const res = await request(app).get('/api/server/staff');

      expect(res.status).toBe(200);
      expect(staffPresenceResponseSchema.parse(res.body)).toEqual(res.body);
      expect(res.body.data).toEqual({ members: null });
    });
  });

  describe('GET /api/server/resources', () => {
    it('matches its contract for the staff, and denies everybody else', async () => {
      const staff = signInAs('helper');
      const res = await request(app).get('/api/server/resources').set(staff.headers);

      expect(res.status).toBe(200);
      expect(serverResourcesResponseSchema.parse(res.body)).toEqual(res.body);

      const player = signInAs('user');
      const denied = await request(app).get('/api/server/resources').set(player.headers);

      expect(denied.status).toBe(403);
      expect(apiErrorResponseSchema.parse(denied.body)).toEqual(denied.body);
    });
  });

  describe('GET /api/tickets/stats', () => {
    it('counts zero tickets as a number', async () => {
      const { headers } = signInAs('helper');
      const res = await request(app).get('/api/tickets/stats').set(headers);

      expect(res.status).toBe(200);
      expect(ticketStatsResponseSchema.parse(res.body)).toEqual(res.body);
      expect(res.body.data).toEqual({ open: 0, urgent: 0 });
    });
  });

  describe('GET /api/donations/stats', () => {
    const readStats = async (rows: { amount: number; created_at: string; currency: string }[]) => {
      const { headers, db } = signInAs('owner');
      const donations = {
        select: () => ({
          order: () => ({
            range: async () => ({ data: rows, error: null, count: rows.length }),
          }),
        }),
      } as unknown as ReturnType<typeof supabase.from>;
      vi.spyOn(supabase, 'from').mockImplementation(((table: string) =>
        table === 'donations' ? donations : db.from(table)) as typeof supabase.from);

      const res = await request(app).get('/api/donations/stats').set(headers);
      expect(res.status).toBe(200);
      return donationStatsSchema.parse(res.body);
    };

    it('compares with the previous month only when it had income', async () => {
      const today = { amount: 10, created_at: new Date().toISOString(), currency: 'USD' };

      expect(await readStats([today])).toEqual({
        currentMonth: '10.00',
        percentChange: null,
        count: 1,
      });
    });

    it('answers an empty register with a count of zero and nothing to compare', async () => {
      expect(await readStats([])).toEqual({ currentMonth: '0.00', percentChange: null, count: 0 });
    });
  });

  describe('GET /api/gacha/tiers', () => {
    it('returns 200 and matches gacha tier contract items', async () => {
      const res = await request(app).get('/api/gacha/tiers');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const tiersArraySchema = z.array(gachaTierContractSchema);
      expect(() => tiersArraySchema.parse(res.body.data)).not.toThrow();
    });
  });

  describe('GET /api/staff/tasks', () => {
    it('returns 200 and strictly conforms to taskListResponseSchema when authorized as staff', async () => {
      const { headers, db } = signInAs('helper');
      const from = db.from as unknown as typeof supabase.from;

      // Mock database query for tasks
      const tasks = {
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: [
              {
                id: 101,
                title: 'Deploy Patch v1.4.2',
                status: 'done',
                priority: 'High',
                columnId: 'done',
                assignee: 'StaffKeeper',
                created_at: '2026-09-01T00:00:00Z',
              },
            ],
            error: null,
          }),
        }),
      } as unknown as ReturnType<typeof supabase.from>;
      vi.spyOn(supabase, 'from').mockImplementation(((table: string) =>
        table === 'staff_tasks' ? tasks : from(table)) as typeof supabase.from);

      const res = await request(app).get('/api/staff/tasks').set(headers);

      expect(res.status).toBe(200);
      expect(() => taskListResponseSchema.parse(res.body)).not.toThrow();
    });
  });
});

/**
 * The body must match one of the shapes registered for its status and carry nothing
 * else: parsing drops unknown fields, so a leaked one makes the comparison fail.
 */
function expectContract(name: string, res: request.Response, status: number) {
  const operation = API_OPERATIONS.find((op) => `${op.method.toUpperCase()} ${op.path}` === name);
  const shapes = operation?.responses[status] ?? [];
  const parsed = shapes.map((shape) => shape.safeParse(res.body));

  expect(res.status).toBe(status);
  expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  expect(parsed.filter((result) => result.success).map((result) => result.data)).toContainEqual(
    res.body,
  );
}

const TARGET_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ROADMAP_DAY = {
  day: 1,
  title: 'Día 1: Bienvenida',
  reward_type: 'killucoins',
  reward_value: 25,
  multiplier: 1,
  is_jackpot: false,
};
const CLAIM = {
  delivery_id: '33333333-3333-4333-8333-333333333333',
  claim_day: 1,
  reward_type: 'killucoins',
  coins: 25,
  spin_tier: null,
  spin_count: 0,
  used_shield: false,
  streak_shields: 3,
  prestige_level: 0,
  unlocked_achievements: [],
  status: 'completed',
  balance_after: 525,
  created: true,
};

const authUser = (metadata: Record<string, unknown> = {}) =>
  ({
    id: TARGET_ID,
    email: 'target@example.test',
    user_metadata: metadata,
    app_metadata: {},
    identities: [
      { id: 'discord-1', provider: 'discord', identity_data: { full_name: 'Target#1' } },
    ],
    created_at: '2026-01-01T00:00:00Z',
    last_sign_in_at: '2026-12-01T00:00:00Z',
  }) as unknown as User;

const listUsers = (...users: User[]) =>
  vi.spyOn(supabase.auth.admin, 'listUsers').mockResolvedValue({
    data: { users, aud: 'authenticated' },
    error: null,
  } as unknown as Awaited<ReturnType<typeof supabase.auth.admin.listUsers>>);

const failReads = () => {
  const failure = { data: null, error: { code: 'XX000', message: 'forced read failure' } };
  vi.spyOn(supabase, 'from').mockReturnValue({
    select: () => ({ order: async () => failure }),
  } as unknown as ReturnType<typeof supabase.from>);
};

describe('Contracts of the registered operations', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  describe('POST /api/auth/2fa/verify', () => {
    const name = 'POST /api/auth/2fa/verify';
    const verify = (headers: Record<string, string> = {}, token = '123456') =>
      request(app).post('/api/auth/2fa/verify').set(headers).send({ token });

    it('answers a valid code with the admin session', async () => {
      const { headers } = signInAs('admin');
      vi.spyOn(twoFactorService, 'verifyActiveCode').mockResolvedValue('valid');

      expectContract(name, await verify(headers), 200);
    });

    it('describes a missing session, a wrong code and an invalid one', async () => {
      expectContract(name, await verify(), 401);

      const { headers } = signInAs('admin');
      vi.spyOn(twoFactorService, 'verifyActiveCode').mockResolvedValue('invalid');
      expectContract(name, await verify(headers), 400);
      expectContract(name, await verify(headers, 'abc'), 400);
    });
  });

  describe('GET /api/admin/access', () => {
    const name = 'GET /api/admin/access';
    const access = (headers: Record<string, string> = {}) =>
      request(app).get('/api/admin/access').set(headers);

    it('answers with the access, and describes each step that may be missing', async () => {
      const { headers, session } = signInAs('helper');
      expectContract(name, await access(headers), 200);
      expectContract(name, await access(session), 403);
      expectContract(name, await access(), 401);
    });
  });

  describe('GET /api/users', () => {
    const name = 'GET /api/users';

    it('lists the users, whatever they stored in their own metadata', async () => {
      const { headers } = signInAs('admin');
      listUsers(
        authUser({ username: 'Target', medals: [1], avatar_url: 'https://cdn.test/a.png' }),
        authUser({ username: { nested: true }, medals: 'none', avatar_url: 7 }),
      );

      const res = await request(app).get('/api/users').set(headers);

      expectContract(name, res, 200);
      expect(res.body.data[1]).toMatchObject({ username: 'Sin Nick', medals: [] });
    });

    it('describes the denial of the permission', async () => {
      const { headers } = signInAs('user');

      expectContract(name, await request(app).get('/api/users').set(headers), 403);
    });
  });

  describe('PATCH /api/users/:id/role', () => {
    const name = 'PATCH /api/users/:id/role';
    const patchRole = (headers: Record<string, string>, role = 'helper') =>
      request(app).patch(`/api/users/${TARGET_ID}/role`).set(headers).send({ role });

    it('answers with the updated account', async () => {
      const { headers, db } = signInAs('owner');
      db.rows('profiles').push({ id: TARGET_ID, username: 'Target', role: 'user' });
      vi.spyOn(supabase.auth.admin, 'getUserById').mockResolvedValue({
        data: { user: authUser() },
        error: null,
      });
      vi.spyOn(supabase.auth.admin, 'updateUserById').mockResolvedValue({
        data: { user: authUser() },
        error: null,
      });

      expectContract(name, await patchRole(headers), 200);
    });

    it('describes each kind of denial', async () => {
      expectContract(name, await patchRole(signInAs('user').headers), 403);

      const { headers, session, userId } = signInAs('owner', { id: TARGET_ID });
      vi.spyOn(supabase.auth.admin, 'getUserById').mockResolvedValue({
        data: { user: { ...authUser(), id: userId } },
        error: null,
      });
      expectContract(name, await patchRole(session), 403);
      // Their own role
      expectContract(name, await patchRole(headers), 403);
      expectContract(name, await patchRole(headers, 'superadmin'), 400);
    });
  });

  describe('GET /api/roadmap/config', () => {
    const name = 'GET /api/roadmap/config';

    it('answers without a session, with the stored days or the default ones', async () => {
      const { db } = signInAs('user');
      const defaults = await request(app).get('/api/roadmap/config');
      db.rows('monthly_roadmap_config').push(ROADMAP_DAY);
      const stored = await request(app).get('/api/roadmap/config');

      expectContract(name, defaults, 200);
      expectContract(name, stored, 200);
      expect(stored.body.data).toEqual([ROADMAP_DAY]);
    });

    it('describes a failed read, since a public route has no denial', async () => {
      failReads();

      expectContract(name, await request(app).get('/api/roadmap/config'), 500);
    });
  });

  describe('GET /api/roadmap/streak', () => {
    const name = 'GET /api/roadmap/streak';

    it('answers with the streak of the session', async () => {
      const { headers } = signInAs('user');

      expectContract(name, await request(app).get('/api/roadmap/streak').set(headers), 200);
    });

    it('describes a missing session', async () => {
      expectContract(name, await request(app).get('/api/roadmap/streak'), 401);
    });
  });

  describe('POST /api/roadmap/claim', () => {
    const name = 'POST /api/roadmap/claim';
    const claim = (headers: Record<string, string> = {}) =>
      request(app).post('/api/roadmap/claim').set(headers);

    it('answers with the delivered reward', async () => {
      const { headers, userId } = signInAs('user');
      vi.spyOn(gachaBalanceService, 'getGachaBalance').mockResolvedValue(525);
      vi.spyOn(supabase, 'rpc').mockResolvedValue({
        data: { ...CLAIM, user_id: userId },
        error: null,
      } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);

      expectContract(name, await claim(headers), 200);
    });

    it('describes a missing session and a claim made too soon', async () => {
      expectContract(name, await claim(), 401);

      const { headers, db, userId } = signInAs('user');
      db.rows('user_daily_streaks').push({
        user_id: userId,
        last_claim_at: new Date().toISOString(),
      });
      expectContract(name, await claim(headers), 400);
    });
  });

  describe('PUT /api/roadmap/admin/config', () => {
    const name = 'PUT /api/roadmap/admin/config';
    const save = (headers: Record<string, string>) =>
      request(app)
        .put('/api/roadmap/admin/config')
        .set(headers)
        .send({ days: [ROADMAP_DAY] });

    it('confirms the saved calendar', async () => {
      expectContract(name, await save(signInAs('admin').headers), 200);
    });

    it('describes a missing role and a missing second factor', async () => {
      expectContract(name, await save(signInAs('user').headers), 403);

      const { Authorization } = signInAs('admin').headers;
      const res = await save({ Authorization });
      expectContract(name, res, 403);
      expect(res.body.error.code).toBe('2FA_REQUIRED');
    });
  });

  describe('PUT /api/settings/:key', () => {
    const name = 'PUT /api/settings/:key';
    const save = (headers: Record<string, string>) =>
      request(app).put('/api/settings/theme').set(headers).send({ value: 'winter' });

    it('answers with the stored row', async () => {
      const res = await save(signInAs('developer').headers);

      expectContract(name, res, 200);
      expect(res.body).toMatchObject({ key: 'theme', value: 'winter' });
    });

    it('describes the denial of the permission and a failed write', async () => {
      expectContract(name, await save(signInAs('user').headers), 403);

      const { headers, db } = signInAs('developer');
      db.failWrites('site_settings');
      expectContract(name, await save(headers), 500);
    });
  });

  describe('POST /api/admin/upload-mod', () => {
    const name = 'POST /api/admin/upload-mod';
    const upload = (
      headers: Record<string, string>,
      content = 'PK\u0003\u0004mod',
      file = 'a.jar',
    ) =>
      request(app).post('/api/admin/upload-mod').set(headers).attach('file', Buffer.from(content), {
        filename: file,
        contentType: 'application/java-archive',
      });

    it('answers with the public address of the file', async () => {
      const { headers } = signInAs('developer');
      vi.spyOn(r2Service, 'uploadFile').mockResolvedValue('https://mods.test/a.jar');

      expectContract(name, await upload(headers), 200);
    });

    it('describes the denial of the permission and the refused files', async () => {
      const uploadFile = vi.spyOn(r2Service, 'uploadFile');

      expectContract(name, await upload(signInAs('user').headers), 403);
      const { headers } = signInAs('developer');
      expectContract(name, await upload(headers, 'not a zip'), 400);
      expectContract(name, await upload(headers, 'text', 'a.txt'), 400);
      expect(uploadFile).not.toHaveBeenCalled();
    });
  });
});

describe('Request id', () => {
  it('is the same in the header and the body, and never the one sent by the client', async () => {
    const first = await request(app).get('/api/nothing-here').set('X-Request-Id', 'forged');
    const second = await request(app).get('/api/nothing-here');

    expect(first.headers['x-request-id']).not.toBe('forged');
    expect(first.body.meta.requestId).toBe(first.headers['x-request-id']);
    expect(second.body.meta.requestId).not.toBe(first.body.meta.requestId);
  });

  it('identifies the log line of a 5xx error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    failReads();

    const res = await request(app).get('/api/roadmap/config');

    const lines = log.mock.calls.map(([line]) => String(line));
    expect(lines.some((line) => line.includes(res.body.meta.requestId))).toBe(true);
    vi.restoreAllMocks();
  });
});

describe('Access contract of the admin panel', () => {
  const access = {
    role: 'admin',
    permissions: ['panel.access'],
    mfaVerified: true,
    expiresAt: '2026-12-22T08:00:00Z',
  };

  it('accepts only known permissions, a verified factor and a UTC date', () => {
    const accepts = (data: object) =>
      adminAccessResponseSchema.safeParse({ success: true, data }).success;

    expect(accepts(access)).toBe(true);
    expect(accepts({ ...access, permissions: ['everything'] })).toBe(false);
    expect(accepts({ ...access, mfaVerified: false })).toBe(false);
    expect(accepts({ ...access, expiresAt: 'tomorrow' })).toBe(false);
  });
});
