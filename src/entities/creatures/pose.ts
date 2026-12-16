/**
 * How a creature's body is turned and mirrored on screen, from its state and its art pose
 * (see `ArtPose`). Shared by the renderer and by anything that needs a point on the body in
 * world space (ride hold points, tap targets). Pure and allocation-free.
 */
import type { ArtPose } from '../../core/content/schema.ts';
import { clamp, damp, dampAngle } from '../../core/math.ts';
import type { CreatureState } from '../behaviours/types.ts';

export interface BodyPose {
  /** Rotation in radians. */
  rot: number;
  /** Mirror signs: -1 flips that axis. `sx` can pass through 0 while turning around. */
  sx: number;
  sy: number;
}

/** Turn speed of the smoothed body angle, per second. */
const TURN_RATE = 8;
/** Seconds for a left/right turn of side-view art. */
const FLIP_TIME = 0.28;

/**
 * Advances the smoothed angle and flip of `c` (`drawRot`, `flip`) and writes the pose to `out`.
 * Call once per frame per creature; `dt` = 0 just reads the current pose.
 */
export function updatePose(c: CreatureState, pose: ArtPose, dt: number, out: BodyPose): void {
  const speed = Math.hypot(c.vx, c.vy);
  switch (pose) {
    case 'swim': {
      // Nose along the travel direction; when hovering, level out facing the way it faces.
      const want = speed > 14 || c.air ? c.heading : c.facing > 0 ? 0 : Math.PI;
      c.drawRot = dt > 0 ? dampAngle(c.drawRot, want, c.air ? 20 : TURN_RATE, dt) : c.drawRot;
      const left = Math.cos(c.drawRot) < 0;
      out.sx = 1;
      out.sy = left ? -1 : 1;
      out.rot = c.drawRot + Math.sin(c.phase + 1.2) * 0.06 * out.sy;
      break;
    }
    case 'side':
    case 'upright': {
      if (dt > 0) c.flip = approach(c.flip, c.facing, dt * (2 / FLIP_TIME));
      out.sx = c.flip;
      out.sy = 1;
      const want =
        pose === 'side'
          ? clamp(Math.atan2(c.vy, Math.max(Math.abs(c.vx), 30)) * 0.6, -0.45, 0.45) * c.facing
          : clamp(c.vx / 500, -0.22, 0.22) + Math.sin(c.phase * 0.5) * 0.04;
      c.drawRot = dt > 0 ? damp(c.drawRot, want, 4, dt) : c.drawRot;
      out.rot = c.drawRot;
      break;
    }
    default:
      out.sx = 1;
      out.sy = 1;
      c.drawRot = c.heading;
      out.rot = c.heading;
  }
  out.rot += c.spin;
}

function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

/**
 * A point given in body units (art facing right, scale 1) to world space, for a creature drawn
 * with `pose` at size `k` (its scale × size).
 */
export function bodyToWorld(c: CreatureState, p: BodyPose, k: number, lx: number, ly: number, out: { x: number; y: number }): void {
  const x = lx * k * (p.sx === 0 ? 0.001 : p.sx) * (1 + c.squash * 0.5);
  const y = ly * k * p.sy * (1 - c.squash);
  const cos = Math.cos(p.rot);
  const sin = Math.sin(p.rot);
  out.x = c.x + x * cos - y * sin;
  out.y = c.y + c.lift + x * sin + y * cos;
}
