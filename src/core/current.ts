/**
 * Sea currents (DESIGN §7): long streams through the water that carry the sisters like a water
 * slide. A current is a smooth path through its control points, sampled at an even spacing so a
 * distance along it (`s`) maps to a point and a direction. Pure maths, unit tested.
 */

export interface CurrentPath {
  /** Sample points, x and y interleaved, `step` units apart along the path. */
  readonly pts: Float64Array;
  readonly n: number;
  readonly step: number;
  /** Total length in units. */
  readonly length: number;
  /** Bounding box of the path. */
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface PathPoint {
  x: number;
  y: number;
  /** Unit direction of travel. */
  dx: number;
  dy: number;
}

/** Point on a Catmull-Rom segment between p1 and p2 at t in [0, 1]. */
function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Builds an evenly sampled smooth path through the control points (at least two). */
export function buildPath(points: readonly (readonly [number, number])[], step = 40): CurrentPath {
  if (points.length < 2) throw new Error('A current needs at least two points');
  // Dense polyline along the spline first.
  const dense: number[] = [];
  const at = (i: number): readonly [number, number] => points[Math.max(0, Math.min(points.length - 1, i))] as readonly [number, number];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(2, Math.ceil(segLen / (step / 4)));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      dense.push(catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t));
    }
  }
  const last = at(points.length - 1);
  dense.push(last[0], last[1]);
  // Resample at an even spacing.
  const out: number[] = [dense[0] as number, dense[1] as number];
  let carry = 0;
  let total = 0;
  for (let i = 2; i < dense.length; i += 2) {
    const ax = dense[i - 2] as number;
    const ay = dense[i - 1] as number;
    const bx = dense[i] as number;
    const by = dense[i + 1] as number;
    const d = Math.hypot(bx - ax, by - ay);
    total += d;
    let pos = step - carry;
    while (pos <= d) {
      const t = pos / d;
      out.push(ax + (bx - ax) * t, ay + (by - ay) * t);
      pos += step;
    }
    carry = d - (pos - step);
  }
  const lx = out[out.length - 2] as number;
  const ly = out[out.length - 1] as number;
  if (Math.hypot(last[0] - lx, last[1] - ly) > 1) out.push(last[0], last[1]);
  const pts = Float64Array.from(out);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    minX = Math.min(minX, pts[i] as number);
    maxX = Math.max(maxX, pts[i] as number);
    minY = Math.min(minY, pts[i + 1] as number);
    maxY = Math.max(maxY, pts[i + 1] as number);
  }
  const n = pts.length / 2;
  void total;
  return { pts, n, step, length: (n - 1) * step, minX, maxX, minY, maxY };
}

/** The point and direction at distance `s` along the path (clamped to its ends). */
export function pointAt(path: CurrentPath, s: number, out: PathPoint): PathPoint {
  const f = Math.max(0, Math.min(path.n - 1.0001, s / path.step));
  const i = Math.floor(f);
  const t = f - i;
  const p = path.pts;
  const ax = p[i * 2] as number;
  const ay = p[i * 2 + 1] as number;
  const bx = p[i * 2 + 2] as number;
  const by = p[i * 2 + 3] as number;
  out.x = ax + (bx - ax) * t;
  out.y = ay + (by - ay) * t;
  const d = Math.hypot(bx - ax, by - ay) || 1;
  out.dx = (bx - ax) / d;
  out.dy = (by - ay) / d;
  return out;
}

/**
 * Nearest point of the path to (x, y): writes the distance along the path to `out.s` and the
 * distance from it to `out.d`. Returns Infinity in `d` quickly when the point is far from the
 * path's box.
 */
export function nearestOnPath(path: CurrentPath, x: number, y: number, maxD: number, out: { s: number; d: number }): void {
  out.s = 0;
  out.d = Infinity;
  if (x < path.minX - maxD || x > path.maxX + maxD || y < path.minY - maxD || y > path.maxY + maxD) return;
  const p = path.pts;
  // Coarse pass, then refine round the best coarse sample.
  const stride = 8;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < path.n; i += stride) {
    const d = Math.hypot((p[i * 2] as number) - x, (p[i * 2 + 1] as number) - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > maxD + stride * path.step) return;
  const lo = Math.max(0, best - stride);
  const hi = Math.min(path.n - 1, best + stride);
  for (let i = lo; i <= hi; i++) {
    const d = Math.hypot((p[i * 2] as number) - x, (p[i * 2 + 1] as number) - y);
    if (d < out.d) {
      out.d = d;
      out.s = i * path.step;
    }
  }
}
