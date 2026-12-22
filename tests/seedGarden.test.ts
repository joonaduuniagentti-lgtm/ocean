import { describe, expect, it } from 'vitest';
import { BurrowRun } from '../src/core/burrow.ts';
import { CaveShape } from '../src/core/cave.ts';
import { SeedGarden } from '../src/core/seedGarden.ts';
import { integrate, steerToward } from '../src/core/steering.ts';
import { FOX_RUN, SEEDS } from '../src/config/tuning.ts';
import { CAVE } from '../src/data/caves.ts';

const log = () => {
  const seen: string[] = [];
  return { seen, taken: (_x: number, _y: number, g: boolean) => seen.push(g ? 'golden' : 'taken'), planted: (b: number) => seen.push(`planted ${b}`), done: () => seen.push('done') };
};
const at = (x: number, y = 0) => ({ x, y, vx: 0, vy: 0, facing: 1 });

describe('the glowing seeds', () => {
  const make = () => new SeedGarden([{ x: 0, y: 0 }, { x: 300, y: 0 }], [{ x: 5000, y: 0 }, { x: 5600, y: 0, golden: true }, { x: 6200, y: 0 }], { x: -900, y: 0 }, SEEDS);
  const run = (g: SeedGarden, l: ReturnType<typeof at>, s: number, ev = log()) => {
    for (let t = 0; t < s; t += 1 / 60) g.update(1 / 60, l, [l], ev);
    return ev.seen;
  };

  it('follow the one who touches them, grow in the beds one by one, and light the cave step by step', () => {
    const g = make();
    expect(run(g, at(0), 0.2)).toEqual(['taken']);
    expect(run(g, at(300), 0.2)).toEqual(['taken']);
    expect(g.carried).toBe(2);
    expect(run(g, at(5000), 4)).toEqual(['planted 0']);
    expect(g.light).toBeCloseTo(1 / 3);
    // The golden bed takes no plain seed.
    expect(run(g, at(5600), 4)).toEqual([]);
    expect(run(g, at(6200), 4)).toEqual(['planted 2']);
    g.giveGolden(0, 0);
    expect(run(g, at(5600), 4)).toEqual(['planted 1', 'done']);
    expect(g.light).toBe(1);
    expect(run(g, at(5600), 2)).toEqual([]);
  });

  it('the dock puts carried seeds back and leaves what grows', () => {
    const g = make();
    run(g, at(0), 0.2);
    run(g, at(5000), 4);
    run(g, at(300), 0.2);
    g.giveGolden(300, 0);
    g.drop();
    expect(g.carried).toBe(0);
    expect(g.beds[0]?.grown).toBe(1);
    expect(g.seeds[1]).toMatchObject({ phase: 'waiting', x: 300 });
    // The golden one waits where it was found, to be picked up again.
    expect(g.seeds[2]).toMatchObject({ phase: 'waiting', x: -900 });
  });
});

describe("the fox's burrows", () => {
  it('can be steered from the mouth to the find, picking up every pearl of the way, and back out again', () => {
    const shape = new CaveShape(CAVE);
    for (const b of CAVE.burrows) {
      const run = new BurrowRun(b.points, b.pockets ?? [], FOX_RUN.pearlEvery);
      for (const p of run.pearls) expect(shape.distance(p.x, p.y), b.id).toBeGreaterThan(FOX_RUN.body + 6);
      const fox = { x: run.startX, y: run.startY, vx: 0, vy: 0 };
      const go = (pts: typeof b.points, want: string): void => {
        let i = 0;
        let ev = 'none';
        let t = 0;
        run.start();
        fox.x = run.startX;
        fox.y = run.startY;
        for (; t < 60 && ev !== want; t += 1 / 60) {
          const p = pts[Math.min(i, pts.length - 1)] as readonly [number, number, number];
          if (Math.hypot(p[0] - fox.x, p[1] - fox.y) < 70) i++;
          // A finger held well ahead of it.
          const d = Math.hypot(p[0] - fox.x, p[1] - fox.y) || 1;
          steerToward(fox, fox.x + ((p[0] - fox.x) / d) * 260, fox.y + ((p[1] - fox.y) / d) * 260, FOX_RUN.steer, 1 / 60);
          integrate(fox, 1 / 60);
          shape.collideRound(fox, FOX_RUN.body);
          expect(shape.distance(fox.x, fox.y), b.id).toBeGreaterThan(FOX_RUN.body - 3);
          ev = run.update(1 / 60, fox.x, fox.y, FOX_RUN.reach, () => undefined);
        }
        expect(ev, b.id).toBe(want);
        // Neither too short nor too long a trip.
        expect(t).toBeLessThan(40);
      };
      go(b.points, 'found');
      expect(run.picked).toBeGreaterThan(20);
      // Turning round on the way: out by the mouth without the find.
      const half = b.points.slice(0, 4);
      go([...half, ...[...half].reverse()], 'home');
      expect(run.got).toBe(false);
    }
  });
});
