import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { PERMISSIONS, USER_ROLES, type Permission } from '@crystaltides/shared';
import app from '../../app.js';
import pool from '../../config/database.js';
import supabase from '../../config/supabaseClient.js';
import * as aiCronService from '../../services/aiCronService.js';
import * as aiPollService from '../../services/aiPollService.js';
import * as commandService from '../../services/commandService.js';
import * as newspaperService from '../../services/newspaperService.js';
import * as questService from '../../services/questService.js';
import { factorIdOf, signAdminToken } from '../../services/twoFactorService.js';
import { listApiRoutes } from '../helpers/routeInventory.js';
import { signInAs } from '../helpers/signInAs.js';
import { FakeSupabase } from '../helpers/fakeSupabase.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type RouteName = `${Uppercase<Method>} /api/${string}`;

/**
 * The approved matrix, written by hand: comparing the server with its own table would
 * prove nothing.
 */
const HELPER: Permission[] = ['panel.access', 'tickets.manage'];
const MODERATOR: Permission[] = [...HELPER, 'moderation.manage'];
const MATRIX: Record<string, readonly Permission[]> = {
  user: [],
  donor: [],
  founder: [],
  helper: HELPER,
  staff: HELPER,
  mod: MODERATOR,
  moderator: MODERATOR,
  admin: [...MODERATOR, 'news.manage', 'users.read', 'rewards.manage', 'audit.read'],
  developer: [...HELPER, 'users.read', 'audit.read', 'settings.write', 'console.execute'],
  killuwu: PERMISSIONS,
  neroferno: PERMISSIONS,
  owner: PERMISSIONS,
};

/** Routes only the panel may use. Every one also needs the second factor. */
const ADMIN_ROUTES: readonly (readonly [RouteName, Permission])[] = [
  ['GET /api/admin/access', 'panel.access'],
  ['POST /api/admin/upload-mod', 'settings.write'],
  ['GET /api/ai/ops-report', 'audit.read'],
  ['POST /api/ai/generate-newspaper', 'news.manage'],
  ['POST /api/ai/generate-quests', 'rewards.manage'],
  ['POST /api/ai/generate-boss-poll', 'news.manage'],
  ['POST /api/ai/trigger-pipeline', 'news.manage'],
  ['POST /api/bounties/trigger', 'rewards.manage'],
  ['POST /api/bridge/queue', 'console.execute'],
  ['POST /api/donations/test', 'donations.manage'],
  ['GET /api/donations', 'donations.manage'],
  ['POST /api/donations', 'donations.manage'],
  ['GET /api/donations/stats', 'donations.manage'],
  ['PUT /api/donations/:id', 'donations.manage'],
  ['DELETE /api/donations/:id', 'donations.manage'],
  ['GET /api/events/:id/registrations', 'news.manage'],
  ['POST /api/events', 'news.manage'],
  ['PUT /api/events/:id', 'news.manage'],
  ['DELETE /api/events/:id', 'news.manage'],
  ['POST /api/gacha/add-funds', 'rewards.manage'],
  ['POST /api/locations', 'news.manage'],
  ['PUT /api/locations/:id', 'news.manage'],
  ['DELETE /api/locations/:id', 'news.manage'],
  ['GET /api/logs', 'audit.read'],
  ['GET /api/logs/commands', 'audit.read'],
  ['POST /api/logs', 'panel.access'],
  ['POST /api/news', 'news.manage'],
  ['PUT /api/news/:id', 'news.manage'],
  ['DELETE /api/news/:id', 'news.manage'],
  ['PUT /api/policies/:slug', 'settings.write'],
  ['POST /api/polls/create', 'news.manage'],
  ['PUT /api/polls/update/:id', 'news.manage'],
  ['POST /api/polls/close/:id', 'news.manage'],
  ['DELETE /api/polls/:id', 'news.manage'],
  ['GET /api/rag/search', 'panel.access'],
  ['PUT /api/roadmap/admin/config', 'rewards.manage'],
  ['POST /api/rules', 'settings.write'],
  ['PUT /api/rules/:id', 'settings.write'],
  ['DELETE /api/rules/:id', 'settings.write'],
  ['GET /api/server/resources', 'panel.access'],
  ['PUT /api/settings/:key', 'settings.write'],
  ['GET /api/staff/notes', 'panel.access'],
  ['POST /api/staff/notes', 'panel.access'],
  ['DELETE /api/staff/notes/:id', 'panel.access'],
  ['GET /api/staff/tasks', 'panel.access'],
  ['POST /api/staff/tasks', 'panel.access'],
  ['PUT /api/staff/tasks/:id', 'panel.access'],
  ['DELETE /api/staff/tasks/:id', 'panel.access'],
  ['GET /api/staff/tasks/calendar', 'panel.access'],
  ['GET /api/staff/tasks/calendar/subscribe', 'panel.access'],
  ['POST /api/staff/tasks/calendar/sync', 'panel.access'],
  ['GET /api/staff/tasks/notion', 'panel.access'],
  ['POST /api/staff/tasks/notion/sync', 'panel.access'],
  ['PATCH /api/suggestions/:id/status', 'moderation.manage'],
  ['DELETE /api/suggestions/:id', 'moderation.manage'],
  ['GET /api/tickets', 'tickets.manage'],
  ['GET /api/tickets/stats', 'tickets.manage'],
  ['DELETE /api/tickets/:id', 'moderation.manage'],
  ['POST /api/tickets/ban', 'moderation.manage'],
  ['GET /api/users', 'users.read'],
  ['GET /api/users/staff', 'users.read'],
  ['PATCH /api/users/:id/role', 'roles.assign'],
  ['PATCH /api/users/:id/metadata', 'rewards.manage'],
  ['POST /api/wiki', 'news.manage'],
  ['PUT /api/wiki/:id', 'news.manage'],
  ['DELETE /api/wiki/:id', 'news.manage'],
];

/** Personal or public, with an extra reach for a permission. Tested in sharedRoutes.test.ts. */
const SHARED_ROUTES: readonly RouteName[] = [
  'DELETE /api/forum/posts/:id',
  'DELETE /api/forum/thread/:id',
  'DELETE /api/news/comments/:id',
  'DELETE /api/profiles/comments/:id',
  'GET /api/gacha/history/:userId',
  'GET /api/gacha/status/:userId',
  'GET /api/settings',
  'GET /api/settings/:key',
  'GET /api/tickets/:id/messages',
  'GET /api/users/profile/:username/full',
  'PATCH /api/tickets/:id/status',
  'POST /api/gacha/roll',
  'POST /api/minecraft/link/init',
  'POST /api/tickets/:id/messages',
  'POST /api/uploads/image',
  'PUT /api/forum/posts/:id',
  'PUT /api/forum/thread/:id',
];

/** Only the holder of the session, for their own data. No role adds anything. */
const PERSONAL_ROUTES: readonly RouteName[] = [
  'GET /api/auth/2fa/status',
  'GET /api/events/my-registrations',
  'GET /api/minecraft/link/check',
  'GET /api/news/likes/mine',
  'GET /api/roadmap/streak',
  'POST /api/ai/newspaper/:id/like',
  'POST /api/auth/2fa/disable',
  'POST /api/auth/2fa/enable',
  'POST /api/auth/2fa/logout',
  'POST /api/auth/2fa/setup',
  'POST /api/auth/2fa/verify',
  'POST /api/discord/link',
  'POST /api/events/:id/register',
  'POST /api/forum/thread/:id/posts',
  'POST /api/forum/threads',
  'POST /api/minecraft/link',
  'POST /api/minecraft/link/ms-callback',
  'POST /api/minecraft/link/ms-device-code',
  'POST /api/minecraft/link/ms-poll',
  'POST /api/minecraft/link/unlink',
  'POST /api/minecraft/link/unlink-discord',
  'POST /api/news/:id/comments',
  'POST /api/news/:id/like',
  'POST /api/polls/vote',
  'POST /api/profiles/comments/:profileId',
  'POST /api/roadmap/claim',
  'POST /api/suggestions',
  'POST /api/tickets',
  'POST /api/translation',
  'POST /api/users/:id/karma',
  'PUT /api/news/comments/:id',
];

const PUBLIC_ROUTES: readonly RouteName[] = [
  'GET /api/ai/newspaper/archive',
  'GET /api/ai/newspaper/latest',
  'GET /api/ai/quests/daily',
  'GET /api/bounties/active',
  'GET /api/discord/announcements',
  'GET /api/events',
  'GET /api/forum/category/:categoryId',
  'GET /api/forum/stats',
  'GET /api/forum/thread/:id',
  'GET /api/forum/thread/:id/full',
  'GET /api/forum/thread/:id/posts',
  'GET /api/forum/user/:userId/threads',
  'GET /api/gacha/tiers',
  'GET /api/launcher/versions',
  'GET /api/locations',
  'GET /api/map/bootstrap',
  'GET /api/minecraft/skin/:username',
  'GET /api/minecraft/status',
  'GET /api/news',
  'GET /api/news/:id',
  'GET /api/news/:id/comments',
  'GET /api/news/feed',
  'GET /api/news/launcher-feed',
  'GET /api/player-stats/:username',
  'GET /api/player-stats/leaderboard',
  'GET /api/policies',
  'GET /api/policies/:slug',
  'GET /api/polls',
  'GET /api/polls/active',
  'GET /api/profiles/comments/:profileId',
  'GET /api/roadmap/config',
  'GET /api/rules',
  'GET /api/server/staff',
  'GET /api/server/status/live',
  'GET /api/suggestions',
  'GET /api/system/health',
  'GET /api/system/ready',
  'GET /api/system/status',
  'GET /api/users/profile/:username',
  'GET /api/wiki',
  'GET /api/wiki/:slug',
  'POST /api/auth/register',
  'POST /api/launcher/crash-report',
  'POST /api/logs/security/report',
];

/** Called by other systems, which prove themselves with their own secret. */
const MACHINE_ROUTES: readonly RouteName[] = [
  'POST /api/ai/internal/run-pipeline',
  'POST /api/rag/ingest',
  'POST /api/webhooks/kofi',
  'POST /api/webhooks/minecraft',
];

const PERSONAL_ROUTE: RouteName = 'GET /api/events/my-registrations';
const PLACEHOLDER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BOT_KEY = 'test-bot-key-for-permissions';
const IDENTITY_TABLES = new Set(['profiles', 'user_totp_secrets', 'system_logs']);

let clientNumber = 0;
/** An address per request, so the general limiter does not answer instead of the route. */
const nextClient = () => {
  clientNumber += 1;
  return { 'X-Forwarded-For': `203.0.${clientNumber >> 8}.${clientNumber & 255}` };
};

function call(route: RouteName, headers: Record<string, string> = {}) {
  const [verb, path] = route.split(' ');
  const method = verb.toLowerCase() as Method;
  const agent = request(app);
  return agent[method](path.replace(/:\w+/g, PLACEHOLDER_ID)).set({ ...headers, ...nextClient() });
}

const codeOf = (res: request.Response): unknown => res.body?.error?.code;

/** Everything a private route could read or change outside the identity of the caller. */
function watchEffects() {
  // Callers without an account have no fake database yet.
  if (!vi.isMockFunction(supabase.from)) {
    const { from } = new FakeSupabase();
    vi.spyOn(supabase, 'from').mockImplementation(from as unknown as typeof supabase.from);
  }
  const spies = {
    adminUpdate: vi.spyOn(supabase.auth.admin, 'updateUserById'),
    adminList: vi.spyOn(supabase.auth.admin, 'listUsers'),
    adminGet: vi.spyOn(supabase.auth.admin, 'getUserById'),
    command: vi.spyOn(commandService, 'queueCommand'),
    mysql: vi.spyOn(pool, 'execute'),
    transaction: vi.spyOn(pool, 'getConnection'),
    network: vi.spyOn(globalThis, 'fetch'),
  };
  return () => {
    const tables = vi.mocked(supabase.from).mock.calls.map(([table]) => String(table));
    return [
      ...Object.entries(spies).flatMap(([name, spy]) => (spy.mock.calls.length > 0 ? [name] : [])),
      ...tables.filter((table) => !IDENTITY_TABLES.has(table)),
    ];
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  process.env.BOT_API_KEY = BOT_KEY;
});

afterEach(() => {
  process.env.BOT_API_KEY = '';
});

describe('every API route has an explicit policy', () => {
  it('classifies each mounted route exactly once', async () => {
    const classified = [
      ...ADMIN_ROUTES.map(([route]) => route),
      ...SHARED_ROUTES,
      ...PERSONAL_ROUTES,
      ...PUBLIC_ROUTES,
      ...MACHINE_ROUTES,
    ];
    const mounted = (await listApiRoutes()).map(
      ({ method, path }) => `${method.toUpperCase()} ${path}`,
    );

    expect([...classified].sort()).toEqual([...mounted].sort());
  });

  it('covers every known role', () => {
    expect(Object.keys(MATRIX).sort()).toEqual([...USER_ROLES].sort());
  });
});

describe.each(ADMIN_ROUTES)('%s requires %s', (route, permission) => {
  it('refuses anonymous callers and the bot', async () => {
    const effects = watchEffects();

    expect((await call(route)).status).toBe(401);
    // The bot has one grant: relaying chat through the bridge (bridgeQueue.test.ts).
    if (route !== 'POST /api/bridge/queue') {
      expect((await call(route, { Authorization: `Bearer ${BOT_KEY}` })).status).toBe(403);
    }
    expect(effects()).toEqual([]);
  });

  it.each([...Object.keys(MATRIX), 'superadmin', 'constructor'])(
    'answers the %s role by the matrix, before reading or changing anything',
    async (role) => {
      const { session } = signInAs(role);
      const effects = watchEffects();

      const res = await call(route, session);

      const isAllowed = Object.hasOwn(MATRIX, role) && MATRIX[role].includes(permission);
      expect(res.status).toBe(403);
      // Without the second factor nobody passes, and the code says which check refused.
      expect(codeOf(res)).toBe(isAllowed ? '2FA_REQUIRED' : 'INSUFFICIENT_PERMISSIONS');
      expect(effects()).toEqual([]);
    },
  );

  it('does not accept the permission without an enrolled second factor', async () => {
    const { headers } = signInAs('owner', { enrolled: false });
    const effects = watchEffects();

    const res = await call(route, headers);

    expect(res.status).toBe(403);
    expect(codeOf(res)).toBe('2FA_ENROLLMENT_REQUIRED');
    expect(effects()).toEqual([]);
  });

  it('revokedRoleIsDeniedOnNextRequest: same token, inside the 60 s of cache', async () => {
    const { headers, db } = signInAs('owner');
    // Any personal route leaves the identity in the cache, with the role it has now.
    expect((await call(PERSONAL_ROUTE, headers)).status).toBe(200);
    vi.mocked(supabase.from).mockClear();
    Object.assign(db.rows('profiles')[0], { role: 'user' });
    const effects = watchEffects();

    const res = await call(route, headers);

    expect(res.status).toBe(403);
    expect(codeOf(res)).toBe('INSUFFICIENT_PERMISSIONS');
    expect(effects()).toEqual([]);
  });

  it('lets an owner with a verified second factor through', async () => {
    vi.spyOn(aiCronService, 'executeDailyAIPipeline').mockResolvedValue({} as never);
    vi.spyOn(aiPollService, 'generateAIBossPoll').mockResolvedValue({ success: true } as never);
    vi.spyOn(newspaperService, 'generateNewspaperEdition').mockResolvedValue({} as never);
    vi.spyOn(questService, 'generateDailyQuests').mockResolvedValue([] as never);
    const { headers } = signInAs('owner');

    const res = await call(route, headers);

    expect([401, 403]).not.toContain(res.status);
  });
});

describe('who the caller is comes from profiles', () => {
  const metadata = { role: 'owner' };

  it('ignores the role written in the metadata of the account', async () => {
    const { headers } = signInAs('user');
    const { data } = await supabase.auth.getUser('any');
    Object.assign(data.user ?? {}, { user_metadata: metadata, app_metadata: metadata });

    expect(codeOf(await call('GET /api/users', headers))).toBe('INSUFFICIENT_PERMISSIONS');
  });

  it('refuses an account without a profile', async () => {
    const { headers, db } = signInAs('owner');
    db.setRows('profiles', []);

    expect(codeOf(await call('GET /api/users', headers))).toBe('INSUFFICIENT_PERMISSIONS');
  });

  it('fails closed when the profile cannot be read', async () => {
    const { headers, db } = signInAs('owner');
    db.failReads('profiles');

    const res = await call('GET /api/users', headers);

    expect(res.status).toBe(503);
  });
});

describe('an elevated session stops working', () => {
  const PRIVATE: RouteName = 'GET /api/tickets';
  const setRole = (db: FakeSupabase, userId: string, role: string) => {
    const profile = db.rows('profiles').find(({ id }) => id === userId);
    Object.assign(profile ?? {}, { role });
  };

  it('when the role changes to another one that also has the permission', async () => {
    const { headers, db, userId } = signInAs('moderator');
    expect((await call(PRIVATE, headers)).status).toBe(200);

    setRole(db, userId, 'admin');

    expect(codeOf(await call(PRIVATE, headers))).toBe('2FA_REQUIRED');
  });

  it('when the second factor is disabled, on any instance', async () => {
    const { headers, db } = signInAs('admin');
    expect((await call(PRIVATE, headers)).status).toBe(200);

    db.setRows('user_totp_secrets', []);

    expect(codeOf(await call(PRIVATE, headers))).toBe('2FA_ENROLLMENT_REQUIRED');
  });

  it('when the second factor is enrolled again with another secret', async () => {
    const { headers, db, userId } = signInAs('admin');
    db.setRows('user_totp_secrets', [{ user_id: userId, secret_ciphertext: 'another-secret' }]);

    expect(codeOf(await call(PRIVATE, headers))).toBe('2FA_REQUIRED');
  });

  it('when the session closes and the same person signs in again', async () => {
    const first = signInAs('admin');
    const second = signInAs('admin', { id: first.userId });
    second.db.setRows('user_totp_secrets', first.db.rows('user_totp_secrets'));

    const res = await call(PRIVATE, {
      ...second.session,
      'x-admin-token': first.headers['x-admin-token'],
    });

    expect(codeOf(res)).toBe('2FA_REQUIRED');
  });

  it('for another person, even if everything else matched', async () => {
    const { session, sessionId, db } = signInAs('owner');
    const [factor] = db.rows('user_totp_secrets');
    const forged = signAdminToken({
      userId: PLACEHOLDER_ID,
      role: 'owner',
      sessionId,
      factorId: factorIdOf(String(factor.secret_ciphertext)),
    });

    const res = await call(PRIVATE, { ...session, 'x-admin-token': forged });

    expect(codeOf(res)).toBe('2FA_REQUIRED');
  });

  it('after 15 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { headers } = signInAs('owner');
    vi.setSystemTime(Date.now() + 14 * 60_000);
    expect((await call(PRIVATE, headers)).status).toBe(200);

    vi.setSystemTime(Date.now() + 61_000);
    const res = await call(PRIVATE, headers);
    vi.useRealTimers();

    expect(codeOf(res)).toBe('2FA_REQUIRED');
  });
});

describe('the bot key', () => {
  it.each(PERSONAL_ROUTES)('is not a person: %s refuses it', async (route) => {
    const effects = watchEffects();

    const res = await call(route, { Authorization: `Bearer ${BOT_KEY}` });

    expect(res.status).toBe(403);
    expect(effects()).toEqual([]);
  });
});
