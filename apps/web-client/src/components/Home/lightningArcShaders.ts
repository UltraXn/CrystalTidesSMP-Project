// GLSL for the staff connection arcs in Minecraft3DAltarCanvas.
// Written in GLSL ES 1.0 style (attribute/varying/gl_FragColor); three's ShaderMaterial
// rewrites it for WebGL2. `position` packs (t, side, 0) for the ribbon and
// (seed, atCard, 0) for the particles, so the CPU never rewrites vertex buffers.
// Each member gets its own ARC_STYLE define: one compiled variant per style, no
// runtime branching. t = 0 is the beacon end, t = 1 the card.

export const ARC_STYLE = { TIDE: 0, POWER: 1, GLYPH: 2, CHAOS: 3 } as const;
export type ArcStyleId = (typeof ARC_STYLE)[keyof typeof ARC_STYLE];
export const GLYPH_ATLAS_CELLS = 26;

const STYLE_DEFINES = /* glsl */ `
#define ARC_PI 3.14159265
#define STYLE_TIDE ${ARC_STYLE.TIDE}
#define STYLE_POWER ${ARC_STYLE.POWER}
#define STYLE_GLYPH ${ARC_STYLE.GLYPH}
#define STYLE_CHAOS ${ARC_STYLE.CHAOS}
`;

const NOISE_GLSL = /* glsl */ `
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float valueNoise(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), u) * 2.0 - 1.0;
}

float fbm(float x) {
  float sum = 0.0;
  float amp = 0.5;
  for (int o = 0; o < 4; o++) {
    sum += amp * valueNoise(x);
    x = x * 2.03 + 17.13;
    amp *= 0.5;
  }
  return sum;
}

// Heavy energy surges rolling from the card into the beacon.
float powerSurge(float t, float time, float seed) {
  return pow(0.5 + 0.5 * sin(t * 6.0 + time * 5.0 + seed), 6.0);
}


// A short stretch of the arc that drops out now and then and heals itself.
float chaosGap(float t, float time, float seed) {
  float window = floor(time * 2.5);
  float failing = step(0.8, hash11(window * 1.37 + seed));
  float center = 0.25 + 0.5 * hash11(window * 2.11 + seed + 7.0);
  return failing * (1.0 - smoothstep(0.025, 0.06, abs(t - center)));
}
`;

const PATH_GLSL = /* glsl */ `
uniform vec3 uStart;
uniform vec3 uEnd;
uniform float uTime;
uniform float uSeed;
uniform float uAmp;
uniform float uPhase;

// Re-striking lightning for Japa: fast multi-frequency jagged electric discharge
vec2 chaosOffset(float t) {
  float strike = uTime * 11.0;
  float k0 = mod(floor(strike), 97.0);
  float k1 = mod(k0 + 1.0, 97.0);
  float blend = smoothstep(0.0, 0.35, fract(strike));
  vec2 jag0 = vec2(fbm(t * 8.0 + k0 * 13.7 + uSeed), fbm(t * 8.0 + k0 * 7.3 + uSeed + 91.0));
  vec2 jag1 = vec2(fbm(t * 8.0 + k1 * 13.7 + uSeed), fbm(t * 8.0 + k1 * 7.3 + uSeed + 91.0));

  vec2 micro = vec2(
    valueNoise(t * 36.0 + uTime * 28.0 + uSeed),
    valueNoise(t * 36.0 - uTime * 25.0 + uSeed + 5.0)
  ) * 0.015;
  return mix(jag0, jag1, blend) * 0.08 + micro;
}

// Lateral displacement at t. Every style is exactly 0 at both anchors.
vec2 arcOffset(float t) {
  float envelope = max(sin(ARC_PI * t), 0.0);
  float naturalArc = -0.045 * envelope;

#if ARC_STYLE == STYLE_TIDE
  // Killuby: smooth rolling ocean swell
  float swell = sin(t * 4.5 + uTime * 3.5);
  float drift = fbm(t * 1.5 + uTime * 0.5 + uSeed);
  return envelope * vec2(swell * 0.04 + drift * 0.03, naturalArc) * uAmp;
#elif ARC_STYLE == STYLE_POWER
  // Neroferno: twin intertwined rays (one dark, one light) in double helix
  float turn = t * 18.0 + uTime * 7.5 + uPhase;
  return envelope * vec2(cos(turn), sin(turn)) * 0.055 * uAmp;
#elif ARC_STYLE == STYLE_GLYPH
  // Xurlito: enchanting breathing S-curve
  float breathe = 0.08 + 0.015 * sin(uTime * 1.5 + uSeed);
  return vec2(sin(t * 2.0 * ARC_PI) * breathe * envelope * uAmp, naturalArc);
#else
  // Japa: chaotic crackling electric lightning
  return (chaosOffset(t) + vec2(0.0, naturalArc)) * envelope * uAmp;
#endif
}

vec3 arcPoint(float t) {
  vec3 dir = normalize(uEnd - uStart + vec3(1e-5, 0.0, 0.0));
  vec3 ref = abs(dir.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 axisA = normalize(cross(dir, ref));
  vec3 axisB = cross(dir, axisA);
  vec2 o = arcOffset(t);
  return mix(uStart, uEnd, t) + axisA * o.x + axisB * o.y;
}
`;

export const LIGHTNING_ARC_VERTEX_SHADER = /* glsl */ `
${STYLE_DEFINES}
${NOISE_GLSL}
${PATH_GLSL}
uniform float uWidth;
uniform float uReach;

varying float vT;
varying float vSide;

float styleWidth(float t) {
  float endPinch = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.94, t);
  float taper = mix(0.75, 1.0, sin(ARC_PI * t)) * endPinch;

  // Advancing beam reach from card (1.0) to star (0.0)
  float tipLead = t - (1.0 - uReach);
  if (tipLead < 0.0) {
    return 0.0;
  }
  float reachTaper = mix(smoothstep(0.0, 0.06, tipLead), 1.0, smoothstep(0.95, 1.0, uReach));
  taper *= reachTaper;

#if ARC_STYLE == STYLE_TIDE
  taper *= 0.88 + 0.22 * max(sin(t * 5.0 + uTime * 3.5), 0.0);
#elif ARC_STYLE == STYLE_POWER
  // Neroferno: heavy power surges widening the beam
  taper *= 1.0 + 0.45 * powerSurge(t, uTime, uSeed);
#endif
  return taper;
}

void main() {
  float t = position.x;
  float side = position.y;

  float dt = 1.0 / SEGMENTS;
  vec3 p = arcPoint(t);
  vec3 tangent = arcPoint(min(t + dt, 1.0)) - arcPoint(max(t - dt, 0.0));

  // Camera-facing ribbon: widen along tangent x view direction, per vertex.
  vec4 worldPos = modelMatrix * vec4(p, 1.0);
  vec3 worldTangent = mat3(modelMatrix) * tangent;
  vec3 billboardSide = normalize(cross(worldTangent, cameraPosition - worldPos.xyz));
  worldPos.xyz += billboardSide * side * uWidth * styleWidth(t);

  vT = t;
  vSide = side;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const LIGHTNING_ARC_FRAGMENT_SHADER = /* glsl */ `
${STYLE_DEFINES}
${NOISE_GLSL}
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTime;
uniform float uSeed;
uniform float uIntensity;
uniform float uCoreGain;
uniform float uGain;
uniform float uReach;

varying float vT;
varying float vSide;

void main() {
  float d = abs(vSide);
  float coreSharpness = 85.0;
  float energy = 1.0;

#if ARC_STYLE == STYLE_TIDE
  // Caustic shimmer along the water current into the beacon star
  energy = 0.8 + 0.25 * sin(vT * 16.0 + uTime * 5.5);
#elif ARC_STYLE == STYLE_POWER
  // Heavy surges rolling into the beacon star
  energy = 0.85 + 1.4 * powerSurge(vT, uTime, uSeed);
#elif ARC_STYLE == STYLE_GLYPH
  // Sweeping enchantment highlight gliding into the beacon star
  float sweep = 1.0 - fract(uTime * 0.35);
  energy = 0.85 + 0.6 * exp(-pow((vT - sweep) * 8.0, 2.0));
#else
  // Japa: high-frequency electric crackle
  energy = 0.8 + 0.3 * sin(vT * 32.0 + uTime * 22.0 + uSeed);
#endif

  float tipLead = vT - (1.0 - uReach);
  float reachAlpha = smoothstep(0.0, 0.03, tipLead);
  if (reachAlpha < 0.001) {
    discard;
  }
  float tipGlow = exp(-abs(tipLead) * 45.0) * smoothstep(1.0, 0.95, uReach);

  float core = exp(-d * d * coreSharpness);
  float halo = exp(-d * d * 4.5) * (1.0 - smoothstep(0.65, 1.0, d));

  vec3 plasma = mix(uColorB, uColorA, vT);
  // Tinted core: pure white would hide whose ray it is
  vec3 coreColor = mix(uColorB, vec3(1.0), 0.3);
  vec3 color = plasma * halo * energy + coreColor * core * (uCoreGain * 0.45 + tipGlow * 2.0);

  // Optical additive brightness (zero opacity writes on canvas)
  float light = clamp(core * uCoreGain + halo * energy + tipGlow, 0.0, 1.0);
  float alpha = light * uIntensity * uGain * smoothstep(0.0, 0.03, vT) * smoothstep(1.0, 0.97, vT) * reachAlpha;

  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}
`;

export const LIGHTNING_SPARK_VERTEX_SHADER = /* glsl */ `
${STYLE_DEFINES}
${NOISE_GLSL}
${PATH_GLSL}
uniform float uPixelRatio;
uniform float uReach;

varying float vLife;
varying float vGlyph;
varying float vStrand;

float rand(float n) {
  return fract(sin(n) * 43758.5453);
}

void main() {
  float seed = position.x;
  float initialProgress = position.y;
  float speed;
  float progress;
  vec3 p;
  float size;
  float isLightStrand = 0.0;

  // Coordinate frame perpendicular to the beam
  vec3 dir = normalize(uEnd - uStart + vec3(1e-5, 0.0, 0.0));
  vec3 ref = abs(dir.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 axisA = normalize(cross(dir, ref));
  vec3 axisB = cross(dir, axisA);

#if ARC_STYLE == STYLE_TIDE
  // Killuby's 8x8 pixel art bubbles from AmbientBubbles.css riding the ocean conduit into the star!
  speed = 0.22 + rand(seed) * 0.18;
  progress = 1.0 - fract(uTime * speed + initialProgress + (rand(seed + 3.1) - 0.5) * 0.15);
  vec3 center = arcPoint(progress);
  float wobble = sin(progress * 14.0 + uTime * 4.5 + seed * 2.0) * 0.04;
  float angle = rand(seed + 7.7) * 2.0 * ARC_PI;
  // Wider orbit so bubbles float around the beam and on its flanks against the dark background
  float envelope = sin(ARC_PI * progress);
  float rad = 0.035 + rand(seed + 1.3) * 0.055;
  p = center + (axisA * cos(angle) + axisB * sin(angle)) * rad * (0.5 + 0.5 * envelope) + axisA * wobble;
  float sizeVariant = floor(rand(seed + 9.1) * 3.0);
  // Crisp readable pixel art size (48px, 66px, 84px)
  size = 48.0 + sizeVariant * 18.0;

#elif ARC_STYLE == STYLE_POWER
  // Neroferno: half of the sparks orbit the Dark Ray, half orbit the Light Ray, flowing into the star!
  speed = 0.38 + rand(seed) * 0.28;
  progress = 1.0 - fract(uTime * speed + initialProgress + (rand(seed + 3.1) - 0.5) * 0.15);
  isLightStrand = step(0.5, rand(seed + 4.9));
  float strandPhase = isLightStrand * ARC_PI;
  float turn = progress * 18.0 + uTime * 7.5 + strandPhase;
  float helixRad = 0.055 * sin(ARC_PI * progress);
  vec3 strandCenter = mix(uStart, uEnd, progress) + (axisA * cos(turn) + axisB * sin(turn)) * helixRad;
  float theta = rand(seed + 7.7) * 2.0 * ARC_PI;
  float driftDist = 0.015 + rand(seed + 1.3) * 0.025;
  p = strandCenter + (axisA * cos(theta) + axisB * sin(theta)) * driftDist;
  size = 54.0 * (0.5 + 0.5 * sin(ARC_PI * progress));

#elif ARC_STYLE == STYLE_GLYPH
  // Xurlito's enchanting table glyphs gliding along the breathing curve into the star!
  speed = 0.20 + rand(seed) * 0.12;
  progress = 1.0 - fract(uTime * speed + initialProgress + (rand(seed + 3.1) - 0.5) * 0.15);
  vec3 center = arcPoint(progress);
  float angle = rand(seed + 7.7) * 2.0 * ARC_PI;
  float rad = 0.035 + rand(seed + 1.3) * 0.045;
  p = center + (axisA * cos(angle) + axisB * sin(angle)) * rad;
  size = 56.0;

#else
  // Japa's critical hit particles bursting and racing along the electric bolt into the star!
  speed = 0.48 + rand(seed) * 0.35;
  progress = 1.0 - fract(uTime * speed + initialProgress + (rand(seed + 3.1) - 0.5) * 0.15);
  vec3 center = arcPoint(progress);
  float angle = rand(seed + 7.7) * 2.0 * ARC_PI;
  float rad = (0.035 + rand(seed + 1.3) * 0.065) * (0.5 + 0.5 * sin(ARC_PI * progress));
  p = center + (axisA * cos(angle) + axisB * sin(angle)) * rad;
  size = 48.0 + rand(seed + 9.1) * 32.0;
#endif

  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  float reachReveal = smoothstep(0.0, 0.05, progress - (1.0 - uReach));
  gl_PointSize = size * reachReveal * uPixelRatio / -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
  vLife = progress;
  vGlyph = floor(rand(seed + 5.5) * GLYPH_CELLS);
  vStrand = isLightStrand;
}
`;

export const LIGHTNING_SPARK_FRAGMENT_SHADER = /* glsl */ `
${STYLE_DEFINES}
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uIntensity;
uniform sampler2D uGlyphAtlas;
uniform sampler2D uCritTexture;

varying float vLife;
varying float vGlyph;
varying float vStrand;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float shape = 0.0;
  vec3 color = vec3(1.0);
  float fade = clamp(sin(ARC_PI * vLife) * 2.5, 0.0, 1.0);

#if ARC_STYLE == STYLE_TIDE
  // Exact 8x8 Pixel Art Minecraft Bubble from web-client (AmbientBubbles.css / StaffCard.tsx)
  vec2 grid = floor(gl_PointCoord * 8.0);
  float px = grid.x;
  float py = grid.y;

  bool isCorner = (px <= 1.0 && py == 0.0) || (px >= 6.0 && py == 0.0) ||
                  (px == 0.0 && py == 1.0) || (px == 7.0 && py == 1.0) ||
                  (px == 0.0 && py == 6.0) || (px == 7.0 && py == 6.0) ||
                  (px <= 1.0 && py == 7.0) || (px >= 6.0 && py == 7.0);

  if (isCorner || px < 0.0 || px > 7.0 || py < 0.0 || py > 7.0) {
    discard;
  }

  bool isOutline = (py == 0.0 && px >= 2.0 && px <= 5.0) ||
                   (py == 1.0 && (px == 1.0 || px == 6.0)) ||
                   (py >= 2.0 && py <= 5.0 && (px == 0.0 || px == 7.0)) ||
                   (py == 6.0 && (px == 1.0 || px == 6.0)) ||
                   (py == 7.0 && px >= 2.0 && px <= 5.0);

  bool isHighlight = (py == 2.0 && (px == 2.0 || px == 3.0)) ||
                     (py == 3.0 && px == 2.0);

  if (isHighlight) {
    color = vec3(1.0, 1.0, 1.0); // Pure white highlight #FFFFFF
    shape = 1.0;
  } else if (isOutline) {
    // Electric vibrant cyan outline with bright pearlescent rim
    color = vec3(0.20, 0.85, 1.0);
    shape = 0.95;
  } else {
    // Translucent glassy bubble interior - gives the bubble distinct physical presence
    color = vec3(0.45, 0.90, 1.0);
    shape = 0.35;
  }

#elif ARC_STYLE == STYLE_POWER
  shape = 1.0 - smoothstep(0.0, 0.5, d);
  shape *= shape;
  if (vStrand < 0.5) {
    // Dark Ray embers: deep negromorado obsidian embers
    vec3 darkVoid = vec3(0.04, 0.0, 0.09);   // #0a0017 pitch black-purple
    vec3 darkViolet = vec3(0.18, 0.01, 0.32); // #2e0352 deep shadow purple
    color = mix(darkVoid, darkViolet, smoothstep(0.35, 0.0, d));
  } else {
    // Light Ray embers: incandescent solar-gold core into electric magenta halo
    vec3 dragonMagenta = vec3(1.0, 0.15, 0.55); // #ff268c vivid neon magenta
    vec3 dragonGold = vec3(1.0, 0.95, 0.40);    // #fff266 incandescent solar gold
    color = mix(dragonMagenta, dragonGold, smoothstep(0.26, 0.0, d));
  }

#elif ARC_STYLE == STYLE_GLYPH
  // Xurlito / Churly: Authentic Minecraft Standard Galactic Alphabet (Mesa de Encantamientos)
  // 26 authentic pixel art SGA runes from sga_atlas.png (sga_a to sga_z)
  vec2 uv = vec2((gl_PointCoord.x + vGlyph) / GLYPH_CELLS, 1.0 - gl_PointCoord.y);
  vec4 sgaTex = texture2D(uGlyphAtlas, uv);
  shape = sgaTex.a;
  vec3 runeGold = vec3(1.0, 0.85, 0.28);  // #ffd947 magical enchanted gold
  vec3 runeWhite = vec3(1.0, 0.98, 0.85); // incandescent glint
  color = mix(runeGold, runeWhite, 0.4);

#else
  // Japa: Authentic Minecraft Critical Hit Particle (critical_hit.png)
  vec4 critTex = texture2D(uCritTexture, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y));
  shape = critTex.a;
  float val = critTex.r;
  vec3 critAmber = vec3(1.0, 0.65, 0.10);  // #ffa61a authentic Minecraft crit amber-gold
  vec3 critCore = vec3(1.0, 0.98, 0.85);   // incandescent spark center
  color = mix(critAmber, critCore, smoothstep(0.75, 1.0, val));
#endif

  float alpha = clamp(shape * uIntensity * fade, 0.0, 1.0);
  gl_FragColor = vec4(color * 1.35, alpha);
  #include <colorspace_fragment>
}
`;
