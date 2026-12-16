/**
 * Game time keeps up with real time on a slow phone (DECISIONS: frame time). Runs Phaser's own
 * frame timer with the game's loop settings and the game's per-frame step.
 */
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRAME } from '../src/config/tuning.ts';
import { stepSeconds } from '../src/core/frameTime.ts';

interface TimeStepLike {
  delta: number;
  deltaHistory: number[];
  deltaSmoothingMax: number;
  _target: number;
  callback: () => void;
  resetDelta(): void;
  step(time: number): void;
}

const require = createRequire(import.meta.url);
// Phaser does not export its sources by path, so load the file directly.
const TimeStep = require('../node_modules/phaser/src/core/TimeStep.js') as new (game: object, config: object) => TimeStepLike;

let now = 0;

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Seconds of game time during the first `wallMs` after the loop starts, at one frame per `frameMs`. */
function gameSeconds(config: object, frameMs: number, wallMs: number): number {
  vi.stubGlobal('window', { performance: { now: () => now } });
  now = 1000;
  const loop = new TimeStep({}, config);
  loop.callback = () => {};
  // What `start()` does, without requesting animation frames.
  for (let i = 0; i < loop.deltaSmoothingMax; i++) loop.deltaHistory[i] = loop._target;
  loop.resetDelta();
  let game = 0;
  for (let t = 0; t < wallMs; t += frameMs) {
    now += frameMs;
    loop.step(now);
    game += stepSeconds(loop.delta, FRAME.maxStepMs, 1);
  }
  return game;
}

const config = { target: FRAME.targetFps, panicMax: FRAME.startupCapFrames };

describe('frame time', () => {
  it('clamps a long frame and scales by the time scale', () => {
    expect(stepSeconds(16, FRAME.maxStepMs, 1)).toBeCloseTo(0.016);
    expect(stepSeconds(500, FRAME.maxStepMs, 1)).toBeCloseTo(FRAME.maxStepMs / 1000);
    expect(stepSeconds(20, FRAME.maxStepMs, 0.5)).toBeCloseTo(0.01);
    expect(stepSeconds(-3, FRAME.maxStepMs, 1)).toBe(0);
    expect(stepSeconds(Number.NaN, FRAME.maxStepMs, 1)).toBe(0);
  });

  it('runs in real time from the first frame at 15 and 30 frames a second', () => {
    expect(gameSeconds(config, 1000 / 15, 6000)).toBeGreaterThan(5.5);
    expect(gameSeconds(config, 1000 / 30, 6000)).toBeGreaterThan(5.7);
  });

  it('below 15 frames a second slows down only by the clamp, not by a startup cap', () => {
    // 7 frames a second: each step is clamped to 66 ms, so about 0.46 s of game per second.
    expect(gameSeconds(config, 150, 6000) / 6).toBeGreaterThan(0.4);
  });

  it("Phaser's default startup cap would crawl (why the game turns it off)", () => {
    expect(gameSeconds({ target: FRAME.targetFps }, 1000 / 15, 6000)).toBeLessThan(2);
  });
});
