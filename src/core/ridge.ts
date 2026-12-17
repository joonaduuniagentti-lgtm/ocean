/**
 * A solid rock ridge with a winding tunnel through it (world.ridges). Seen column by column the
 * rock reaches from its surface down to the seabed, except for the tunnel's gap. Used both to
 * draw it and to keep the sisters (and the fox) out of the rock. Pure maths, unit tested.
 */
import type { RidgeDef } from './world/types.ts';

function interp(pts: readonly (readonly [number, number])[], x: number): number {
  const n = pts.length;
  const first = pts[0] as readonly [number, number];
  const last = pts[n - 1] as readonly [number, number];
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((pts[mid] as readonly [number, number])[0] <= x) lo = mid;
    else hi = mid;
  }
  const a = pts[lo] as readonly [number, number];
  const b = pts[hi] as readonly [number, number];
  const t = (x - a[0]) / (b[0] - a[0] || 1);
  return a[1] + (b[1] - a[1]) * t;
}

export interface Push {
  /** How far to move the circle out of the rock (0, 0 when it is free). */
  dx: number;
  dy: number;
}

export class Ridge {
  readonly x0: number;
  readonly x1: number;
  readonly tx0: number;
  readonly tx1: number;

  constructor(readonly def: RidgeDef) {
    this.x0 = (def.top[0] as readonly [number, number])[0];
    this.x1 = (def.top[def.top.length - 1] as readonly [number, number])[0];
    this.tx0 = (def.tunnel.points[0] as readonly [number, number])[0];
    this.tx1 = (def.tunnel.points[def.tunnel.points.length - 1] as readonly [number, number])[0];
  }

  /** The rock's surface at x (outside the ridge: +Infinity, no rock). */
  topAt(x: number): number {
    if (x < this.x0 || x > this.x1) return Infinity;
    return interp(this.def.top, x);
  }

  /** Whether the tunnel passes x. */
  hasTunnel(x: number): boolean {
    return x >= this.tx0 && x <= this.tx1;
  }

  /** The tunnel's middle line at x. */
  tunnelAt(x: number): number {
    return interp(this.def.tunnel.points, x);
  }

  /** Half the tunnel's height at x, measured straight up and down (wider where it slopes). */
  tunnelHalf(x: number): number {
    const s = (this.tunnelAt(x + 20) - this.tunnelAt(x - 20)) / 40;
    return this.def.tunnel.radius * Math.sqrt(1 + s * s);
  }

  /** Whether a point is in the rock (not in the water above it, not in the tunnel). */
  solid(x: number, y: number): boolean {
    const top = this.topAt(x);
    if (y <= top) return false;
    if (this.hasTunnel(x)) {
      const c = this.tunnelAt(x);
      const h = this.tunnelHalf(x);
      if (y > c - h && y < c + h) return false;
    }
    return true;
  }

  /**
   * How to move a circle (centre x, y, radius r) out of the rock: along the surface's normal if
   * it is above or nearest the surface, up or down into the tunnel if it is in or nearest the
   * tunnel. Writes (0, 0) when the circle is free.
   */
  push(x: number, y: number, r: number, out: Push): Push {
    out.dx = 0;
    out.dy = 0;
    if (x < this.x0 - r || x > this.x1 + r) return out;
    const top = this.topAt(Math.min(this.x1, Math.max(this.x0, x)));
    const tunnel = this.hasTunnel(x);
    const c = tunnel ? this.tunnelAt(x) : 0;
    const h = tunnel ? this.tunnelHalf(x) : 0;
    // In the tunnel's gap (its centre between the walls): keep it between the walls where they are rock.
    if (tunnel && y > c - h && y < c + h && y > top) {
      if (y - r < c - h && c - h > top) out.dy = c - h + r - y;
      else if (y + r > c + h) out.dy = c + h - r - y;
      return out;
    }
    // The surface: its outward normal from the local slope.
    const s = (this.topAt(Math.min(this.x1, x + 12)) - this.topAt(Math.max(this.x0, x - 12))) / 24;
    const len = Math.sqrt(1 + s * s);
    const nx = s / len;
    const ny = -1 / len;
    // Penetration of the circle past the surface along the normal.
    const pen = (y - top) / len + r;
    if (y <= top) {
      // At a tunnel mouth the face has a hole: a circle lined up with the tunnel swims in.
      if (tunnel && Math.abs(y - c) < h - r * 0.3) return out;
      if (pen > 0 && x >= this.x0 && x <= this.x1) {
        out.dx = nx * pen;
        out.dy = ny * pen;
      }
      return out;
    }
    // Inside the rock: out to whichever is nearer, the surface or the tunnel.
    out.dx = nx * pen;
    out.dy = ny * pen;
    if (tunnel) {
      const up = y - (c + h) + r;
      const down = c - h - y + r;
      if (y >= c + h && up < pen) {
        out.dx = 0;
        out.dy = -up;
      } else if (y <= c - h && down < pen) {
        out.dx = 0;
        out.dy = down;
      }
    }
    return out;
  }
}
