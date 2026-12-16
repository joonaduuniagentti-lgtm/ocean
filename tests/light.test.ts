import { describe, expect, it } from 'vitest';
import { ambientFor, createLamp, darknessAt, flickerLevel, inBeam, liftColor, stepLamp, type LampParams } from '../src/core/light.ts';
import { mulRgb } from '../src/core/color.ts';

const dark = { from: 17, full: 30, night: 0x2a4e7e };
const lamp: LampParams = { onBelow: 28, offAbove: 24, flickerTime: 0.4, fadeOut: 0.3 };

describe('darkness by depth', () => {
  it('is daylight above `from`, night below `full`, smooth between', () => {
    expect(darknessAt(5, dark)).toBe(0);
    expect(darknessAt(40, dark)).toBe(1);
    const mid = darknessAt(23.5, dark);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
    expect(ambientFor(0, dark)).toBe(0xffffff);
    expect(ambientFor(1, dark)).toBe(0x2a4e7e);
  });

  it('lifted colours come back exactly (within rounding) after the multiply', () => {
    const water = 0x071a38;
    for (const d of [0, 0.3, 0.7, 1]) {
      const a = ambientFor(d, dark);
      const back = mulRgb(liftColor(water, a), a);
      for (const shift of [16, 8, 0]) expect(Math.abs(((back >> shift) & 255) - ((water >> shift) & 255))).toBeLessThanOrEqual(1);
    }
    expect(liftColor(0x123456, 0xffffff)).toBe(0x123456);
    expect(liftColor(0xffffff, 0x808080)).toBe(0xffffff);
  });
});

describe('headlamps', () => {
  it('click on below 28 m and off only above 24 m (hysteresis)', () => {
    const s = createLamp();
    const events: number[] = [];
    const swimTo = (depth: number, seconds = 1): void => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        const e = stepLamp(s, depth, false, lamp, 1 / 60);
        if (e !== 0) events.push(e);
      }
    };
    swimTo(20);
    expect(s.on).toBe(false);
    swimTo(28.5);
    expect(s.on).toBe(true);
    expect(s.level).toBe(1);
    // Hovering around the switch depth does not make them blink.
    for (const d of [27, 26, 28.2, 25, 27.5, 24.5]) swimTo(d, 0.3);
    expect(s.on).toBe(true);
    swimTo(23);
    expect(s.on).toBe(false);
    expect(s.level).toBe(0);
    expect(events).toEqual([1, -1]);
  });

  it('switch on in dark areas whatever the depth', () => {
    const s = createLamp();
    expect(stepLamp(s, 22, true, lamp, 1 / 60)).toBe(1);
    expect(stepLamp(s, 22, true, lamp, 1 / 60)).toBe(0);
    expect(stepLamp(s, 22, false, lamp, 1 / 60)).toBe(-1);
  });

  it('flicker on: bright, dip, bright, then steady', () => {
    expect(flickerLevel(0.1)).toBeGreaterThan(0.3);
    expect(flickerLevel(0.25)).toBeLessThan(0.3);
    expect(flickerLevel(0.55)).toBeGreaterThan(0.4);
    expect(flickerLevel(1.2)).toBe(1);
  });

  it('beam test: inside the cone near the axis, nothing behind or outside', () => {
    const cos15 = Math.cos((15 * Math.PI) / 180);
    expect(inBeam(200, 0, 0, 0, 1, 0, 600, cos15)).toBeGreaterThan(0.5);
    expect(inBeam(-50, 0, 0, 0, 1, 0, 600, cos15)).toBe(0);
    expect(inBeam(200, 120, 0, 0, 1, 0, 600, cos15)).toBe(0);
    expect(inBeam(700, 0, 0, 0, 1, 0, 600, cos15)).toBe(0);
  });
});
