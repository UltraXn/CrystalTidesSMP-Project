import * as THREE from 'three';
import { disposeThreeContext } from '../../utils/threeDispose';
import { fetchCachedArrayBuffer } from '../../utils/r2AssetCache';
import {
  ChunkMeshManager,
  DESKTOP_VRAM_BUDGET_BYTES,
  MOBILE_VRAM_BUDGET_BYTES,
  type SectionMeshPayload,
} from './ChunkMeshManager';
import { EntityInterpolator, type PlayerSnapshot } from './EntityInterpolator';
import { MapWsClient } from './MapWsClient';

export type MapDimension = 0 | 1 | 2;
export type CameraMode = 'freecam' | 'follow';

export interface MapEngineCallbacks {
  onLiveChange?: (live: boolean) => void;
  onPlayersChange?: (
    players: Array<{ uuid: string; x: number; y: number; z: number; stateFlags: number }>,
  ) => void;
  onVramChange?: (usedBytes: number, budgetBytes: number) => void;
  onContextLost?: () => void;
}

interface BootstrapConfig {
  live: boolean;
  paletteEpoch: number;
  cdnBaseUrl: string;
  wsPath: string;
}

const WORKER_POOL_SIZE = 2;

export class MapEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: MapEngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly meshManager: ChunkMeshManager;
  private readonly entityInterpolator: EntityInterpolator;
  private readonly workers: Worker[] = [];
  private wsClient: MapWsClient | null = null;
  private workerCursor = 0;
  private requestId = 1;
  private rafId: number | null = null;
  private disposed = false;

  private dimension: MapDimension = 0;
  private cameraMode: CameraMode = 'freecam';
  private followUuid: string | null = null;
  private cdnBaseUrl = 'https://cdn.crystaltidessmp.net/map/';

  // Freecam spherical + target state
  private readonly target = new THREE.Vector3(0, 64, 0);
  private yaw = Math.PI * 0.25;
  private pitch = 0.55;
  private distance = 72;
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private readonly keysPressed = new Set<string>();
  private lastFrameMs = performance.now();
  private lastAoiKey = '';
  private lastVramReportMs = 0;

  constructor(container: HTMLElement, callbacks: MapEngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const budget = isMobile ? MOBILE_VRAM_BUDGET_BYTES : DESKTOP_VRAM_BUDGET_BYTES;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);

    const aspect = (container.clientWidth || 800) / Math.max(1, container.clientHeight || 600);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.5, 1200);

    const ambient = new THREE.AmbientLight(0xdce7ff, 0.85);
    const sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.position.set(120, 220, 80);
    this.scene.add(ambient, sun);

    this.meshManager = new ChunkMeshManager(this.scene, budget);
    this.entityInterpolator = new EntityInterpolator(this.scene);

    this.initWorkerPool();
    this.bindEvents();
    this.updateCameraTransform();
    this.startLoop();
  }

  public async bootstrap(apiBaseUrl: string): Promise<void> {
    try {
      const res = await fetch(`${apiBaseUrl}/map/bootstrap`);
      if (res.ok) {
        const cfg = (await res.json()) as BootstrapConfig;
        this.cdnBaseUrl = cfg.cdnBaseUrl || this.cdnBaseUrl;
        this.callbacks.onLiveChange?.(cfg.live);

        const wsBase = apiBaseUrl.startsWith('http')
          ? new URL(apiBaseUrl).origin.replace(/^http/, 'ws')
          : window.location.origin.replace(/^http/, 'ws');
        const wsUrl = `${wsBase}${cfg.wsPath || '/ws/map'}`;
        this.wsClient = new MapWsClient(wsUrl, {
          onBinaryFrame: (buf) => this.handleIncomingBinary(buf),
          // An open socket is not a live map: the game may not be sending anything.
          onStatusChange: (connected) => {
            if (!connected) this.callbacks.onLiveChange?.(false);
          },
        });
        this.wsClient.connect();
      }
    } catch {
      this.callbacks.onLiveChange?.(false);
    }

    await this.loadArchiveRegion(0, 0);
  }

  public setDimension(dim: MapDimension): void {
    if (this.dimension === dim) return;
    this.dimension = dim;
    this.meshManager.clearAll();
    this.entityInterpolator.dispose();
    this.scene.background = new THREE.Color(dim === 1 ? 0x1e0d0d : dim === 2 ? 0x0d0a18 : 0x0b1220);
    this.sendAoiUpdate(true);
    void this.loadArchiveRegion(Math.floor(this.target.x / 512), Math.floor(this.target.z / 512));
  }

  public followPlayer(uuid: string | null): void {
    this.followUuid = uuid;
    this.cameraMode = uuid ? 'follow' : 'freecam';
  }

  public async loadArchiveRegion(rx: number, rz: number): Promise<void> {
    const dimName = this.dimension === 1 ? 'nether' : this.dimension === 2 ? 'end' : 'overworld';
    const url = `${this.cdnBaseUrl}snapshots/latest/${dimName}/${rx}_${rz}.cm1`;
    const buf = await fetchCachedArrayBuffer(url);
    if (!buf || this.disposed) return;
    this.dispatchToWorker('DECODE_SECTION', buf);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
    this.wsClient?.dispose();
    this.wsClient = null;
    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers.length = 0;
    this.entityInterpolator.dispose();
    this.meshManager.dispose();
    disposeThreeContext({
      renderer: this.renderer,
      scene: this.scene,
      container: this.container,
    });
  }

  private initWorkerPool(): void {
    if (typeof Worker === 'undefined') return;
    for (let i = 0; i < WORKER_POOL_SIZE; i += 1) {
      // Vite only accepts literal worker options, so Stryker must leave them alone.
      // Stryker disable next-line ObjectLiteral
      const worker = new Worker(new URL('../../workers/mapWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event) => this.handleWorkerMessage(event.data);
      this.workers.push(worker);
    }
  }

  private dispatchToWorker(
    type: 'DECODE_SECTION' | 'APPLY_DELTAS' | 'DECODE_ENTITY_FRAME' | 'DECODE_WORLD_ENV',
    buffer: ArrayBuffer,
  ): void {
    if (this.workers.length === 0) return;
    const worker = this.workers[this.workerCursor % this.workers.length];
    this.workerCursor += 1;
    worker.postMessage({ id: this.requestId++, type, buffer }, [buffer]);
  }

  private handleIncomingBinary(buffer: ArrayBuffer): void {
    if (buffer.byteLength < 18) return;
    this.callbacks.onLiveChange?.(true);
    const view = new DataView(buffer);
    const msgType = view.getUint8(3);
    if (msgType === 0x01) {
      this.dispatchToWorker('DECODE_SECTION', buffer);
    } else if (msgType === 0x02) {
      this.dispatchToWorker('APPLY_DELTAS', buffer);
    } else if (msgType === 0x03) {
      this.dispatchToWorker('DECODE_ENTITY_FRAME', buffer);
    } else if (msgType === 0x04) {
      this.dispatchToWorker('DECODE_WORLD_ENV', buffer);
    }
  }

  private handleWorkerMessage(msg: {
    type: string;
    key?: string;
    dimension?: number;
    chunkX?: number;
    sectionY?: number;
    chunkZ?: number;
    mesh?: {
      positions: Int16Array;
      normals: Int8Array;
      colors: Uint8Array;
      indices: Uint32Array;
    };
    data?: { players?: PlayerSnapshot[] };
  }): void {
    if (this.disposed) return;

    if (msg.type === 'SECTION_MESH' && msg.mesh && msg.key !== undefined) {
      if (msg.dimension !== this.dimension) return;
      const payload: SectionMeshPayload = {
        key: msg.key,
        dimension: msg.dimension ?? 0,
        chunkX: msg.chunkX ?? 0,
        sectionY: msg.sectionY ?? 0,
        chunkZ: msg.chunkZ ?? 0,
        positions: msg.mesh.positions,
        normals: msg.mesh.normals,
        colors: msg.mesh.colors,
        indices: msg.mesh.indices,
      };
      this.meshManager.upsertSection(payload);
      return;
    }

    if (msg.type === 'ENTITY_FRAME' && msg.data?.players) {
      this.entityInterpolator.applyFrame(msg.data.players);
      this.callbacks.onPlayersChange?.(this.entityInterpolator.getActivePlayers());
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.1, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      this.entityInterpolator.update(now);

      if (this.cameraMode === 'follow' && this.followUuid) {
        const pos = this.entityInterpolator.getPlayerPosition(this.followUuid);
        if (pos) {
          this.target.lerp(pos, 0.2);
        }
      } else {
        this.applyFreecamMovement(dt);
      }

      this.updateCameraTransform();
      this.sendAoiUpdate(false);
      this.renderer.render(this.scene, this.camera);

      if (now - this.lastVramReportMs > 500) {
        this.lastVramReportMs = now;
        this.callbacks.onVramChange?.(this.meshManager.usedBytes, this.meshManager.maxBudgetBytes);
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private applyFreecamMovement(dt: number): void {
    const speed = 42 * dt;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) {
      this.target.addScaledVector(forward, speed);
    }
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) {
      this.target.addScaledVector(forward, -speed);
    }
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) {
      this.target.addScaledVector(right, speed);
    }
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) {
      this.target.addScaledVector(right, -speed);
    }
    if (this.keysPressed.has('Space')) {
      this.target.y += speed;
    }
    if (this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight')) {
      this.target.y -= speed;
    }
  }

  private updateCameraTransform(): void {
    const cosPitch = Math.cos(this.pitch);
    this.camera.position.set(
      this.target.x + this.distance * cosPitch * Math.sin(this.yaw),
      this.target.y + this.distance * Math.sin(this.pitch),
      this.target.z + this.distance * cosPitch * Math.cos(this.yaw),
    );
    this.camera.lookAt(this.target);
  }

  private sendAoiUpdate(force: boolean): void {
    if (!this.wsClient) return;
    const cx = Math.floor(this.target.x / 16);
    const cz = Math.floor(this.target.z / 16);
    const radius = typeof window !== 'undefined' && window.innerWidth < 768 ? 8 : 12;
    const key = `${this.dimension}:${cx}:${cz}:${radius}`;
    if (force || key !== this.lastAoiKey) {
      this.lastAoiKey = key;
      this.wsClient.sendAoi(this.dimension, cx, cz, radius);
    }
  }

  private readonly onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || 800;
    const height = Math.max(1, this.container.clientHeight || 600);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.yaw -= dx * 0.006;
    this.pitch = Math.max(0.1, Math.min(Math.PI * 0.48, this.pitch + dy * 0.006));
  };

  private readonly onPointerUp = () => {
    this.dragging = false;
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.distance = Math.max(12, Math.min(320, this.distance + e.deltaY * 0.08));
  };

  private readonly onKeyDown = (e: KeyboardEvent) => {
    this.keysPressed.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
  };

  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private unbindEvents(): void {
    const canvas = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
  }
}
