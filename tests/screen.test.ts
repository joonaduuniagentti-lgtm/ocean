import { describe, expect, it } from 'vitest';
import { computeScreen } from '../src/core/screen.ts';
import { SCREEN } from '../src/config/tuning.ts';

describe('screen model', () => {
  it('fits 720 units to the height of a landscape phone', () => {
    const s = computeScreen(844, 390, 3, 1, SCREEN);
    expect(s.backingWidth).toBe(1688);
    expect(s.backingHeight).toBe(780);
    expect(s.viewHeight).toBeCloseTo(720, 5);
    expect(s.viewWidth).toBeCloseTo(720 * (844 / 390), 3);
    expect(s.portrait).toBe(false);
  });

  it('caps the long side at 1920 device pixels', () => {
    const s = computeScreen(1920, 1080, 2, 1, SCREEN);
    expect(Math.max(s.backingWidth, s.backingHeight)).toBeLessThanOrEqual(1920);
    expect(s.viewHeight).toBeCloseTo(720, 5);
  });

  it('applies the quality resolution scale', () => {
    const full = computeScreen(844, 390, 2, 1, SCREEN);
    const low = computeScreen(844, 390, 2, 0.7, SCREEN);
    expect(low.backingHeight).toBeCloseTo(full.backingHeight * 0.7, -1);
    expect(low.viewHeight).toBeCloseTo(720, 5);
  });

  it('clamps very wide and very narrow screens without letterboxing', () => {
    const wide = computeScreen(2400, 700, 1, 1, SCREEN);
    expect(wide.viewWidth).toBeCloseTo(1760, 3);
    expect(wide.viewHeight).toBeLessThan(720);
    const narrow = computeScreen(800, 700, 1, 1, SCREEN);
    expect(narrow.viewWidth).toBeCloseTo(960, 3);
    expect(narrow.viewHeight).toBeGreaterThan(720);
  });

  it('reports CSS pixels per unit for the DOM UI (48 CSS px ~ 90 units on a phone)', () => {
    const s = computeScreen(844, 390, 2, 1, SCREEN);
    expect(90 * s.cssPerUnit).toBeGreaterThan(47);
    expect(computeScreen(390, 844, 2, 1, SCREEN).portrait).toBe(true);
  });
});
