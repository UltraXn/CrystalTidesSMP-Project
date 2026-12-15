import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchWithRestDeadline } from '../config/supabaseClient.js';

// A stalled PostgREST call would keep whatever its caller holds, like a user's
// gacha roll lock, forever. Storage and auth calls (large uploads) keep no limit.
describe('fetchWithRestDeadline', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const stubFetch = () => {
    const fetchMock = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('gives database (PostgREST) requests a deadline', async () => {
    const fetchMock = stubFetch();

    await fetchWithRestDeadline('https://x.supabase.co/rest/v1/profiles?select=*', {
      method: 'GET',
    });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.method).toBe('GET');
  });

  it('leaves storage and auth requests without a deadline', async () => {
    const fetchMock = stubFetch();

    await fetchWithRestDeadline('https://x.supabase.co/storage/v1/object/mods/a.jar', {});
    await fetchWithRestDeadline('https://x.supabase.co/auth/v1/user', {});

    for (const [, init] of fetchMock.mock.calls) {
      expect((init as RequestInit).signal).toBeUndefined();
    }
  });

  it("keeps a caller's own abort signal", async () => {
    const fetchMock = stubFetch();
    const own = new AbortController().signal;

    await fetchWithRestDeadline('https://x.supabase.co/rest/v1/profiles', { signal: own });

    expect((fetchMock.mock.calls[0][1] as RequestInit).signal).toBe(own);
  });
});
