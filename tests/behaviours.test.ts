import { describe, expect, it } from 'vitest';
import type { SpeciesDef } from '../src/core/content/schema.ts';
import { clam } from '../src/data/species/clam.ts';
import { crab } from '../src/data/species/crab.ts';
import { dolphin } from '../src/data/species/dolphin.ts';
import { octopus } from '../src/data/species/octopus.ts';
import { pufferfish } from '../src/data/species/pufferfish.ts';
import { turtle } from '../src/data/species/turtle.ts';
import { behaviourIds, getBehaviour } from '../src/entities/behaviours/registry.ts';
import { makeWorld } from './helpers/creatures.ts';

const bare = (s: SpeciesDef): SpeciesDef => ({ ...s, play: undefined });

describe('movement behaviours', () => {
  it('wander drifts near its home and stays in the water', () => {
    const w = makeWorld(bare(pufferfish), 1, 2000, 600, 1200);
    let far = 0;
    w.step(40, 1 / 30, () => {
      const c = w.creatures[0];
      if (!c) return;
      far = Math.max(far, Math.hypot(c.x - c.hx, c.y - c.hy));
      expect(c.y).toBeLessThan(1200);
      expect(c.y).toBeGreaterThan(0);
    });
    expect(far).toBeGreaterThan(30);
    expect(far).toBeLessThan(400);
  });

  it('sitter rests on the seabed and a crab crawls a little', () => {
    const w = makeWorld(bare(crab), 1, 2000, 0, 900);
    const c = w.creatures[0];
    if (!c) throw new Error('none');
    let moved = 0;
    w.step(20, 1 / 30, () => {
      moved = Math.max(moved, Math.abs(c.x - c.hx));
      expect(Math.abs(c.y - (900 + 3))).toBeLessThan(0.01);
    });
    expect(moved).toBeGreaterThan(20);
    expect(moved).toBeLessThanOrEqual(90 + 1);
    const still = makeWorld(bare(clam), 1, 2000, 0, 900);
    still.step(10);
    expect(still.creatures[0]?.x).toBe(2000);
  });

  it('patrol swims its route to and fro', () => {
    const w = makeWorld(bare(turtle), 1, 2000, 700, 1400);
    const c = w.creatures[0];
    if (!c) throw new Error('none');
    let minX = c.x;
    let maxX = c.x;
    w.step(80, 1 / 30, () => {
      minX = Math.min(minX, c.x);
      maxX = Math.max(maxX, c.x);
    });
    expect(maxX - minX).toBeGreaterThan(1200);
    expect(maxX).toBeLessThan(2000 + 900 + 400);
  });

  it('patrol leaps out of the water near the surface now and then', () => {
    const w = makeWorld(bare(dolphin), 1, 2000, 300, 1400);
    const c = w.creatures[0];
    if (!c) throw new Error('none');
    let top = 0;
    w.step(30, 1 / 60, () => {
      top = Math.min(top, c.y);
    });
    expect(top).toBeLessThan(-60);
    expect(w.fx.splashes).toBeGreaterThan(1);
    expect(c.air).toBe(false);
  });

  it('hider stays camouflaged on the ground and blinks', () => {
    const w = makeWorld(bare(octopus), 1, 2000, 0, 900);
    const c = w.creatures[0];
    if (!c) throw new Error('none');
    let blinks = 0;
    let was = 0;
    w.step(12, 1 / 60, () => {
      if (c.blink > was) blinks++;
      was = c.blink;
    });
    expect(c.camo).toBeGreaterThan(0.85);
    expect(blinks).toBeGreaterThan(2);
    expect(Math.abs(c.y - 903)).toBeLessThan(0.01);
  });

  it('drifter pulses up and sinks around its home', () => {
    const jelly: SpeciesDef = { ...bare(pufferfish), movement: { id: 'drifter', params: {} } };
    const w = makeWorld(jelly, 1, 2000, 600, 1400);
    const c = w.creatures[0];
    if (!c) throw new Error('none');
    let up = 0;
    let down = 0;
    w.step(20, 1 / 30, () => {
      if (c.vy < -5) up++;
      if (c.vy > 5) down++;
    });
    expect(up).toBeGreaterThan(10);
    expect(down).toBeGreaterThan(10);
    expect(Math.abs(c.y - 600)).toBeLessThan(400);
  });

  it('every behaviour documents itself and its parameters', () => {
    for (const id of behaviourIds()) {
      const b = getBehaviour(id);
      expect(b?.doc.length).toBeGreaterThan(10);
      for (const [name, spec] of Object.entries(b?.params ?? {})) {
        expect(spec.doc.length, `${id}.${name}`).toBeGreaterThan(5);
        expect(spec.min).toBeLessThanOrEqual(spec.default);
        expect(spec.default).toBeLessThanOrEqual(spec.max);
      }
    }
  });
});
