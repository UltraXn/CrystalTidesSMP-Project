import { randomUUID } from 'node:crypto';
import type { Meter } from '@opentelemetry/api';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { MeterProvider, PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';

/**
 * OpenTelemetry metrics, pushed over OTLP (experimental). Cloud Run runs a varying number of
 * instances, so Prometheus cannot scrape them: each instance pushes to Prometheus' OTLP receiver
 * instead. It stays off unless OTEL_EXPORTER_OTLP_METRICS_ENDPOINT is set; the exporter reads the
 * credentials from OTEL_EXPORTER_OTLP_METRICS_HEADERS (loaded from Vault).
 */
const SERVICE_NAME = 'crystaltides-web-server';
const EXPORT_INTERVAL_MS = 30_000;

let meterProvider: MeterProvider | null = null;

export function initTelemetry(env: NodeJS.ProcessEnv = process.env): boolean {
  const url = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT;
  if (meterProvider || !url) {
    return meterProvider !== null;
  }
  meterProvider = new MeterProvider({
    resource: resourceFromAttributes({
      'service.name': SERVICE_NAME,
      // One series per instance: Cloud Run instances come and go, so a random id avoids collisions
      'service.instance.id': randomUUID(),
      'service.version': env.K_REVISION ?? 'unknown',
    }),
    readers: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({ url }),
        exportIntervalMillis: EXPORT_INTERVAL_MS,
      }),
    ],
  });
  console.log('📈 [Telemetry] OTLP metrics export enabled.');
  return true;
}

export function getTelemetryMeter(): Meter | null {
  return meterProvider?.getMeter(SERVICE_NAME) ?? null;
}

/** Pushes the last values before Cloud Run stops the instance. */
export async function shutdownTelemetry(): Promise<void> {
  if (!meterProvider) return;
  const provider = meterProvider;
  meterProvider = null;
  try {
    await provider.shutdown();
  } catch (error) {
    console.warn('[Telemetry] Failed to flush metrics on shutdown:', error);
  }
}
