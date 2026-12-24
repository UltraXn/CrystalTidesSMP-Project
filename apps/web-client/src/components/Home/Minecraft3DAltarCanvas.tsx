import { secureRandom } from '../../utils/random';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  ARC_STYLE,
  GLYPH_ATLAS_CELLS,
  LIGHTNING_ARC_FRAGMENT_SHADER,
  LIGHTNING_ARC_VERTEX_SHADER,
  LIGHTNING_SPARK_FRAGMENT_SHADER,
  LIGHTNING_SPARK_VERTEX_SHADER,
  type ArcStyleId,
} from './lightningArcShaders';

const STAFF_MEMBERS = {
  KILLUBY: 'KillubysmaliVT',
  NEROFERNO: 'Neroferno ultranix',
  XURLITO: 'Xurlito',
  JAPA: 'JAPA325',
} as const;

const STAFF_RAY_NAMES = [
  STAFF_MEMBERS.KILLUBY,
  STAFF_MEMBERS.NEROFERNO,
  STAFF_MEMBERS.XURLITO,
  STAFF_MEMBERS.JAPA,
] as const;

const STAFF_COLOR_PALETTES: Record<string, { primary: string; secondary: string }> = {
  [STAFF_MEMBERS.KILLUBY]: { primary: '#00637c', secondary: '#5eead4' },
  [STAFF_MEMBERS.NEROFERNO]: { primary: '#0f001f', secondary: '#9333ea' },
  [STAFF_MEMBERS.XURLITO]: { primary: '#00aeef', secondary: '#38bdf8' },
  [STAFF_MEMBERS.JAPA]: { primary: '#1d4ed8', secondary: '#60a5fa' },
};

// One ribbon per layer. amp scales the style's displacement; phase offsets helix
// strands (POWER) and parallel currents (TIDE). Optional per-layer colors override shared uniforms.
interface ArcLayer {
  width: number;
  amp: number;
  phase: number;
  coreGain: number;
  gain: number;
  colorA?: string;
  colorB?: string;
}

interface StaffRayStyle {
  arcStyle: ArcStyleId;
  layers: readonly ArcLayer[];
}

// Each connection speaks for its member:
// - Killuby: Flowing ocean conduit stream with translucent rising/riding bubbles
// - Neroferno: "RASHO PODEROSO" - Twin intertwined double helix (one Negromorado Darks, one Morado Claro)
// - Xurlito: Enchanting breathing S-curve with Standard Galactic Alphabet glyphs
// - JAPA: High-voltage chaotic crackling lightning strike with Minecraft critical hit stars
const STAFF_RAY_STYLES: Record<string, StaffRayStyle> = {
  [STAFF_MEMBERS.KILLUBY]: {
    arcStyle: ARC_STYLE.TIDE,
    layers: [
      { width: 0.11, amp: 1, phase: 0, coreGain: 0.6, gain: 0.85 },
      { width: 0.026, amp: 1, phase: 0, coreGain: 2.2, gain: 1.0 },
    ],
  },
  [STAFF_MEMBERS.NEROFERNO]: {
    arcStyle: ARC_STYLE.POWER,
    layers: [
      // Rayo 1: Negromorado Darks (Vacío abisal / Negro-púrpura puro sin blanqueo)
      {
        width: 0.075,
        amp: 1,
        phase: 0,
        coreGain: 0.0,
        gain: 0.85,
        colorA: '#120024',
        colorB: '#05000a',
      },
      {
        width: 0.03,
        amp: 1,
        phase: 0,
        coreGain: 0.0,
        gain: 1.0,
        colorA: '#1f0038',
        colorB: '#0a0014',
      },

      // Rayo 2: Morado Claro Luminous (Aura eléctrica + Núcleo incandescente brillante)
      {
        width: 0.065,
        amp: 1,
        phase: Math.PI,
        coreGain: 0.5,
        gain: 0.9,
        colorA: '#9333ea',
        colorB: '#a855f7',
      },
      {
        width: 0.022,
        amp: 1,
        phase: Math.PI,
        coreGain: 2.2,
        gain: 1.1,
        colorA: '#c084fc',
        colorB: '#f3e8ff',
      },
    ],
  },
  [STAFF_MEMBERS.XURLITO]: {
    arcStyle: ARC_STYLE.GLYPH,
    layers: [
      { width: 0.09, amp: 1, phase: 0, coreGain: 1.2, gain: 0.9 },
      { width: 0.026, amp: 1, phase: 0, coreGain: 2.0, gain: 0.85 },
    ],
  },
  [STAFF_MEMBERS.JAPA]: {
    arcStyle: ARC_STYLE.CHAOS,
    layers: [
      { width: 0.1, amp: 1, phase: 0, coreGain: 0.8, gain: 0.9 },
      { width: 0.03, amp: 1, phase: 0, coreGain: 2.8, gain: 1.0 },
    ],
  },
};

// The heads float around the beacon in the same order as the member cards (2 x 2).
const STAFF_HEADS: Record<string, { skin: string; position: THREE.Vector3 }> = {
  [STAFF_MEMBERS.KILLUBY]: {
    skin: '/skins/killu.png',
    position: new THREE.Vector3(-1.35, 0.85, 0.1),
  },
  [STAFF_MEMBERS.NEROFERNO]: {
    skin: 'https://minotar.net/skin/344af588-8a7e-4053-9f03-92d68d96b86c',
    position: new THREE.Vector3(1.35, 0.85, 0.1),
  },
  [STAFF_MEMBERS.XURLITO]: {
    skin: '/skins/churly.png',
    position: new THREE.Vector3(-1.35, -0.95, 0.1),
  },
  [STAFF_MEMBERS.JAPA]: {
    skin: 'https://minotar.net/skin/JAPA325',
    position: new THREE.Vector3(1.35, -0.95, 0.1),
  },
};

const HEAD_SIZE = 0.56;
const STAR_POSITION = new THREE.Vector3(0, -0.05, 0.1);
/** Seconds that each lit member keeps their colour on the beam. */
const BEAM_COLOR_TURN = 1.6;

/** Top-left pixel of each head face on a 64 x 64 skin, in the face order of BoxGeometry. */
const HEAD_FACES = [
  [16, 8],
  [0, 8],
  [8, 0],
  [16, 0],
  [8, 8],
  [24, 8],
] as const;
/** The hat layer is the same layout, 32 pixels to the right. */
const HAT_OFFSET = 32;

const TEXTURE_PATHS = {
  NETHERITE: '/images/items/Block_of_Netherite_JE1_BE1.webp',
  EMERALD: '/images/items/Emerald_JE3_BE3.png',
  GLASS: '/images/glass.png?v=2',
  OBSIDIAN: '/images/obsidian.png?v=2',
  BEACON: '/images/beacon.png',
  NETHER_STAR: '/images/items/Nether_Star.webp',
  BEACON_BEAM: '/images/Beacon_Beam_(texture).png',
  TORO_WITHER_MODEL: '/models/toro_wither.gltf',
  CRIT_PARTICLE: '/images/particles/critical_hit.png',
  SGA_ATLAS: '/images/particles/sga_atlas.png',
} as const;

const SPARK_PALETTE_HEX = ['#00637c', '#7c3aed', '#00aeef', '#10b981', '#ffffff'] as const;
const EXP_SPARK_COUNT = 120;
const LIGHTNING_SEGMENTS = 64;
const SPARKS_PER_CONTACT = 12;
/** Canvas height, in pixels, the particle sizes were drawn for. */
const PARTICLE_REFERENCE_HEIGHT = 520;
const EMPTY_MEMBERS: string[] = [];
const SHAKE_DURATION = 0.9;

interface Minecraft3DAltarCanvasProps {
  stageId: number;
  accentColor?: string;
  activeStaffColor?: string | null;
  linkedMembersList?: string[];
  hoveredMember?: string | null;
  dragActiveMember?: string | null;
  cursorPos?: { x: number; y: number } | null;
}

// Shared by every material of one ray (layers, particles, ripples): writing a value
// here updates all of them. uStart is the beacon end (star or cursor), uEnd the card.
interface LightningUniforms {
  uStart: THREE.IUniform<THREE.Vector3>;
  uEnd: THREE.IUniform<THREE.Vector3>;
  uTime: THREE.IUniform<number>;
  uIntensity: THREE.IUniform<number>;
  uColorA: THREE.IUniform<THREE.Color>;
  uColorB: THREE.IUniform<THREE.Color>;
  uReach: THREE.IUniform<number>;
}

interface RayEntry {
  group: THREE.Group;
  uniforms: LightningUniforms;
  beaconFlare: THREE.Sprite;
  cardFlare: THREE.Sprite;
  ripples: { mesh: THREE.Mesh; atCard: boolean }[];
  seed: number;
  reach: number;
  impactTimer: number;
  wasActive: boolean;
  wasDragging: boolean;
}

interface SharedRayResources {
  arcGeo: THREE.BufferGeometry;
  sparkGeo: THREE.BufferGeometry;
  glowTexture: THREE.Texture;
  glyphAtlas: THREE.Texture;
  critTexture: THREE.Texture;
}

interface BeaconStageElements {
  activeBeamTexture: THREE.Texture;
  activeBeamCoreMesh: THREE.Mesh;
  activeBeamAuraMesh: THREE.Mesh;
  activeBeaconCore: THREE.Mesh;
  starGroup: THREE.Group;
  fullStarMat: THREE.MeshBasicMaterial;
  starShards: THREE.Mesh[];
  starShardMats: THREE.MeshBasicMaterial[];
  shockwaveMesh: THREE.Mesh;
  expPoints: THREE.Points;
  expVelArr: THREE.Vector3[];
  staff3DRaysDict: Record<string, RayEntry>;
  staffHeads: StaffHead[];
}

interface StaffHead {
  name: string;
  group: THREE.Group;
  material: THREE.MeshBasicMaterial;
  baseY: number;
}

interface RenderContext {
  container: HTMLDivElement;
  camera: THREE.PerspectiveCamera;
  pointLight1: THREE.PointLight;
  particleMat: THREE.PointsMaterial;
  accentColor: string;
  activeStaffColorRef: React.RefObject<string | null>;
  linkedMembersRef: React.RefObject<string[]>;
  hoveredMemberRef: React.RefObject<string | null>;
  dragActiveMemberRef: React.RefObject<string | null>;
  cursorPosRef: React.RefObject<{ x: number; y: number } | null>;
  flareTimerRef: React.RefObject<number>;
  flaringColorRef: React.RefObject<string | null>;
  hasExplodedRef: React.RefObject<boolean>;
  explosionTimerRef: React.RefObject<number>;
  shakeTimerRef: React.RefObject<number>;
}

function createSoftGlowParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.85)');
    gradient.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function setupLighting(scene: THREE.Scene, stageColor: THREE.Color): THREE.PointLight {
  const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
  scene.add(ambientLight);

  const pointLight1 = new THREE.PointLight(stageColor, 6, 15);
  pointLight1.position.set(3, 3, 4);
  scene.add(pointLight1);

  const pointLight2 = new THREE.PointLight(0xff4444, 4, 15);
  pointLight2.position.set(-3, -3, 3);
  scene.add(pointLight2);

  return pointLight1;
}

function filterWitherMaterials(child: THREE.Mesh): void {
  const name = (child.name || '').toLowerCase();
  const isHitbox =
    name.includes('hitbox') || name.includes('collider') || name.includes('bounding');
  const mats = (
    Array.isArray(child.material) ? child.material : [child.material]
  ) as (THREE.Material & { map?: THREE.Texture | null })[];
  const hasTexture = mats.some((m) => Boolean(m?.map));

  if (isHitbox || !hasTexture) {
    child.visible = false;
    return;
  }

  child.visible = true;
  mats.forEach((mat) => {
    if (mat?.map) {
      mat.map.magFilter = THREE.NearestFilter;
      mat.map.minFilter = THREE.NearestFilter;
    }
    mat.side = THREE.DoubleSide;
    mat.transparent = true;
    mat.alphaTest = 0.05;
  });
}

function setupWitherStage(
  mainGroup: THREE.Group,
  isSubscribed: () => boolean,
  onMixerCreated: (mixer: THREE.AnimationMixer) => void,
): void {
  const loader = new GLTFLoader();
  loader.load(
    TEXTURE_PATHS.TORO_WITHER_MODEL,
    (gltf) => {
      if (!isSubscribed()) return;

      const model = gltf.scene;
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          filterWitherMaterials(child);
        }
      });

      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 3.2 / maxDim;

      model.scale.set(scale, scale, scale);
      model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

      const witherPivot = new THREE.Group();
      witherPivot.add(model);
      witherPivot.rotation.y = Math.PI;
      mainGroup.add(witherPivot);

      if (gltf.animations && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(model);
        const idleClip =
          gltf.animations.find((clip) => clip.name.toLowerCase() === 'idle') || gltf.animations[0];
        if (idleClip) {
          const action = mixer.clipAction(idleClip);
          action.play();
        }
        onMixerCreated(mixer);
      }
    },
    undefined,
    (err) => console.error('Failed to load 3D model/texture:', err),
  );
}

function createBeaconStructure(
  beaconGroup: THREE.Group,
  textureLoader: THREE.TextureLoader,
): THREE.Mesh {
  const glassTexture = textureLoader.load(TEXTURE_PATHS.GLASS);
  glassTexture.magFilter = THREE.NearestFilter;
  glassTexture.minFilter = THREE.NearestFilter;

  const glassGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTexture,
    transparent: true,
    alphaTest: 0.05,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });
  beaconGroup.add(new THREE.Mesh(glassGeo, glassMat));

  const obsTexture = textureLoader.load(TEXTURE_PATHS.OBSIDIAN);
  obsTexture.magFilter = THREE.NearestFilter;
  obsTexture.minFilter = THREE.NearestFilter;
  obsTexture.wrapS = THREE.RepeatWrapping;
  obsTexture.wrapT = THREE.RepeatWrapping;
  obsTexture.repeat.set(1, 0.1875);
  obsTexture.offset.set(0, 0.8125);

  const obsGeo = new THREE.BoxGeometry(1.05, 0.25, 1.05);
  const obsMat = new THREE.MeshStandardMaterial({
    map: obsTexture,
    roughness: 0.8,
    metalness: 0.1,
  });
  const obsMesh = new THREE.Mesh(obsGeo, obsMat);
  obsMesh.position.set(0, -0.575, 0);
  beaconGroup.add(obsMesh);

  const beaconCoreTexture = textureLoader.load(TEXTURE_PATHS.BEACON);
  beaconCoreTexture.magFilter = THREE.NearestFilter;
  beaconCoreTexture.minFilter = THREE.NearestFilter;

  const beaconCoreGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
  const beaconCoreMat = new THREE.MeshStandardMaterial({
    map: beaconCoreTexture,
    color: 0xffffff,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });
  const activeBeaconCore = new THREE.Mesh(beaconCoreGeo, beaconCoreMat);
  activeBeaconCore.position.set(0, -0.025, 0);

  const coreHotGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
  const coreHotMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
  });
  activeBeaconCore.add(new THREE.Mesh(coreHotGeo, coreHotMat));
  beaconGroup.add(activeBeaconCore);

  return activeBeaconCore;
}

function createNetherStarDisplay(textureLoader: THREE.TextureLoader): {
  group: THREE.Group;
  fullStarMat: THREE.MeshBasicMaterial;
  starShards: THREE.Mesh[];
  starShardMats: THREE.MeshBasicMaterial[];
} {
  const netherStarTexture = textureLoader.load(TEXTURE_PATHS.NETHER_STAR);
  netherStarTexture.magFilter = THREE.NearestFilter;
  netherStarTexture.minFilter = THREE.NearestFilter;

  const group = new THREE.Group();
  const fullStarGeo = new THREE.PlaneGeometry(0.65, 0.65);
  const fullStarMat = new THREE.MeshBasicMaterial({
    map: netherStarTexture,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
    opacity: 1.0,
    depthWrite: false,
  });
  const fullStar1 = new THREE.Mesh(fullStarGeo, fullStarMat);
  const fullStar2 = new THREE.Mesh(fullStarGeo, fullStarMat);
  fullStar2.rotation.y = Math.PI / 2;
  group.add(fullStar1, fullStar2);

  const shardUVs = [
    [0, 0.5, 0.5, 1.0],
    [0.5, 1.0, 0.5, 1.0],
    [0, 0.5, 0, 0.5],
    [0.5, 1.0, 0, 0.5],
  ];
  const shardOffsets = [
    { x: -0.16, y: 0.16 },
    { x: 0.16, y: 0.16 },
    { x: -0.16, y: -0.16 },
    { x: 0.16, y: -0.16 },
  ];

  const starShards: THREE.Mesh[] = [];
  const starShardMats: THREE.MeshBasicMaterial[] = [];

  for (let s = 0; s < 4; s++) {
    const sGeo = new THREE.PlaneGeometry(0.35, 0.35);
    const u = shardUVs[s];
    const uvAttr = sGeo.attributes.uv;
    uvAttr.setXY(0, u[0], u[3]);
    uvAttr.setXY(1, u[1], u[3]);
    uvAttr.setXY(2, u[0], u[2]);
    uvAttr.setXY(3, u[1], u[2]);

    const sMat = new THREE.MeshBasicMaterial({
      map: netherStarTexture,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sMesh = new THREE.Mesh(sGeo, sMat);
    sMesh.position.set(shardOffsets[s].x, shardOffsets[s].y, 0);
    sMesh.visible = false;

    const sMeshCross = new THREE.Mesh(sGeo, sMat);
    sMeshCross.rotation.y = Math.PI / 2;
    sMesh.add(sMeshCross);

    starShards.push(sMesh);
    starShardMats.push(sMat);
    group.add(sMesh);
  }

  group.position.set(0, -0.05, 0.1);
  return { group, fullStarMat, starShards, starShardMats };
}

function createShockwaveAndSparks(): {
  shockwaveMesh: THREE.Mesh;
  expPoints: THREE.Points;
  expVelArr: THREE.Vector3[];
} {
  const shockwaveGeo = new THREE.RingGeometry(0.1, 0.4, 32);
  const shockwaveMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockwaveMesh = new THREE.Mesh(shockwaveGeo, shockwaveMat);
  shockwaveMesh.position.set(0, -0.05, 0.11);
  shockwaveMesh.visible = false;

  const expPosArr = new Float32Array(EXP_SPARK_COUNT * 3);
  const expColArr = new Float32Array(EXP_SPARK_COUNT * 3);
  const sparkPaletteColors = SPARK_PALETTE_HEX.map((hex) => new THREE.Color(hex));
  const expVelArr: THREE.Vector3[] = [];

  for (let e = 0; e < EXP_SPARK_COUNT; e++) {
    expPosArr[e * 3] = 0;
    expPosArr[e * 3 + 1] = -0.05;
    expPosArr[e * 3 + 2] = 0.1;

    const theta = secureRandom() * Math.PI * 2;
    const phi = (secureRandom() - 0.5) * Math.PI;
    const speed = 1.5 + secureRandom() * 3.5;

    expVelArr.push(
      new THREE.Vector3(
        Math.cos(phi) * Math.cos(theta) * speed,
        Math.sin(phi) * speed,
        Math.cos(phi) * Math.sin(theta) * speed,
      ),
    );

    const col = sparkPaletteColors[e % sparkPaletteColors.length];
    expColArr[e * 3] = col.r;
    expColArr[e * 3 + 1] = col.g;
    expColArr[e * 3 + 2] = col.b;
  }

  const expGeo = new THREE.BufferGeometry();
  expGeo.setAttribute('position', new THREE.BufferAttribute(expPosArr, 3));
  expGeo.setAttribute('color', new THREE.BufferAttribute(expColArr, 3));

  const expMat = new THREE.PointsMaterial({
    map: createSoftGlowParticleTexture(),
    vertexColors: true,
    size: 0.28,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const expPoints = new THREE.Points(expGeo, expMat);
  expPoints.visible = false;

  return { shockwaveMesh, expPoints, expVelArr };
}

function createBeaconBeam(
  beaconGroup: THREE.Group,
  textureLoader: THREE.TextureLoader,
  stageColor: THREE.Color,
): {
  beamTexture: THREE.Texture;
  beamCoreMesh: THREE.Mesh;
  beamAuraMesh: THREE.Mesh;
} {
  const beamTexture = textureLoader.load(TEXTURE_PATHS.BEACON_BEAM);
  beamTexture.wrapS = THREE.RepeatWrapping;
  beamTexture.wrapT = THREE.RepeatWrapping;
  beamTexture.repeat.set(1, 8);
  beamTexture.magFilter = THREE.NearestFilter;
  beamTexture.minFilter = THREE.NearestFilter;

  const beamCoreGeo = new THREE.BoxGeometry(0.3, 20, 0.3);
  beamCoreGeo.translate(0, 10, 0);
  const beamCoreMat = new THREE.MeshBasicMaterial({
    map: beamTexture,
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const beamCoreMesh = new THREE.Mesh(beamCoreGeo, beamCoreMat);

  const beamAuraGeo = new THREE.BoxGeometry(0.46, 20, 0.46);
  beamAuraGeo.translate(0, 10, 0);
  const beamAuraMat = new THREE.MeshBasicMaterial({
    map: beamTexture,
    color: stageColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamAuraMesh = new THREE.Mesh(beamAuraGeo, beamAuraMat);

  beaconGroup.add(beamCoreMesh, beamAuraMesh);
  return { beamTexture, beamCoreMesh, beamAuraMesh };
}

// Static ribbon shared by every arc: position = (t, side, 0). The vertex shader
// displaces and billboards it, so this buffer is never touched after creation.
function createArcRibbonGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array((LIGHTNING_SEGMENTS + 1) * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i <= LIGHTNING_SEGMENTS; i++) {
    const t = i / LIGHTNING_SEGMENTS;
    positions.set([t, -1, 0, t, 1, 0], i * 6);
    if (i < LIGHTNING_SEGMENTS) {
      const row1 = i * 2;
      const row2 = (i + 1) * 2;
      indices.push(row1, row1 + 1, row2, row1 + 1, row2 + 1, row2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

// Static spark pool shared by every ray: position = (seed, progress, 0).
function createContactSparkGeometry(): THREE.BufferGeometry {
  const count = SPARKS_PER_CONTACT * 2;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = i * 7.31 + secureRandom() * 100;
    positions[i * 3 + 1] = i / count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geo;
}

function createArcMaterial(
  shared: LightningUniforms,
  arcStyle: ArcStyleId,
  layer: ArcLayer,
  seed: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uColorA: layer.colorA ? { value: new THREE.Color(layer.colorA) } : shared.uColorA,
      uColorB: layer.colorB ? { value: new THREE.Color(layer.colorB) } : shared.uColorB,
      uSeed: { value: seed },
      uWidth: { value: layer.width },
      uAmp: { value: layer.amp },
      uPhase: { value: layer.phase },
      uCoreGain: { value: layer.coreGain },
      uGain: { value: layer.gain },
    },
    defines: { ARC_STYLE: arcStyle, SEGMENTS: LIGHTNING_SEGMENTS.toFixed(1) },
    vertexShader: LIGHTNING_ARC_VERTEX_SHADER,
    fragmentShader: LIGHTNING_ARC_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    blendEquationAlpha: THREE.AddEquation,
  });
}

// Particles at the contacts; GLYPH particles follow the main layer's curve instead.
function createContactParticles(
  shared: LightningUniforms,
  arcStyle: ArcStyleId,
  seed: number,
  resources: SharedRayResources,
  pixelRatio: number,
): THREE.Points {
  const particles = new THREE.Points(
    resources.sparkGeo,
    new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        uSeed: { value: seed },
        uAmp: { value: 1 },
        uPhase: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uGlyphAtlas: { value: resources.glyphAtlas },
        uCritTexture: { value: resources.critTexture },
      },
      defines: { ARC_STYLE: arcStyle, GLYPH_CELLS: GLYPH_ATLAS_CELLS.toFixed(1) },
      vertexShader: LIGHTNING_SPARK_VERTEX_SHADER,
      fragmentShader: LIGHTNING_SPARK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation,
    }),
  );
  particles.frustumCulled = false;
  particles.renderOrder = 1005;
  return particles;
}

function createContactFlare(glowTexture: THREE.Texture, color: THREE.Color): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation,
    }),
  );
  sprite.renderOrder = 1000;
  return sprite;
}

function createRayUniforms(name: string): LightningUniforms {
  const colors = STAFF_COLOR_PALETTES[name];
  return {
    uStart: { value: new THREE.Vector3(0, -0.05, 0.1) },
    uEnd: { value: new THREE.Vector3(0, -1.05, 0.1) },
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uColorA: { value: new THREE.Color(colors?.primary ?? '#ffffff') },
    uColorB: { value: new THREE.Color(colors?.secondary ?? '#ffffff') },
    uReach: { value: 0 },
  };
}

function createLightningRayEntry(
  mainGroup: THREE.Group,
  name: string,
  index: number,
  resources: SharedRayResources,
  pixelRatio: number,
): RayEntry {
  const style = STAFF_RAY_STYLES[name] ?? STAFF_RAY_STYLES[STAFF_MEMBERS.JAPA];
  const uniforms = createRayUniforms(name);
  const seed = index * 37.17 + 3.1;
  const group = new THREE.Group();
  group.visible = false;

  style.layers.forEach((layer, l) => {
    const mesh = new THREE.Mesh(
      resources.arcGeo,
      createArcMaterial(uniforms, style.arcStyle, layer, seed + l * 11.3),
    );
    // Main layer on top; vertices are placed in the shader, so CPU bounds are meaningless.
    mesh.renderOrder = 999 - l;
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  group.add(createContactParticles(uniforms, style.arcStyle, seed, resources, pixelRatio));

  const ripples: { mesh: THREE.Mesh; atCard: boolean }[] = [];

  const beaconFlare = createContactFlare(resources.glowTexture, uniforms.uColorB.value);
  const cardFlare = createContactFlare(resources.glowTexture, uniforms.uColorA.value);
  group.add(beaconFlare, cardFlare);
  mainGroup.add(group);

  return {
    group,
    uniforms,
    beaconFlare,
    cardFlare,
    ripples,
    seed,
    reach: 0,
    impactTimer: 0,
    wasActive: false,
    wasDragging: false,
  };
}

function createHeadGeometry(size: number, xOffset: number): THREE.BoxGeometry {
  const geometry = new THREE.BoxGeometry(size, size, size);
  const uv = geometry.attributes.uv;
  HEAD_FACES.forEach(([x, y], face) => {
    const left = (x + xOffset) / 64;
    const right = left + 8 / 64;
    const top = 1 - y / 64;
    const bottom = top - 8 / 64;
    uv.setXY(face * 4, left, top);
    uv.setXY(face * 4 + 1, right, top);
    uv.setXY(face * 4 + 2, left, bottom);
    uv.setXY(face * 4 + 3, right, bottom);
  });
  return geometry;
}

function createStaffHeads(mainGroup: THREE.Group, textureLoader: THREE.TextureLoader): StaffHead[] {
  const faceGeometry = createHeadGeometry(HEAD_SIZE, 0);
  const hatGeometry = createHeadGeometry(HEAD_SIZE * 1.1, HAT_OFFSET);

  return STAFF_RAY_NAMES.map((name) => {
    const { skin, position } = STAFF_HEADS[name];
    const texture = textureLoader.load(skin);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;

    const material = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(faceGeometry, material), new THREE.Mesh(hatGeometry, material));
    group.position.copy(position);
    mainGroup.add(group);
    return { name, group, material, baseY: position.y };
  });
}

function getHeadBrightness(isLinked: boolean, isHovered: boolean): number {
  if (isLinked) return 1;
  return isHovered ? 0.75 : 0.3;
}

/** Dim until their member is linked; they always look towards the beacon. */
function updateStaffHeads(heads: StaffHead[], ctx: RenderContext, elapsedTime: number): void {
  heads.forEach(({ name, group, material, baseY }, index) => {
    const isLinked = ctx.linkedMembersRef.current.includes(name);
    const isHovered = ctx.hoveredMemberRef.current === name;
    const brightness = THREE.MathUtils.lerp(
      material.color.r,
      getHeadBrightness(isLinked, isHovered),
      0.12,
    );
    material.color.setScalar(brightness);

    const scale = isLinked || isHovered ? 1.14 : 1;
    group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, scale, 0.12));
    group.position.y = baseY + Math.sin(elapsedTime * 1.3 + index * 1.7) * 0.05;
    group.rotation.y =
      -Math.sign(group.position.x) * 0.5 + Math.sin(elapsedTime * 0.7 + index) * 0.12;
    group.rotation.x = Math.sign(baseY) * 0.18;
  });
}

/** The beam takes turns with the colours of the linked members. */
function getLinkedBeamColor(linkedMembers: string[], elapsedTime: number): string | null {
  if (linkedMembers.length === 0) return null;
  const turn = Math.floor(elapsedTime / BEAM_COLOR_TURN) % linkedMembers.length;
  return STAFF_COLOR_PALETTES[linkedMembers[turn]]?.secondary ?? null;
}

function setupBeaconStage(
  mainGroup: THREE.Group,
  textureLoader: THREE.TextureLoader,
  stageColor: THREE.Color,
  pixelRatio: number,
  renderer?: THREE.WebGLRenderer,
): BeaconStageElements {
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 0, -1.2);
  mainGroup.add(beaconGroup);

  const activeBeaconCore = createBeaconStructure(beaconGroup, textureLoader);
  const starDisplay = createNetherStarDisplay(textureLoader);
  mainGroup.add(starDisplay.group);

  const { shockwaveMesh, expPoints, expVelArr } = createShockwaveAndSparks();
  mainGroup.add(shockwaveMesh, expPoints);

  const { beamTexture, beamCoreMesh, beamAuraMesh } = createBeaconBeam(
    beaconGroup,
    textureLoader,
    stageColor,
  );

  const critTexture = textureLoader.load(TEXTURE_PATHS.CRIT_PARTICLE, (tex) => {
    renderer?.initTexture?.(tex);
  });
  critTexture.magFilter = THREE.NearestFilter;
  critTexture.minFilter = THREE.NearestFilter;

  const glyphAtlas = textureLoader.load(TEXTURE_PATHS.SGA_ATLAS, (tex) => {
    renderer?.initTexture?.(tex);
  });
  glyphAtlas.magFilter = THREE.NearestFilter;
  glyphAtlas.minFilter = THREE.NearestFilter;

  const sharedRayResources: SharedRayResources = {
    arcGeo: createArcRibbonGeometry(),
    sparkGeo: createContactSparkGeometry(),
    glowTexture: createSoftGlowParticleTexture(),
    glyphAtlas,
    critTexture,
  };

  const staff3DRaysDict: Record<string, RayEntry> = {};
  STAFF_RAY_NAMES.forEach((name, index) => {
    staff3DRaysDict[name] = createLightningRayEntry(
      mainGroup,
      name,
      index,
      sharedRayResources,
      pixelRatio,
    );
  });

  return {
    activeBeamTexture: beamTexture,
    activeBeamCoreMesh: beamCoreMesh,
    activeBeamAuraMesh: beamAuraMesh,
    activeBeaconCore,
    starGroup: starDisplay.group,
    fullStarMat: starDisplay.fullStarMat,
    starShards: starDisplay.starShards,
    starShardMats: starDisplay.starShardMats,
    shockwaveMesh,
    expPoints,
    expVelArr,
    staff3DRaysDict,
    staffHeads: createStaffHeads(mainGroup, textureLoader),
  };
}

function setupBlockStage(
  stageId: number,
  mainGroup: THREE.Group,
  textureLoader: THREE.TextureLoader,
  stageColor: THREE.Color,
): void {
  const textureUrl = stageId === 1 ? TEXTURE_PATHS.EMERALD : TEXTURE_PATHS.NETHERITE;
  const mcTexture = textureLoader.load(textureUrl);
  mcTexture.magFilter = THREE.NearestFilter;
  mcTexture.minFilter = THREE.NearestFilter;

  const blockGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const blockMat = new THREE.MeshStandardMaterial({
    map: mcTexture,
    roughness: 0.2,
    metalness: stageId === 4 ? 0.8 : 0.1,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });
  const blockMesh = new THREE.Mesh(blockGeo, blockMat);
  mainGroup.add(blockMesh);

  const wireframeGeo = new THREE.WireframeGeometry(blockGeo);
  const wireframeMat = new THREE.LineBasicMaterial({
    color: stageColor,
    transparent: true,
    opacity: 0.4,
  });
  blockMesh.add(new THREE.LineSegments(wireframeGeo, wireframeMat));

  const innerGeo = new THREE.BoxGeometry(0.875, 0.875, 0.875);
  const innerMat = new THREE.MeshStandardMaterial({
    map: mcTexture,
    color: stageColor,
    emissive: stageColor,
    emissiveIntensity: 0.7,
    roughness: 0.1,
  });
  mainGroup.add(new THREE.Mesh(innerGeo, innerMat));
}

function setupAmbientParticles(
  scene: THREE.Scene,
  stageColor: THREE.Color,
): {
  particles: THREE.Points;
  particleGeo: THREE.BufferGeometry;
  particleMat: THREE.PointsMaterial;
} {
  const particleCount = 80;
  const particlePositions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    const radius = 1.4 + secureRandom() * 1.5;
    const theta = secureRandom() * Math.PI * 2;
    const phi = Math.acos(secureRandom() * 2 - 1);

    particlePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    particlePositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    particlePositions[i * 3 + 2] = radius * Math.cos(phi);
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

  const particleMat = new THREE.PointsMaterial({
    map: createSoftGlowParticleTexture(),
    color: stageColor,
    size: 0.25,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  return { particles, particleGeo, particleMat };
}

function updateExplosionAnimation(
  beacon: BeaconStageElements,
  delta: number,
  explosionTimerRef: React.RefObject<number>,
): void {
  explosionTimerRef.current -= delta;
  const progress = (1.6 - explosionTimerRef.current) / 1.6;

  const swScale = 0.2 + progress * 6.5;
  beacon.shockwaveMesh.scale.set(swScale, swScale, swScale);
  (beacon.shockwaveMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
    0,
    1.0 - progress * 1.2,
  );

  (beacon.expPoints.material as THREE.PointsMaterial).opacity = Math.max(0, 1.0 - progress);
  const pArr = beacon.expPoints.geometry.attributes.position.array as Float32Array;
  for (let e = 0; e < EXP_SPARK_COUNT; e++) {
    const vel = beacon.expVelArr[e];
    pArr[e * 3] += vel.x * delta * 2.2;
    pArr[e * 3 + 1] += vel.y * delta * 2.2;
    pArr[e * 3 + 2] += vel.z * delta * 2.2;
  }
  beacon.expPoints.geometry.attributes.position.needsUpdate = true;
  beacon.fullStarMat.opacity = 0;

  const baseOffsets = [
    { x: -0.16, y: 0.16, dx: -1.5, dy: 1.5 },
    { x: 0.16, y: 0.16, dx: 1.5, dy: 1.5 },
    { x: -0.16, y: -0.16, dx: -1.5, dy: -1.5 },
    { x: 0.16, y: -0.16, dx: 1.5, dy: -1.5 },
  ];

  beacon.starShards.forEach((shard, s) => {
    const bo = baseOffsets[s];
    shard.position.x = bo.x + bo.dx * progress * 1.8;
    shard.position.y = bo.y + bo.dy * progress * 1.8;
    shard.position.z = progress * 0.8;
    shard.rotation.z = progress * 7.0 * (s % 2 === 0 ? 1 : -1);

    if (beacon.starShardMats[s]) {
      beacon.starShardMats[s].opacity = Math.max(0, 1.0 - progress * 1.25);
    }
  });
}

function updateExplosionOrStarRest(
  beacon: BeaconStageElements,
  delta: number,
  ctx: RenderContext,
): void {
  if (ctx.explosionTimerRef.current > 0) {
    beacon.starShards.forEach((shard) => {
      shard.visible = true;
    });
    beacon.shockwaveMesh.visible = true;
    beacon.expPoints.visible = true;
    updateExplosionAnimation(beacon, delta, ctx.explosionTimerRef);
    beacon.fullStarMat.opacity = 0;
    return;
  }

  // The full star remains visible until the actual detonation occurs!
  beacon.fullStarMat.opacity = ctx.hasExplodedRef.current ? 0 : 1.0;
  beacon.starShardMats.forEach((mat) => {
    mat.opacity = 0;
  });
  beacon.starShards.forEach((shard) => {
    shard.visible = false;
  });
  beacon.shockwaveMesh.visible = false;
  beacon.expPoints.visible = false;

  (beacon.shockwaveMesh.material as THREE.MeshBasicMaterial).opacity = 0;
  (beacon.expPoints.material as THREE.PointsMaterial).opacity = 0;
}

function resetStarTransform(starGroup: THREE.Group): void {
  starGroup.position.set(0, -0.05, 0.1);
  starGroup.scale.set(1, 1, 1);
  starGroup.rotation.set(0, 0, 0);
}

function updateStarTremble(
  starGroup: THREE.Group,
  shakeTimer: number,
  shakeDuration: number,
  elapsedTime: number,
): void {
  const progress = 1.0 - Math.max(0, shakeTimer) / shakeDuration;
  const intensity = 0.012 + progress * 0.028;
  const jx = (Math.sin(elapsedTime * 85) + Math.cos(elapsedTime * 55)) * intensity;
  const jy = (Math.cos(elapsedTime * 95) + Math.sin(elapsedTime * 65)) * intensity;
  const jz = Math.sin(elapsedTime * 110) * (intensity * 0.5);
  starGroup.position.set(jx, -0.05 + jy, 0.1 + jz);

  const pulse = 1.0 + progress * 0.22 + Math.sin(elapsedTime * 40) * 0.06;
  starGroup.scale.set(pulse, pulse, pulse);
  starGroup.rotation.z = Math.sin(elapsedTime * 60) * (0.04 + progress * 0.08);
}

function updateStarOverchargeAndExplosion(
  beacon: BeaconStageElements,
  delta: number,
  elapsedTime: number,
  isFullyLinked: boolean,
  ctx: RenderContext,
): void {
  const allRaysReached =
    isFullyLinked &&
    STAFF_RAY_NAMES.every((name) => {
      const ray = beacon.staff3DRaysDict[name];
      return ray && ray.reach >= 0.98;
    });

  if (isFullyLinked && allRaysReached && !ctx.hasExplodedRef.current) {
    if (ctx.shakeTimerRef.current > 0) {
      ctx.shakeTimerRef.current -= delta;
      updateStarTremble(beacon.starGroup, ctx.shakeTimerRef.current, SHAKE_DURATION, elapsedTime);
    } else {
      ctx.hasExplodedRef.current = true;
      ctx.explosionTimerRef.current = 1.6;
      resetStarTransform(beacon.starGroup);
    }
  }

  if (!isFullyLinked) {
    ctx.hasExplodedRef.current = false;
    ctx.shakeTimerRef.current = SHAKE_DURATION;
    resetStarTransform(beacon.starGroup);
  }
}

function prewarmBeaconShaders(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  beacon: BeaconStageElements,
): void {
  const rayEntries = Object.values(beacon.staff3DRaysDict);
  rayEntries.forEach((entry) => {
    entry.group.visible = true;
    entry.uniforms.uIntensity.value = 0.0;
  });
  beacon.starShards.forEach((shard) => {
    shard.visible = true;
  });
  beacon.shockwaveMesh.visible = true;
  beacon.expPoints.visible = true;

  renderer.compile?.(scene, camera);
  renderer.compileAsync?.(scene, camera).catch(() => {});

  rayEntries.forEach((entry) => {
    entry.group.visible = false;
  });
  beacon.starShards.forEach((shard) => {
    shard.visible = false;
  });
  beacon.shockwaveMesh.visible = false;
  beacon.expPoints.visible = false;
}

function resolveTargetPos(
  ctx: RenderContext,
  targetPos: THREE.Vector3,
  isDragging: boolean,
  rayVector: THREE.Vector3,
): void {
  targetPos.set(0, -0.05, 0.1);
  if (!isDragging || !ctx.cursorPosRef.current) return;

  const rect = ctx.container.getBoundingClientRect();
  const ndcX = (ctx.cursorPosRef.current.x / rect.width) * 2 - 1;
  const ndcY = -(ctx.cursorPosRef.current.y / rect.height) * 2 + 1;

  rayVector.set(ndcX, ndcY, 0.5);
  rayVector.unproject(ctx.camera);

  const dir = rayVector.sub(ctx.camera.position).normalize();
  const distanceToPlane = (0.1 - ctx.camera.position.z) / dir.z;
  targetPos.copy(ctx.camera.position).add(dir.multiplyScalar(distanceToPlane));
}

function updateContactFlares(rayEntry: RayEntry, elapsedTime: number): void {
  const { uniforms, beaconFlare, cardFlare, seed, reach, impactTimer } = rayEntry;
  const intensity = uniforms.uIntensity.value;
  const throb = Math.sin(elapsedTime * 17 + seed) * 0.5 + Math.sin(elapsedTime * 41 + seed) * 0.5;

  // Beacon flare (at Nether Star):
  // Invisible until the lightning bolt actually reaches the star (reach >= 0.98)
  beaconFlare.position.copy(uniforms.uStart.value);
  if (reach < 0.98) {
    beaconFlare.material.opacity = 0;
    beaconFlare.scale.setScalar(0.01);
  } else {
    // Impact burst upon striking the Nether Star, settling into ambient throb
    const impactProgress = Math.min(1.0, impactTimer / 0.55);
    const impactFlash = impactProgress * 0.75;
    beaconFlare.scale.setScalar(0.34 + throb * 0.05 + impactFlash * 0.35);
    beaconFlare.material.opacity = intensity * (0.45 + impactFlash * 0.55);
  }

  // Card flare (at card gem socket):
  // Ignites immediately upon activation, acting as the radiant emission anchor
  cardFlare.position.copy(uniforms.uEnd.value);
  cardFlare.scale.setScalar(0.34 - throb * 0.05);
  cardFlare.material.opacity = intensity * 0.8;

  for (let i = 0; i < rayEntry.ripples.length; i++) {
    const ripple = rayEntry.ripples[i];
    ripple.mesh.position.copy(ripple.atCard ? uniforms.uEnd.value : uniforms.uStart.value);
  }
}

function advanceRayProgress(rayEntry: RayEntry, delta: number): void {
  const prevReach = rayEntry.reach;
  // Progressive ray shoot animation: travels from head to star in ~0.75 seconds
  rayEntry.reach = Math.min(1.0, rayEntry.reach + delta * 1.35);
  if (prevReach < 0.98 && rayEntry.reach >= 0.98) {
    rayEntry.impactTimer = 0.6;
  }
}

function updateRayReach(
  rayEntry: RayEntry,
  isActive: boolean,
  isDragging: boolean,
  delta: number,
): void {
  // Fresh button activation: reset reach to 0 so it shoots from head to star
  if (isActive && !rayEntry.wasActive) {
    rayEntry.reach = isDragging ? 1.0 : 0.0;
    rayEntry.impactTimer = 0.0;
  }

  // Dropped onto star after dragging: trigger star impact flash!
  if (isActive && rayEntry.wasDragging && !isDragging) {
    rayEntry.reach = 1.0;
    rayEntry.impactTimer = 0.6;
  }

  rayEntry.wasActive = isActive;
  rayEntry.wasDragging = isDragging;

  if (!isActive) {
    rayEntry.reach = 0.0;
    rayEntry.impactTimer = 0.0;
  } else if (isDragging) {
    rayEntry.reach = 1.0;
  } else {
    advanceRayProgress(rayEntry, delta);
  }

  if (rayEntry.impactTimer > 0) {
    rayEntry.impactTimer = Math.max(0, rayEntry.impactTimer - delta);
  }

  rayEntry.uniforms.uReach.value = rayEntry.reach;
}

function updateSingleLightningRay(
  name: string,
  rayEntry: RayEntry,
  ctx: RenderContext,
  isFullyLinked: boolean,
  delta: number,
  elapsedTime: number,
  reusables: { rayVec: THREE.Vector3 },
): void {
  const isLinked = ctx.linkedMembersRef.current.includes(name);
  const isDragging = ctx.dragActiveMemberRef.current === name;
  const raysShouldDisappear = isFullyLinked && ctx.hasExplodedRef.current;
  const isActive = (isLinked || isDragging) && !raysShouldDisappear;
  const { uniforms } = rayEntry;

  updateRayReach(rayEntry, isActive, isDragging, delta);

  uniforms.uIntensity.value = isActive
    ? 1.0
    : THREE.MathUtils.lerp(uniforms.uIntensity.value, 0, 0.2);
  rayEntry.group.visible = uniforms.uIntensity.value > 0.01;

  // While fading out, keep the last endpoints so the arc dies where it was.
  if (isActive) {
    resolveTargetPos(ctx, uniforms.uStart.value, isDragging, reusables.rayVec);
    // The ray leaves from the side of the head that faces the star.
    uniforms.uEnd.value.copy(STAFF_HEADS[name].position).lerp(STAR_POSITION, 0.2);
  }
  if (!rayEntry.group.visible) return;

  // Wrapped so float precision in the shader noise does not degrade over long sessions.
  uniforms.uTime.value = elapsedTime % 1000;
  updateContactFlares(rayEntry, elapsedTime);
}

function updateBeaconBeamAnimation(
  beacon: BeaconStageElements,
  delta: number,
  linkedCount: number,
  isFlaring: boolean,
  dragActiveMember: string | null,
): void {
  beacon.activeBeamCoreMesh.rotation.y += delta * 1.5;
  beacon.activeBeamAuraMesh.rotation.y -= delta * 0.9;
  beacon.activeBeamTexture.offset.y -= delta * 2.5;

  let targetCoreOpacity = 0;
  let targetAuraOpacity = 0;

  if (isFlaring || dragActiveMember) {
    targetCoreOpacity = 0.85;
    targetAuraOpacity = 0.5;
  } else if (linkedCount > 0) {
    // Each member adds strength to the beam
    targetCoreOpacity = 0.15 + linkedCount * 0.2;
    targetAuraOpacity = 0.2 + linkedCount * 0.1;
  }

  const coreMat = beacon.activeBeamCoreMesh.material as THREE.MeshBasicMaterial;
  const auraMat = beacon.activeBeamAuraMesh.material as THREE.MeshBasicMaterial;
  coreMat.opacity = THREE.MathUtils.lerp(coreMat.opacity, targetCoreOpacity, 0.1);
  auraMat.opacity = THREE.MathUtils.lerp(auraMat.opacity, targetAuraOpacity, 0.1);
}

function resolveBeaconTargetColorHex(
  isFlaring: boolean,
  flaringColor: string | null,
  dragActiveMember: string | null,
  activeStaffColor: string | null,
  linkedColor: string | null,
  accentColor: string,
): string {
  if (isFlaring && flaringColor) return flaringColor;
  if (dragActiveMember && activeStaffColor) return activeStaffColor;
  return linkedColor ?? accentColor;
}

export const Minecraft3DAltarCanvas: React.FC<Readonly<Minecraft3DAltarCanvasProps>> = ({
  stageId,
  accentColor = '#89d9d1',
  activeStaffColor = null,
  linkedMembersList = EMPTY_MEMBERS,
  hoveredMember = null,
  dragActiveMember = null,
  cursorPos = null,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeStaffColorRef = useRef<string | null>(activeStaffColor);
  const linkedMembersRef = useRef<string[]>(linkedMembersList);
  const hoveredMemberRef = useRef<string | null>(hoveredMember);
  const dragActiveMemberRef = useRef<string | null>(dragActiveMember);
  const cursorPosRef = useRef<{ x: number; y: number } | null>(cursorPos);
  const prevLinkedMembersRef = useRef<string[]>([]);
  const flareTimerRef = useRef<number>(0);
  const flaringColorRef = useRef<string | null>(null);
  const hasExplodedRef = useRef<boolean>(false);
  const explosionTimerRef = useRef<number>(0);
  const shakeTimerRef = useRef<number>(SHAKE_DURATION);

  useEffect(() => {
    activeStaffColorRef.current = activeStaffColor;
    hoveredMemberRef.current = hoveredMember;
  }, [activeStaffColor, hoveredMember]);

  useEffect(() => {
    const prevList = prevLinkedMembersRef.current;
    if (linkedMembersList.length > prevList.length) {
      const prevSet = new Set(prevList);
      const newlyLinked = linkedMembersList.find((m) => !prevSet.has(m));
      if (newlyLinked && STAFF_COLOR_PALETTES[newlyLinked]) {
        flaringColorRef.current = STAFF_COLOR_PALETTES[newlyLinked].secondary;
        flareTimerRef.current = 2.5;
      }
    }
    prevLinkedMembersRef.current = linkedMembersList;
    linkedMembersRef.current = linkedMembersList;
  }, [linkedMembersList]);

  useEffect(() => {
    dragActiveMemberRef.current = dragActiveMember;
    cursorPosRef.current = cursorPos;
  }, [dragActiveMember, cursorPos]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isSubscribed = true;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );
    camera.position.set(0, 0, 5.0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    container.appendChild(renderer.domElement);

    const stageColor = new THREE.Color(accentColor);
    const pointLight1 = setupLighting(scene, stageColor);

    const mainGroup = new THREE.Group();
    scene.add(mainGroup);

    const textureLoader = new THREE.TextureLoader();
    let mixer: THREE.AnimationMixer | null = null;
    let beaconElements: BeaconStageElements | null = null;

    if (stageId === 3) {
      setupWitherStage(
        mainGroup,
        () => isSubscribed,
        (m) => {
          mixer = m;
        },
      );
      renderer.compile?.(scene, camera);
    } else if (stageId === 2) {
      const particleScale =
        pixelRatio * Math.min(1, container.clientHeight / PARTICLE_REFERENCE_HEIGHT);
      beaconElements = setupBeaconStage(
        mainGroup,
        textureLoader,
        stageColor,
        particleScale,
        renderer,
      );
      prewarmBeaconShaders(renderer, scene, camera, beaconElements);
    } else {
      setupBlockStage(stageId, mainGroup, textureLoader, stageColor);
      renderer.compile?.(scene, camera);
    }

    const { particles, particleGeo, particleMat } = setupAmbientParticles(scene, stageColor);

    const reusables = {
      rayVec: new THREE.Vector3(),
      targetColor: new THREE.Color(),
    };

    const renderCtx: RenderContext = {
      container,
      camera,
      pointLight1,
      particleMat,
      accentColor,
      activeStaffColorRef,
      linkedMembersRef,
      hoveredMemberRef,
      dragActiveMemberRef,
      cursorPosRef,
      flareTimerRef,
      flaringColorRef,
      hasExplodedRef,
      explosionTimerRef,
      shakeTimerRef,
    };

    const startTime = performance.now();
    let lastTime = startTime;

    const updateStageTwo = (delta: number, elapsedTime: number) => {
      if (!beaconElements) return;

      const currentLinkedCount = linkedMembersRef.current.length;
      const isFullyLinked = currentLinkedCount === 4;

      if (flareTimerRef.current > 0) {
        flareTimerRef.current -= delta;
      }
      const isFlaring = flareTimerRef.current > 0;

      STAFF_RAY_NAMES.forEach((memberName) => {
        const rayEntry = beaconElements?.staff3DRaysDict[memberName];
        if (rayEntry) {
          updateSingleLightningRay(
            memberName,
            rayEntry,
            renderCtx,
            isFullyLinked,
            delta,
            elapsedTime,
            reusables,
          );
        }
      });

      updateStaffHeads(beaconElements.staffHeads, renderCtx, elapsedTime);

      updateStarOverchargeAndExplosion(
        beaconElements,
        delta,
        elapsedTime,
        isFullyLinked,
        renderCtx,
      );
      updateExplosionOrStarRest(beaconElements, delta, renderCtx);
      updateBeaconBeamAnimation(
        beaconElements,
        delta,
        currentLinkedCount,
        isFlaring,
        dragActiveMemberRef.current,
      );

      beaconElements.activeBeaconCore.scale.set(1, 1, 1);
      beaconElements.activeBeaconCore.rotation.set(0, 0, 0);

      const targetHex = resolveBeaconTargetColorHex(
        isFlaring,
        flaringColorRef.current,
        dragActiveMemberRef.current,
        activeStaffColorRef.current,
        getLinkedBeamColor(linkedMembersRef.current, elapsedTime),
        accentColor,
      );
      reusables.targetColor.set(targetHex);

      (beaconElements.activeBeamAuraMesh.material as THREE.MeshBasicMaterial).color.lerp(
        reusables.targetColor,
        0.08,
      );
      pointLight1.color.lerp(reusables.targetColor, 0.08);
      particleMat.color.lerp(reusables.targetColor, 0.08);
    };

    renderer.setAnimationLoop((_time) => {
      const now = performance.now();
      const delta = (now - lastTime) / 1000;
      lastTime = now;
      const elapsedTime = (now - startTime) / 1000;

      if (mixer) {
        mixer.update(delta);
      }

      if (stageId === 2) {
        updateStageTwo(delta, elapsedTime);
      }

      mainGroup.rotation.set(0, 0, 0);
      mainGroup.position.y = stageId === 3 ? -0.55 : 0;

      particles.rotation.y = elapsedTime * 0.12;
      particles.rotation.x = Math.sin(elapsedTime * 0.05) * 0.1;

      renderer.render(scene, camera);
    });

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      isSubscribed = false;
      window.removeEventListener('resize', handleResize);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      particleGeo.dispose();
      particleMat.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [stageId, accentColor]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none size-full select-none"
      aria-hidden="true"
    />
  );
};
