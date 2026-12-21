/**
 * Geometry for drawing a cave from its distance grid (src/core/cave.ts): filled rock and the lines
 * along its edge. Pure: arrays of numbers in, arrays of numbers out.
 */
import { CAVE_CELL } from '../core/cave.ts';

/** A grid of values over the plane: rock where the value is below zero. */
export interface Field {
  cols: number;
  rows: number;
  x0: number;
  y0: number;
  v: Float32Array;
}

/** Where the drawing goes: `quad`/`fan` corners as world points; the caller turns them into vertices. */
export interface MeshOut {
  xs: number[];
  ys: number[];
  /** Triangles as triples of vertex numbers. */
  tri: number[];
}

export function createMeshOut(): MeshOut {
  return { xs: [], ys: [], tri: [] };
}

/** Rock in the cells [c0, c1) x [r0, r1): whole cells merged into big rectangles, edge cells cut along the edge. */
export function fillRock(f: Field, c0: number, c1: number, r0: number, r1: number, out: MeshOut): void {
  const { cols, v } = f;
  const S = CAVE_CELL;
  const add = (x: number, y: number): number => {
    out.xs.push(x);
    out.ys.push(y);
    return out.xs.length - 1;
  };
  // Open runs of whole cells from the row above: [start, end, first row].
  let open: [number, number, number][] = [];
  const close = (run: [number, number, number], rEnd: number): void => {
    // A hair of overlap, so no seam shows between two rectangles.
    const xa = f.x0 + run[0] * S - 0.6;
    const xb = f.x0 + run[1] * S + 0.6;
    const ya = f.y0 + run[2] * S - 0.6;
    const yb = f.y0 + rEnd * S + 0.6;
    // Cut into pieces, so colours along its sides follow its neighbours.
    const n = Math.max(1, Math.round((xb - xa) / 400));
    const m = Math.max(1, Math.round((yb - ya) / 400));
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const a = add(xa + ((xb - xa) * i) / n, ya + ((yb - ya) * j) / m);
        const b = add(xa + ((xb - xa) * (i + 1)) / n, ya + ((yb - ya) * j) / m);
        const c = add(xa + ((xb - xa) * (i + 1)) / n, ya + ((yb - ya) * (j + 1)) / m);
        const d = add(xa + ((xb - xa) * i) / n, ya + ((yb - ya) * (j + 1)) / m);
        out.tri.push(a, b, c, a, c, d);
      }
    }
  };
  for (let r = r0; r < r1; r++) {
    const runs: [number, number, number][] = [];
    let start = -1;
    for (let c = c0; c <= c1; c++) {
      let full = false;
      if (c < c1) {
        const i = r * cols + c;
        const a = v[i] as number;
        const b = v[i + 1] as number;
        const d = v[i + cols] as number;
        const e = v[i + cols + 1] as number;
        full = a < 0 && b < 0 && d < 0 && e < 0;
        if (!full && (a < 0 || b < 0 || d < 0 || e < 0)) cutCell(f.x0 + c * S, f.y0 + r * S, S, a, b, e, d, add, out.tri);
      }
      if (full && start < 0) start = c;
      if (!full && start >= 0) {
        runs.push([start, c, r]);
        start = -1;
      }
    }
    const next: [number, number, number][] = [];
    for (const run of runs) {
      const same = open.find((o) => o[0] === run[0] && o[1] === run[1]);
      next.push(same ?? run);
    }
    for (const o of open) if (!next.includes(o)) close(o, r);
    open = next;
  }
  for (const o of open) close(o, r1);
}

/** The rock part of one cell (corners clockwise from the top left: a, b, c, d). */
function cutCell(x: number, y: number, s: number, a: number, b: number, c: number, d: number, add: (x: number, y: number) => number, tri: number[]): void {
  const px = [x, x + s, x + s, x];
  const py = [y, y, y + s, y + s];
  const val = [a, b, c, d];
  const pts: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const vi = val[i] as number;
    const vj = val[j] as number;
    if (vi < 0) pts.push(add(px[i] as number, py[i] as number));
    if (vi < 0 !== vj < 0) {
      const t = vi / (vi - vj);
      pts.push(add((px[i] as number) + ((px[j] as number) - (px[i] as number)) * t, (py[i] as number) + ((py[j] as number) - (py[i] as number)) * t));
    }
  }
  for (let i = 1; i < pts.length - 1; i++) tri.push(pts[0] as number, pts[i] as number, pts[i + 1] as number);
}

/** A closed or open line along the rock's edge, with the way out of the rock at each point. */
export interface EdgeLine {
  xs: number[];
  ys: number[];
  /** Unit normals pointing out of the rock into the water. */
  nx: number[];
  ny: number[];
  closed: boolean;
}

/** Every edge of the rock as smooth lines (the rock on the right hand side when walking along). */
export function edgeLines(f: Field): EdgeLine[] {
  const { cols, rows, v } = f;
  const S = CAVE_CELL;
  // Crossing points by grid edge: horizontal edges 2i, vertical edges 2i+1.
  const next = new Map<number, number>();
  const px = new Map<number, number>();
  const py = new Map<number, number>();
  const at = (key: number): number => {
    if (!px.has(key)) {
      const i = key >> 1;
      const c = i % cols;
      const r = (i - c) / cols;
      const a = v[i] as number;
      const b = v[key & 1 ? i + cols : i + 1] as number;
      const t = a / (a - b);
      px.set(key, f.x0 + (c + (key & 1 ? 0 : t)) * S);
      py.set(key, f.y0 + (r + (key & 1 ? t : 0)) * S);
    }
    return key;
  };
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      const rock = [(v[i] as number) < 0, (v[i + 1] as number) < 0, (v[i + cols + 1] as number) < 0, (v[i + cols] as number) < 0];
      const n = rock.filter(Boolean).length;
      if (n === 0 || n === 4) continue;
      // Edges clockwise: top, right, bottom, left. Leaving rock at `out`, entering it at `in`.
      const keys = [i * 2, (i + 1) * 2 + 1, (i + cols) * 2, i * 2 + 1];
      const outs: number[] = [];
      const ins: number[] = [];
      for (let k = 0; k < 4; k++) {
        const a = rock[k] as boolean;
        const b = rock[(k + 1) % 4] as boolean;
        if (a && !b) outs.push(keys[k] as number);
        if (!a && b) ins.push(keys[k] as number);
      }
      // Join each way out with the next way in (water between them stays apart from other water).
      for (let k = 0; k < outs.length; k++) {
        const from = outs[k] as number;
        const j = keys.indexOf(from);
        for (let q = 1; q <= 4; q++) {
          const to = keys[(j + q) % 4] as number;
          if (ins.includes(to)) {
            next.set(at(from), at(to));
            break;
          }
        }
      }
    }
  }
  const lines: EdgeLine[] = [];
  const used = new Set<number>();
  const trace = (start: number): void => {
    const xs: number[] = [];
    const ys: number[] = [];
    let k: number | undefined = start;
    let closed = false;
    while (k !== undefined && !used.has(k)) {
      used.add(k);
      xs.push(px.get(k) as number);
      ys.push(py.get(k) as number);
      k = next.get(k);
      if (k === start) closed = true;
    }
    if (xs.length > 6) lines.push(withNormals(smooth(xs, closed), smooth(ys, closed), closed));
  };
  const hasBefore = new Set(next.values());
  for (const k of next.keys()) if (!hasBefore.has(k) && !used.has(k)) trace(k);
  for (const k of next.keys()) if (!used.has(k)) trace(k);
  return lines;
}

function smooth(a: number[], closed: boolean): number[] {
  const n = a.length;
  return a.map((q, i) => {
    const p = a[closed ? (i + n - 1) % n : Math.max(0, i - 1)] as number;
    const s = a[closed ? (i + 1) % n : Math.min(n - 1, i + 1)] as number;
    return (p + 2 * q + s) / 4;
  });
}

function withNormals(xs: number[], ys: number[], closed: boolean): EdgeLine {
  const n = xs.length;
  const nx: number[] = [];
  const ny: number[] = [];
  const W = 2;
  for (let i = 0; i < n; i++) {
    const a = closed ? (i + n - W) % n : Math.max(0, i - W);
    const b = closed ? (i + W) % n : Math.min(n - 1, i + W);
    const dx = (xs[b] as number) - (xs[a] as number);
    const dy = (ys[b] as number) - (ys[a] as number);
    const l = Math.hypot(dx, dy) || 1;
    // Walking with the water on the left hand side (y down): the water is at (dy, -dx).
    nx.push(dy / l);
    ny.push(-dx / l);
  }
  return { xs, ys, nx, ny, closed };
}
