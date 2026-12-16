/**
 * First-run hints (wordless): a hand shows "touch and hold to swim" at the start of the first
 * dive, then "tap a creature" when one is close. Each is shown once. Pure and allocation-free.
 */
export type HintStage = 'off' | 'swim' | 'waitTap' | 'tap' | 'done';

export interface HintParams {
  /** Seconds of steering that show the player has got it. */
  steerTime: number;
  /** Longest the swim hint stays. */
  swimMax: number;
  /** Seconds after the swim hint before the tap hint may come. */
  tapDelay: number;
  /** Longest the tap hint stays. */
  tapMax: number;
}

export interface HintState {
  stage: HintStage;
  t: number;
  steered: number;
}

export interface HintInput {
  /** Free swimming (not the dock, the jump or a catch). */
  swimming: boolean;
  steering: boolean;
  /** A tappable creature is near the lead and on screen. */
  creature: boolean;
  /** The player tapped a creature this frame. */
  tapped: boolean;
  swimSeen: boolean;
  tapSeen: boolean;
}

export type HintEvent = 'swimDone' | 'tapDone' | null;

export function createHints(): HintState {
  return { stage: 'off', t: 0, steered: 0 };
}

export function stepHints(s: HintState, i: HintInput, p: HintParams, dt: number): HintEvent {
  if (!i.swimming) {
    if (s.stage !== 'done') s.stage = 'off';
    return null;
  }
  s.t += dt;
  switch (s.stage) {
    case 'off':
      s.t = 0;
      s.steered = 0;
      s.stage = !i.swimSeen ? 'swim' : !i.tapSeen ? 'waitTap' : 'done';
      return null;
    case 'swim':
      if (i.steering) s.steered += dt;
      if (s.steered >= p.steerTime || s.t >= p.swimMax) {
        s.stage = i.tapSeen ? 'done' : 'waitTap';
        s.t = 0;
        return 'swimDone';
      }
      return null;
    case 'waitTap':
      if (i.tapped) {
        s.stage = 'done';
        return 'tapDone';
      }
      if (i.creature && s.t >= p.tapDelay) {
        s.stage = 'tap';
        s.t = 0;
      }
      return null;
    case 'tap':
      if (i.tapped || s.t >= p.tapMax) {
        s.stage = 'done';
        return 'tapDone';
      }
      if (!i.creature) {
        s.stage = 'waitTap';
        s.t = 0;
      }
      return null;
    default:
      return null;
  }
}
