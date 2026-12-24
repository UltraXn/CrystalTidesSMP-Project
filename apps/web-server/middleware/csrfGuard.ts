import type { CorsOptions } from 'cors';
import type { NextFunction, Request, Response } from 'express';

const DEVELOPMENT_ORIGINS = [
  'http://localhost:3000', // Local development
  'http://localhost:5173', // Vite default
];

/** Browser origins allowed to call the API (also the CORS allowlist). */
export const ALLOWED_ORIGINS = [
  'https://crystaltides.net',
  'https://api.crystaltides.net',
  'https://crystaltidessmp.net',
  'https://www.crystaltidessmp.net', // Caddy serves the site here too, without redirecting
  'https://api.crystaltidessmp.net',
  ...(process.env.NODE_ENV === 'production' ? [] : DEVELOPMENT_ORIGINS),
];

/** Origins of the webview of Launcher Lite: Windows, then macOS and Linux. */
const LAUNCHER_ORIGINS = ['http://tauri.localhost', 'tauri://localhost'];
const LAUNCHER_CRASH_REPORT_PATH = '/api/launcher/crash-report';

/** The launcher sends its anonymous crash reports from the webview, and nothing else. */
const isLauncherCrashReport = (req: Request): boolean =>
  req.path === LAUNCHER_CRASH_REPORT_PATH && LAUNCHER_ORIGINS.includes(req.headers.origin ?? '');

export const corsOptionsFor = (req: Request): CorsOptions =>
  isLauncherCrashReport(req)
    ? { origin: LAUNCHER_ORIGINS, methods: ['POST'], allowedHeaders: ['Content-Type'] }
    : { origin: ALLOWED_ORIGINS, credentials: true };

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence based on Fetch Metadata (OWASP): a browser request that writes
 * (POST/PUT/PATCH/DELETE) from a site outside the allowlist is refused.
 *
 * CORS alone does not stop these requests: it only hides the response, the
 * side effect still happens. Server-to-server callers (Ko-Fi, the Discord bot,
 * the Minecraft plugin) send neither Sec-Fetch-Site nor Origin and pass.
 */
export function rejectCrossSiteWrites(allowedOrigins: readonly string[] = ALLOWED_ORIGINS) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.headers.origin;
    const originAllowed =
      (typeof origin === 'string' && allowedOrigins.includes(origin)) || isLauncherCrashReport(req);
    const fetchSite = req.headers['sec-fetch-site'];

    const crossSiteBrowser = fetchSite === 'cross-site' && !originAllowed;
    const foreignOrigin = typeof origin === 'string' && origin !== 'null' && !originAllowed;
    const opaqueOrigin = origin === 'null'; // sandboxed iframes, file:// pages

    if (crossSiteBrowser || foreignOrigin || opaqueOrigin) {
      res.status(403).json({ error: 'Cross-site request blocked' });
      return;
    }
    next();
  };
}
