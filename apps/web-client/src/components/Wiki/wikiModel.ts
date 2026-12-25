import * as THREE from 'three';

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function hasTexture(mesh: THREE.Mesh): boolean {
  return materialsOf(mesh).some((mat) => 'map' in mat && Boolean(mat.map));
}

/**
 * Los modelos exportados desde Blockbench arrastran las cajas de colisión como mallas sin
 * textura. Se quitan (no basta con ocultarlas: Box3 las seguiría midiendo). Si ninguna malla
 * tiene textura, el modelo se deja entero y devuelve `false`.
 */
export function removeCollisionMeshes(model: THREE.Object3D): boolean {
  const meshes: THREE.Mesh[] = [];
  model.traverse((child) => {
    if (child instanceof THREE.Mesh) meshes.push(child);
  });
  if (!meshes.some(hasTexture)) return false;
  for (const mesh of meshes) {
    if (!hasTexture(mesh)) mesh.removeFromParent();
  }
  return true;
}

export function findIdleClip(clips: THREE.AnimationClip[]): THREE.AnimationClip | undefined {
  return clips.find((clip) => clip.name.toLowerCase().includes('idle')) ?? clips[0];
}

interface MountedModel {
  pivot: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  action: THREE.AnimationAction | null;
  isTextured: boolean;
  height: number;
}

/**
 * Prepara un modelo para el visor: sin cajas de colisión, en pose de reposo y centrado dentro
 * de un pivote, para que gire sobre sí mismo. El tamaño se mide en la pose de reposo porque la
 * pose de modelado (brazos abiertos) puede ocupar el triple.
 */
export function mountWikiModel(
  model: THREE.Object3D,
  clips: THREE.AnimationClip[],
  fit: { height: number; width: number },
): MountedModel {
  const isTextured = removeCollisionMeshes(model);

  const idleClip = findIdleClip(clips);
  const mixer = idleClip ? new THREE.AnimationMixer(model) : null;
  const action = mixer && idleClip ? mixer.clipAction(idleClip) : null;
  action?.play();
  mixer?.update(0);

  const box = new THREE.Box3().setFromObject(model, true);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = Math.min(fit.height / (size.y || 1), fit.width / (Math.max(size.x, size.z) || 1));

  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  const pivot = new THREE.Group();
  pivot.add(model);
  return { pivot, mixer, action, isTextured, height: size.y * scale };
}
