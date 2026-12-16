import { describe, expect, it } from 'vitest';
import { Trail, createFollowMemory, followerSpeedScale, updateFollowTarget } from '../src/core/trail.ts';
import { FOLLOW } from '../src/config/tuning.ts';

describe('trail', () => {
  it('samples a point the given path length behind the newest sample', () => {
    const tr = new Trail(100, 1);
    for (let i = 0; i <= 50; i++) tr.push(i * 10, 0, i * 0.1);
    const out = { x: 0, y: 0 };
    tr.sample(100, 0, 5, out);
    expect(out.x).toBeCloseTo(400, 5);
  });

  it('respects the minimum age as well as the distance', () => {
    const tr = new Trail(100, 1);
    for (let i = 0; i <= 50; i++) tr.push(i * 10, 0, i * 0.1);
    const out = { x: 0, y: 0 };
    tr.sample(10, 2, 5, out); // 2 s old = 20 samples back
    expect(out.x).toBeCloseTo(300, 5);
  });

  it('follows the path around corners, not a straight line', () => {
    const tr = new Trail(200, 1);
    let t = 0;
    for (let x = 0; x <= 300; x += 10) tr.push(x, 0, (t += 0.05));
    for (let y = 10; y <= 300; y += 10) tr.push(300, y, (t += 0.05));
    const out = { x: 0, y: 0 };
    tr.sample(400, 0, t, out);
    expect(out.y).toBeCloseTo(0, 5);
    expect(out.x).toBeCloseTo(200, 5);
  });

  it('falls back to the oldest sample when the trail is short', () => {
    const tr = new Trail(50, 1);
    tr.reset(5, 5, 0);
    tr.push(20, 5, 0.1);
    const out = { x: 0, y: 0 };
    tr.sample(1000, 0, 1, out);
    expect(out.x).toBe(5);
  });

  it('wraps around the ring buffer', () => {
    const tr = new Trail(16, 1);
    for (let i = 0; i < 100; i++) tr.push(i * 10, 0, i);
    expect(tr.length).toBe(16);
    const out = { x: 0, y: 0 };
    tr.sample(50, 0, 99, out);
    expect(out.x).toBeCloseTo(940, 5);
  });

  it('the follower target drifts beside a lead who has stopped', () => {
    const tr = new Trail(240, 4);
    const lead = { x: 0, y: 500, vx: 300, vy: 0 };
    const mem = createFollowMemory();
    let t = 0;
    for (; t < 3; t += 1 / 60) {
      lead.x += lead.vx / 60;
      tr.push(lead.x, lead.y, t);
      updateFollowTarget(tr, lead, 1, mem, FOLLOW, t, 1 / 60);
    }
    expect(lead.x - mem.tx).toBeGreaterThan(FOLLOW.followDistance * 0.9);
    lead.vx = 0;
    for (let k = 0; k < 300; k++, t += 1 / 60) updateFollowTarget(tr, lead, 1, mem, FOLLOW, t, 1 / 60);
    expect(mem.beside).toBeGreaterThan(0.95);
    expect(lead.x - mem.tx).toBeCloseTo(FOLLOW.besideBack, -1);
    expect(mem.ty - lead.y).toBeCloseTo(FOLLOW.besideBelow, -1);
  });

  it('the follower speeds up when far behind or when the lead hides', () => {
    expect(followerSpeedScale(10, false, FOLLOW)).toBe(1);
    expect(followerSpeedScale(FOLLOW.catchUpDistance * 3, false, FOLLOW)).toBeCloseTo(FOLLOW.catchUpBoost, 5);
    expect(followerSpeedScale(0, true, FOLLOW)).toBe(FOLLOW.catchUpBoost);
  });
});
