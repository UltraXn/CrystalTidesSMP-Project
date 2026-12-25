import { SITE_URL } from '../data/seoPages.js';

/** Not a secret: search engines check it against the file the web client serves at `/<key>.txt`. */
export const INDEXNOW_KEY = 'crystaltidessmp-net-indexnow';

const ENDPOINT = 'https://api.indexnow.org/indexnow';
const TIMEOUT_MS = 5000;

/**
 * Tells Bing, Yandex and the other IndexNow engines that these pages changed. Only in production,
 * and a failure is just logged: the sitemap still lists the pages.
 */
export async function notifyIndexNow(...paths: string[]): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return;

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(SITE_URL).host,
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList: paths.map((path) => `${SITE_URL}${path}`),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.warn(`[IndexNow] Rejected with status ${res.status}`);
  } catch (error) {
    console.warn('[IndexNow] Request failed:', error instanceof Error ? error.message : error);
  }
}
