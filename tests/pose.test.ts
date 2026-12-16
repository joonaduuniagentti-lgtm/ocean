import { describe, expect, it } from 'vitest';
import { createCreature } from '../src/entities/behaviours/types.ts';
import { bodyToWorld, updatePose, type BodyPose } from '../src/entities/creatures/pose.ts';

describe('creature pose', () => {
  it('a point on top of a fish stays on top whichever way it swims', () => {
    const c = createCreature(0, 0, 0);
    c.x = 100;
    c.y = 100;
    const p: BodyPose = { rot: 0, sx: 1, sy: 1 };
    const out = { x: 0, y: 0 };
    for (const heading of [0, Math.PI, 0.5, Math.PI - 0.5]) {
      c.heading = heading;
      c.drawRot = heading;
      c.vx = Math.cos(heading) * 100;
      c.vy = Math.sin(heading) * 100;
      updatePose(c, 'swim', 0, p);
      bodyToWorld(c, p, 1, 0, -40, out);
      expect(out.y).toBeLessThan(100);
      // ...and a point at the nose is ahead.
      bodyToWorld(c, p, 1, 80, 0, out);
      expect(Math.sign(out.x - 100)).toBe(Math.sign(Math.cos(heading)));
    }
  });

  it('side-view art turns around smoothly through a flip', () => {
    const c = createCreature(0, 0, 0);
    c.facing = -1;
    c.flip = 1;
    const p: BodyPose = { rot: 0, sx: 1, sy: 1 };
    const seen: number[] = [];
    for (let i = 0; i < 30; i++) {
      updatePose(c, 'side', 1 / 60, p);
      seen.push(p.sx);
    }
    expect(seen[0]).toBeLessThan(1);
    expect(seen[0]).toBeGreaterThan(0);
    expect(seen[seen.length - 1]).toBe(-1);
    expect(p.sy).toBe(1);
  });

  it('flat art follows the slope and the spin', () => {
    const c = createCreature(0, 0, 0);
    c.heading = 0.2;
    c.spin = 1;
    const p: BodyPose = { rot: 0, sx: 1, sy: 1 };
    updatePose(c, 'flat', 1 / 60, p);
    expect(p.rot).toBeCloseTo(1.2);
    expect(p.sx).toBe(1);
  });
});
