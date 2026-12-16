import { describe, expect, it } from 'vitest';
import { mixFor, noteHz, type Mix } from '../src/core/audioMix.ts';
import { AUDIO } from '../src/config/tuning.ts';

const out = (): Mix => ({ sea: 0, seaCutoff: 0, shallow: 0, deep: 0, tension: 0, pulseRate: 0 });

describe('soundtrack mix', () => {
  it('the bright pad plays in lit water, the dark one in the deep, crossfading with depth', () => {
    const shallow = mixFor({ depth: 4, tension: 0, dock: false }, AUDIO.mix, out());
    const deep = mixFor({ depth: 40, tension: 0, dock: false }, AUDIO.mix, out());
    expect(shallow.shallow).toBeGreaterThan(0.9);
    expect(shallow.deep).toBe(0);
    expect(deep.deep).toBeGreaterThan(0.9);
    expect(deep.shallow).toBe(0);
    expect(deep.seaCutoff).toBeLessThan(shallow.seaCutoff);
    const mid = mixFor({ depth: 22, tension: 0, dock: false }, AUDIO.mix, out());
    expect(mid.shallow).toBeGreaterThan(0.1);
    expect(mid.deep).toBeGreaterThan(0.1);
  });

  it('the shark brings in its pulse, beating faster, and ducks the pads', () => {
    const calm = mixFor({ depth: 5, tension: 0, dock: false }, AUDIO.mix, out());
    const chase = mixFor({ depth: 5, tension: 1, dock: false }, AUDIO.mix, out());
    expect(calm.tension).toBe(0);
    expect(chase.tension).toBe(1);
    expect(chase.pulseRate).toBeGreaterThan(calm.pulseRate);
    expect(chase.shallow).toBeLessThan(calm.shallow * 0.6);
  });

  it('on the dock the surf is loudest', () => {
    const dock = mixFor({ depth: 0, tension: 0, dock: true }, AUDIO.mix, out());
    const sea = mixFor({ depth: 3, tension: 0, dock: false }, AUDIO.mix, out());
    expect(dock.sea).toBeGreaterThan(sea.sea);
  });

  it('notes are equal-tempered', () => {
    expect(noteHz(440, 12)).toBeCloseTo(880);
    expect(noteHz(440, 7)).toBeCloseTo(659.26, 1);
  });
});
