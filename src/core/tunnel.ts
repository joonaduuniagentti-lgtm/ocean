/**
 * Underground tunnels (world.tunnels): a winding passage carved through the ground, from a mouth
 * in one slope to a mouth in another. Seen column by column, the passage is a band of water
 * between its ceiling and its floor; where the ground surface lies above the band the ceiling is
 * rock, and everything outside the band (down to the ground surface above it) is rock.
 *
 * Used to keep the sisters, the fox and the creatures in the water, to place creatures in it and
 * to draw it. Pure maths, unit tested.
 */
import type { Body, BodyCircle, CollisionResult } from './seabed.ts';
import type { TunnelDef } from './world/types.ts';

/** How far outside the band something still belongs to the tunnel (pushed back into it). */
export const TUNNEL_REACH = 250;

export interface TunnelBounds {
  /** The passage's walls at x: the ceiling (-Infinity where it is open above: the mouths) and the floor. */
  top: number;
  bottom: number;
}

export class Tunnel {
  readonly x0: number;
  readonly x1: number;
  private readonly xs: Float64Array;
  private readonly ys: Float64Array;
  private readonly rs: Float64Array;

  constructor(readonly def: TunnelDef) {
    const n = def.points.length;
    this.xs = new Float64Array(n);
    this.ys = new Float64Array(n);
    this.rs = new Float64Array(n);
    def.points.forEach((p, i) => {
      this.xs[i] = p[0];
      this.ys[i] = p[1];
      this.rs[i] = p[2];
    });
    this.x0 = this.xs[0] as number;
    this.x1 = this.xs[n - 1] as number;
  }

  /** Whether the tunnel's line passes x. */
  has(x: number): boolean {
    return x >= this.x0 && x <= this.x1;
  }

  private seg(x: number): number {
    const xs = this.xs;
    let lo = 0;
    let hi = xs.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((xs[mid] as number) <= x) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  private interp(arr: Float64Array, x: number): number {
    if (x <= this.x0) return arr[0] as number;
    if (x >= this.x1) return arr[arr.length - 1] as number;
    const i = this.seg(x);
    const xa = this.xs[i] as number;
    const xb = this.xs[i + 1] as number;
    const t = (x - xa) / (xb - xa || 1);
    return (arr[i] as number) + ((arr[i + 1] as number) - (arr[i] as number)) * t;
  }

  /** The passage's middle line at x. */
  centreAt(x: number): number {
    return this.interp(this.ys, x);
  }

  /** The passage's radius (half its height across it) at x. */
  radiusAt(x: number): number {
    return this.interp(this.rs, x);
  }

  /** Half the passage's height measured straight up and down (more where it slopes). */
  halfAt(x: number): number {
    const s = (this.centreAt(x + 20) - this.centreAt(x - 20)) / 40;
    return this.radiusAt(x) * Math.sqrt(1 + s * s);
  }

  /**
   * Whether (x, y) belongs to the tunnel, given the ground surface `g` at x: inside the passage, or
   * in the rock right round it (then it is to be pushed back in). Writes the passage's walls:
   * the ceiling (-Infinity where the passage is open above, at a mouth) and the floor (the ground
   * where that is deeper, out in front of a mouth).
   */
  bounds(x: number, y: number, g: number, out: TunnelBounds): boolean {
    if (x < this.x0 || x > this.x1) return false;
    const c = this.centreAt(x);
    const h = this.halfAt(x);
    const a = c - h;
    const b = c + h;
    if (y < a) {
      // Above the passage: in the rock right over it (under the ground surface), or out in the water.
      if (!(g < a && y > g && a - y < TUNNEL_REACH)) {
        if (g >= a && a - y < TUNNEL_REACH && y > g - TUNNEL_REACH) {
          // Over a mouth: the passage is open above; its floor is the deeper of it and the ground.
          out.top = -Infinity;
          out.bottom = Math.max(b, g);
          return true;
        }
        return false;
      }
    } else if (y > b) {
      // Below the passage: in the rock under its floor, or out in the water under a mouth.
      if (g > y || y - b > TUNNEL_REACH) return false;
    }
    out.top = a > g ? a : -Infinity;
    out.bottom = Math.max(b, g);
    return true;
  }
}

/** The tunnel whose line passes x (with a margin), or null. */
export function tunnelNear(tunnels: readonly Tunnel[], x: number, margin = 0): Tunnel | null {
  for (const t of tunnels) if (x >= t.x0 - margin && x <= t.x1 + margin) return t;
  return null;
}

/**
 * How far to move a circle (centre x, y, radius r) up or down to keep it in the water: inside the
 * tunnel's walls where it belongs to the tunnel, above the ground anywhere else. `g` is the ground
 * surface at x. Returns the vertical push (0 when free).
 */
export function pushOut(tunnels: readonly Tunnel[], x: number, y: number, r: number, g: number, b: TunnelBounds): number {
  const t = tunnelNear(tunnels, x);
  if (t && t.bounds(x, y, g, b)) {
    if (b.bottom - b.top < 2 * r) return (b.top + b.bottom) / 2 - y;
    if (y + r > b.bottom) return b.bottom - r - y;
    if (y - r < b.top) return b.top + r - y;
    return 0;
  }
  return y + r > g ? g - r - y : 0;
}

/** The floor under (x, y): the tunnel's floor where it belongs to a tunnel, the ground elsewhere. */
export function floorAt(tunnels: readonly Tunnel[], x: number, y: number, g: number, b: TunnelBounds): number {
  const t = tunnelNear(tunnels, x);
  return t && t.bounds(x, y, g, b) ? b.bottom : g;
}

/** The ceiling over (x, y): the tunnel's rock ceiling where there is one, else `surface`. */
export function ceilingAt(tunnels: readonly Tunnel[], x: number, y: number, g: number, surface: number, b: TunnelBounds): number {
  const t = tunnelNear(tunnels, x);
  return t && t.bounds(x, y, g, b) && Number.isFinite(b.top) ? b.top : surface;
}

/**
 * Keeps a body of circles (a sister) in the water near a tunnel: inside the passage's walls where
 * it is in the tunnel, above the ground elsewhere. Like `collideWithGround`, it moves the body up
 * or down (by its deepest overlap, twice to settle) and removes the speed into the rock.
 */
export function collideWithTunnels(
  body: Body,
  circles: readonly BodyCircle[],
  scale: number,
  groundY: (x: number) => number,
  tunnels: readonly Tunnel[],
  b: TunnelBounds,
  out: CollisionResult,
): void {
  out.hit = false;
  out.impact = 0;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  for (let pass = 0; pass < 2; pass++) {
    let best = 0;
    for (const k of circles) {
      const lx = k.ox * scale * body.facing;
      const ly = k.oy * scale;
      const cx = body.x + c * lx - s * ly;
      const cy = body.y + s * lx + c * ly;
      const r = k.r * scale;
      const p = pushOut(tunnels, cx, cy, r, groundY(cx), b);
      if (Math.abs(p) > Math.abs(best)) {
        best = p;
        out.x = cx;
        out.y = cy + (p < 0 ? r : -r);
      }
    }
    if (best === 0) return;
    if (best < 0) {
      // Pushed up off a floor.
      out.hit = true;
      out.impact = Math.max(out.impact, body.vy);
      if (body.vy > 0) body.vy = 0;
    } else if (body.vy < 0) body.vy = 0;
    body.y += best;
  }
}
