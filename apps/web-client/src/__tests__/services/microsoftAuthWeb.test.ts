import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createCodeChallenge,
  exchangeMicrosoftAuthCode,
  MS_CLIENT_ID,
  readMicrosoftAnswer,
  startMicrosoftSignIn,
} from '@/services/microsoftAuthWeb';
import { supabase } from '@/services/supabaseClient';

const ORIGIN = window.location.origin;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('startMicrosoftSignIn', () => {
  const navigate = vi.fn<(url: string) => void>();
  const open = () => vi.spyOn(window, 'open');

  beforeEach(() => {
    navigate.mockReset();
  });

  const start = async () => {
    open().mockReturnValue({ location: { replace: navigate } } as unknown as Window);
    const signIn = await startMicrosoftSignIn();
    const url = new URL(navigate.mock.lastCall![0]);
    return { signIn: signIn!, url, query: Object.fromEntries(url.searchParams) };
  };

  it('asks for a code for our callback page, with the state and the PKCE challenge', async () => {
    const { signIn, url, query } = await start();

    expect(url.origin + url.pathname).toBe(
      'https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize',
    );
    expect(query).toEqual({
      client_id: MS_CLIENT_ID,
      response_type: 'code',
      redirect_uri: `${ORIGIN}/ms-callback.html`,
      scope: 'XboxLive.SignIn XboxLive.offline_access',
      prompt: 'select_account',
      state: signIn.state,
      code_challenge: await createCodeChallenge(signIn.codeVerifier),
      code_challenge_method: 'S256',
    });
    expect(url.href).not.toContain(signIn.codeVerifier);
  });

  it('never repeats the secrets, and the API accepts their shape', async () => {
    const first = (await start()).signIn;
    const second = (await start()).signIn;

    expect(first.state).not.toBe(second.state);
    expect(first.codeVerifier).not.toBe(second.codeVerifier);
    expect(first.codeVerifier).toMatch(/^[\w.~-]{43,128}$/);
  });

  it('opens the window during the click, before anything asynchronous', () => {
    const spy = open().mockReturnValue(null);
    void startMicrosoftSignIn();
    expect(spy).toHaveBeenCalledOnce();
  });

  it('returns null when the browser blocks the window', async () => {
    open().mockReturnValue(null);
    expect(await startMicrosoftSignIn()).toBeNull();
  });
});

it('derives the PKCE challenge of the example in RFC 7636', async () => {
  expect(await createCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
    'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  );
});

describe('readMicrosoftAnswer', () => {
  const answer = { type: 'MS_AUTH_CODE', code: 'M.C5', state: 'ours' };

  it('returns the code of our attempt', () => {
    expect(readMicrosoftAnswer({ origin: ORIGIN, data: answer }, 'ours')).toEqual({ code: 'M.C5' });
  });

  it('returns why Microsoft refused', () => {
    const data = { type: 'MS_AUTH_ERROR', error: 'access_denied', code: null, state: 'ours' };
    expect(readMicrosoftAnswer({ origin: ORIGIN, data }, 'ours')).toEqual({
      error: 'access_denied',
    });
  });

  it.each([
    ['another site', { origin: 'https://evil.example', data: answer }],
    ['another attempt', { origin: ORIGIN, data: { ...answer, state: 'theirs' } }],
    ['an attempt without state', { origin: ORIGIN, data: { ...answer, state: undefined } }],
    ['an answer without code', { origin: ORIGIN, data: { ...answer, code: null } }],
    ['another kind of message', { origin: ORIGIN, data: { type: 'other', state: 'ours' } }],
    ['a text', { origin: ORIGIN, data: 'MS_AUTH_CODE' }],
    ['nothing', { origin: ORIGIN, data: null }],
  ])('ignores %s', (_case, event) => {
    expect(readMicrosoftAnswer(event, 'ours')).toBeNull();
  });
});

describe('exchangeMicrosoftAuthCode', () => {
  beforeEach(() => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: { session: { access_token: 'token' } },
      error: null,
    } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  });

  it('sends the code with its proof to the API', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ success: true, profile: {} }));

    await exchangeMicrosoftAuthCode('M.C5', 'verifier');

    const [url, init] = fetchMock.mock.lastCall!;
    expect(url).toMatch(/\/minecraft\/link\/ms-callback$/);
    expect(JSON.parse(String(init?.body))).toEqual({
      code: 'M.C5',
      codeVerifier: 'verifier',
      redirectUri: `${ORIGIN}/ms-callback.html`,
    });
  });

  it('fails with the reason of the API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ error: 'Sin perfil de Minecraft' }, { status: 400 }),
    );

    await expect(exchangeMicrosoftAuthCode('M.C5', 'verifier')).rejects.toThrow(
      'Sin perfil de Minecraft',
    );
  });
});

it.each(['apps/web-server/.env.example', 'deploy/oracle-cloud/web/api.secrets.env.example'])(
  'uses the application that %s gives to the API',
  (file) => {
    const example = readFileSync(path.resolve(__dirname, '../../../../..', file), 'utf8');
    expect(/MICROSOFT_CLIENT_ID='?([\w-]+)/.exec(example)?.[1]).toBe(MS_CLIENT_ID);
  },
);
