import { describe, expect, it } from 'vitest';
import { glide, integrate, steerToward } from '../src/core/steering.ts';
import { createFollowMemory, followerSpeedScale, keepApart, Trail, updateFollowTarget } from '../src/core/trail.ts';
import { APART, FOLLOW, FOLLOWER, LEAD } from '../src/config/tuning.ts';

/** The swim phase's movement of both sisters, without rendering. */
function simulate(path: (t: number) => { x: number; y: number } | null, seconds: number, apart: boolean): number {
  const lead = { x: 1000, y: 600, vx: 0, vy: 0 };
  const fol = { x: 760, y: 640, vx: 0, vy: 0 };
  const trail = new Trail(240, 5);
  const mem = createFollowMemory();
  trail.seedLine(fol.x, fol.y, lead.x, lead.y, 0, 0.8);
  const dt = 1 / 60;
  let worst = 0;
  let facing = 1;
  for (let t = 0; t < seconds; t += dt) {
    const target = path(t);
    if (target) steerToward(lead, target.x, target.y, LEAD, dt);
    else glide(lead, LEAD, dt);
    integrate(lead, dt);
    if (Math.abs(lead.vx) > 30) facing = Math.sign(lead.vx);
    trail.push(lead.x, lead.y, t);
    updateFollowTarget(trail, lead, facing, mem, FOLLOW, t, dt);
    const d = Math.hypot(mem.tx - fol.x, mem.ty - fol.y);
    steerToward(fol, mem.tx, mem.ty, FOLLOWER, dt, followerSpeedScale(d, false, FOLLOW));
    integrate(fol, dt);
    if (apart) keepApart(lead, fol, 0.9, APART, dt);
    // How deep the bodies overlap: 1 at the centre of the lead's ellipse, 0 outside it.
    const ex = (fol.x - lead.x) / (APART.halfLength * 0.9);
    const ey = (fol.y - lead.y) / (APART.halfHeight * 0.9);
    worst = Math.max(worst, 1 - Math.sqrt(ex * ex + ey * ey));
  }
  return worst;
}

describe('keeping the sisters apart', () => {
  // Swim right, then a sharp U-turn back through where the follower is.
  const uTurn = (t: number) => (t < 2.2 ? { x: 1000 + t * 900, y: 600 } : { x: -2000, y: 610 });

  it('without it the follower swims right through the lead on a U-turn', () => {
    expect(simulate(uTurn, 5, false)).toBeGreaterThan(0.6);
  });

  it('with it they pass side by side', () => {
    expect(simulate(uTurn, 5, true)).toBeLessThan(0.25);
  });

  it('does not disturb normal following', () => {
    const straight = (t: number) => ({ x: 1000 + t * 900, y: 600 + Math.sin(t) * 100 });
    expect(simulate(straight, 6, true)).toBe(0);
  });
});
