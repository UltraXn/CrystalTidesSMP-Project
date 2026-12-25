import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import http from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { initWebSocket } from '../../services/websocketService.js';
import { CLOSE_CODE_SLOW_CONSUMER, resetMapBroker } from '../../services/mapBrokerService.js';

const TOKEN = 'bridge-test-token-0123456789abcdef';

let server: http.Server;
let baseUrl: string;

const connectPath = (path: string, headers: Record<string, string> = {}) =>
  new Promise<{ status: number; ws?: WebSocket }>((resolve, reject) => {
    const ws = new WebSocket(`${baseUrl}${path}`, { headers });
    ws.once('open', () => resolve({ status: 101, ws }));
    ws.once('unexpected-response', (_req, res) => resolve({ status: res.statusCode ?? 0 }));
    ws.once('error', reject);
  });

function buildCmFrame(msgType: number, flags: number, dimension: number, payload: Buffer): Buffer {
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

function buildAoiSubscribe(dimension: number, cx: number, cz: number, radius: number): Buffer {
  const payload = Buffer.alloc(11);
  payload.writeUInt8(dimension, 0);
  payload.writeInt32LE(cx, 1);
  payload.writeInt32LE(cz, 5);
  payload.writeUInt8(radius, 9);
  payload.writeUInt8(0, 10);
  return buildCmFrame(0x05, 0, dimension, payload);
}

function buildUncompressedDelta(dimension: number, cx: number, cz: number): Buffer {
  const payload = Buffer.alloc(15);
  payload.writeUInt32LE(1, 0); // palette_epoch
  payload.writeInt32LE(cx, 4);
  payload.writeInt8(4, 8);
  payload.writeInt32LE(cz, 9);
  payload.writeUInt16LE(0, 13);
  return buildCmFrame(0x02, 0, dimension, payload);
}

beforeEach(async () => {
  process.env.BRIDGE_WS_TOKEN = TOKEN;
  resetMapBroker();
  server = http.createServer();
  initWebSocket(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `ws://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  delete process.env.BRIDGE_WS_TOKEN;
  resetMapBroker();
  server.closeAllConnections();
  server.close();
  await once(server, 'close');
});

describe('Map WebSocket Broker (/ws/map)', () => {
  it('routes /ws/bridge with token, /ws/map publicly, and rejects unknown paths with 404', async () => {
    expect((await connectPath('/unknown')).status).toBe(404);
    expect((await connectPath('/ws/bridge')).status).toBe(401);

    const bridge = await connectPath('/ws/bridge', { Authorization: `Bearer ${TOKEN}` });
    expect(bridge.status).toBe(101);
    bridge.ws?.close();

    const mapClient = await connectPath('/ws/map');
    expect(mapClient.status).toBe(101);
    mapClient.ws?.close();
  });

  it('enforces 4 KB maxPayload on /ws/map', async () => {
    const { ws } = await connectPath('/ws/map');
    expect(ws).toBeDefined();
    ws!.send(Buffer.alloc(5 * 1024));
    const [code] = await once(ws!, 'close');
    expect(code).toBe(1009);
  });

  it('enforces max 3 concurrent connections per CF-Connecting-IP', async () => {
    const headers = { 'cf-connecting-ip': '203.0.113.10' };
    const c1 = await connectPath('/ws/map', headers);
    const c2 = await connectPath('/ws/map', headers);
    const c3 = await connectPath('/ws/map', headers);
    const c4 = await connectPath('/ws/map', headers);

    expect(c1.status).toBe(101);
    expect(c2.status).toBe(101);
    expect(c3.status).toBe(101);
    expect(c4.status).toBe(429);

    c1.ws?.close();
    c2.ws?.close();
    c3.ws?.close();
  });

  it('performs AOI culling and never forwards staff_only frames', async () => {
    const bridge = (await connectPath('/ws/bridge', { Authorization: `Bearer ${TOKEN}` })).ws!;
    const near = (await connectPath('/ws/map', { 'cf-connecting-ip': '203.0.113.20' })).ws!;
    const far = (await connectPath('/ws/map', { 'cf-connecting-ip': '203.0.113.21' })).ws!;

    near.send(buildAoiSubscribe(0, 0, 0, 4));
    far.send(buildAoiSubscribe(0, 100, 100, 4));
    await new Promise((r) => setTimeout(r, 30));

    let farReceived = false;
    far.on('message', () => {
      farReceived = true;
    });

    const staffFrame = buildCmFrame(0x02, 0x02, 0, Buffer.alloc(15));
    bridge.send(staffFrame);

    const nearMsgPromise = once(near, 'message');
    bridge.send(buildUncompressedDelta(0, 1, 1));

    const [received] = await nearMsgPromise;
    expect(Buffer.isBuffer(received)).toBe(true);
    expect((received as Buffer).readUInt8(3)).toBe(0x02);

    await new Promise((r) => setTimeout(r, 40));
    expect(farReceived).toBe(false);

    bridge.close();
    near.close();
    far.close();
  });

  it('exports expected slow-consumer close code 4008', () => {
    expect(CLOSE_CODE_SLOW_CONSUMER).toBe(4008);
  });
});
