import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import { z } from 'zod';
import es from '../../locales/es/global.json';
import en from '../../locales/en/global.json';
import { closeAdminSession } from '../../services/adminAuth';
import { apiRequest } from '../../services/apiClient';
import { API_ERROR_KEYS, ApiError, getApiErrorMessage } from '../../services/apiError';
import { markSessionChanged } from '../../services/sessionScope';
import { API_URL } from '../../utils/apiConfig';

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock('../../services/supabaseClient', () => ({ supabase: { auth: { getSession } } }));

const schema = z.object({ value: z.number() });
const fetchMock = vi.fn<typeof fetch>();

const answer = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue(
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  );
const failure = (path = '/users') =>
  apiRequest(path, schema, { auth: 'admin' }).then(
    () => expect.unreachable('the request should have failed'),
    (error: unknown) => error as ApiError,
  );
const sentHeaders = () => fetchMock.mock.calls[0][1]?.headers as Record<string, string>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  getSession.mockResolvedValue({ data: { session: { access_token: 'session-token' } } });
  answer({ value: 1 });
});

describe('apiRequest', () => {
  it('uses the shared base URL and returns the validated body', async () => {
    await expect(apiRequest('/users?search=a', schema, { auth: 'session' })).resolves.toEqual({
      value: 1,
    });
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/users?search=a`);
  });

  it.each([
    'https://evil.test/users',
    '//evil.test/users',
    'users',
    String.raw`/\evil.test`,
    '/../users',
    '/users/..',
    '/users/%2e%2E/admin',
    '/users/.%2e/admin',
    '/us\ters',
  ])('refuses the path %j before sending anything', async (path) => {
    await expect(apiRequest(path, schema, { auth: 'session' })).rejects.toThrow('Not an API path');
    expect(getSession).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts dots that are not path segments', async () => {
    await apiRequest('/wiki/v1.2..3?search=../x', schema, { auth: 'public' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends no credentials with a public request', async () => {
    await apiRequest('/roadmap/config', schema, { auth: 'public' });

    expect(getSession).not.toHaveBeenCalled();
    expect(sentHeaders()).toEqual({});
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('omit');
  });

  // `session` too: verifying the second factor is how the browser gets the cookie.
  it.each(['session', 'admin'] as const)(
    'lets the browser send and store the cookie of the second factor (%s)',
    async (auth) => {
      await apiRequest('/a', schema, { auth, method: 'PUT', body: '{}' });

      expect(fetchMock.mock.calls[0][1]?.credentials).toBe('include');
      expect(sentHeaders()).toEqual({
        'Content-Type': 'application/json',
        Authorization: 'Bearer session-token',
      });
    },
  );

  it('sends nothing when a private request has no session', async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    expect(await failure()).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, { success: false, error: { code: 'AUTH_ERROR', message: 'x' } }, 'AUTH_ERROR'],
    [403, { success: false, error: { code: '2FA_REQUIRED', message: 'x' } }, '2FA_REQUIRED'],
    [403, { error: 'Insufficent permissions' }, 'INSUFFICIENT_PERMISSIONS'],
    [403, { error: 'Cross-site request blocked' }, 'FOREIGN_SITE'],
    [503, { success: false, error: { code: 'AUTH_UNEXPECTED', message: 'x' } }, 'AUTH_UNEXPECTED'],
    [502, '<html>Bad gateway</html>', 'INTERNAL_ERROR'],
    [400, { message: 'No file uploaded.' }, 'INVALID_REQUEST'],
  ])('turns a %i into its code', async (status, body, code) => {
    answer(body, status);
    expect(await failure()).toMatchObject({ status, code });
  });

  it('keeps the readable detail of a validation error', async () => {
    answer({ error: 'Validation Error', details: [{ field: 'body.role', message: 'Bad' }] }, 400);
    expect((await failure()).message).toBe('Validation Error: Bad');
  });

  it('reports no network, a body that is not JSON and one that breaks the contract', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await failure()).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });

    answer('<html></html>');
    expect(await failure()).toMatchObject({ code: 'INVALID_RESPONSE' });

    answer({ value: 'one' });
    expect(await failure()).toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it.each([
    [200, { value: 1 }],
    [401, { success: false, error: { code: 'AUTH_ERROR', message: 'x' } }],
  ])('discards a %i that arrives after the user changed', async (status, body) => {
    fetchMock.mockImplementation(async () => {
      markSessionChanged();
      return new Response(JSON.stringify(body), { status });
    });
    expect(await failure()).toMatchObject({ code: 'SESSION_CHANGED' });
  });
});

describe('closeAdminSession', () => {
  it('asks the server to remove the cookie', async () => {
    await closeAdminSession();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/auth/2fa/logout`);
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' });
  });

  it('never stops a sign out, not even without network', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(closeAdminSession()).resolves.toBeUndefined();
  });
});

describe('getApiErrorMessage', () => {
  const translate = (catalog: { api_errors: Record<string, string> }) => (key: string) =>
    catalog.api_errors[key.replace('api_errors.', '')];

  it.each([
    ['es', es],
    ['en', en],
  ])('has a text in %s for every known code', (_language, catalog) => {
    const t = translate(catalog) as unknown as TFunction;
    for (const code of Object.keys(API_ERROR_KEYS)) {
      expect(getApiErrorMessage(t, new ApiError(code, 400, 'raw')), code).toEqual(
        expect.any(String),
      );
    }
    expect(getApiErrorMessage(t, new ApiError('SOMETHING_NEW', 418, 'raw'))).toBe(
      catalog.api_errors.generic,
    );
    expect(getApiErrorMessage(t, new Error('raw'))).toBe(catalog.api_errors.generic);
  });
});
