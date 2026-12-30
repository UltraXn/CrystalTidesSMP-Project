import * as THREE from 'three';

export interface SectionMeshPayload {
  key: string;
  dimension: number;
  chunkX: number;
  sectionY: number;
  chunkZ: number;
  positions: Int16Array;
  normals: Int8Array;
  colors: Uint8Array;
  indices: Uint32Array;
}

interface StoredSection {
  mesh: THREE.Mesh;
  byteSize: number;
}

export const MOBILE_VRAM_BUDGET_BYTES = 128 * 1024 * 1024;
export const DESKTOP_VRAM_BUDGET_BYTES = 384 * 1024 * 1024;

export class ChunkMeshManager {
  private readonly sections = new Map<string, StoredSection>();
  private readonly material: THREE.MeshLambertMaterial;
  private readonly scene: THREE.Scene;
  private readonly budgetBytes: number;
  private totalBytes = 0;

  constructor(scene: THREE.Scene, budgetBytes = DESKTOP_VRAM_BUDGET_BYTES) {
    this.scene = scene;
    this.budgetBytes = budgetBytes;
    this.material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.FrontSide,
    });
  }

  public get usedBytes(): number {
    return this.totalBytes;
  }

  public get maxBudgetBytes(): number {
    return this.budgetBytes;
  }

  public get sectionCount(): number {
    return this.sections.size;
  }

  public upsertSection(payload: SectionMeshPayload): void {
    this.removeSection(payload.key);

    if (payload.indices.length === 0 || payload.positions.length === 0) {
      return;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(payload.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(payload.normals, 3, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(payload.colors, 3, true));
    geometry.setIndex(new THREE.BufferAttribute(payload.indices, 1));
    geometry.computeBoundingSphere();

    const byteSize =
      payload.positions.byteLength +
      payload.normals.byteLength +
      payload.colors.byteLength +
      payload.indices.byteLength;

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.position.set(payload.chunkX * 16, payload.sectionY * 16, payload.chunkZ * 16);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.name = `section:${payload.key}`;

    this.scene.add(mesh);
    this.sections.set(payload.key, { mesh, byteSize });
    this.totalBytes += byteSize;

    this.evictOverBudget();
  }

  public touchSection(key: string): void {
    const entry = this.sections.get(key);
    if (!entry) return;
    this.sections.delete(key);
    this.sections.set(key, entry);
  }

  public removeSection(key: string): void {
    const existing = this.sections.get(key);
    if (!existing) return;
    this.sections.delete(key);
    this.scene.remove(existing.mesh);
    existing.mesh.geometry.dispose();
    this.totalBytes = Math.max(0, this.totalBytes - existing.byteSize);
  }

  public clearAll(): void {
    for (const key of Array.from(this.sections.keys())) {
      this.removeSection(key);
    }
  }

  public dispose(): void {
    this.clearAll();
    this.material.dispose();
  }

  private evictOverBudget(): void {
    while (this.totalBytes > this.budgetBytes && this.sections.size > 0) {
      const oldestKey = this.sections.keys().next().value;
      if (oldestKey === undefined) break;
      this.removeSection(oldestKey);
    }
  }
}
