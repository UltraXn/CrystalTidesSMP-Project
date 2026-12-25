/* global __ENV */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// Custom Metrics
export const errorCount = new Counter('errors_500');
export const raceConditionChecks = new Rate('successful_atomic_checks');
export const gachaLatency = new Trend('gacha_response_duration');

export const options = {
  stages: [
    { duration: '15s', target: 20 }, // Ramp-up to 20 concurrent VUs
    { duration: '30s', target: 50 }, // Peak traffic: 50 concurrent VUs
    { duration: '15s', target: 100 }, // Concurrency spike: 100 VUs hammering endpoints
    { duration: '10s', target: 0 }, // Graceful cooldown
  ],
  thresholds: {
    // 95% of requests must complete in under 250ms
    http_req_duration: ['p(95)<250'],
    // Less than 1% failure rate (excluding legitimate 400/409 business logic rejections)
    http_req_failed: ['rate<0.01'],
    // Zero 500 internal server errors tolerated under load
    errors_500: ['count==0'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3001';
const TEST_TOKEN = __ENV.TEST_AUTH_TOKEN;

if (!TEST_TOKEN) {
  throw new Error('TEST_AUTH_TOKEN environment variable is required for k6 economy load tests');
}

export default function () {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: TEST_TOKEN,
  };

  // 1. High-traffic read: Live Server Status
  const statusRes = http.get(`${BASE_URL}/api/server/status/live`);
  check(statusRes, {
    'server status returns 200': (r) => r.status === 200,
    'latency is acceptable': (r) => r.timings.duration < 250,
  });
  if (statusRes.status >= 500) {
    errorCount.add(1);
  }

  // 2. High-traffic read: Public News & Locations
  const newsRes = http.get(`${BASE_URL}/api/news`);
  check(newsRes, {
    'news endpoint responds 200': (r) => r.status === 200,
  });

  const tiersRes = http.get(`${BASE_URL}/api/gacha/tiers`);
  check(tiersRes, {
    'gacha tiers responds 200': (r) => r.status === 200,
  });

  // 3. Concurrency Stress: Atomic Economy & Gacha Roll
  const rollPayload = JSON.stringify({
    tierId: 'bronze',
    quantity: 1,
  });

  const rollRes = http.post(`${BASE_URL}/api/gacha/roll`, rollPayload, { headers });
  gachaLatency.add(rollRes.timings.duration);

  // Success (200) or legitimate insufficient balance / unlinked (400) are valid business outcomes.
  // A 500 status indicates a race condition failure or unhandled exception.
  const isSafeResponse = rollRes.status === 200 || rollRes.status === 400 || rollRes.status === 401;
  check(rollRes, {
    'roll returns non-500 status': () => isSafeResponse,
    'no double-spending internal error': (r) => r.status !== 500,
  });

  if (rollRes.status >= 500) {
    errorCount.add(1);
  }
  raceConditionChecks.add(isSafeResponse);

  sleep(0.5);
}
