import { describe, expect, it } from 'vitest';
import { desiredSpeed, glide, integrate, speedOf, steerToward, type Mover } from '../src/core/steering.ts';
import { LEAD } from '../src/config/tuning.ts';

const dt = 1 / 60;

function run(m: Mover, tx: number, ty: number, seconds: number): void {
  for (let t = 0; t < seconds; t += dt) {
    steerToward(m, tx, ty, LEAD, dt);
    integrate(m, dt);
  }
}

describe('steering', () => {
  it('speed grows with distance up to the maximum and is zero inside the stop radius', () => {
    expect(desiredSpeed(LEAD.stopRadius - 1, LEAD)).toBe(0);
    expect(desiredSpeed(LEAD.stopRadius + 50, LEAD)).toBeLessThan(desiredSpeed(LEAD.stopRadius + 200, LEAD));
    expect(desiredSpeed(5000, LEAD)).toBe(LEAD.maxSpeed);
  });

  it('accelerates smoothly (no instant velocity)', () => {
    const m = { x: 0, y: 0, vx: 0, vy: 0 };
    steerToward(m, 2000, 0, LEAD, dt);
    expect(speedOf(m)).toBeLessThanOrEqual(LEAD.accel * dt + 1e-9);
    expect(speedOf(m)).toBeGreaterThan(0);
  });

  it('stops about the stop radius short of the finger', () => {
    const m = { x: 0, y: 0, vx: 0, vy: 0 };
    run(m, 1000, 300, 8);
    const d = Math.hypot(1000 - m.x, 300 - m.y);
    expect(d).toBeGreaterThan(LEAD.stopRadius * 0.7);
    expect(d).toBeLessThan(LEAD.stopRadius * 1.3);
    expect(speedOf(m)).toBeLessThan(5);
  });

  it('never exceeds the top speed', () => {
    const m = { x: 0, y: 0, vx: 0, vy: 0 };
    let max = 0;
    for (let t = 0; t < 4; t += dt) {
      steerToward(m, m.x + 5000, 0, LEAD, dt);
      integrate(m, dt);
      max = Math.max(max, speedOf(m));
    }
    expect(max).toBeLessThanOrEqual(LEAD.maxSpeed + 1e-6);
  });

  it('glides to a stop when released', () => {
    const m = { x: 0, y: 0, vx: 300, vy: 0 };
    for (let t = 0; t < 6; t += dt) {
      glide(m, LEAD, dt);
      integrate(m, dt);
    }
    expect(speedOf(m)).toBe(0);
    expect(m.x).toBeGreaterThan(100);
  });

  it('turns gradually rather than reversing instantly', () => {
    const m = { x: 0, y: 0, vx: 300, vy: 0 };
    steerToward(m, -3000, 0, LEAD, dt);
    expect(m.vx).toBeGreaterThan(250);
  });
});
