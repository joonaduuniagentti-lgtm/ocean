import { describe, expect, it } from 'vitest';
import { createHints, stepHints, type HintInput } from '../src/core/hints.ts';

const p = { steerTime: 1.2, swimMax: 15, tapDelay: 2, tapMax: 9 };
const input = (o: Partial<HintInput>): HintInput => ({ swimming: true, steering: false, creature: false, tapped: false, swimSeen: false, tapSeen: false, ...o });

function run(s: ReturnType<typeof createHints>, i: HintInput, seconds: number, events: string[]): void {
  for (let t = 0; t < seconds; t += 0.1) {
    const e = stepHints(s, i, p, 0.1);
    if (e) events.push(e);
  }
}

describe('first-run hints', () => {
  it('show "hold to swim" until the player steers, then "tap a creature" when one is near', () => {
    const s = createHints();
    const ev: string[] = [];
    run(s, input({ swimming: false }), 1, ev);
    expect(s.stage).toBe('off');
    run(s, input({}), 3, ev);
    expect(s.stage).toBe('swim');
    run(s, input({ steering: true }), 1.5, ev);
    expect(ev).toEqual(['swimDone']);
    run(s, input({ swimSeen: true }), 5, ev);
    expect(s.stage).toBe('waitTap');
    run(s, input({ swimSeen: true, creature: true }), 2.5, ev);
    expect(s.stage).toBe('tap');
    run(s, input({ swimSeen: true, creature: true, tapped: true }), 0.2, ev);
    expect(ev).toEqual(['swimDone', 'tapDone']);
    expect(s.stage).toBe('done');
  });

  it('never show again once seen, and give up after a while', () => {
    const s = createHints();
    const ev: string[] = [];
    run(s, input({ swimSeen: true, tapSeen: true }), 2, ev);
    expect(s.stage).toBe('done');
    const t = createHints();
    run(t, input({}), 16, ev);
    expect(ev).toEqual(['swimDone']);
    run(t, input({ swimSeen: true, creature: true }), 12, ev);
    expect(ev).toEqual(['swimDone', 'tapDone']);
  });
});
