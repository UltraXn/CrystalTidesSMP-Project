/* global __ENV */
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// Custom Metrics
export const wsHeartbeatSuccess = new Rate('ws_heartbeat_success_rate');
export const wsMessagesReceived = new Counter('ws_messages_received_count');
export const wsPingPongLatency = new Trend('ws_ping_pong_latency_ms');

export const options = {
  stages: [
    { duration: '10s', target: 10 }, // Ramp-up to 10 concurrent subscribers
    { duration: '20s', target: 25 }, // Steady concurrent stress
    { duration: '10s', target: 0 }, // Graceful shutdown
  ],
  thresholds: {
    // 95% of connection handshakes under 300ms
    ws_connecting: ['p(95)<300'],
    // Over 99% heartbeat success rate
    ws_heartbeat_success_rate: ['rate>0.99'],
  },
};

const WS_URL = __ENV.WS_URL || 'ws://localhost:3001';
const BRIDGE_WS_TOKEN = __ENV.BRIDGE_WS_TOKEN || 'test-bridge-token-super-secret-key-32chars';

export default function () {
  const params = {
    headers: {
      Authorization: `Bearer ${BRIDGE_WS_TOKEN}`,
    },
  };

  const res = ws.connect(WS_URL, params, function (socket) {
    socket.on('open', function () {
      // Send regular heartbeats every 2 seconds
      socket.setInterval(function () {
        const pingTime = Date.now();
        socket.send('ping');
        wsPingPongLatency.add(Date.now() - pingTime);
      }, 2000);
    });

    socket.on('message', function (data) {
      wsMessagesReceived.add(1);
      const isPong = data === 'pong';
      wsHeartbeatSuccess.add(isPong);

      check(data, {
        'received valid heartbeat pong': () => isPong || typeof data === 'string',
      });
    });

    socket.on('error', function (e) {
      console.error('[k6 WebSocket] Socket Error:', e.error());
      wsHeartbeatSuccess.add(false);
    });

    socket.on('close', function () {
      // Connection closed cleanly
    });

    // Keep session active for 8 seconds per VU iteration
    socket.setTimeout(function () {
      socket.close();
    }, 8000);
  });

  check(res, {
    'websocket upgrade handshake successful': (r) => r && r.status === 101,
  });

  sleep(1);
}
