import type { NextFunction, Request, Response } from 'express';
import { ALLOWED_ORIGINS } from './csrfGuard.js';

/**
 * Paths that programs call without a session: health checks, webhooks (they carry their own
 * secret), jobs, the launcher and the bait for scanners.
 */
const OPEN_PATHS = [
  '/system/',
  '/webhooks/',
  '/launcher/',
  '/news/feed',
  '/news/launcher-feed',
  '/rag/ingest',
  '/ai/internal/',
  '/honeypot/',
];

const OWN_FETCH_SITES = new Set(['same-origin', 'same-site']);

/**
 * Only answers the website, the callers that send credentials (the Discord bot, scripts) and
 * the paths above. Typing the address of the API in the browser, reading it from another
 * site or running a basic script gets a 403.
 *
 * It discourages copying the data, it is not a permission: a program can forge these
 * headers. What must stay private is protected by the authentication of each route.
 * Mount it on /api: it matches the rest of the path.
 */
export function requireKnownClient(allowedOrigins: readonly string[] = ALLOWED_ORIGINS) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { origin, authorization } = req.headers;
    const fetchSite = req.headers['sec-fetch-site'];

    const fromWebsite =
      (typeof origin === 'string' && allowedOrigins.includes(origin)) ||
      (typeof fetchSite === 'string' && OWN_FETCH_SITES.has(fetchSite));

    if (fromWebsite || authorization || OPEN_PATHS.some((path) => req.path.startsWith(path))) {
      return next();
    }
    res.status(403).json({ error: 'This API only serves the CrystalTides website' });
  };
}
