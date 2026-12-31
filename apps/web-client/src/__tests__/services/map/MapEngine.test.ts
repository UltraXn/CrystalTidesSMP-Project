import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapEngine } from '@/services/map/MapEngine';
import type { MapWsCallbacks } from '@/services/map/MapWsClient';

const socket = vi.hoisted((): { callbacks?: MapWsCallbacks } => ({}));

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  // jsdom has no WebGL.
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    setPixelRatio() {}
    setSize() {}
    render() {}
    setAnimationLoop() {}
    dispose() {}
    forceContextLoss() {}
  },
}));
vi.mock('@/services/map/MapWsClient', () => ({
  MapWsClient: class {
    constructor(_url: string, callbacks: MapWsCallbacks) {
      socket.callbacks = callbacks;
    }
    connect() {}
    sendAoi() {}
    dispose() {}
  },
}));
vi.mock('@/utils/r2AssetCache', () => ({ fetchCachedArrayBuffer: async () => null }));

describe('MapEngine live status', () => {
  let engine: MapEngine;
  const onLiveChange = vi.fn();
  const isLive = () => onLiveChange.mock.lastCall?.[0];

  beforeEach(async () => {
    onLiveChange.mockClear();
    vi.stubGlobal('fetch', async () => Response.json({ live: false, wsPath: '/ws/map' }));
    engine = new MapEngine(document.createElement('div'), { onLiveChange });
    await engine.bootstrap('https://api.example.test/api');
  });

  afterEach(() => {
    engine.dispose();
    vi.unstubAllGlobals();
  });

  it('is not live just because the socket is open', () => {
    socket.callbacks?.onStatusChange?.(true);

    expect(isLive()).toBe(false);
  });

  it('is live once the game sends data, until the socket closes', () => {
    socket.callbacks?.onStatusChange?.(true);
    socket.callbacks?.onBinaryFrame(new ArrayBuffer(18));
    expect(isLive()).toBe(true);

    socket.callbacks?.onStatusChange?.(false);
    expect(isLive()).toBe(false);
  });
});
