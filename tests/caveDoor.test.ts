import { describe, expect, it } from 'vitest';
import { CaveDoor } from '../src/core/caveDoor.ts';
import { stepPhosphor } from '../src/core/phosphor.ts';
import { flattenPath } from '../src/core/linePath.ts';
import { PAINTINGS } from '../src/data/cavePaintings.ts';
import { CAVE_DOOR, PHOSPHOR } from '../src/config/tuning.ts';

const run = (d: CaveDoor, s: { x: number; y: number; scale: number }[], seconds: number): string[] => {
  const out: string[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const e = d.update(1 / 60, s);
    if (e !== 'none') out.push(e);
  }
  return out;
};

describe('the key and the door in the caves', () => {
  it('a sister takes the key by touching it, it flies to the lock near the door, turns, and the door stays open', () => {
    const d = new CaveDoor(0, 0, 5000, 0, CAVE_DOOR);
    const far = [{ x: 900, y: 0, scale: 1 }, { x: 900, y: 0, scale: 0.8 }];
    expect(run(d, far, 1)).toEqual([]);
    expect(d.phase).toBe('waiting');
    // The door never opens without the key, however near they come.
    expect(run(d, [{ x: 4900, y: 0, scale: 1 }], 2)).toEqual([]);
    expect(d.blocks).toBe(true);
    const little = [{ x: 900, y: 0, scale: 1 }, { x: 60, y: 20, scale: 0.8 }];
    expect(run(d, little, 1)).toEqual(['taken']);
    expect(d.carrier).toBe(1);
    // It floats over the one who took it.
    (little[1] as { x: number }).x = 2000;
    run(d, little, 2);
    expect(d.x).toBeCloseTo(2000, 0);
    expect(d.y).toBeCloseTo(20 - CAVE_DOOR.above * 0.8, 0);
    (little[1] as { x: number }).x = 4700;
    expect(run(d, little, 6)).toEqual(['inLock', 'opening']);
    expect(d.phase).toBe('open');
    expect(d.open).toBe(1);
    expect(d.blocks).toBe(false);
    d.drop();
    expect(d.phase).toBe('open');
  });

  it('going back to the dock with the key puts it on its stand again', () => {
    const d = new CaveDoor(0, 0, 5000, 0, CAVE_DOOR);
    run(d, [{ x: 10, y: 0, scale: 1 }], 1);
    d.drop();
    expect([d.phase, d.x, d.y, d.carrier]).toEqual(['waiting', 0, 0, -1]);
  });
});

describe('paint that keeps the light', () => {
  it('soaks up light in a moment and gives it back slowly', () => {
    let g = 0;
    for (let i = 0; i < 30; i++) g = stepPhosphor(g, 1, PHOSPHOR, 1 / 60);
    expect(g).toBeGreaterThan(0.85);
    for (let i = 0; i < 60 * 5; i++) g = stepPhosphor(g, 0, PHOSPHOR, 1 / 60);
    // Five seconds after the lamp has moved on it still shines clearly.
    expect(g).toBeGreaterThan(0.65);
    for (let i = 0; i < 60 * 120; i++) g = stepPhosphor(g, 0, PHOSPHOR, 1 / 60);
    expect(g).toBeLessThan(0.02);
  });

  it('where no light has been, nothing glows', () => {
    expect(stepPhosphor(0, 0, PHOSPHOR, 1)).toBe(0);
  });

  it('every painting is a drawing of evenly spaced points', () => {
    for (const [id, d] of Object.entries(PAINTINGS)) {
      const lines = flattenPath(d, 9);
      expect(lines.length, id).toBeGreaterThan(3);
      for (const l of lines) {
        for (let i = 1; i < l.xs.length; i++) {
          const s = Math.hypot((l.xs[i] as number) - (l.xs[i - 1] as number), (l.ys[i] as number) - (l.ys[i - 1] as number));
          expect(s, id).toBeLessThan(14);
        }
      }
    }
    expect(() => flattenPath('M 0 0 L 5', 9)).toThrow(/needs 2/);
  });
});
