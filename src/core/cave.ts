/**
 * A system of caves (world.cave): big rooms and passages carved out of rock, anywhere in the
 * plane, so passages may branch, cross over each other's height and run up and down (a tunnel has
 * one floor and one ceiling per x; a cave does not).
 *
 * The rooms (ellipses, flattened to a floor and a roof), the passages (lines with a radius) and
 * the solid rocks standing in them are merged into one smooth signed distance: how far a point is
 * from the nearest rock wall, positive in the water and negative inside the rock. It is computed
 * once on a grid; collision, floors, ceilings and the drawing all read that grid, so what is solid
 * is exactly what is drawn. Pure: no rendering.
 */
import { clamp, clamp01, smoothstep } from './math.ts';
import { hash01 } from './rng.ts';
import type { Body, BodyCircle, CollisionResult } from './seabed.ts';

/** A point on a line and the radius there. */
export type CavePoint = readonly [x: number, y: number, r: number];

export interface CaveRoomShape {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Flat floor and roof at these heights (rounded into the walls); without them the room is round. */
  floor?: number;
  roof?: number;
}

export interface CaveShapeDef {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  rooms: readonly CaveRoomShape[];
  passages: readonly { points: readonly CavePoint[] }[];
  /** The fox's own small tunnels, apart from the rest. */
  burrows?: readonly { points: readonly CavePoint[]; pockets?: readonly { points: readonly CavePoint[] }[] }[];
  /** Rock standing in the rooms: mounds, stumps, hanging rocks. */
  solids: readonly { points: readonly CavePoint[] }[];
  /** How uneven the walls are, in units. */
  rough: number;
}

/** A closed door: an extra solid box. */
export interface CaveBlock {
  x: number;
  y: number;
  hw: number;
  hh: number;
  on: boolean;
}

/** Grid spacing in units. */
export const CAVE_CELL = 24;
/** How softly rooms and passages melt into each other, and rocks into floors. */
const MELT = 150;
const SOLID_MELT = 90;
/** Far inside the rock (outside every room and passage). */
const DEEP = -1200;

/** The smaller of the two, rounded where they meet. */
function smin(a: number, b: number, k: number): number {
  const h = clamp01(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
}

/** Smooth noise -1..1 with bumps about `size` units across. */
export function caveNoise(x: number, y: number, size: number, seed: number): number {
  const gx = x / size;
  const gy = y / size;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const h = (i: number, j: number): number => hash01(i * 7919 + j * 104729, seed);
  const a = h(ix, iy);
  const b = h(ix + 1, iy);
  const c = h(ix, iy + 1);
  const d = h(ix + 1, iy + 1);
  return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) * 2 - 1;
}

/** Distance into an ellipse with a flat floor and roof (positive inside). */
function roomDistance(r: CaveRoomShape, x: number, y: number): number {
  const px = (x - r.x) / r.rx;
  const py = (y - r.y) / r.ry;
  const k0 = Math.sqrt(px * px + py * py);
  const k1 = Math.sqrt((px * px) / (r.rx * r.rx) + (py * py) / (r.ry * r.ry));
  let d = k1 < 1e-9 ? Math.min(r.rx, r.ry) : (-k0 * (k0 - 1)) / k1;
  if (r.floor !== undefined) d = smin(d, r.floor - y, MELT);
  if (r.roof !== undefined) d = smin(d, y - r.roof, MELT);
  return d;
}

/** Distance into a chain of round segments (positive inside). */
function chainDistance(points: readonly CavePoint[], x: number, y: number): number {
  let best = -1e9;
  for (let i = 0; i < Math.max(1, points.length - 1); i++) {
    const a = points[i] as CavePoint;
    const b = points[Math.min(points.length - 1, i + 1)] as CavePoint;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / l2) : 0;
    const s = t * t * (3 - 2 * t);
    const r = a[2] + (b[2] - a[2]) * s;
    const d = r - Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
    if (d > best) best = d;
  }
  return best;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function chainBox(points: readonly CavePoint[], margin: number): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y, r] of points) {
    b.x0 = Math.min(b.x0, x - r - margin);
    b.x1 = Math.max(b.x1, x + r + margin);
    b.y0 = Math.min(b.y0, y - r - margin);
    b.y1 = Math.max(b.y1, y + r + margin);
  }
  return b;
}

export class CaveShape {
  readonly cols: number;
  readonly rows: number;
  /** Signed distance at the grid points, row by row. */
  readonly grid: Float32Array;
  readonly blocks: CaveBlock[] = [];

  constructor(readonly def: CaveShapeDef) {
    this.cols = Math.ceil((def.x1 - def.x0) / CAVE_CELL) + 1;
    this.rows = Math.ceil((def.y1 - def.y0) / CAVE_CELL) + 1;
    const n = this.cols * this.rows;
    const grid = new Float32Array(n).fill(DEEP);
    this.grid = grid;
    // Carve each room and passage where it can matter, melting them together.
    const carve = (box: Box, dist: (x: number, y: number) => number): void => {
      this.each(box, (i, x, y) => {
        const d = dist(x, y);
        const g = grid[i] as number;
        grid[i] = g <= DEEP ? d : -smin(-g, -d, MELT);
      });
    };
    for (const r of def.rooms) {
      const m = 700;
      carve({ x0: r.x - r.rx - m, x1: r.x + r.rx + m, y0: r.y - r.ry - m, y1: r.y + r.ry + m }, (x, y) => roomDistance(r, x, y));
    }
    const lines = [...def.passages, ...(def.burrows ?? []).flatMap((b) => [b, ...(b.pockets ?? [])])];
    for (const p of lines) carve(chainBox(p.points, 700), (x, y) => chainDistance(p.points, x, y));
    // Uneven walls (only near them, so big rooms stay open).
    const rough = def.rough;
    if (rough > 0) {
      for (let j = 0, i = 0; j < this.rows; j++) {
        const y = def.y0 + j * CAVE_CELL;
        for (let c = 0; c < this.cols; c++, i++) {
          const g = grid[i] as number;
          if (g < -500 || g > 400) continue;
          const x = def.x0 + c * CAVE_CELL;
          grid[i] = g + rough * (0.72 * caveNoise(x, y, 330, 11) + 0.28 * caveNoise(x, y, 118, 12));
        }
      }
    }
    // Rocks standing in the water.
    for (const s of def.solids) {
      this.each(chainBox(s.points, 420), (i, x, y) => {
        const d = -chainDistance(s.points, x, y) + rough * 0.35 * caveNoise(x, y, 120, 13);
        grid[i] = smin(grid[i] as number, d, SOLID_MELT);
      });
    }
  }

  private each(box: Box, fn: (i: number, x: number, y: number) => void): void {
    const d = this.def;
    const c0 = Math.max(0, Math.floor((box.x0 - d.x0) / CAVE_CELL));
    const c1 = Math.min(this.cols - 1, Math.ceil((box.x1 - d.x0) / CAVE_CELL));
    const r0 = Math.max(0, Math.floor((box.y0 - d.y0) / CAVE_CELL));
    const r1 = Math.min(this.rows - 1, Math.ceil((box.y1 - d.y0) / CAVE_CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) fn(r * this.cols + c, d.x0 + c * CAVE_CELL, d.y0 + r * CAVE_CELL);
    }
  }

  /** Whether a point belongs to the caves' part of the plane. */
  contains(x: number, y: number): boolean {
    const d = this.def;
    return x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1;
  }

  /** Distance from the rock walls alone (closed doors left out). */
  rockAt(x: number, y: number): number {
    const d = this.def;
    const gx = clamp((x - d.x0) / CAVE_CELL, 0, this.cols - 1.001);
    const gy = clamp((y - d.y0) / CAVE_CELL, 0, this.rows - 1.001);
    const c = Math.floor(gx);
    const r = Math.floor(gy);
    const fx = gx - c;
    const fy = gy - r;
    const g = this.grid;
    const i = r * this.cols + c;
    const a = g[i] as number;
    const b = g[i + 1] as number;
    const e = g[i + this.cols] as number;
    const f = g[i + this.cols + 1] as number;
    return (a + (b - a) * fx) * (1 - fy) + (e + (f - e) * fx) * fy;
  }

  /** Distance from everything solid: positive in the water, negative in rock or in a closed door. */
  distance(x: number, y: number): number {
    let d = this.rockAt(x, y);
    for (let i = 0; i < this.blocks.length; i++) {
      const k = this.blocks[i] as CaveBlock;
      if (!k.on) continue;
      const qx = Math.abs(x - k.x) - k.hw;
      const qy = Math.abs(y - k.y) - k.hh;
      const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
      if (out < d) d = out;
    }
    return d;
  }

  /** The way out of the rock at a point (a unit vector toward open water). */
  normal(x: number, y: number, out: { x: number; y: number }): void {
    const e = CAVE_CELL * 0.6;
    const nx = this.distance(x + e, y) - this.distance(x - e, y);
    const ny = this.distance(x, y + e) - this.distance(x, y - e);
    const l = Math.hypot(nx, ny);
    if (l < 1e-6) {
      out.x = 0;
      out.y = -1;
      return;
    }
    out.x = nx / l;
    out.y = ny / l;
  }

  private march(x: number, y: number, dir: 1 | -1): number {
    let p = y;
    for (let i = 0; i < 60; i++) {
      const d = this.distance(x, p);
      if (d <= 1) return p;
      p += dir * Math.max(4, d * 0.85);
      if (p < this.def.y0 || p > this.def.y1) break;
    }
    return p;
  }

  /** The rock floor under a point in the water, and the roof over it. */
  floorAt(x: number, y: number): number {
    return this.march(x, y, 1);
  }

  ceilingAt(x: number, y: number): number {
    return this.march(x, y, -1);
  }

  private readonly n = { x: 0, y: 0 };

  /** How far to move a round body of radius r to keep it off the rock (0, 0 when it is free). */
  pushOut(x: number, y: number, r: number, out: { x: number; y: number }): boolean {
    const d = this.distance(x, y) - r;
    if (d >= 0) {
      out.x = 0;
      out.y = 0;
      return false;
    }
    this.normal(x, y, this.n);
    out.x = -this.n.x * d;
    out.y = -this.n.y * d;
    return true;
  }

  private readonly push = { x: 0, y: 0 };

  /** Keeps one round body (the fox) out of the rock: off the wall, and only the speed into it goes. */
  collideRound(m: { x: number; y: number; vx: number; vy: number }, r: number): void {
    const p = this.push;
    for (let pass = 0; pass < 3; pass++) {
      if (!this.pushOut(m.x, m.y, r, p)) return;
      const d = Math.hypot(p.x, p.y);
      if (d < 0.01) return;
      m.x += p.x;
      m.y += p.y;
      const into = (m.vx * p.x + m.vy * p.y) / d;
      if (into < 0) {
        m.vx -= (p.x / d) * into;
        m.vy -= (p.y / d) * into;
      }
    }
  }

  /**
   * Keeps a body of circles (a sister) out of the rock. Each pass moves the whole body along the
   * wall's normal by its deepest overlap; the speed into the wall goes and the speed along it
   * stays, so she slides along a wall instead of sticking to it.
   */
  collide(body: Body, circles: readonly BodyCircle[], scale: number, out: CollisionResult): void {
    out.hit = false;
    out.impact = 0;
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    const p = this.push;
    for (let pass = 0; pass < 4; pass++) {
      let best = 0;
      let px = 0;
      let py = 0;
      for (const k of circles) {
        const lx = k.ox * scale * body.facing;
        const ly = k.oy * scale;
        const cx = body.x + c * lx - s * ly;
        const cy = body.y + s * lx + c * ly;
        const r = k.r * scale;
        if (!this.pushOut(cx, cy, r, p)) continue;
        const deep = Math.hypot(p.x, p.y);
        if (deep > best) {
          best = deep;
          px = p.x;
          py = p.y;
          out.x = cx - (px / deep) * r;
          out.y = cy - (py / deep) * r;
        }
      }
      if (best <= 0.01) return;
      body.x += px;
      body.y += py;
      const nx = px / best;
      const ny = py / best;
      const into = body.vx * nx + body.vy * ny;
      if (into < 0) {
        body.vx -= nx * into;
        body.vy -= ny * into;
        // Only a floor puffs up sand.
        if (ny < -0.6) {
          out.hit = true;
          out.impact = Math.max(out.impact, -into);
        }
      }
    }
  }
}

/** 0..1: how much a point belongs to an ellipse (1 inside, fading over `feather` beyond it). */
export function inRoom(r: CaveRoomShape, x: number, y: number, feather: number): number {
  const dx = (x - r.x) / (r.rx + 80);
  const dy = (y - r.y) / (r.ry + 80);
  const k = Math.sqrt(dx * dx + dy * dy);
  return 1 - smoothstep(0, feather, (k - 1) * Math.min(r.rx, r.ry));
}
