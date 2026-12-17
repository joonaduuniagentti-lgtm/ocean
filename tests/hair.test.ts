import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';
import { HairChain } from '../src/core/hair.ts';
import { mulberry32 } from '../src/core/rng.ts';
import {
  LONG_HAIR,
  LOWER_BACK_X,
  NECK_X,
  NECK_Y,
  PIGTAIL,
  STANDING_WAIST_Y,
  type HairStyle,
} from '../src/entities/swimmer/hairStyles.ts';

/** Anchor in body-local coordinates for a head rotation (as the side rig computes it). */
function anchor(style: HairStyle, head: number): [number, number] {
  const c = Math.cos(head);
  const s = Math.sin(head);
  return [NECK_X + style.anchorX * c - style.anchorY * s, NECK_Y + style.anchorX * s + style.anchorY * c];
}

function stress(style: HairStyle, seed: number, steps: number): number {
  const rng = mulberry32(seed);
  const hair = new HairChain(style.params);
  let [ax, ay] = anchor(style, 0);
  hair.reset(ax, ay);
  let lowest = Number.POSITIVE_INFINITY;
  let head = 0;
  for (let i = 0; i < steps; i++) {
    // Head angles from looking down to the upright run pose (face turned forward).
    if (i % 90 === 0) head = -0.6 + rng() * (Math.PI / 2 + 0.8);
    [ax, ay] = anchor(style, head);
    const dt = rng() < 0.05 ? 0.25 : 1 / (30 + rng() * 90);
    const angVel = (rng() - 0.5) * 40;
    const accX = (rng() - 0.5) * 12000;
    const accY = (rng() - 0.5) * 12000;
    hair.step(dt, ax, ay, angVel, accX, accY, rng() * 50, rng());
    lowest = Math.min(lowest, hair.lowestX());
    for (let k = 0; k < hair.n; k++) {
      expect(Number.isFinite(hair.px[k] as number) && Number.isFinite(hair.py[k] as number)).toBe(true);
    }
  }
  return lowest;
}

describe('hair length rule (VISUAL_GUIDE: never below the lower back)', () => {
  it('the loose hair never reaches past the lower back, whatever the body does', () => {
    for (let seed = 1; seed <= 6; seed++) expect(stress(LONG_HAIR, seed, 4000)).toBeGreaterThanOrEqual(LOWER_BACK_X);
  });

  it('the pigtails obey the same limit', () => {
    expect(stress(PIGTAIL, 99, 4000)).toBeGreaterThanOrEqual(LOWER_BACK_X);
  });

  it('at rest the loose hair trails along the back and ends above the hips', () => {
    const hair = new HairChain(LONG_HAIR.params);
    const [ax, ay] = anchor(LONG_HAIR, 0);
    hair.reset(ax, ay);
    for (let i = 0; i < 200; i++) hair.step(1 / 60, ax, ay, 0, 0, 0, 0, 0);
    const tipX = hair.px[hair.n - 1] as number;
    expect(tipX).toBeLessThan(-20);
    expect(hair.lowestX()).toBeGreaterThanOrEqual(LOWER_BACK_X);
  });

  it('the standing pose art ends at the waist', () => {
    // Render the actual art and find its lowest painted pixel (standing coordinates, feet at 0).
    const svg = readFileSync(join(__dirname, '..', 'art', 'rig', 'front', 'hair-back-long.svg'), 'utf8');
    const vb = /viewBox="([^"]+)"/.exec(svg)?.[1]?.split(/\s+/).map(Number) as number[];
    const zoom = 4;
    const img = new Resvg(svg, { fitTo: { mode: 'zoom', value: zoom } }).render();
    let lowestRow = -1;
    for (let y = img.height - 1; y >= 0 && lowestRow < 0; y--) {
      for (let x = 0; x < img.width; x++) {
        if ((img.pixels[(y * img.width + x) * 4 + 3] ?? 0) > 8) {
          lowestRow = y;
          break;
        }
      }
    }
    const neckLocalY = (vb[1] as number) + (lowestRow + 1) / zoom;
    const standingY = neckLocalY - 150;
    expect(standingY).toBeLessThanOrEqual(STANDING_WAIST_Y);
  }, 30_000); // Renders an SVG: slow on a busy machine.
});
