/** A sister's body for collisions: circles in body units (x toward the head, y toward the belly, scale 1). */
import type { BodyCircle } from './seabed.ts';

export const BODY_CIRCLES: readonly BodyCircle[] = [
  { ox: 52, oy: -22, r: 27 },
  { ox: 8, oy: 0, r: 22 },
  { ox: -40, oy: 6, r: 17 },
  { ox: -112, oy: 6, r: 9 },
];
