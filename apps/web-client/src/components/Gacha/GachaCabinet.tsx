import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeScene } from './disposeScene';
import type { GachaSpinSync } from './gachaSpinSync';

const MODEL_URL = '/models/gacha/killu_gacha.glb';
/** Size of the cabinet in the model. */
const MODEL_HEIGHT = 3.87;
const MODEL_WIDTH = 1.95;
/** Horizontal step between the seven coins of the level display. */
const LEVEL_STEP = 18.3 / 16 / 6;
/** Second of the spin clips at which the last reel stops. */
const CLIP_STOP = 3.65;

interface GachaCabinetProps {
  /** Position of the selected machine, from 0 (bronze) to 6 (ultra). */
  level: number;
  isOpening?: boolean;
  spin?: GachaSpinSync | null;
  className?: string;
}

interface Cabinet {
  mixer: THREE.AnimationMixer;
  marker: THREE.Object3D | undefined;
  markerStart: number;
  playOnce: (name: string, timeScale: number) => THREE.AnimationAction | null;
}

function frameCabinet(camera: THREE.PerspectiveCamera, width: number, height: number): void {
  camera.aspect = width / height;
  const visible = MODEL_HEIGHT * 1.06;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const distance = Math.max(visible, (MODEL_WIDTH * 1.15) / camera.aspect) / (2 * halfFov) + 0.5;
  const middle = MODEL_HEIGHT / 2;
  camera.position.set(0, middle + 0.25, distance);
  camera.lookAt(0, middle, 0);
  camera.updateProjectionMatrix();
}

export default function GachaCabinet({
  level,
  isOpening = false,
  spin = null,
  className = '',
}: Readonly<GachaCabinetProps>) {
  const mountRef = useRef<HTMLDivElement>(null);
  const cabinetRef = useRef<Cabinet | null>(null);
  const spinActionRef = useRef<THREE.AnimationAction | null>(null);
  const levelRef = useRef(level);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    if (!spin) return;
    const action = cabinetRef.current?.playOnce(
      spin.won ? 'tirada_premio' : 'tirada_sin_premio',
      CLIP_STOP / spin.duration,
    );
    if (action) spinActionRef.current = action;
  }, [spin]);

  // Skipping the animation leaves the reels already stopped.
  useEffect(() => {
    const action = spinActionRef.current;
    if (isOpening || !action) return;
    action.time = action.getClip().duration;
  }, [isOpening]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // Without WebGL the page keeps its own reels.
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    scene.add(new THREE.AmbientLight(0xffffff, 2));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 4, 6);
    scene.add(key);

    const resize = () => {
      const width = mount.clientWidth || 320;
      const height = mount.clientHeight || 480;
      renderer.setSize(width, height);
      frameCabinet(camera, width, height);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);

    let disposed = false;
    let root: THREE.Object3D | null = null;

    new GLTFLoader()
      .loadAsync(MODEL_URL)
      .then((gltf) => {
        if (disposed) return;
        root = gltf.scene;
        scene.add(root);

        const mixer = new THREE.AnimationMixer(root);
        const clip = (name: string) => gltf.animations.find((item) => item.name === name);
        const idle = clip('idle');
        if (idle) mixer.clipAction(idle).play();

        const playOnce = (name: string, timeScale: number) => {
          const found = clip(name);
          if (!found) return null;
          spinActionRef.current?.stop();
          const action = mixer.clipAction(found);
          action.reset().setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
          action.timeScale = timeScale;
          return action.play();
        };
        mixer.addEventListener('finished', ({ action }) => {
          const flash = clip('win_flash');
          if (action.getClip().name !== 'tirada_premio' || !flash) return;
          mixer.clipAction(flash).reset().setLoop(THREE.LoopOnce, 1).play();
        });

        const marker = root.getObjectByName('level_marker');
        cabinetRef.current = { mixer, marker, markerStart: marker?.position.x ?? 0, playOnce };
      })
      .catch((error: unknown) => {
        console.warn('[GachaCabinet] Could not load the cabinet model:', error);
      });

    let frameId = 0;
    let lastTime = 0;
    let elapsed = 0;
    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate);
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      elapsed += delta;

      const cabinet = cabinetRef.current;
      if (cabinet && root) {
        cabinet.mixer.update(delta);
        root.rotation.y = -0.3 + Math.sin(elapsed * 0.5) * 0.12;
        if (cabinet.marker) {
          const target = cabinet.markerStart + levelRef.current * LEVEL_STEP;
          cabinet.marker.position.x = THREE.MathUtils.damp(
            cabinet.marker.position.x,
            target,
            10,
            delta,
          );
        }
      }
      renderer.render(scene, camera);
    };

    let onScreen = true;
    const syncRendering = () => {
      cancelAnimationFrame(frameId);
      if (!onScreen || document.hidden) return;
      lastTime = performance.now();
      frameId = requestAnimationFrame(animate);
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => {
            if (!entry || onScreen === entry.isIntersecting) return;
            onScreen = entry.isIntersecting;
            syncRendering();
          });
    observer?.observe(mount);
    document.addEventListener('visibilitychange', syncRendering);
    syncRendering();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer?.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', syncRendering);
      cabinetRef.current?.mixer.stopAllAction();
      cabinetRef.current = null;
      spinActionRef.current = null;
      disposeScene(scene);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={mountRef} aria-hidden="true" className={`overflow-hidden ${className}`} />;
}
