/**
 * The seabed as a height line with collision (DESIGN §5, §7). The profile points are joined by a
 * smooth cubic curve and sampled into a dense array; rocks add rounded bumps on top.
 */
import { clamp } from './math.ts';

export interface RockBump {
  /** Centre x and the y of its base (on the seabed). */
  x: number;
  baseY: number;
  w: number;
  h: number;
  /**
   * Its top as a line of [dx from the centre, height above the base] points (dx ascending) instead
   * of a rounded mound: the solid shape of something drawn as one picture (a reef formation).
   */
  outline?: readonly (readonly [number, number])[];
}

export type ProfilePoint = readonly [x: number, y: number];

/** Cubic Hermite interpolation with Catmull-Rom style tangents (handles uneven spacing). */
export function profileY(profile: readonly ProfilePoint[], x: number): number {
  const n = profile.length;
  if (n === 0) return 0;
  const first = profile[0] as ProfilePoint;
  const last = profile[n - 1] as ProfilePoint;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  let i = 0;
  while (i < n - 2 && x > (profile[i + 1] as ProfilePoint)[0]) i++;
  const p1 = profile[i] as ProfilePoint;
  const p2 = profile[i + 1] as ProfilePoint;
  const p0 = profile[Math.max(0, i - 1)] as ProfilePoint;
  const p3 = profile[Math.min(n - 1, i + 2)] as ProfilePoint;
  const h = p2[0] - p1[0];
  const t = (x - p1[0]) / h;
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * h;
  const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}

/** Top of a rock bump at x, or +Infinity outside it. */
export function bumpTop(b: RockBump, x: number): number {
  const o = b.outline;
  if (o) {
    const dx = x - b.x;
    const n = o.length;
    if (n < 2 || dx <= (o[0] as readonly [number, number])[0] || dx >= (o[n - 1] as readonly [number, number])[0]) return Number.POSITIVE_INFINITY;
    let i = 1;
    while (i < n - 1 && (o[i] as readonly [number, number])[0] < dx) i++;
    const p = o[i - 1] as readonly [number, number];
    const q = o[i] as readonly [number, number];
    return b.baseY - (p[1] + ((q[1] - p[1]) * (dx - p[0])) / (q[0] - p[0] || 1));
  }
  const half = b.w / 2;
  const u = (x - b.x) / half;
  if (u <= -1 || u >= 1) return Number.POSITIVE_INFINITY;
  return b.baseY - b.h * Math.sqrt(1 - u * u);
}

export class Heightfield {
  readonly ys: Float32Array;

  constructor(
    profile: readonly ProfilePoint[],
    readonly width: number,
    readonly step: number,
    bumps: readonly RockBump[] = [],
  ) {
    const n = Math.ceil(width / step) + 1;
    this.ys = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * step;
      let y = profileY(profile, x);
      for (const b of bumps) y = Math.min(y, bumpTop(b, x));
      this.ys[i] = y;
    }
  }

  /** Ground height (y grows downward) at x. */
  groundY(x: number): number {
    const f = clamp(x / this.step, 0, this.ys.length - 1);
    const i = Math.floor(f);
    const a = this.ys[i] as number;
    const b = this.ys[Math.min(i + 1, this.ys.length - 1)] as number;
    return a + (b - a) * (f - i);
  }
}

/** Sample points across a footprint (enough to catch any slope between the 8-unit samples). */
const FOOTPRINT_SAMPLES = 20;

/**
 * Base y for something `w` wide resting on the ground at x: the deepest ground under its middle
 * 84 %, so no side of it hangs in the water on a slope (the uphill side sinks into the ground).
 */
export function restingY(hf: Heightfield, x: number, w: number, spread = 0.42): number {
  const half = w * spread;
  let y = Number.NEGATIVE_INFINITY;
  for (let i = 0; i <= FOOTPRINT_SAMPLES; i++) y = Math.max(y, hf.groundY(x - half + (2 * half * i) / FOOTPRINT_SAMPLES));
  return y;
}

/** A rock's footprint is its whole width: its flat underside sits on the deepest ground under it. */
export const ROCK_SPREAD = 0.5;

/** How much the ground falls across that footprint (deepest minus highest). */
export function footprintDrop(hf: Heightfield, x: number, w: number, spread = 0.42): number {
  const half = w * spread;
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = 0; i <= FOOTPRINT_SAMPLES; i++) {
    const y = hf.groundY(x - half + (2 * half * i) / FOOTPRINT_SAMPLES);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return hi - lo;
}

/** A collision circle on a swimmer, in body-local units (x toward the head). */
export interface BodyCircle {
  ox: number;
  oy: number;
  r: number;
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rotation of the body in radians. */
  angle: number;
  /** +1 facing right, -1 facing left. */
  facing: number;
}

export interface CollisionResult {
  hit: boolean;
  /** Where the body touched the ground. */
  x: number;
  y: number;
  /** Speed into the ground before the hit (units per second). */
  impact: number;
}

/**
 * Pushes the body out of the seabed and removes the velocity into it. `scale` is the body size.
 * Returns the result in `out`.
 */
export function collideWithGround(
  body: Body,
  circles: readonly BodyCircle[],
  scale: number,
  hf: Heightfield,
  out: CollisionResult,
): void {
  out.hit = false;
  out.impact = 0;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  let push = 0;
  for (const k of circles) {
    const lx = k.ox * scale * body.facing;
    const ly = k.oy * scale;
    const cx = body.x + c * lx - s * ly;
    const cy = body.y + s * lx + c * ly;
    const pen = cy + k.r * scale - hf.groundY(cx);
    if (pen > push) {
      push = pen;
      out.x = cx;
      out.y = cy + k.r * scale;
    }
  }
  if (push > 0) {
    out.hit = true;
    out.impact = Math.max(0, body.vy);
    body.y -= push;
    if (body.vy > 0) body.vy = 0;
  }
}
