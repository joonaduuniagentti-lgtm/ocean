/**
 * One run through a burrow: the player steers the fox from the mouth to the far end, picking up
 * the pearls that lie along the way, and takes what waits there. Pure state.
 */
import type { CavePoint } from './cave.ts';

export interface BurrowPearl {
  x: number;
  y: number;
  taken: boolean;
}

/** Points every `every` units along a line, from `skip` units after its start to `skip` before its end. */
export function alongLine(points: readonly CavePoint[], every: number, skipStart: number, skipEnd: number): { x: number; y: number }[] {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot((points[i] as CavePoint)[0] - (points[i - 1] as CavePoint)[0], (points[i] as CavePoint)[1] - (points[i - 1] as CavePoint)[1]);
  const out: { x: number; y: number }[] = [];
  for (let d = skipStart; d <= total - skipEnd; d += every) {
    let left = d;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1] as CavePoint;
      const b = points[i] as CavePoint;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= l || i === points.length - 1) {
        const t = l > 0 ? Math.min(1, left / l) : 0;
        out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t });
        break;
      }
      left -= l;
    }
  }
  return out;
}

export type BurrowEvent = 'none' | 'found' | 'home';

export class BurrowRun {
  readonly pearls: BurrowPearl[] = [];
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  /** The find is taken; a moment later the fox is back with the sisters. */
  got = false;
  /** Pearls picked up on this run. */
  picked = 0;
  private t = 0;
  /** It has left the mouth (coming back to it then goes out again). */
  private away = false;

  constructor(points: readonly CavePoint[], pockets: readonly { points: readonly CavePoint[] }[], every: number) {
    const a = points[0] as CavePoint;
    const b = points[points.length - 1] as CavePoint;
    this.startX = a[0];
    this.startY = a[1];
    this.endX = b[0];
    this.endY = b[1];
    for (const p of alongLine(points, every, 260, 200)) this.pearls.push({ ...p, taken: false });
    for (const k of pockets) for (const p of alongLine(k.points, every * 0.6, 110, 0)) this.pearls.push({ ...p, taken: false });
  }

  start(): void {
    this.got = false;
    this.picked = 0;
    this.t = 0;
    this.away = false;
    for (const p of this.pearls) p.taken = false;
  }

  /** One frame with the fox at (x, y); `onPearl` for each pearl it touches. */
  update(dt: number, x: number, y: number, reach: number, onPearl: (x: number, y: number, n: number) => void): BurrowEvent {
    for (const p of this.pearls) {
      if (p.taken || Math.hypot(p.x - x, p.y - y) > reach) continue;
      p.taken = true;
      onPearl(p.x, p.y, this.picked++);
    }
    if (this.got) {
      const before = this.t;
      this.t += dt;
      return before < 1.5 && this.t >= 1.5 ? 'home' : 'none';
    }
    if (Math.hypot(this.endX - x, this.endY - y) < reach + 34) {
      this.got = true;
      return 'found';
    }
    const d = Math.hypot(this.startX - x, this.startY - y);
    if (d > 260) this.away = true;
    // Back out of the mouth it went in by.
    return this.away && d < 60 ? 'home' : 'none';
  }
}
