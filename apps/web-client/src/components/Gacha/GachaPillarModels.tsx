import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeScene } from './disposeScene';

const MODEL_URL = '/models/gacha/pilar.glb';
/** Side of the top and bottom slabs, and height of each part, in the model. */
const SLAB = 2;
const BASE_HEIGHT = 1.713;
const SHAFT_HEIGHT = 2.979;
const CAPITAL_HEIGHT = 2.181;
/** The camera looks slightly down, and the pillar shows its front and its inner side. */
const PITCH = 0.17;
const TURN = { from: -0.52, to: -0.2 };
/** The pieces overlap a little so that no gap shows between them. */
const OVERLAP = 1.004;
const VIEW_WIDTH = SLAB * 1.42;

/** The pillar is drawn smaller than its texture, which would shimmer without filtering. */
function smoothTextures(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const { map } = child.material as THREE.MeshStandardMaterial;
    if (!map) return;
    map.minFilter = THREE.LinearFilter;
    map.generateMipmaps = false;
    map.needsUpdate = true;
  });
}

interface PillarModel {
  root: THREE.Object3D;
  shaft: THREE.Object3D;
  capital: THREE.Object3D;
  extraShafts: THREE.Object3D[];
}

/** Repeats the shaft, one piece up and one down, until the pillar has the given height. */
function buildPillar(model: PillarModel, height: number): void {
  const room = height - BASE_HEIGHT - CAPITAL_HEIGHT;
  const count = Math.max(1, Math.round(room / SHAFT_HEIGHT));
  const pieceHeight = room / count;

  model.extraShafts.forEach((shaft) => shaft.removeFromParent());
  model.extraShafts = Array.from({ length: count - 1 }, () => model.shaft.clone());
  [model.shaft, ...model.extraShafts].forEach((shaft, index) => {
    const flipped = index % 2 === 1;
    shaft.scale.y = (flipped ? -1 : 1) * ((pieceHeight * OVERLAP) / SHAFT_HEIGHT);
    shaft.position.y = BASE_HEIGHT + pieceHeight * (flipped ? index + 1 : index);
    model.root.add(shaft);
  });
  model.capital.position.y = BASE_HEIGHT + room;
}

function frameCamera(camera: THREE.OrthographicCamera, aspect: number): number {
  const viewHeight = VIEW_WIDTH / aspect;
  const depth = VIEW_WIDTH * Math.sin(PITCH);
  const height = (viewHeight - depth) / Math.cos(PITCH);
  camera.left = -VIEW_WIDTH / 2;
  camera.right = VIEW_WIDTH / 2;
  camera.top = viewHeight / 2;
  camera.bottom = -viewHeight / 2;
  camera.far = height * 2 + 40;
  const distance = height / 2 + 20;
  camera.position.set(0, height / 2 + Math.sin(PITCH) * distance, Math.cos(PITCH) * distance);
  camera.lookAt(0, height / 2, 0);
  camera.updateProjectionMatrix();
  return height;
}

function pageProgress(): number {
  const room = document.documentElement.scrollHeight - window.innerHeight;
  return room > 0 ? THREE.MathUtils.clamp(window.scrollY / room, 0, 1) : 0;
}

function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  return renderer;
}

interface GachaPillarModelsProps {
  /** Classes that place each pillar. Both draw the same view, so the second one is mirrored with CSS. */
  pillarClassNames: readonly [string, string];
  /** Turns the pillars a little as the page scrolls. */
  turnOnScroll: boolean;
  onError: () => void;
}

export default function GachaPillarModels({
  pillarClassNames,
  turnOnScroll,
  onError,
}: Readonly<GachaPillarModelsProps>) {
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return undefined;

    let renderers: THREE.WebGLRenderer[];
    try {
      renderers = [left, right].map(createRenderer);
    } catch {
      onError();
      return undefined;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera();
    scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(-5, 4, 5);
    scene.add(key);

    let model: PillarModel | null = null;
    let requested = false;
    let disposed = false;
    let frameId = 0;

    const render = () => {
      frameId = 0;
      if (!model || !left.clientWidth) return;
      const progress = turnOnScroll ? pageProgress() : 0.5;
      model.root.rotation.y = THREE.MathUtils.lerp(TURN.from, TURN.to, progress);
      renderers.forEach((renderer) => renderer.render(scene, camera));
    };
    const requestRender = () => {
      if (!frameId) frameId = requestAnimationFrame(render);
    };

    const layout = () => {
      const { clientWidth: width, clientHeight: height } = left;
      if (!width || !height) return;
      if (!requested) load();
      if (!model) return;
      renderers.forEach((renderer) => renderer.setSize(width, height, false));
      buildPillar(model, frameCamera(camera, width / height));
      render();
    };

    const load = () => {
      requested = true;
      new GLTFLoader()
        .loadAsync(MODEL_URL)
        .then(({ scene: root }) => {
          if (disposed) return;
          const pillar = root.getObjectByName('pilar');
          const shaft = root.getObjectByName('fuste');
          const capital = root.getObjectByName('capitel');
          if (!pillar || !shaft || !capital) throw new Error('The pillar is missing a part');
          model = { root: pillar, shaft, capital, extraShafts: [] };
          smoothTextures(root);
          scene.add(root);
          layout();
          left.style.opacity = right.style.opacity = '1';
        })
        .catch((error: unknown) => {
          if (disposed) return;
          console.warn('[GachaPillarModels] Could not load the pillar model:', error);
          onError();
        });
    };

    const resizeObserver = new ResizeObserver(layout);
    resizeObserver.observe(left);
    if (turnOnScroll) window.addEventListener('scroll', requestRender, { passive: true });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', requestRender);
      disposeScene(scene);
      renderers.forEach((renderer) => renderer.dispose());
    };
  }, [turnOnScroll, onError]);

  const canvasClass = 'opacity-0 transition-opacity duration-300';
  return (
    <>
      <canvas ref={leftRef} className={`${pillarClassNames[0]} ${canvasClass}`} />
      <canvas ref={rightRef} className={`${pillarClassNames[1]} ${canvasClass}`} />
    </>
  );
}
