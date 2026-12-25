import * as THREE from 'three';
import { PlayerObject } from 'skinview3d';

export interface PlayerSnapshot {
  uuid: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  stateFlags: number;
}

interface TrackedPlayer {
  uuid: string;
  object: THREE.Object3D;
  skinMesh: { map: THREE.Texture | null };
  prevPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  prevYaw: number;
  targetYaw: number;
  lastUpdateMs: number;
  stateFlags: number;
}

const INTERPOLATION_WINDOW_MS = 180;

export class EntityInterpolator {
  private readonly scene: THREE.Scene;
  private readonly players = new Map<string, TrackedPlayer>();
  private readonly textureLoader = new THREE.TextureLoader();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public applyFrame(players: PlayerSnapshot[], nowMs = performance.now()): void {
    const activeIds = new Set<string>();

    for (const snap of players) {
      activeIds.add(snap.uuid);
      const yawRad = THREE.MathUtils.degToRad(-snap.yaw + 180);
      const existing = this.players.get(snap.uuid);

      if (existing) {
        existing.prevPos.copy(existing.object.position);
        existing.targetPos.set(snap.x, snap.y, snap.z);
        existing.prevYaw = existing.object.rotation.y;
        existing.targetYaw = yawRad;
        existing.lastUpdateMs = nowMs;
        existing.stateFlags = snap.stateFlags;
      } else {
        const rawPlayer = new PlayerObject();
        const playerObj = rawPlayer as unknown as THREE.Object3D;
        const skinMesh = rawPlayer.skin as unknown as { map: THREE.Texture | null };
        playerObj.scale.setScalar(1 / 16);
        playerObj.position.set(snap.x, snap.y, snap.z);
        playerObj.rotation.y = yawRad;
        playerObj.name = `player:${snap.uuid}`;

        this.loadSkinTexture(snap.uuid, skinMesh);
        this.scene.add(playerObj);

        this.players.set(snap.uuid, {
          uuid: snap.uuid,
          object: playerObj,
          skinMesh,
          prevPos: new THREE.Vector3(snap.x, snap.y, snap.z),
          targetPos: new THREE.Vector3(snap.x, snap.y, snap.z),
          prevYaw: yawRad,
          targetYaw: yawRad,
          lastUpdateMs: nowMs,
          stateFlags: snap.stateFlags,
        });
      }
    }

    for (const [uuid, tracked] of this.players.entries()) {
      if (!activeIds.has(uuid)) {
        this.scene.remove(tracked.object);
        this.players.delete(uuid);
      }
    }
  }

  public update(nowMs = performance.now()): void {
    for (const tracked of this.players.values()) {
      const elapsed = Math.max(0, nowMs - tracked.lastUpdateMs);
      const alpha = Math.min(1, elapsed / INTERPOLATION_WINDOW_MS);
      tracked.object.position.lerpVectors(tracked.prevPos, tracked.targetPos, alpha);
      tracked.object.rotation.y = lerpAngle(tracked.prevYaw, tracked.targetYaw, alpha);
    }
  }

  public getPlayerPosition(uuid: string): THREE.Vector3 | null {
    const tracked = this.players.get(uuid);
    return tracked ? tracked.object.position.clone() : null;
  }

  public getActivePlayers(): Array<{
    uuid: string;
    x: number;
    y: number;
    z: number;
    stateFlags: number;
  }> {
    return Array.from(this.players.values()).map((p) => ({
      uuid: p.uuid,
      x: p.object.position.x,
      y: p.object.position.y,
      z: p.object.position.z,
      stateFlags: p.stateFlags,
    }));
  }

  public dispose(): void {
    for (const tracked of this.players.values()) {
      this.scene.remove(tracked.object);
    }
    this.players.clear();
  }

  private loadSkinTexture(uuid: string, skinMesh: { map: THREE.Texture | null }): void {
    if (typeof Image === 'undefined') return;
    const cleanUuid = uuid.replace(/-/g, '');
    this.textureLoader.load(
      `https://mc-heads.net/skin/${cleanUuid}`,
      (texture) => {
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        skinMesh.map = texture;
      },
      undefined,
      () => {
        // Fallback silently if skin texture fails to load
      },
    );
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
