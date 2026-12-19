import { describe, expect, it } from 'vitest';
import { buildPath, nearestOnPath, pointAt } from '../src/core/current.ts';
import { Currents } from '../src/systems/Currents.ts';
import { CURRENT } from '../src/config/tuning.ts';
import { createRiders, RIDE, stepRiders, WAIT } from '../src/core/currentRiders.ts';
import { WORLD } from '../src/data/world.ts';
import { Heightfield } from '../src/core/seabed.ts';

const def = { id: 't', radius: 100, speed: 1000, turtles: 0, points: [[0, 500], [2000, 500], [4000, 700]] as const };

describe('sea currents', () => {
  it('a path runs smoothly through its points, evenly sampled', () => {
    const p = buildPath(def.points);
    const a = pointAt(p, 0, { x: 0, y: 0, dx: 0, dy: 0 });
    expect(a.x).toBeCloseTo(0);
    expect(a.y).toBeCloseTo(500);
    const b = pointAt(p, p.length, { x: 0, y: 0, dx: 0, dy: 0 });
    expect(Math.hypot(b.x - 4000, b.y - 700)).toBeLessThan(45);
    expect(p.length).toBeGreaterThan(4000);
    for (let i = 1; i < p.n - 1; i++) {
      const d = Math.hypot((p.pts[i * 2] as number) - (p.pts[i * 2 - 2] as number), (p.pts[i * 2 + 1] as number) - (p.pts[i * 2 - 1] as number));
      expect(Math.abs(d - p.step)).toBeLessThan(2);
    }
    const near = { s: 0, d: 0 };
    nearestOnPath(p, 1000, 530, 300, near);
    expect(near.d).toBeLessThan(60);
    expect(Math.abs(near.s - 1000)).toBeLessThan(80);
    nearestOnPath(p, 1000, 2000, 300, near);
    expect(near.d).toBe(Infinity);
  });

  it('catches the lead swimming in, carries her to the end at its speed, and lets go', () => {
    const c = new Currents([def]);
    const lead = { x: 300, y: 700, vx: 0, vy: -200 };
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(false);
    lead.y = 520;
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(true);
    let t = 0;
    let top = 0;
    while (c.active && t < 20) {
      c.update(1 / 60, lead, false);
      top = Math.max(top, Math.hypot(c.ride.vx, c.ride.vy));
      // The follower rides behind the lead, the way the stream flows.
      if (c.active) expect(c.ride.bx).toBeLessThan(c.ride.ax);
      t += 1 / 60;
    }
    expect(c.active).toBe(false);
    expect(top).toBeCloseTo(def.speed, 0);
    expect(t).toBeLessThan(6);
    expect(t).toBeGreaterThan(3.5);
  });

  it('a tap lets go, and the same stream does not catch her again until she has left it', () => {
    const c = new Currents([def]);
    const lead = { x: 300, y: 500, vx: 300, vy: 0 };
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(true);
    c.ride.letGo = true;
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(false);
    for (let i = 0; i < 200; i++) c.update(1 / 60, lead, false);
    expect(c.active).toBe(false);
    lead.y = 800;
    c.update(1 / 60, lead, false);
    lead.y = 500;
    for (let i = 0; i < Math.ceil(CURRENT.cooldown * 60) + 2; i++) c.update(1 / 60, lead, false);
    expect(c.active).toBe(true);
  });

  it('does not catch her while she rides a creature', () => {
    const c = new Currents([def]);
    c.update(1 / 60, { x: 300, y: 500, vx: 0, vy: 0 }, true);
    expect(c.active).toBe(false);
  });

  it("the world's currents run through open water from end to end", () => {
    expect(WORLD.currents.length).toBe(2);
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    for (const d of WORLD.currents) {
      const p = buildPath(d.points);
      for (let i = 0; i < p.n; i++) {
        const x = p.pts[i * 2] as number;
        const y = p.pts[i * 2 + 1] as number;
        expect(y - d.radius).toBeGreaterThan(20);
        expect(y + d.radius).toBeLessThan(hf.groundY(x) - 40);
      }
    }
  });
});

describe('turtles riding the currents', () => {
  const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
  const tuning = { speed: 1000, leaveSpeed: CURRENT.turtleLeaveSpeed, gap: CURRENT.turtleGap };

  it('both currents span the same stretch: their ends line up by the kelp forest and by the sea-fan garden', () => {
    const out = WORLD.currents.find((c) => c.id === 'out')!;
    const home = WORLD.currents.find((c) => c.id === 'home')!;
    const outStart = out.points[0]!;
    const outEnd = out.points[out.points.length - 1]!;
    const homeStart = home.points[0]!;
    const homeEnd = home.points[home.points.length - 1]!;
    expect(Math.abs(outStart[0] - homeEnd[0])).toBeLessThan(150);
    expect(Math.abs(outEnd[0] - homeStart[0])).toBeLessThan(150);
    // One under the other, far enough apart that the end of one never catches a sister into the other.
    for (const [a, b] of [[outStart, homeEnd], [outEnd, homeStart]] as const) expect(Math.abs(a[1] - b[1])).toBeGreaterThan(out.radius + home.radius);
  });

  it('leave room to swim under them along the seabed, rocks included, without being caught', async () => {
    const { restingY, ROCK_SPREAD } = await import('../src/core/seabed.ts');
    const bumps = WORLD.rocks.filter((r) => r.collide).map((r) => ({ x: r.x, baseY: restingY(hf, r.x, r.w, ROCK_SPREAD) + (r.sink ?? 0), w: r.w * 0.9, h: r.h * 0.95 }));
    const ground = new Heightfield(WORLD.seabed, WORLD.width, 8, bumps);
    for (const c of WORLD.currents) {
      const path = buildPath(c.points);
      const at = { x: 0, y: 0, dx: 1, dy: 0 };
      for (let s = 0; s <= path.length; s += 20) {
        pointAt(path, s, at);
        // A sister's middle must stay this far below the stream's middle, her body about 30 under it.
        const caught = at.y + c.radius * CURRENT.catchAt;
        expect(ground.groundY(at.x) - caught, `${c.id} at x ${Math.round(at.x)}`).toBeGreaterThanOrEqual(160);
      }
    }
  });

  it('never appear out of nothing or vanish where they can be seen, wherever the player is', () => {
    for (const c of WORLD.currents) {
      const path = buildPath(c.points);
      // Look from many places along the stream, including right at its start and its end.
      for (let look = 0; look <= 1.0001; look += 0.1) {
        const at = { x: 0, y: 0, dx: 1, dy: 0 };
        pointAt(path, path.length * look, at);
        const box = { l: at.x - 1100, r: at.x + 1100, t: at.y - 600, b: at.y + 600 };
        const rs = createRiders(c.turtles, path);
        const seen = rs.map((r) => r.mode !== WAIT && r.x > box.l && r.x < box.r && r.y > box.t && r.y < box.b);
        let last = rs.map((r) => ({ x: r.x, y: r.y }));
        let rode = 0;
        for (let i = 0; i < 60 * 90; i++) {
          stepRiders(rs, path, tuning, 1 / 60, box, (x) => hf.groundY(x));
          rs.forEach((r, k) => {
            const now = r.mode !== WAIT && r.x > box.l && r.x < box.r && r.y > box.t && r.y < box.b;
            // Into sight only by swimming in from just outside; out of sight only by swimming off.
            if (now && !seen[k]) expect(Math.min(r.x - box.l, box.r - r.x, r.y - box.t, box.b - r.y)).toBeLessThan(40);
            if (!now && seen[k] && r.mode === WAIT) expect(Math.min((last[k] as { x: number }).x - box.l, box.r - (last[k] as { x: number }).x)).toBeLessThan(40);
            if (now) expect(r.y).toBeLessThan(hf.groundY(r.x));
            seen[k] = now;
          });
          last = rs.map((r) => ({ x: r.x, y: r.y }));
          if (rs.some((r) => r.mode === RIDE && r.s < 50)) rode++;
        }
        // Out of sight of the start, turtles keep joining the stream.
        if (look > 0.3) expect(rode).toBeGreaterThan(0);
      }
    }
  });
});
