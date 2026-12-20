import { describe, expect, it } from 'vitest';
import { createShoal, stepShoal } from '../src/core/shoal.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { SHOAL } from '../src/config/tuning.ts';
import type { ShoalDef } from '../src/core/world/types.ts';

const def: ShoalDef = { art: 'reef/shoal-a', x: 1000, y: 800, rx: 96, ry: 30, hideX: 1180, hideY: 940, count: 12, scale: 1 };

/** Runs the shoal for `seconds` with one swimmer at (sx, sy), or none. */
function run(st: ReturnType<typeof createShoal>, seconds: number, t0: number, swimmer?: readonly [number, number]): number {
  const xs = new Float64Array([swimmer?.[0] ?? 0]);
  const ys = new Float64Array([swimmer?.[1] ?? 0]);
  let t = t0;
  for (let i = 0; i < seconds * 60; i++) {
    t += 1 / 60;
    stepShoal(st, def, 1 / 60, t, swimmer ? 1 : 0, xs, ys, SHOAL);
  }
  return t;
}

describe('a shoal of small reef fish', () => {
  it('hovers in a loose cloud round its place while nobody is near', () => {
    const st = createShoal(def, mulberry32(1), SHOAL);
    run(st, 6, 0);
    for (let i = 0; i < def.count; i++) {
      expect(Math.abs((st.xs[i] as number) - def.x)).toBeLessThan(def.rx + 12);
      expect(Math.abs((st.ys[i] as number) - def.y)).toBeLessThan(def.ry + 12);
      expect(st.hidden[i]).toBe(0);
    }
    // A cloud, not a clump: the fish are spread out.
    const xs = Array.from(st.xs);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(def.rx * 0.6);
  });

  it('darts into its hiding place when a sister comes close, and stays there while she is near', () => {
    const st = createShoal(def, mulberry32(2), SHOAL);
    let t = run(st, 2, 0);
    // A sister far away does not frighten them.
    t = run(st, 1, t, [def.x + SHOAL.scare + 80, def.y]);
    expect(st.hiding).toBe(false);
    t = run(st, 1.2, t, [def.x + 40, def.y - 60]);
    expect(st.hiding).toBe(true);
    for (let i = 0; i < def.count; i++) {
      expect(Math.hypot((st.xs[i] as number) - def.hideX, (st.ys[i] as number) - def.hideY)).toBeLessThan(SHOAL.hideSpread * 1.6);
      expect(st.hidden[i]).toBeGreaterThan(0.8);
    }
    // Still hidden while she waits by their thicket.
    run(st, 4, t, [def.hideX - 60, def.hideY - 80]);
    expect(st.hiding).toBe(true);
    expect(Math.min(...Array.from(st.hidden))).toBeGreaterThan(0.8);
  });

  it('comes out again a moment after she has gone, one after another', () => {
    const st = createShoal(def, mulberry32(3), SHOAL);
    let t = run(st, 1, 0);
    t = run(st, 1.5, t, [def.x, def.y]);
    // Just gone: they wait.
    t = run(st, SHOAL.calmAfter * 0.6, t);
    expect(st.hiding).toBe(true);
    // A little later some are out and some are still in.
    t = run(st, SHOAL.calmAfter * 0.4 + 0.5, t);
    expect(st.hiding).toBe(false);
    const out = Array.from(st.hidden).filter((h) => h < 0.5).length;
    expect(out).toBeGreaterThan(0);
    expect(out).toBeLessThan(def.count);
    run(st, 6, t);
    for (let i = 0; i < def.count; i++) {
      expect(st.hidden[i]).toBe(0);
      expect(Math.abs((st.xs[i] as number) - def.x)).toBeLessThan(def.rx + 14);
    }
  });
});
