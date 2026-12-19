import type { NextFunction, Request, Response } from 'express';
import { getTelemetryMeter } from '../services/telemetryService.js';

const DURATION_BUCKETS_SECONDS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

/**
 * Template of the matched route (`/api/news/:id`), never the raw URL: honeypot hits and scanners
 * would otherwise create one series per probed path.
 */
export function routeTemplate(req: Request): string {
  const routePath: unknown = (req.route as { path?: unknown } | undefined)?.path;
  return routePath === undefined ? 'unmatched' : `${req.baseUrl}${String(routePath)}`;
}

/**
 * Records http.server.request.duration (seconds) per method, route and status. It is a no-op
 * unless telemetry was initialised before the app was built (index.ts).
 */
export function httpMetrics() {
  const meter = getTelemetryMeter();
  if (!meter) {
    return (_req: Request, _res: Response, next: NextFunction) => next();
  }
  const duration = meter.createHistogram('http.server.request.duration', {
    description: 'Duration of HTTP server requests.',
    unit: 's',
    advice: { explicitBucketBoundaries: DURATION_BUCKETS_SECONDS },
  });

  return (req: Request, res: Response, next: NextFunction) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      duration.record(Number(process.hrtime.bigint() - start) / 1e9, {
        'http.request.method': req.method,
        'http.route': routeTemplate(req),
        'http.response.status_code': res.statusCode,
      });
    });
    next();
  };
}
