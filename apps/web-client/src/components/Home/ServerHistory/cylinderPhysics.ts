export const TO_RAD = Math.PI / 180;
export const SPRING = 118;
export const SETTLE_SPEED = 9;
export const DRAG_THRESHOLD = 12;

export type Vec3 = [number, number, number];

export interface CylinderDimensions {
  cardW: number;
  cardH: number;
  gap: number;
  radius: number;
  step: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function wrap(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

export function rotateX(p: Vec3, degrees: number): Vec3 {
  const r = degrees * TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}

export function rotateY(p: Vec3, degrees: number): Vec3 {
  const r = degrees * TO_RAD;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}

export function calculateCylinderDimensions(isMobile: boolean, count: number): CylinderDimensions {
  const cardW = isMobile ? 320 : 540;
  const cardH = isMobile ? 520 : 680;
  const gap = isMobile ? 20 : 36;
  const n = Math.max(count, 3);
  const pitch = cardW + gap;
  const chord = pitch / (2 * Math.sin(Math.PI / n));
  const arc = (n * pitch) / (2 * Math.PI);
  const radius = Math.max(chord + (arc - chord) * 0.15, cardW * 0.9);
  const step = 360 / count;

  return { cardW, cardH, gap, radius, step };
}

export function getNearestAngle(angle: number, step: number): number {
  return Math.round(angle / step) * step;
}

export function getClosestAngleForStage(
  currentAngle: number,
  targetStageId: number,
  count: number,
  step: number,
  totalStages: number,
): number {
  const matchingIndices: number[] = [];
  for (let i = 0; i < count; i++) {
    if ((i % totalStages) + 1 === targetStageId) {
      matchingIndices.push(i);
    }
  }

  let bestTarget = 0;
  let minDiff = Infinity;

  for (const idx of matchingIndices) {
    let candidate = -idx * step;
    candidate += 360 * Math.round((currentAngle - candidate) / 360);
    const diff = Math.abs(currentAngle - candidate);
    if (diff < minDiff) {
      minDiff = diff;
      bestTarget = candidate;
    }
  }

  return bestTarget;
}
