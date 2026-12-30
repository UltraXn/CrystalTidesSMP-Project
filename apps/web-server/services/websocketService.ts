import crypto from 'node:crypto';
import type { Duplex } from 'node:stream';
import type { IncomingMessage, Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  BRIDGE_MAX_PAYLOAD_BYTES,
  MAP_MAX_PAYLOAD_BYTES,
  canAcceptMapUpgrade,
  handleBridgeBinaryFrame,
  registerMapClient,
  setBridgeConnected,
} from './mapBrokerService.js';

const MAX_CLIENTS = Number(process.env.WS_MAX_CLIENTS ?? 10);
const HEARTBEAT_INTERVAL_MS = 30_000;

let bridgeWss: WebSocketServer | null = null;
let mapWss: WebSocketServer | null = null;
const bridgeClients = new Set<WebSocket>();
const awaitingPong = new WeakSet<WebSocket>();

const tokensMatch = (provided: string, expected: string): boolean => {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const extractBearerToken = (req: IncomingMessage): string | null => {
  const header = req.headers.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
};

/**
 * Only the Minecraft plugin may subscribe to /ws/bridge (or legacy /).
 * It proves itself with BRIDGE_WS_TOKEN during the HTTP upgrade.
 */
const rejectionForBridge = (req: IncomingMessage): { status: number; reason: string } | null => {
  const expected = process.env.BRIDGE_WS_TOKEN;
  if (!expected) return { status: 503, reason: 'Service Unavailable' };

  const provided = extractBearerToken(req);
  if (!provided || !tokensMatch(provided, expected)) return { status: 401, reason: 'Unauthorized' };

  if (bridgeClients.size >= MAX_CLIENTS) return { status: 503, reason: 'Service Unavailable' };
  return null;
};

const refuseUpgrade = (socket: Duplex, status: number, reason: string) => {
  socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
};

const registerBridgeClient = (ws: WebSocket, req: IncomingMessage) => {
  const ip = req.socket.remoteAddress;
  console.log(`[WebSocket] Bridge client connected from ${ip}`);
  bridgeClients.add(ws);
  setBridgeConnected(true);

  ws.on('pong', () => awaitingPong.delete(ws));

  ws.on('message', (message, isBinary) => {
    if (isBinary) {
      const buf = Buffer.isBuffer(message) ? message : Buffer.from(message as ArrayBuffer);
      handleBridgeBinaryFrame(buf);
      return;
    }
    // Text payloads are never logged: they come from outside the process.
    if (message.toString() === 'ping') {
      ws.send('pong');
    }
  });

  ws.on('close', () => {
    console.log(`[WebSocket] Bridge client disconnected (${ip})`);
    bridgeClients.delete(ws);
    setBridgeConnected(bridgeClients.size > 0);
  });

  ws.on('error', (error) => {
    console.error(`[WebSocket] Error: ${error.message}`);
  });
};

// Drops connections that stopped answering protocol-level pings.
const sweepDeadClients = () => {
  for (const ws of bridgeClients) {
    if (awaitingPong.has(ws)) {
      bridgeClients.delete(ws);
      ws.terminate();
      continue;
    }
    awaitingPong.add(ws);
    ws.ping();
  }
  setBridgeConnected(bridgeClients.size > 0);
};

export const initWebSocket = (server: Server) => {
  bridgeWss = new WebSocketServer({ noServer: true, maxPayload: BRIDGE_MAX_PAYLOAD_BYTES });
  bridgeWss.on('connection', registerBridgeClient);

  mapWss = new WebSocketServer({ noServer: true, maxPayload: MAP_MAX_PAYLOAD_BYTES });
  mapWss.on('connection', registerMapClient);

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    // Not `new URL()`: it throws on paths like `//`, and nothing catches errors thrown here.
    const [pathname] = (req.url ?? '/').split('?', 1);

    if (pathname === '/' || pathname === '/ws/bridge') {
      const rejection = rejectionForBridge(req);
      if (rejection) {
        console.warn(
          `[WebSocket] Refused bridge upgrade from ${req.socket.remoteAddress} (${rejection.status})`,
        );
        refuseUpgrade(socket, rejection.status, rejection.reason);
        return;
      }
      bridgeWss?.handleUpgrade(req, socket, head, (ws) => bridgeWss?.emit('connection', ws, req));
      return;
    }

    if (pathname === '/ws/map') {
      if (!canAcceptMapUpgrade(req)) {
        refuseUpgrade(socket, 429, 'Too Many Requests');
        return;
      }
      mapWss?.handleUpgrade(req, socket, head, (ws) => mapWss?.emit('connection', ws, req));
      return;
    }

    refuseUpgrade(socket, 404, 'Not Found');
  });

  const heartbeat = setInterval(sweepDeadClients, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref();
  server.on('close', () => {
    clearInterval(heartbeat);
    setBridgeConnected(false);
  });

  console.log('[WebSocket] Server initialized (/ws/bridge, /ws/map)');
};

const broadcast = (data: unknown) => {
  if (!bridgeWss) return;
  const message = JSON.stringify(data);
  bridgeClients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
};

export const sendToAll = (command: string) => {
  broadcast({ type: 'EXECUTE_COMMAND', command });
};
