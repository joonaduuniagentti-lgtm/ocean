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
