import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import type { Pool } from 'mysql2/promise';

const CLIENT_ID = '00000000-aaaa-4bbb-8ccc-000000000000';
const RAW_UUID = '8667ba71b85a4004af54457a9734eed7';
const LINKED_UUID = '8667ba71-b85a-4004-af54-457a9734eed7';
const ANSWER = {
  code: 'M.C5_code',
  redirectUri: 'https://crystaltidessmp.net/ms-callback.html',
  codeVerifier: 'v'.repeat(43),
};

const TOKEN_URL = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token';
const PROFILE_URL = 'https://api.minecraftservices.com/minecraft/profile';

/** What Microsoft, Xbox, Minecraft and Supabase answer. */
let answers: Record<string, unknown>;
const fetched = vi.fn<(url: string, init?: RequestInit) => void>();
const bodySentTo = (url: string) =>
  String(fetched.mock.calls.find(([called]) => called === url)?.[1]?.body);

let app: Express;
let pool: Pool;
let signInAs: typeof import('./helpers/signInAs.js').signInAs;
let headers: Record<string, string>;
let userId: string;
const queries: [string, unknown[]][] = [];
let mysqlDown: boolean;

const link = (body: object = ANSWER) =>
  request(app).post('/api/minecraft/link/ms-callback').set(headers).send(body);

beforeAll(async () => {
  // The controller reads its application ID when it loads.
  vi.stubEnv('MICROSOFT_CLIENT_ID', CLIENT_ID);
  app = (await import('../app.js')).default;
  pool = (await import('../config/database.js')).default;
  ({ signInAs } = await import('./helpers/signInAs.js'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  fetched.mockClear();
  queries.length = 0;
  mysqlDown = false;
  answers = {
    [TOKEN_URL]: { access_token: 'EwMicrosoft' },
    'https://user.auth.xboxlive.com/user/authenticate': {
      Token: 'xbl',
      DisplayClaims: { xui: [{ uhs: 'hash' }] },
    },
    'https://xsts.auth.xboxlive.com/xsts/authorize': { Token: 'xsts' },
    'https://api.minecraftservices.com/authentication/login_with_xbox': { access_token: 'mc' },
    [PROFILE_URL]: { id: RAW_UUID, name: 'Steve' },
  };
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    fetched(url, init);
    return Response.json(answers[url] ?? {}, { status: url in answers ? 200 : 404 });
  });

  const execute = async (sql: string, params: unknown[] = []) => {
    if (mysqlDown) throw new Error('connect ECONNREFUSED');
    queries.push([sql, params]);
    return [sql.startsWith('SELECT') ? [] : { affectedRows: 1 }, []];
  };
  vi.spyOn(pool, 'execute').mockImplementation(execute as never);
  vi.spyOn(pool, 'getConnection').mockResolvedValue({
    execute,
    query: execute,
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
  } as never);
  ({ headers, userId } = signInAs('user'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const storedLinks = () =>
  queries.filter(([sql]) => sql.startsWith('INSERT INTO linked_accounts')).map(([, row]) => row);

describe('POST /api/minecraft/link/ms-callback', () => {
  it('redeems the code with the application of the server and the proof of the page', async () => {
    await link();

    expect(Object.fromEntries(new URLSearchParams(bodySentTo(TOKEN_URL)))).toEqual({
      client_id: CLIENT_ID,
      grant_type: 'authorization_code',
      code: ANSWER.code,
      redirect_uri: ANSWER.redirectUri,
      code_verifier: ANSWER.codeVerifier,
      scope: 'XboxLive.SignIn XboxLive.offline_access',
    });
  });

  it('stores the link of the account that Microsoft confirms, for whoever is signed in', async () => {
    const res = await link({ ...ANSWER, uuid: 'forged', userId: 'someone-else' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, profile: { name: 'Steve' } });
    expect(storedLinks()).toEqual([[LINKED_UUID, 'Steve', userId, null, null, 0, null]]);
  });

  it('does not claim success when the link cannot be stored', async () => {
    mysqlDown = true;

    const res = await link();

    expect(res.status).toBe(500);
    expect(res.body.success).toBeUndefined();
  });

  it('stores nothing when Microsoft refuses the code', async () => {
    delete answers[TOKEN_URL];

    const res = await link();

    expect(res.status).toBe(400);
    expect(queries).toEqual([]);
  });

  it.each([
    ['has no Minecraft account', { error: 'NOT_FOUND', errorMessage: 'No profile' }],
    ['comes without a valid UUID', { id: 'nope', name: 'Steve' }],
    ['comes without a valid name', { id: RAW_UUID }],
  ])('stores nothing when the profile %s', async (_case, profile) => {
    answers[PROFILE_URL] = profile;

    const res = await link();

    expect(res.status).toBe(400);
    expect(queries).toEqual([]);
  });

  it.each([
    ['no code', { code: '' }],
    ['no proof', { codeVerifier: undefined }],
    ['a proof that is too short', { codeVerifier: 'short' }],
    ['a plain http page', { redirectUri: 'http://crystaltidessmp.net/ms-callback.html' }],
    ['something that is not a page', { redirectUri: 'ms-callback.html' }],
  ])('refuses %s without asking Microsoft', async (_case, change) => {
    const res = await link({ ...ANSWER, ...change });

    expect(res.status).toBe(400);
    expect(fetched).not.toHaveBeenCalledWith(TOKEN_URL, expect.anything());
  });

  it('needs a session', async () => {
    const res = await request(app).post('/api/minecraft/link/ms-callback').send(ANSWER);

    expect(res.status).toBe(401);
  });
});
