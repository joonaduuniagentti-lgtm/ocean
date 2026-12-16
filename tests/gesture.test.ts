import { describe, expect, it } from 'vitest';
import { eventTimeMs, PointerTracker } from '../src/core/gesture.ts';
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

describe('tap timing on a janky phone', () => {
  it('uses the event time, so a quick tap handled after a long frame is still a tap', () => {
    // The finger is down for 120 ms, but a 300 ms frame delays the touchend handler: by the
    // handlers' own clock the touch lasted 420 ms. The event stamps say 120 ms.
    const g = new PointerTracker(GESTURE, 2);
    const downStamp = 1000;
    const upStamp = 1120;
    g.down(1, 100, 100, eventTimeMs(downStamp, 1005));
    expect(g.up(1, 100, 100, eventTimeMs(upStamp, 1425))).toBe(true);
  });

  it('a long hold whose events are handled together is still not a tap', () => {
    const g = new PointerTracker(GESTURE, 2);
    // Both handlers run in the same task after a long frame, but the finger was down 400 ms.
    g.down(1, 100, 100, eventTimeMs(1000, 1500));
    expect(g.up(1, 100, 100, eventTimeMs(1400, 1501))).toBe(false);
  });

  it('falls back to the handler clock when the stamp is missing or on another clock', () => {
    expect(eventTimeMs(1200, 1500)).toBe(1200);
    expect(eventTimeMs(undefined, 1500)).toBe(1500);
    expect(eventTimeMs(0, 1500)).toBe(1500);
    expect(eventTimeMs(Number.NaN, 1500)).toBe(1500);
    // An epoch-based stamp (old browsers) is far in the future of performance.now().
    expect(eventTimeMs(1.7e12, 1500)).toBe(1500);
    // A stamp from long ago cannot be this event's.
    expect(eventTimeMs(1000, 60_000)).toBe(60_000);
  });
});
