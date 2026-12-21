/**
 * Light and colour with depth (DESIGN §7, §10): every zone has a water colour ramp, an object
 * tint ramp and a light-ray strength; positions between zones blend smoothly.
 */
import { mixRgb, sampleRamp, type RampStop } from './color.ts';
import { smoothstep } from './math.ts';

export interface ZoneRect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface ZoneLook {
  rect: ZoneRect;
  /** Distance over which the zone fades out beyond its rectangle. */
  feather: number;
  /** Relative weight where zones overlap. */
  priority: number;
  /** Water colour by world y (stops at y units). */
  water: readonly RampStop[];
  /** Multiply tint for objects by world y. */
  tint: readonly RampStop[];
  /** Light-ray strength 0..1 near the surface. */
  rays: number;
}

/** Distance from a point to a rectangle (0 inside). */
export function rectDistance(r: ZoneRect, x: number, y: number): number {
  const dx = x < r.x0 ? r.x0 - x : x > r.x1 ? x - r.x1 : 0;
  const dy = y < r.y0 ? r.y0 - y : y > r.y1 ? y - r.y1 : 0;
  return Math.sqrt(dx * dx + dy * dy);
}

export class Atmosphere {
  private readonly w: Float32Array;
  /** A part of the plane with its own look (the caves): the tint of things right of `x0`. */
  region: { x0: number; tint: number } | null = null;

  constructor(readonly zones: readonly ZoneLook[]) {
    if (zones.length === 0) throw new Error('Atmosphere needs at least one zone');
    this.w = new Float32Array(zones.length);
  }

  /** Normalised zone weights at (x, y), written to an internal buffer and returned. */
  weights(x: number, y: number): Float32Array {
    let sum = 0;
    let nearest = 0;
    let nearestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i] as ZoneLook;
      const d = rectDistance(z.rect, x, y);
      if (d < nearestD) {
        nearestD = d;
        nearest = i;
      }
      const w = (1 - smoothstep(0, z.feather, d)) * z.priority;
      this.w[i] = w;
      sum += w;
    }
    if (sum <= 1e-6) {
      this.w.fill(0);
      this.w[nearest] = 1;
      return this.w;
    }
    for (let i = 0; i < this.w.length; i++) this.w[i] = (this.w[i] as number) / sum;
    return this.w;
  }

  private blend(x: number, y: number, pick: (z: ZoneLook) => readonly RampStop[]): number {
    const w = this.weights(x, y);
    let color = 0;
    let acc = 0;
    for (let i = 0; i < this.zones.length; i++) {
      const wi = w[i] as number;
      if (wi <= 0) continue;
      const c = sampleRamp(pick(this.zones[i] as ZoneLook), y);
      acc += wi;
      color = acc === wi ? c : mixRgb(color, c, wi / acc);
    }
    return color;
  }

  waterColor(x: number, y: number): number {
    return this.blend(x, y, pickWater);
  }

  /** Multiply tint for an object at (x, y). */
  tint(x: number, y: number): number {
    if (this.region && x >= this.region.x0) return this.region.tint;
    return this.blend(x, y, pickTint);
  }

  /** Light-ray strength at x (0..1), before the fade with depth. */
  rays(x: number, y: number): number {
    const w = this.weights(x, y);
    let r = 0;
    for (let i = 0; i < this.zones.length; i++) r += (w[i] as number) * (this.zones[i] as ZoneLook).rays;
    return r;
  }
}

function pickWater(z: ZoneLook): readonly RampStop[] {
  return z.water;
}

function pickTint(z: ZoneLook): readonly RampStop[] {
  return z.tint;
}

/** Daylight 1 down to `fullTo`, fading to 0 at `darkAt` (world y units). */
export function daylight(y: number, fullTo: number, darkAt: number): number {
  return 1 - smoothstep(fullTo, darkAt, y);
}
