import * as THREE from 'three';

const TEXTURE_SLOTS = [
  'map',
  'emissiveMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
] as const;

/** Disposes a Three.js material and any bound textures across standard texture slots. */
export function disposeMaterial(material: THREE.Material | null | undefined): void {
  if (!material) return;
  const matRecord = material as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOTS) {
    const tex = matRecord[slot];
    if (tex && typeof (tex as { dispose?: unknown }).dispose === 'function') {
      (tex as THREE.Texture).dispose();
    }
  }
  material.dispose();
}

/** Recursively disposes geometries, materials, and textures on a Three.js Object3D subtree. */
export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  root.traverse((child) => {
    const obj = child as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
      dispose?: () => void;
    };
    obj.geometry?.dispose?.();
    if (Array.isArray(obj.material)) {
      for (const mat of obj.material) {
        disposeMaterial(mat);
      }
    } else if (obj.material) {
      disposeMaterial(obj.material);
    }
    if (typeof obj.dispose === 'function' && obj !== root) {
      obj.dispose();
    }
  });
}

/** Stops animation loop, disposes scene objects, forces WebGL context loss, and disposes renderer. */
export function disposeThreeContext(params: {
  renderer: THREE.WebGLRenderer;
  scene?: THREE.Scene | null;
  mixer?: THREE.AnimationMixer | null;
  container?: HTMLElement | null;
}): void {
  const { renderer, scene, mixer, container } = params;
  mixer?.stopAllAction();
  renderer.setAnimationLoop(null);
  if (scene) {
    disposeObject3D(scene);
    scene.clear();
  }
  renderer.forceContextLoss?.();
  renderer.dispose();
  if (container && renderer.domElement && container.contains(renderer.domElement)) {
    container.removeChild(renderer.domElement);
  }
}
