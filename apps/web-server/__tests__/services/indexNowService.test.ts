import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INDEXNOW_KEY, notifyIndexNow } from '../../services/indexNowService.js';

const fetchMock = vi.fn();

describe('notifyIndexNow', () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('NODE_ENV', 'production');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('sends the full addresses with the key the site serves', async () => {
    await notifyIndexNow('/news/hola', '/news');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.indexnow.org/indexnow');
    expect(JSON.parse(init.body)).toEqual({
      host: 'crystaltidessmp.net',
      key: INDEXNOW_KEY,
      keyLocation: `https://crystaltidessmp.net/${INDEXNOW_KEY}.txt`,
      urlList: ['https://crystaltidessmp.net/news/hola', 'https://crystaltidessmp.net/news'],
    });
  });

  it('has its key file in the web client', () => {
    const file = new URL(`../../../web-client/public/${INDEXNOW_KEY}.txt`, import.meta.url);
    expect(readFileSync(file, 'utf8')).toBe(INDEXNOW_KEY);
  });

  it('sends nothing outside production', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    await notifyIndexNow('/news');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never throws when the service fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new Error('timeout'));
    await expect(notifyIndexNow('/news')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});
