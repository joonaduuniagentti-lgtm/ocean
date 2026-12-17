/**
 * Hot springs (DESIGN §7): warm water rising from a chimney on the seabed in a column that
 * carries the sisters up like a lift. Pure maths, unit tested.
 */
import { smoothstep } from './math.ts';
import type { VentDef } from './world/types.ts';

/**
 * How strongly the warm column lifts at (x, y), 0..1: full in the middle of a column, fading
 * toward its sides and its top, nothing outside.
 */
export function ventLift(vents: readonly VentDef[], groundY: (x: number) => number, x: number, y: number): number {
  let best = 0;
  for (let i = 0; i < vents.length; i++) {
    const v = vents[i] as VentDef;
    const half = v.width / 2;
    const dx = Math.abs(x - v.x);
    if (dx >= half) continue;
    const up = groundY(v.x) - y;
    if (up < -40 || up > v.height) continue;
    const across = 1 - smoothstep(half * 0.5, half, dx);
    const along = 1 - smoothstep(v.height * 0.65, v.height, up);
    const k = across * along;
    if (k > best) best = k;
  }
  return best;
}

/** Applies the lift to a swimmer's vertical speed (negative is up), never past `maxRise`. */
export function applyLift(vy: number, k: number, accel: number, maxRise: number, dt: number): number {
  if (k <= 0) return vy;
  const want = vy - accel * k * dt;
  return Math.max(want, Math.min(vy, -maxRise));
}
