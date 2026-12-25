import net from 'node:net';
import type { IncomingMessage } from 'node:http';
import { WebSocket } from 'ws';
import { isCloudflareIp } from '../utils/clientIp.js';

export const MAP_MAX_PAYLOAD_BYTES = 4 * 1024;
export const BRIDGE_MAX_PAYLOAD_BYTES = 128 * 1024;
export const MAX_MAP_CONNS_PER_IP = 3;
export const TERRAIN_BACKPRESSURE_BYTES = 256 * 1024;
export const CLOSE_CODE_SLOW_CONSUMER = 4008;

const CM_HEADER_SIZE = 18;
const CM_VERSION = 1;
const FLAG_STAFF_ONLY = 1 << 1;

const MSG_CHUNK_SECTION_SNAPSHOT = 0x01;
const MSG_BLOCK_DELTA_BATCH = 0x02;
const MSG_ENTITY_FRAME = 0x03;
const MSG_WORLD_ENV_SYNC = 0x04;
const MSG_AOI_SUBSCRIBE = 0x05;

interface ClientAoiState {
  ip: string;
  dimension: number;
  centerCx: number;
  centerCz: number;
  radiusChunks: number;
  pendingEntityFrame: Buffer | null;
  pendingEnvFrame: Buffer | null;
  flushTimer: ReturnType<typeof setTimeout> | null;
}

const mapClients = new Map<WebSocket, ClientAoiState>();
const connsByIp = new Map<string, number>();
let bridgeConnected = false;

function isPrivateOrLoopbackIp(ip: string): boolean {
  const cleaned = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (cleaned === '127.0.0.1' || cleaned === '::1') return true;
  if (cleaned.startsWith('10.') || cleaned.startsWith('192.168.')) return true;
  if (cleaned.startsWith('172.')) {
    const second = Number(cleaned.split('.')[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

export function resolveWsClientIp(req: IncomingMessage): string {
  const peer = req.socket.remoteAddress ?? '0.0.0.0';
  const cfIp = req.headers['cf-connecting-ip'];
  if (
    typeof cfIp === 'string' &&
    net.isIP(cfIp) !== 0 &&
    (isCloudflareIp(peer) || isPrivateOrLoopbackIp(peer))
  ) {
    return cfIp;
  }
  return peer;
}

export function setBridgeConnected(connected: boolean): void {
  bridgeConnected = connected;
}

export function isBridgeConnected(): boolean {
  return bridgeConnected;
}

export function getMapBrokerStats(): { clients: number; bridgeConnected: boolean } {
  return { clients: mapClients.size, bridgeConnected };
}

export function canAcceptMapUpgrade(req: IncomingMessage): boolean {
  const ip = resolveWsClientIp(req);
  const current = connsByIp.get(ip) ?? 0;
  return current < MAX_MAP_CONNS_PER_IP;
}

function scheduleSlotFlush(ws: WebSocket, state: ClientAoiState): void {
  if (state.flushTimer) return;
  state.flushTimer = setTimeout(() => {
    state.flushTimer = null;
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 0) {
      scheduleSlotFlush(ws, state);
      return;
    }
    if (state.pendingEntityFrame) {
      const frame = state.pendingEntityFrame;
      state.pendingEntityFrame = null;
      ws.send(frame);
    }
    if (state.pendingEnvFrame) {
      const frame = state.pendingEnvFrame;
      state.pendingEnvFrame = null;
      ws.send(frame);
    }
  }, 20);
  state.flushTimer.unref();
}

function sendDropOldest(
  ws: WebSocket,
  state: ClientAoiState,
  msgType: number,
  frame: Buffer,
): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > 0) {
    if (msgType === MSG_ENTITY_FRAME) {
      state.pendingEntityFrame = frame;
    } else {
      state.pendingEnvFrame = frame;
    }
    scheduleSlotFlush(ws, state);
    return;
  }
  ws.send(frame);
}

function handleAoiSubscribe(state: ClientAoiState, payload: Buffer): void {
  if (payload.length < 11) return;
  const dimension = payload.readUInt8(0);
  const centerCx = payload.readInt32LE(1);
  const centerCz = payload.readInt32LE(5);
  const rawRadius = payload.readUInt8(9);
  state.dimension = dimension;
  state.centerCx = centerCx;
  state.centerCz = centerCz;
  state.radiusChunks = Math.max(1, Math.min(16, rawRadius));
}

export function registerMapClient(ws: WebSocket, req: IncomingMessage): void {
  const ip = resolveWsClientIp(req);
  connsByIp.set(ip, (connsByIp.get(ip) ?? 0) + 1);

  const state: ClientAoiState = {
    ip,
    dimension: 0,
    centerCx: 0,
    centerCz: 0,
    radiusChunks: 8,
    pendingEntityFrame: null,
    pendingEnvFrame: null,
    flushTimer: null,
  };
  mapClients.set(ws, state);

  ws.on('message', (data, isBinary) => {
    if (!isBinary) return;
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
    if (buf.length < CM_HEADER_SIZE) return;
    if (buf[0] !== 0x43 || buf[1] !== 0x4d || buf[2] !== CM_VERSION) return;
    const msgType = buf[3];
    if (msgType === MSG_AOI_SUBSCRIBE) {
      handleAoiSubscribe(state, buf.subarray(CM_HEADER_SIZE));
    }
  });

  const cleanup = () => {
    if (state.flushTimer) {
      clearTimeout(state.flushTimer);
      state.flushTimer = null;
    }
    mapClients.delete(ws);
    const remaining = (connsByIp.get(ip) ?? 1) - 1;
    if (remaining <= 0) {
      connsByIp.delete(ip);
    } else {
      connsByIp.set(ip, remaining);
    }
  };

  ws.on('close', cleanup);
  ws.on('error', cleanup);
}

/**
 * Extracts (chunkX, chunkZ) for uncompressed or compressed terrain frames if present.
 * Note: For compressed frames, the broker forwards by dimension when chunk coords are inside LZ4;
 * for uncompressed headers or fast metadata, it checks AOI bounds.
 */
function isWithinAoi(
  state: ClientAoiState,
  dimension: number,
  chunkX: number | null,
  chunkZ: number | null,
): boolean {
  if (state.dimension !== dimension) return false;
  if (chunkX === null || chunkZ === null) return true;
  return (
    Math.abs(chunkX - state.centerCx) <= state.radiusChunks &&
    Math.abs(chunkZ - state.centerCz) <= state.radiusChunks
  );
}

function broadcastTerrainFrame(frame: Buffer, dimension: number, flags: number): void {
  let chunkX: number | null = null;
  let chunkZ: number | null = null;
  const isCompressed = (flags & 1) !== 0;
  if (!isCompressed && frame.length >= CM_HEADER_SIZE + 13) {
    chunkX = frame.readInt32LE(CM_HEADER_SIZE + 4);
    chunkZ = frame.readInt32LE(CM_HEADER_SIZE + 9);
  }

  for (const [ws, state] of mapClients.entries()) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    if (!isWithinAoi(state, dimension, chunkX, chunkZ)) continue;

    if (ws.bufferedAmount > TERRAIN_BACKPRESSURE_BYTES) {
      ws.close(CLOSE_CODE_SLOW_CONSUMER, 'Slow Consumer');
      continue;
    }
    ws.send(frame);
  }
}

export function handleBridgeBinaryFrame(frame: Buffer): void {
  if (frame.length < CM_HEADER_SIZE) return;
  if (frame[0] !== 0x43 || frame[1] !== 0x4d || frame[2] !== CM_VERSION) return;

  const msgType = frame[3];
  const flags = frame[4];
  const dimension = frame[5];

  // v1 strictly rejects staff_only frames on the public broker
  if ((flags & FLAG_STAFF_ONLY) !== 0) {
    return;
  }

  if (msgType === MSG_ENTITY_FRAME || msgType === MSG_WORLD_ENV_SYNC) {
    for (const [ws, state] of mapClients.entries()) {
      if (state.dimension === dimension) {
        sendDropOldest(ws, state, msgType, frame);
      }
    }
    return;
  }

  if (msgType === MSG_CHUNK_SECTION_SNAPSHOT || msgType === MSG_BLOCK_DELTA_BATCH) {
    broadcastTerrainFrame(frame, dimension, flags);
  }
}

export function resetMapBroker(): void {
  for (const [ws, state] of mapClients.entries()) {
    if (state.flushTimer) {
      clearTimeout(state.flushTimer);
    }
    ws.terminate();
  }
  mapClients.clear();
  connsByIp.clear();
  bridgeConnected = false;
}
