import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getTelemetryMeter,
  initTelemetry,
  shutdownTelemetry,
} from '../../services/telemetryService.js';

interface ReceivedExport {
  method?: string;
  url?: string;
  headers: IncomingHttpHeaders;
  bytes: number;
}

/** Stands in for Prometheus' OTLP receiver. */
async function startReceiver(received: ReceivedExport[]): Promise<Server> {
  const server = createServer((req, res) => {
    let bytes = 0;
    req.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
    });
    req.on('end', () => {
      received.push({ method: req.method, url: req.url, headers: req.headers, bytes });
      res.writeHead(200).end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

describe('telemetryService', () => {
  let receiver: Server | null = null;

  afterEach(async () => {
    vi.unstubAllEnvs();
    await shutdownTelemetry();
    await new Promise<void>((resolve) => (receiver ? receiver.close(() => resolve()) : resolve()));
    receiver = null;
  });

  it('stays off without OTEL_EXPORTER_OTLP_METRICS_ENDPOINT', () => {
    expect(initTelemetry({})).toBe(false);
    expect(getTelemetryMeter()).toBeNull();
  });

  it('pushes OTLP protobuf with the configured credentials when it shuts down', async () => {
    const received: ReceivedExport[] = [];
    receiver = await startReceiver(received);
    const { port } = receiver.address() as AddressInfo;
    vi.stubEnv('OTEL_EXPORTER_OTLP_METRICS_HEADERS', 'Authorization=Basic dGVzdDp0ZXN0');

    expect(
      initTelemetry({
        OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `http://127.0.0.1:${port}/api/v1/otlp/v1/metrics`,
      }),
    ).toBe(true);
    getTelemetryMeter()?.createCounter('test.requests').add(3);
    await shutdownTelemetry();

    expect(getTelemetryMeter()).toBeNull();
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ method: 'POST', url: '/api/v1/otlp/v1/metrics' });
    expect(received[0].headers['content-type']).toBe('application/x-protobuf');
    expect(received[0].headers.authorization).toBe('Basic dGVzdDp0ZXN0');
    expect(received[0].bytes).toBeGreaterThan(0);
  });
});
