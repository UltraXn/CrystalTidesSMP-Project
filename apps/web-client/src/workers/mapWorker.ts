import initWasm, {
  decode_and_mesh_section,
  decode_block_deltas_js,
  decode_entity_frame_js,
  decode_world_env_js,
  mesh_section_voxels,
} from '../wasm/crystalmap/crystalmap_wasm.js';

interface SectionMeshResult {
  positions: Int16Array;
  normals: Int8Array;
  colors: Uint8Array;
  indices: Uint32Array;
}

interface DecodedSection {
  dimension: number;
  chunkX: number;
  sectionY: number;
  chunkZ: number;
  paletteEpoch: number;
  voxels: Uint32Array;
  mesh: SectionMeshResult;
}

interface DecodedDeltas {
  dimension: number;
  chunkX: number;
  sectionY: number;
  chunkZ: number;
  entries: Uint32Array;
}

const sectionVoxels = new Map<string, Uint32Array>();
let wasmReady: Promise<void> | null = null;

function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = initWasm().then(() => undefined);
  }
  return wasmReady;
}

function sectionKey(dim: number, cx: number, sy: number, cz: number): string {
  return `${dim}:${cx}:${sy}:${cz}`;
}

function collectTransferables(mesh: SectionMeshResult): Transferable[] {
  return [mesh.positions.buffer, mesh.normals.buffer, mesh.colors.buffer, mesh.indices.buffer];
}

self.onmessage = async (event: MessageEvent) => {
  const { id, type, buffer } = event.data as {
    id: number;
    type: 'DECODE_SECTION' | 'APPLY_DELTAS' | 'DECODE_ENTITY_FRAME' | 'DECODE_WORLD_ENV';
    buffer: ArrayBuffer;
  };

  try {
    await ensureWasm();
    const bytes = new Uint8Array(buffer);

    if (type === 'DECODE_SECTION') {
      const result = decode_and_mesh_section(bytes) as DecodedSection;
      const key = sectionKey(result.dimension, result.chunkX, result.sectionY, result.chunkZ);
      sectionVoxels.set(key, result.voxels);
      self.postMessage(
        {
          id,
          type: 'SECTION_MESH',
          key,
          dimension: result.dimension,
          chunkX: result.chunkX,
          sectionY: result.sectionY,
          chunkZ: result.chunkZ,
          mesh: result.mesh,
        },
        { transfer: collectTransferables(result.mesh) },
      );
      return;
    }

    if (type === 'APPLY_DELTAS') {
      const delta = decode_block_deltas_js(bytes) as DecodedDeltas;
      const key = sectionKey(delta.dimension, delta.chunkX, delta.sectionY, delta.chunkZ);
      let voxels = sectionVoxels.get(key);
      if (!voxels) {
        voxels = new Uint32Array(4096);
        sectionVoxels.set(key, voxels);
      }
      for (let i = 0; i + 1 < delta.entries.length; i += 2) {
        const packedXyz = delta.entries[i];
        const paletteId = delta.entries[i + 1];
        if (packedXyz < 4096) {
          voxels[packedXyz] = paletteId;
        }
      }
      const mesh = mesh_section_voxels(voxels) as SectionMeshResult;
      self.postMessage(
        {
          id,
          type: 'SECTION_MESH',
          key,
          dimension: delta.dimension,
          chunkX: delta.chunkX,
          sectionY: delta.sectionY,
          chunkZ: delta.chunkZ,
          mesh,
        },
        { transfer: collectTransferables(mesh) },
      );
      return;
    }

    if (type === 'DECODE_ENTITY_FRAME') {
      const data = decode_entity_frame_js(bytes);
      self.postMessage({ id, type: 'ENTITY_FRAME', data });
      return;
    }

    if (type === 'DECODE_WORLD_ENV') {
      const data = decode_world_env_js(bytes);
      self.postMessage({ id, type: 'WORLD_ENV', data });
    }
  } catch (error) {
    self.postMessage({
      id,
      type: 'ERROR',
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
