import express, { type Request } from 'express';
import request from 'supertest';
import type { Meter } from '@opentelemetry/api';
import { type HistogramMetricData, MeterProvider, MetricReader } from '@opentelemetry/sdk-metrics';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const telemetry = vi.hoisted(() => ({ meter: null as Meter | null }));

vi.mock('../../services/telemetryService.js', () => ({
  getTelemetryMeter: () => telemetry.meter,
}));

const { httpMetrics, routeTemplate } = await import('../../middleware/httpMetrics.js');

class InMemoryReader extends MetricReader {
  protected async onShutdown(): Promise<void> {}
  protected async onForceFlush(): Promise<void> {}
}

function buildApp() {
  const app = express();
  app.use(httpMetrics());
  const news = express.Router();
  news.get('/:id', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/news', news);
  return app;
}

async function durationPoints(reader: InMemoryReader) {
  const { resourceMetrics } = await reader.collect();
  const metric = resourceMetrics.scopeMetrics
    .flatMap((scope) => scope.metrics)
    .find((m) => m.descriptor.name === 'http.server.request.duration') as
    | HistogramMetricData
    | undefined;
  return metric?.dataPoints ?? [];
}

describe('httpMetrics', () => {
  let provider: MeterProvider;
  let reader: InMemoryReader;

  beforeEach(() => {
    reader = new InMemoryReader();
    provider = new MeterProvider({ readers: [reader] });
    telemetry.meter = provider.getMeter('test');
  });

  afterEach(async () => {
    telemetry.meter = null;
    await provider.shutdown();
  });

  it('records the route template, method and status instead of the raw URL', async () => {
    await request(buildApp()).get('/api/news/42').expect(200);
    await request(buildApp()).get('/api/news/43').expect(200);

    const points = await durationPoints(reader);
    expect(points).toHaveLength(1);
    expect(points[0].attributes).toEqual({
      'http.request.method': 'GET',
      'http.route': '/api/news/:id',
      'http.response.status_code': 200,
    });
    expect(points[0].value.count).toBe(2);
  });

  it('groups requests that match no route under "unmatched"', async () => {
    await request(buildApp()).get('/wp-admin/install.php').expect(404);

    const points = await durationPoints(reader);
    expect(points.map((p) => p.attributes['http.route'])).toEqual(['unmatched']);
    expect(points[0].attributes['http.response.status_code']).toBe(404);
  });

  it('is a passthrough when telemetry is off', async () => {
    telemetry.meter = null;
    await request(buildApp()).get('/api/news/1').expect(200);
    expect(await durationPoints(reader)).toHaveLength(0);
  });
});

describe('routeTemplate', () => {
  it('joins the mount path and the route path', () => {
    expect(
      routeTemplate({ baseUrl: '/api/users', route: { path: '/:id/profile' } } as Request),
    ).toBe('/api/users/:id/profile');
  });

  it('returns "unmatched" without a matched route', () => {
    expect(routeTemplate({ baseUrl: '', route: undefined } as Request)).toBe('unmatched');
  });
});
