import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import speakeasy from 'speakeasy';
import { adminAccessResponseSchema, PERMISSIONS } from '@crystaltides/shared';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import * as r2Service from '../../services/r2Service.js';
import * as twoFactorService from '../../services/twoFactorService.js';
import { signInAs } from '../helpers/signInAs.js';

const COOKIE = 'admin_2fa_token';
const TOTP_STEP_SECONDS = 30;

type Headers = Record<string, string>;
const getAccess = (headers: Headers = {}) => request(app).get('/api/admin/access').set(headers);
const codeOf = (res: request.Response): unknown => res.body?.error?.code;
const setCookie = (res: request.Response): string =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).join();
/** The cookie as the browser sends it back. */
const cookieFrom = (res: request.Response): Headers => ({ Cookie: setCookie(res).split(';')[0] });

const verify = (headers: Headers) => {
  vi.spyOn(twoFactorService, 'verifyActiveCode').mockResolvedValue('valid');
  return request(app).post('/api/auth/2fa/verify').set(headers).send({ token: '123456' });
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(supabase.auth.admin, 'updateUserById').mockResolvedValue({
    data: { user: {} },
    error: null,
  } as never);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('GET /api/admin/access', () => {
  it('answers with the role, its permissions and when the access expires', async () => {
    const { headers } = signInAs('neroferno');

    const res = await getAccess(headers);

    expect(res.status).toBe(200);
    expect(adminAccessResponseSchema.parse(res.body)).toEqual(res.body);
    expect(res.body.data).toMatchObject({
      role: 'neroferno',
      permissions: [...PERMISSIONS],
      mfaVerified: true,
    });
    const minutesLeft = (Date.parse(res.body.data.expiresAt) - Date.now()) / 60_000;
    expect(minutesLeft).toBeGreaterThan(14);
    expect(minutesLeft).toBeLessThanOrEqual(15);
  });

  it('only lists the permissions of the role', async () => {
    const res = await getAccess(signInAs('helper').headers);

    expect(res.body.data.permissions).toEqual(['panel.access', 'tickets.manage']);
  });

  const states = [
    ['a visitor', () => ({}), 401, 'AUTH_ERROR'],
    ['a player', () => signInAs('user').headers, 403, 'INSUFFICIENT_PERMISSIONS'],
    ['a founder', () => signInAs('founder').headers, 403, 'INSUFFICIENT_PERMISSIONS'],
    ['an unknown role', () => signInAs('boss').headers, 403, 'INSUFFICIENT_PERMISSIONS'],
    [
      'staff that never enrolled',
      () => signInAs('owner', { enrolled: false }).headers,
      403,
      '2FA_ENROLLMENT_REQUIRED',
    ],
    ['staff that has not verified', () => signInAs('owner').session, 403, '2FA_REQUIRED'],
  ] as const;

  it.each(states)(
    'tells %s what is missing and nothing else',
    async (_who, signIn, status, code) => {
      const res = await getAccess(signIn());

      expect(res.status).toBe(status);
      expect(codeOf(res)).toBe(code);
      expect(res.body).not.toHaveProperty('data');
      expect(Object.keys(res.body.error)).toEqual(['code', 'message']);
    },
  );

  it('is never stored by a cache, granted or not', async () => {
    const granted = await getAccess(signInAs('admin').headers);
    const denied = await getAccess();

    expect(granted.headers['cache-control']).toBe('private, no-store');
    expect(denied.headers['cache-control']).toBe('private, no-store');
  });

  it('records who tried without the role, but not the usual step of the second factor', async () => {
    const staff = signInAs('helper');
    await getAccess(staff.session);
    const player = signInAs('user');
    await getAccess(player.session);

    await vi.waitFor(() => expect(player.db.rows('system_logs')).toHaveLength(1));
    expect(player.db.rows('system_logs')[0]).toMatchObject({ user_id: player.userId });
    expect(staff.db.rows('system_logs')).toHaveLength(0);
  });
});

describe('the cookie of the second factor', () => {
  it('opens the panel by itself, also after a reload', async () => {
    const { session } = signInAs('admin');

    const verified = await verify(session);
    const cookie = cookieFrom(verified);

    expect(setCookie(verified)).toMatch(/HttpOnly/);
    expect(setCookie(verified)).toMatch(/SameSite=Lax/);
    expect(setCookie(verified)).toMatch(/Max-Age=900/);
    expect((await getAccess({ ...session, ...cookie })).status).toBe(200);
    expect((await getAccess({ ...session, ...cookie })).status).toBe(200);
  });

  it('is Secure in production', async () => {
    const { session } = signInAs('admin');
    vi.stubEnv('NODE_ENV', 'production');

    const res = await verify(session);
    vi.unstubAllEnvs();

    expect(setCookie(res)).toMatch(/; Secure/);
  });

  it('does not work for another person', async () => {
    const cookie = cookieFrom(await verify(signInAs('owner').session));
    const { session } = signInAs('owner');

    expect(codeOf(await getAccess({ ...session, ...cookie }))).toBe('2FA_REQUIRED');
  });

  it('does not work if somebody changes it', async () => {
    const { session } = signInAs('admin');
    const { Cookie } = cookieFrom(await verify(session));

    const res = await getAccess({ ...session, Cookie: Cookie.replace(/.$/, 'x') });

    expect(codeOf(res)).toBe('2FA_REQUIRED');
  });

  it('stops working after 15 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { session } = signInAs('admin');
    const cookie = cookieFrom(await verify(session));

    vi.setSystemTime(Date.now() + 15 * 60_000 + 1000);

    expect(codeOf(await getAccess({ ...session, ...cookie }))).toBe('2FA_REQUIRED');
  });

  it('is removed on sign out', async () => {
    const { session } = signInAs('admin');
    const cookie = cookieFrom(await verify(session));

    const res = await request(app)
      .post('/api/auth/2fa/logout')
      .set({ ...session, ...cookie });

    expect(res.status).toBe(200);
    expect(setCookie(res)).toMatch(new RegExp(`${COOKIE}=[^;]*;.*Expires=Thu, 01 Jan 1970`));
  });

  it('cannot be requested or used to write from another site', async () => {
    const { session } = signInAs('owner');
    const cookie = cookieFrom(await verify(session));
    const foreign = { ...session, ...cookie, Origin: 'https://evil.test' };

    expect((await verify(foreign)).status).toBe(403);
    const write = await request(app).put('/api/settings/theme').set(foreign).send({ value: 'x' });
    expect(write.status).toBe(403);
    const read = await getAccess(foreign);
    expect(read.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('travels with the requests of the site', async () => {
    const res = await getAccess({
      ...signInAs('admin').headers,
      Origin: 'https://crystaltidessmp.net',
    });

    expect(res.headers['access-control-allow-origin']).toBe('https://crystaltidessmp.net');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('an owner is never locked out', () => {
  const codeAt = (secret: string, offset: number) => {
    const step = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS) + offset;
    return speakeasy.totp({ secret, encoding: 'base32', time: step * TOTP_STEP_SECONDS });
  };

  it('enrols, verifies and enters without any previous second factor', async () => {
    const { session } = signInAs('neroferno', { enrolled: false });
    const post = (path: string, body: object = {}) =>
      request(app).post(`/api/auth/2fa/${path}`).set(session).send(body);
    expect(codeOf(await getAccess(session))).toBe('2FA_ENROLLMENT_REQUIRED');

    const setup = await post('setup');
    const secret = setup.body.data.secret as string;
    expect((await post('enable', { token: codeAt(secret, 0) })).status).toBe(200);
    expect(codeOf(await getAccess(session))).toBe('2FA_REQUIRED');

    const verified = await post('verify', { token: codeAt(secret, 1) });
    const res = await getAccess({ ...session, ...cookieFrom(verified) });

    expect(res.status).toBe(200);
    expect(res.body.data.permissions).toHaveLength(PERMISSIONS.length);
  });

  it('is sent to enrol when only the old flag of the account says it had 2FA', async () => {
    const { session, db } = signInAs('neroferno');
    db.setRows('user_totp_secrets', []);
    const { data } = await supabase.auth.getUser('any');
    expect(data.user?.app_metadata.two_factor_enabled).toBe(true);

    expect(codeOf(await getAccess(session))).toBe('2FA_ENROLLMENT_REQUIRED');
  });

  it('recovers from another encryption key by removing the enrolment, never by itself', async () => {
    const { session, db } = signInAs('neroferno', { enrolled: false });
    const post = (path: string, body: object = {}) =>
      request(app).post(`/api/auth/2fa/${path}`).set(session).send(body);
    const { secret } = (await post('setup')).body.data;
    await post('enable', { token: codeAt(secret, 0) });

    vi.stubEnv('TOTP_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'));
    const verified = await post('verify', { token: codeAt(secret, 1) });
    const setup = await post('setup');
    vi.unstubAllEnvs();

    // A wrong key must not let a stolen session replace the factor.
    expect(verified.status).toBe(500);
    expect(setup.status).toBe(409);
    expect(codeOf(await getAccess(session))).toBe('2FA_REQUIRED');

    db.setRows('user_totp_secrets', []);
    expect(codeOf(await getAccess(session))).toBe('2FA_ENROLLMENT_REQUIRED');
  });

  it('can start over after a setup that was not finished', async () => {
    const { session, db, userId } = signInAs('neroferno', { enrolled: false });
    db.rows('user_totp_secrets').push({ user_id: userId, pending_secret_ciphertext: 'unfinished' });

    expect(codeOf(await getAccess(session))).toBe('2FA_ENROLLMENT_REQUIRED');
    expect((await request(app).post('/api/auth/2fa/setup').set(session)).status).toBe(200);
  });
});

describe('limits', () => {
  it('checking the access does not use up the uploads, and has its own limit', async () => {
    const { headers } = signInAs('developer');
    vi.spyOn(r2Service, 'uploadFile').mockResolvedValue('https://mods.test/a.jar');
    // More than the 20 uploads per hour
    const statuses: number[] = [];
    for (let check = 0; check < 61; check++) statuses.push((await getAccess(headers)).status);

    expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
    const upload = await request(app)
      .post('/api/admin/upload-mod')
      .set(headers)
      .attach('file', Buffer.from('PK\u0003\u0004mod'), {
        filename: 'a.jar',
        contentType: 'application/java-archive',
      });
    expect(upload.status).toBe(200);
  });
});
