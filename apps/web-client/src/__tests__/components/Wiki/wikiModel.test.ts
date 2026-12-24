import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mountWikiModel, removeCollisionMeshes } from '@/components/Wiki/wikiModel';

const FIT = { height: 2, width: 2 };

const box = (size: number, map: THREE.Texture | null = null) =>
  new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial({ map }));

describe('wikiModel', () => {
  it('removes the untextured collision boxes and measures only what is left', () => {
    const model = new THREE.Group();
    const body = box(2, new THREE.Texture());
    body.position.x = 5;
    model.add(body, box(40));

    const { pivot } = mountWikiModel(model, [], FIT);

    expect(model.children).toEqual([body]);
    const bounds = new THREE.Box3().setFromObject(pivot);
    expect(bounds.getSize(new THREE.Vector3()).x).toBeCloseTo(2);
    expect(bounds.getCenter(new THREE.Vector3()).x).toBeCloseTo(0);
    expect(bounds.min.y).toBeCloseTo(0);
  });

  it('keeps a model that has no textures at all', () => {
    const model = new THREE.Group();
    model.add(box(1), box(2));
    removeCollisionMeshes(model);
    expect(model.children).toHaveLength(2);
  });

  it('frames the model in its idle pose', () => {
    const model = new THREE.Group();
    const body = box(1, new THREE.Texture());
    body.name = 'body';
    body.scale.set(10, 10, 10);
    model.add(body);
    const idle = new THREE.AnimationClip('idle', 1, [
      new THREE.VectorKeyframeTrack('body.scale', [0, 1], [1, 1, 1, 1, 1, 1]),
    ]);

    const { pivot, action } = mountWikiModel(
      model,
      [new THREE.AnimationClip('walk', 1, []), idle],
      FIT,
    );

    expect(action?.getClip().name).toBe('idle');
    const size = new THREE.Box3().setFromObject(pivot).getSize(new THREE.Vector3());
    expect(size.y).toBeCloseTo(2);
  });
});
