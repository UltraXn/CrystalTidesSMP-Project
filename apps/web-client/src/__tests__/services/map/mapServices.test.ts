import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as THREE from 'three';
import { ChunkMeshManager } from '../../../services/map/ChunkMeshManager';
import { EntityInterpolator } from '../../../services/map/EntityInterpolator';
import { buildAoiSubscribeFrame } from '../../../services/map/MapWsClient';

describe('ChunkMeshManager', () => {
  it('enforces LRU VRAM budget by evicting oldest sections', () => {
    const scene = new THREE.Scene();
    // Small budget: 200 bytes
    const manager = new ChunkMeshManager(scene, 200);

    const makeSection = (key: string) => ({
      key,
      dimension: 0,
      chunkX: 0,
      sectionY: 0,
      chunkZ: 0,
      positions: new Int16Array(12), // 24 bytes
      normals: new Int8Array(12), // 12 bytes
      colors: new Uint8Array(12), // 12 bytes
      indices: new Uint32Array(12), // 48 bytes -> total 96 bytes
    });

    manager.upsertSection(makeSection('0:0:0:0'));
    manager.upsertSection(makeSection('0:1:0:0'));
    expect(manager.sectionCount).toBe(2);
    expect(manager.usedBytes).toBe(192);

    // Adding a third section exceeds 200B -> evicts oldest ('0:0:0:0')
    manager.upsertSection(makeSection('0:2:0:0'));
    expect(manager.sectionCount).toBe(2);
    expect(manager.usedBytes).toBe(192);
    expect(scene.getObjectByName('section:0:0:0:0')).toBeUndefined();
    expect(scene.getObjectByName('section:0:2:0:0')).toBeDefined();

    manager.dispose();
    expect(manager.sectionCount).toBe(0);
    expect(manager.usedBytes).toBe(0);
  });
});

describe('EntityInterpolator', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('adds PlayerObject to the scene and interpolates positions', () => {
    const scene = new THREE.Scene();
    const interpolator = new EntityInterpolator(scene);

    interpolator.applyFrame(
      [
        {
          uuid: '00000000-0000-0000-0000-000000000001',
          x: 0,
          y: 64,
          z: 0,
          yaw: 0,
          pitch: 0,
          stateFlags: 0,
        },
      ],
      1000,
    );
    interpolator.applyFrame(
      [
        {
          uuid: '00000000-0000-0000-0000-000000000001',
          x: 18,
          y: 64,
          z: 0,
          yaw: 90,
          pitch: 0,
          stateFlags: 0,
        },
      ],
      1000,
    );

    interpolator.update(1090); // halfway through 180ms window
    const pos = interpolator.getPlayerPosition('00000000-0000-0000-0000-000000000001');
    expect(pos).not.toBeNull();
    expect(pos!.x).toBeCloseTo(9, 1);

    interpolator.dispose();
    expect(interpolator.getActivePlayers()).toHaveLength(0);
  });
});

describe('MapWsClient AOI framing', () => {
  it('builds a valid 29-byte CM v1 AOI_SUBSCRIBE frame and clamps radius', () => {
    const buf = buildAoiSubscribeFrame(1, -5, 12, 99);
    expect(buf.byteLength).toBe(29);
    const view = new DataView(buf);
    expect(view.getUint8(0)).toBe(0x43); // C
    expect(view.getUint8(1)).toBe(0x4d); // M
    expect(view.getUint8(2)).toBe(1);
    expect(view.getUint8(3)).toBe(0x05);
    expect(view.getUint8(5)).toBe(1);
    expect(view.getInt32(19, true)).toBe(-5);
    expect(view.getInt32(23, true)).toBe(12);
    expect(view.getUint8(27)).toBe(16); // clamped to max 16
  });
});
