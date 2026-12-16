import { describe, expect, it } from 'vitest';
import { PointerTracker } from '../src/core/gesture.ts';
import { GESTURE } from '../src/config/tuning.ts';

describe('tap vs steer', () => {
  it('starts steering immediately on touch-down', () => {
    const g = new PointerTracker(GESTURE, 2);
    g.down(1, 100, 100, 0);
    expect(g.steeringId).toBe(1);
  });

  it('a short, still touch is a tap', () => {
    const g = new PointerTracker(GESTURE, 2);
    g.down(1, 100, 100, 0);
    expect(g.up(1, 110, 104, 200)).toBe(true);
    expect(g.tapX).toBe(110);
    expect(g.steeringId).toBe(-1);
  });

  it('a long touch or one that moved 20 CSS px is not a tap', () => {
    const g = new PointerTracker(GESTURE, 2);
    g.down(1, 100, 100, 0);
    expect(g.up(1, 100, 100, 300)).toBe(false);
    g.down(2, 100, 100, 1000);
    g.move(2, 141, 100); // 41 device px = 20.5 CSS px at 2x
    expect(g.up(2, 100, 100, 1100)).toBe(false);
    g.down(3, 100, 100, 2000);
    g.move(3, 138, 100); // 19 CSS px
    expect(g.up(3, 138, 100, 2100)).toBe(true);
  });

  it('a second finger can tap while the first one steers', () => {
    const g = new PointerTracker(GESTURE, 1);
    g.down(1, 100, 100, 0);
    g.move(1, 400, 300);
    g.down(2, 600, 200, 500);
    expect(g.steeringId).toBe(1);
    expect(g.up(2, 600, 200, 600)).toBe(true);
    expect(g.steeringId).toBe(1);
  });

  it('a held second finger takes over steering when the first lifts', () => {
    const g = new PointerTracker(GESTURE, 1);
    g.down(1, 100, 100, 0);
    g.down(2, 600, 200, 100);
    g.up(1, 100, 100, 500);
    expect(g.steeringId).toBe(2);
    const p = { x: 0, y: 0 };
    expect(g.steeringPosition(p)).toBe(true);
    expect(p.x).toBe(600);
  });

  it('a fresh second finger takes over once it is held past the tap time', () => {
    const g = new PointerTracker(GESTURE, 1);
    g.down(1, 100, 100, 0);
    g.down(2, 600, 200, 400);
    g.up(1, 100, 100, 450);
    expect(g.steeringId).toBe(-1);
    g.update(700);
    expect(g.steeringId).toBe(2);
  });
});
