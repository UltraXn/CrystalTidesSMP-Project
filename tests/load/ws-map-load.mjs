import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { initWebSocket } from '../../apps/web-server/dist/services/websocketService.js';

const require = createRequire(import.meta.url);
const { WebSocket } = require('ws');

const CLIENT_COUNT = 60;
const DURATION_MS = 5000;
const MAX_RSS_BYTES = 700 * 1024 * 1024;
const TOKEN = 'load-test-bridge-token-0123456789';

function buildCmFrame(msgType, flags, dimension, payload) {
  const header = Buffer.alloc(18);
  header.write('CM', 0, 'ascii');
  header.writeUInt8(1, 2);
  header.writeUInt8(msgType, 3);
  header.writeUInt8(flags, 4);
  header.writeUInt8(dimension, 5);
  header.writeUInt32LE(1, 6);
  header.writeUInt32LE(payload.length, 10);
  header.writeUInt32LE(payload.length, 14);
  return Buffer.concat([header, payload]);
}

function buildAoiSubscribe(dimension, cx, cz, radius) {
  const payload = Buffer.alloc(11);
  payload.writeUInt8(dimension, 0);
  payload.writeInt32LE(cx, 1);
  payload.writeInt32LE(cz, 5);
  payload.writeUInt8(radius, 9);
  payload.writeUInt8(0, 10);
  return buildCmFrame(0x05, 0, dimension, payload);
}

function buildDeltaFrame(cx, cz) {
  const payload = Buffer.alloc(15);
  payload.writeUInt32LE(1, 0);
  payload.writeInt32LE(cx, 4);
  payload.writeInt8(4, 8);
  payload.writeInt32LE(cz, 9);
  payload.writeUInt16LE(0, 13);
  return buildCmFrame(0x02, 0x04, 0, payload);
}

function buildEntityFrame(tick) {
  const payload = Buffer.alloc(10 + 31);
  payload.writeBigUInt64LE(BigInt(Date.now()), 0);
  payload.writeUInt16LE(1, 8);
  payload.writeBigUInt64LE(1n, 10);
  payload.writeBigUInt64LE(2n, 18);
  payload.writeInt32LE(tick * 8, 26);
  payload.writeInt32LE(2048, 30);
  payload.writeInt32LE(0, 34);
  payload.writeUInt8(0, 38);
  payload.writeUInt8(128, 39);
  payload.writeUInt8(0, 40);
  return buildCmFrame(0x03, 0x04, 0, payload);
}

async function main() {
  process.env.BRIDGE_WS_TOKEN = TOKEN;
  const server = http.createServer();
  initWebSocket(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');

  const port = server.address().port;
  const baseUrl = `ws://127.0.0.1:${port}`;

  const bridge = new WebSocket(`${baseUrl}/ws/bridge`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  await once(bridge, 'open');

  let framesDelivered = 0;
  let peakRss = process.memoryUsage().rss;
  const clients = [];

  for (let i = 0; i < CLIENT_COUNT; i += 1) {
    const ws = new WebSocket(`${baseUrl}/ws/map`, {
      headers: { 'cf-connecting-ip': `198.51.100.${i + 1}` },
    });
    ws.on('message', () => {
      framesDelivered += 1;
    });
    await once(ws, 'open');
    ws.send(buildAoiSubscribe(0, 0, 0, 8));
    clients.push(ws);
  }

  let tick = 0;
  const deltaTimer = setInterval(() => {
    bridge.send(buildDeltaFrame(0, 0));
  }, 200);
  const entityTimer = setInterval(() => {
    tick += 1;
    bridge.send(buildEntityFrame(tick));
    const rss = process.memoryUsage().rss;
    if (rss > peakRss) peakRss = rss;
  }, 100);

  await new Promise((r) => setTimeout(r, DURATION_MS));
  clearInterval(deltaTimer);
  clearInterval(entityTimer);

  for (const ws of clients) {
    ws.close();
  }
  bridge.close();
  server.closeAllConnections();
  server.close();
  await once(server, 'close');

  const peakMb = (peakRss / (1024 * 1024)).toFixed(2);
  console.log(
    JSON.stringify({
      clients: CLIENT_COUNT,
      durationMs: DURATION_MS,
      framesDelivered,
      peakRssMb: Number(peakMb),
    }),
  );

  assert(framesDelivered > CLIENT_COUNT * 10, `Expected > ${CLIENT_COUNT * 10} frames, got ${framesDelivered}`);
  assert(peakRss < MAX_RSS_BYTES, `Peak RSS ${peakMb} MB exceeded 700 MB limit`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
