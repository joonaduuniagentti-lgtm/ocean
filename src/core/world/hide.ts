import type { HideShape, HideZoneDef } from './types.ts';

export function shapeContains(s: HideShape, x: number, y: number): boolean {
  switch (s.type) {
    case 'rect':
      return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
    case 'ellipse': {
      const dx = (x - s.x) / s.rx;
      const dy = (y - s.y) / s.ry;
      return dx * dx + dy * dy <= 1;
    }
    case 'poly': {
      let inside = false;
      const p = s.points;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const a = p[i] as readonly [number, number];
        const b = p[j] as readonly [number, number];
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      }
      return inside;
    }
  }
}

/** Index of the hide zone containing the point, or -1. */
export function hideZoneAt(zones: readonly HideZoneDef[], x: number, y: number): number {
  for (let i = 0; i < zones.length; i++) if (shapeContains((zones[i] as HideZoneDef).shape, x, y)) return i;
  return -1;
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/** Distance from a point to a shape (0 inside). Ellipses are measured approximately. */
export function shapeDistance(s: HideShape, x: number, y: number): number {
  if (shapeContains(s, x, y)) return 0;
  switch (s.type) {
    case 'rect': {
      const dx = Math.max(s.x - x, 0, x - (s.x + s.w));
      const dy = Math.max(s.y - y, 0, y - (s.y + s.h));
      return Math.hypot(dx, dy);
    }
    case 'ellipse': {
      const dx = x - s.x;
      const dy = y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      // Radius of the ellipse along the direction to the point.
      const r = 1 / Math.sqrt((dx / d / s.rx) ** 2 + (dy / d / s.ry) ** 2);
      return Math.max(0, d - r);
    }
    case 'poly': {
      let best = Number.POSITIVE_INFINITY;
      const p = s.points;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const a = p[i] as readonly [number, number];
        const b = p[j] as readonly [number, number];
        best = Math.min(best, segmentDistance(x, y, a[0], a[1], b[0], b[1]));
      }
      return best;
    }
  }
}
