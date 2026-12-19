/**
 * A hanging bell (world.bells): a sister swimming into it pushes it, it swings like a pendulum and
 * rings each time it turns at the end of a swing, softer and softer until it hangs still again.
 * The clapper lags behind the bell. Pure maths, unit tested.
 */

export interface BellTuning {
  /** Pull back toward hanging straight (rad/s² per rad of angle). */
  stiffness: number;
  /** How fast the swing dies down (per second). */
  damping: number;
  /** Swing speed a push adds (rad/s). */
  push: number;
  /** The swing never goes further than this (rad). */
  maxAngle: number;
  /** It rings when it turns further out than this (rad). */
  ringAngle: number;
  /** Seconds before a sister can push it again. */
  cooldown: number;
  /** A sister must swim at least this fast (units/s) to push it. */
  minSpeed: number;
  /** How the clapper follows the bell: its pull and its damping. */
  clapperStiffness: number;
  clapperDamping: number;
}

export interface BellState {
  angle: number;
  speed: number;
  clapper: number;
  clapperSpeed: number;
  cooldown: number;
  /** How hard the last ring was, 0..1 (for the sound and the ripples). */
  strength: number;
}

export function createBell(): BellState {
  return { angle: 0, speed: 0, clapper: 0, clapperSpeed: 0, cooldown: 0, strength: 0 };
}

/** A push by a sister swimming at `vx` (units/s, sign is the direction). True when it took. */
export function pushBell(b: BellState, vx: number, speed: number, p: BellTuning): boolean {
  if (b.cooldown > 0 || speed < p.minSpeed) return false;
  const dir = vx >= 0 ? 1 : -1;
  b.speed += dir * p.push;
  b.cooldown = p.cooldown;
  return true;
}

/** Advances the swing; true when it rings this step (it turned at the end of a big enough swing). */
export function stepBell(b: BellState, p: BellTuning, dt: number): boolean {
  if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);
  const before = b.speed;
  b.speed += (-p.stiffness * b.angle - p.damping * b.speed) * dt;
  b.angle += b.speed * dt;
  if (b.angle > p.maxAngle || b.angle < -p.maxAngle) {
    b.angle = Math.max(-p.maxAngle, Math.min(p.maxAngle, b.angle));
    b.speed = 0;
  }
  // The clapper hangs from the bell and lags behind it.
  b.clapperSpeed += (-p.clapperStiffness * (b.clapper - b.angle * 0.4) - p.clapperDamping * b.clapperSpeed) * dt;
  b.clapper += b.clapperSpeed * dt;
  const turned = before !== 0 && Math.sign(before) !== Math.sign(b.speed);
  if (turned && Math.abs(b.angle) > p.ringAngle) {
    b.strength = Math.min(1, Math.abs(b.angle) / p.maxAngle);
    // The clapper strikes the side and bounces back.
    b.clapperSpeed = -b.clapperSpeed * 0.5 - Math.sign(b.angle) * 1.2;
    return true;
  }
  return false;
}
