/**
 * The shark (DESIGN §9) as a pure state machine: no rendering, no randomness of its own (the
 * caller passes a random source), no allocations per step.
 *
 * away → warning → patrol → notice → chase ⇄ lunge → (search) → leave → away
 *
 * - away: no shark. The first visit of a dive comes after `firstDelay`, later ones every
 *   `intervalMin..intervalMax` seconds; a visit waits while the sisters are somewhere the shark
 *   cannot go.
 * - warning: the shark is still off screen; the game shows its shadow and an edge indicator.
 * - patrol: calm passes across the sisters' area; it sees only in a cone in front of it, so it
 *   can be passed from behind or at a distance.
 * - notice: it stops and turns toward a sister it saw: time to react.
 * - chase: a little faster than the sisters in a straight line, but it turns clumsily.
 * - lunge: close behind a sister and lined up, it opens its mouth and gains a little speed
 *   (eased, never a jump in speed).
 * A catch needs real contact: the mouth touching a sister's body (her collision circles), in a
 * chase or a lunge. All turning is smooth (the turn rate itself eases in and out), and the seabed
 * and the surface are steered away from in good time rather than bumped into.
 * - search: it lost them (hidden, or out of sight) and sniffs around the last place it saw them.
 * - leave: it gives up (after `giveUpTime` without seeing them, after `maxChase` seconds of
 *   chasing in all, after its visit time, or near a
 *   guard such as a dolphin) and swims out of view.
 */
import { clamp, wrapAngle } from './math.ts';

export type SharkPhase = 'away' | 'warning' | 'patrol' | 'notice' | 'chase' | 'lunge' | 'search' | 'leave' | 'caught';

export interface SharkParams {
  firstDelay: number;
  intervalMin: number;
  intervalMax: number;
  /** A visit ends after this long without a catch. */
  visitTime: number;
  warningTime: number;
  /** Retry delay when a visit cannot start (the sisters are out of reach). */
  retryDelay: number;
  patrolSpeed: number;
  chaseSpeed: number;
  searchSpeed: number;
  leaveSpeed: number;
  /** Speed change per second. */
  accel: number;
  patrolTurnRate: number;
  /** Clumsy turning while chasing, radians per second. */
  chaseTurnRate: number;
  noticeTurnRate: number;
  /** Fraction of speed lost while turning at the full chase turn rate. */
  turnSlowdown: number;
  visionRange: number;
  visionHalfAngle: number;
  chaseVisionRange: number;
  chaseHalfAngle: number;
  noticeTime: number;
  giveUpTime: number;
  /** It gives up a chase after this many seconds in all (chasing and lunging), seen or not. */
  maxChase: number;
  lungeRange: number;
  lungeHalfAngle: number;
  lungeTime: number;
  lungeSpeed: number;
  /** Speed change per second toward the lunge speed (it gains speed smoothly). */
  lungeAccel: number;
  /** Reach of the mouth: contact when this close to a sister's body circle (units). */
  biteRadius: number;
  /** How quickly the turn rate itself changes (radians per second, per second). */
  turnAccel: number;
  /** Turn rate per radian of heading error (before the limit of the phase). */
  turnGain: number;
  /** Starts levelling out this far above the seabed or below the surface. */
  clearance: number;
  /** Half the body length, and the distance from the centre to the mouth. */
  halfLength: number;
  mouth: number;
  /** The mouth sits this far below the body's axis. */
  mouthDown: number;
  halfHeight: number;
  /** Deepest the shark's belly may go (world y). */
  maxY: number;
  /** Distance kept from the seabed and the surface. */
  seabedGap: number;
  surfaceGap: number;
  /** How far beyond the view edge it starts and when it is gone. */
  enterOffset: number;
  exitMargin: number;
  /** Half the length of a patrol pass beyond the sisters. */
  passLength: number;
  /** Steepest climb or dive, radians from horizontal (a big clumsy fish). */
  maxPitch: number;
  searchRadius: number;
  /** It turns away within this fraction of a guard's radius. */
  guardScare: number;
}

export interface SharkTarget {
  x: number;
  y: number;
  /** Can be seen: not hidden, not guarded, somewhere the shark can go. */
  visible: boolean;
  /**
   * Her body as circles (x, y, radius triplets, `npts` of them) for the contact test; without
   * them a circle of `SHARK_DEFAULT_BODY` round (x, y) is used.
   */
  pts?: Float64Array;
  npts?: number;
}

/** Body radius of a target that gives no body circles. */
export const SHARK_DEFAULT_BODY = 40;

export interface SharkInput {
  dt: number;
  calm: boolean;
  targets: readonly SharkTarget[];
  view: { left: number; top: number; width: number; height: number };
  /** Guard creatures (dolphins): positions and radii, `guardCount` of them. */
  guardX: Float64Array;
  guardY: Float64Array;
  guardR: Float64Array;
  guardCount: number;
  /** A visit may start (the sisters are somewhere the shark can reach). */
  canVisit: boolean;
}

export interface SharkWorld {
  /** Patrol region in world units (its bottom is also a depth limit). */
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  groundY(x: number): number;
}

export interface SharkState {
  phase: SharkPhase;
  /** Seconds in the current phase. */
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  speed: number;
  /** Seconds until the next visit (while away). */
  nextVisit: number;
  /** Seconds since the visit's patrol began. */
  visitT: number;
  /** Side it comes from: -1 left, 1 right. */
  side: number;
  entryY: number;
  /** Patrol pass target. */
  passX: number;
  passDir: number;
  /** Sister it is after, the last place it saw her and how long ago. */
  target: number;
  lastX: number;
  lastY: number;
  unseen: number;
  /** Seconds spent chasing (and lunging) this visit. */
  chased: number;
  searchDir: number;
  /** Index of the sister caught, or -1. */
  caught: number;
  /** Turn rate used this step (for animation), radians per second. */
  turning: number;
  /** Current turn rate (signed, radians per second); it eases toward what the phase wants. */
  turnVel: number;
}

export function createShark(p: SharkParams): SharkState {
  return {
    phase: 'away', t: 0, x: -1e5, y: 0, vx: 0, vy: 0, heading: 0, speed: 0, nextVisit: p.firstDelay, visitT: 0,
    side: 1, entryY: 0, passX: 0, passDir: 1, target: -1, lastX: 0, lastY: 0, unseen: 0, chased: 0, searchDir: 1, caught: -1, turning: 0, turnVel: 0,
  };
}

/** A new dive: no shark for `firstDelay` seconds. */
export function resetShark(s: SharkState, p: SharkParams): void {
  s.phase = 'away';
  s.t = 0;
  s.nextVisit = p.firstDelay;
  s.caught = -1;
  s.target = -1;
  s.speed = 0;
  s.turnVel = 0;
  s.x = -1e5;
}

function setPhase(s: SharkState, phase: SharkPhase): void {
  s.phase = phase;
  s.t = 0;
}

/** Whether the shark is in the water (drawn and dangerous). */
export function sharkPresent(s: SharkState): boolean {
  return s.phase !== 'away' && s.phase !== 'warning';
}

/** Mouth position (on the belly side of the nose, whichever way it faces). */
export function sharkMouth(s: SharkState, p: SharkParams, out: { x: number; y: number }): void {
  const c = Math.cos(s.heading);
  const sn = Math.sin(s.heading);
  // Facing left the art is mirrored top to bottom, so "below the axis" stays below.
  const down = (c >= 0 ? 1 : -1) * p.mouthDown;
  out.x = s.x + c * p.mouth - sn * down;
  out.y = s.y + sn * p.mouth + c * down;
}

const mouthPt = { x: 0, y: 0 };

/** Does the mouth touch the target's body? */
export function sharkTouches(s: SharkState, t: SharkTarget, p: SharkParams): boolean {
  if (!t.visible) return false;
  sharkMouth(s, p, mouthPt);
  const pts = t.pts;
  const n = pts ? Math.min(t.npts ?? 0, Math.floor(pts.length / 3)) : 0;
  if (!pts || n === 0) return Math.hypot(t.x - mouthPt.x, t.y - mouthPt.y) < SHARK_DEFAULT_BODY + p.biteRadius;
  for (let i = 0; i < n; i++) {
    const r = (pts[i * 3 + 2] as number) + p.biteRadius;
    const dx = (pts[i * 3] as number) - mouthPt.x;
    const dy = (pts[i * 3 + 1] as number) - mouthPt.y;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

/** Can the shark see a target: in range and inside its forward cone. */
export function sharkSees(s: SharkState, t: SharkTarget, range: number, halfAngle: number, p: SharkParams): boolean {
  if (!t.visible) return false;
  // Eyes are near the head.
  const ex = s.x + Math.cos(s.heading) * p.halfLength * 0.6;
  const ey = s.y + Math.sin(s.heading) * p.halfLength * 0.6;
  const dx = t.x - ex;
  const dy = t.y - ey;
  const d = Math.hypot(dx, dy);
  if (d > range) return false;
  if (d < 1) return true;
  return Math.abs(wrapAngle(Math.atan2(dy, dx) - s.heading)) <= halfAngle;
}

function nearestSeen(s: SharkState, input: SharkInput, range: number, halfAngle: number, p: SharkParams): number {
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  for (let i = 0; i < input.targets.length; i++) {
    const t = input.targets[i] as SharkTarget;
    if (!sharkSees(s, t, range, halfAngle, p)) continue;
    const d = Math.hypot(t.x - s.x, t.y - s.y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Keeps a direction within `max` radians of horizontal, keeping left or right. */
export function limitPitch(a: number, max: number): number {
  const right = Math.cos(a) >= 0;
  const pitch = right ? wrapAngle(a) : wrapAngle(Math.PI - a);
  const p = clamp(pitch, -max, max);
  return right ? p : Math.PI - p;
}

/** Lowest its centre may go here: its depth limit and a gap above the seabed under it and ahead. */
function floorAt(s: SharkState, p: SharkParams, world: SharkWorld): number {
  const nose = s.x + Math.cos(s.heading) * p.halfLength;
  const ground = Math.min(world.groundY(s.x), world.groundY(nose));
  return Math.min(Math.min(p.maxY, world.bottom) - p.halfHeight, ground - p.seabedGap);
}

/**
 * Levels a wanted direction out near the seabed and the surface, in good time and gradually, so
 * the shark glides along them instead of bumping into them.
 */
function clearOf(s: SharkState, want: number, p: SharkParams, world: SharkWorld): number {
  const floor = floorAt(s, p, world);
  const top = world.top + p.surfaceGap;
  const right = Math.cos(want) >= 0;
  const flat = right ? 0 : Math.PI;
  const sn = Math.sin(want);
  let k = 0;
  if (sn > 0) k = clamp((s.y - (floor - p.clearance)) / p.clearance, 0, 1);
  else if (sn < 0) k = clamp((top + p.clearance - s.y) / p.clearance, 0, 1);
  return k > 0 ? want + wrapAngle(flat - want) * k : want;
}

/**
 * Turns the heading toward an angle. The turn rate eases toward what the error asks for (up to
 * `rate`), so turns start and end smoothly. Returns the rate actually used.
 */
function turnToward(s: SharkState, wantRaw: number, rate: number, dt: number, p: SharkParams, world: SharkWorld): number {
  const want = clearOf(s, limitPitch(wantRaw, p.maxPitch), p, world);
  const diff = wrapAngle(want - s.heading);
  const wantVel = clamp(diff * p.turnGain, -rate, rate);
  const dv = p.turnAccel * dt;
  s.turnVel = clamp(wantVel, s.turnVel - dv, s.turnVel + dv);
  let step = s.turnVel * dt;
  // Never overshoot the wanted direction.
  if ((diff >= 0 && step > diff) || (diff < 0 && step < diff)) {
    step = diff;
    s.turnVel = dt > 0 ? diff / dt : 0;
  }
  s.heading = wrapAngle(s.heading + step);
  return dt > 0 ? Math.abs(step) / dt : 0;
}

function approachSpeed(s: SharkState, want: number, p: SharkParams, dt: number, accel = p.accel): void {
  const step = accel * dt;
  s.speed = s.speed < want ? Math.min(want, s.speed + step) : Math.max(want, s.speed - step * 1.3);
}

function move(s: SharkState, p: SharkParams, world: SharkWorld, dt: number): void {
  s.vx = Math.cos(s.heading) * s.speed;
  s.vy = Math.sin(s.heading) * s.speed;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  // Never below its depth limit, never into the seabed, never out of the water (a safety net:
  // the steering above levels out well before).
  const floor = floorAt(s, p, world);
  const top = world.top + p.surfaceGap;
  if (s.y > floor) s.y = floor;
  if (s.y < top) s.y = top;
}

/** The first sister the mouth touches, or -1. */
/** Which sister its mouth touches (-1: none). Only one it can see: hidden or guarded sisters, and
 * any it is not hunting, are safe even if it brushes past them. */
function touching(s: SharkState, input: SharkInput, p: SharkParams): number {
  for (let i = 0; i < input.targets.length; i++) {
    const t = input.targets[i] as SharkTarget;
    if (t.visible && sharkTouches(s, t, p)) return i;
  }
  return -1;
}

function guardNear(s: SharkState, input: SharkInput, p: SharkParams): number {
  for (let i = 0; i < input.guardCount; i++) {
    const d = Math.hypot((input.guardX[i] as number) - s.x, (input.guardY[i] as number) - s.y);
    if (d < (input.guardR[i] as number) * p.guardScare) return i;
  }
  return -1;
}

/** Gives up: picks once which way to swim off (away from a guard, else away from the lead). */
function startLeave(s: SharkState, input: SharkInput, p: SharkParams): void {
  setPhase(s, 'leave');
  const g = guardNear(s, input, p);
  const lead = input.targets[0];
  if (g >= 0) s.passDir = s.x >= (input.guardX[g] as number) ? 1 : -1;
  else if (lead) s.passDir = s.x >= lead.x ? 1 : -1;
  else s.passDir = s.side;
}

/** One simulation step. Mutates `s`; allocates nothing. */
export function stepShark(s: SharkState, input: SharkInput, p: SharkParams, world: SharkWorld, random: () => number): void {
  const dt = input.dt;
  s.t += dt;
  s.turning = 0;
  const v = input.view;
  const lead = input.targets[0];

  if (input.calm && s.phase !== 'away' && s.phase !== 'leave' && s.phase !== 'caught') {
    if (s.phase === 'warning') {
      setPhase(s, 'away');
      s.nextVisit = p.intervalMin;
    } else startLeave(s, input, p);
  }

  switch (s.phase) {
    case 'away': {
      if (input.calm) return;
      s.nextVisit -= dt;
      if (s.nextVisit > 0) return;
      if (!input.canVisit || !lead) {
        s.nextVisit = p.retryDelay;
        return;
      }
      // Come from the side with room in the patrol region.
      let side = random() < 0.5 ? -1 : 1;
      const edge = (sd: number): number => (sd < 0 ? v.left - p.enterOffset : v.left + v.width + p.enterOffset);
      if (edge(side) < world.x0 - 600 || edge(side) > world.x1 + 600) side = -side;
      s.side = side;
      const floor = Math.min(Math.min(p.maxY, world.bottom) - p.halfHeight, world.groundY(lead.x) - p.seabedGap);
      s.entryY = clamp(lead.y + (random() - 0.5) * 260, world.top + p.surfaceGap, floor);
      s.caught = -1;
      s.chased = 0;
      s.target = -1;
      setPhase(s, 'warning');
      return;
    }
    case 'warning': {
      // Waiting just off screen on its side, keeping up with the moving view.
      s.x = s.side < 0 ? v.left - p.enterOffset - p.halfLength : v.left + v.width + p.enterOffset + p.halfLength;
      s.y = s.entryY;
      s.heading = s.side < 0 ? 0 : Math.PI;
      s.speed = 0;
      if (s.t >= p.warningTime) {
        setPhase(s, 'patrol');
        s.visitT = 0;
        s.turnVel = 0;
        s.speed = p.patrolSpeed;
        s.passDir = -s.side;
        s.passX = (lead?.x ?? s.x) + s.passDir * p.passLength;
      }
      return;
    }
    case 'caught':
      // Glides on a little with the catch, slowing down.
      approachSpeed(s, 0, p, dt, p.accel * 1.5);
      move(s, p, world, dt);
      return;
    default:
      break;
  }

  if (s.phase !== 'leave' && guardNear(s, input, p) >= 0) startLeave(s, input, p);

  switch (s.phase) {
    case 'patrol': {
      s.visitT += dt;
      // Pass across the sisters' area, then turn and pass back.
      if ((s.passDir > 0 && s.x > s.passX) || (s.passDir < 0 && s.x < s.passX)) {
        s.passDir = -s.passDir;
        s.passX = (lead?.x ?? s.x) + s.passDir * p.passLength;
        s.entryY = clamp((lead?.y ?? s.y) + (random() - 0.5) * 200, world.top + p.surfaceGap, p.maxY - p.halfHeight);
      }
      const want = Math.atan2(s.entryY - s.y, s.passX - s.x);
      s.turning = turnToward(s, want, p.patrolTurnRate, dt, p, world);
      approachSpeed(s, p.patrolSpeed, p, dt);
      move(s, p, world, dt);
      const seen = nearestSeen(s, input, p.visionRange, p.visionHalfAngle, p);
      if (seen >= 0) {
        const t = input.targets[seen] as SharkTarget;
        s.target = seen;
        s.lastX = t.x;
        s.lastY = t.y;
        s.unseen = 0;
        setPhase(s, 'notice');
      } else if (s.visitT >= p.visitTime) startLeave(s, input, p);
      return;
    }
    case 'notice': {
      const t = input.targets[s.target];
      if (!t || !t.visible) {
        setPhase(s, 'search');
        return;
      }
      s.lastX = t.x;
      s.lastY = t.y;
      s.turning = turnToward(s, Math.atan2(t.y - s.y, t.x - s.x), p.noticeTurnRate, dt, p, world);
      // Slows down while it turns to look (no full stop: it keeps gliding).
      approachSpeed(s, p.patrolSpeed * 0.55, p, dt);
      move(s, p, world, dt);
      if (s.t >= p.noticeTime) {
        s.unseen = 0;
        setPhase(s, 'chase');
      }
      return;
    }
    case 'chase': {
      s.chased += dt;
      if (s.chased >= p.maxChase) {
        startLeave(s, input, p);
        return;
      }
      const seen = nearestSeen(s, input, p.chaseVisionRange, p.chaseHalfAngle, p);
      if (seen >= 0) {
        const t = input.targets[seen] as SharkTarget;
        s.target = seen;
        s.lastX = t.x;
        s.lastY = t.y;
        s.unseen = 0;
      } else {
        s.unseen += dt;
      }
      const want = Math.atan2(s.lastY - s.y, s.lastX - s.x);
      s.turning = turnToward(s, want, p.chaseTurnRate, dt, p, world);
      const slow = 1 - p.turnSlowdown * clamp(s.turning / p.chaseTurnRate, 0, 1);
      approachSpeed(s, p.chaseSpeed * slow, p, dt);
      move(s, p, world, dt);
      const hit = touching(s, input, p);
      if (hit >= 0) {
        s.caught = hit;
        setPhase(s, 'caught');
        return;
      }
      if (s.unseen >= p.giveUpTime) {
        startLeave(s, input, p);
        return;
      }
      if (seen < 0 && Math.hypot(s.lastX - s.x, s.lastY - s.y) < p.halfLength) {
        setPhase(s, 'search');
        return;
      }
      if (seen >= 0) {
        const t = input.targets[seen] as SharkTarget;
        sharkMouth(s, p, mouthPt);
        const d = Math.hypot(t.x - mouthPt.x, t.y - mouthPt.y);
        const off = Math.abs(wrapAngle(Math.atan2(t.y - s.y, t.x - s.x) - s.heading));
        if (d < p.lungeRange && off < p.lungeHalfAngle) setPhase(s, 'lunge');
      }
      return;
    }
    case 'lunge': {
      s.chased += dt;
      // Mouth open, still steering after her (as clumsily as in the chase), a little faster.
      const t = input.targets[s.target];
      if (t && t.visible) {
        s.lastX = t.x;
        s.lastY = t.y;
      }
      s.turning = turnToward(s, Math.atan2(s.lastY - s.y, s.lastX - s.x), p.chaseTurnRate, dt, p, world);
      approachSpeed(s, p.lungeSpeed, p, dt, p.lungeAccel);
      move(s, p, world, dt);
      const hit = touching(s, input, p);
      if (hit >= 0) {
        s.caught = hit;
        setPhase(s, 'caught');
        return;
      }
      if (s.t >= p.lungeTime) {
        // Missed: back to the chase, easing down to its chase speed (no sudden stop).
        setPhase(s, 'chase');
      }
      return;
    }
    case 'search': {
      s.unseen += dt;
      const tx = s.lastX + s.searchDir * p.searchRadius;
      const ty = s.lastY;
      // Sniffs to and fro past the last place it saw them (turning only once it is past).
      if ((s.searchDir > 0 && s.x > tx) || (s.searchDir < 0 && s.x < tx)) s.searchDir = -s.searchDir;
      s.turning = turnToward(s, Math.atan2(ty - s.y, tx - s.x), p.patrolTurnRate, dt, p, world);
      approachSpeed(s, p.searchSpeed, p, dt);
      move(s, p, world, dt);
      const seen = nearestSeen(s, input, p.visionRange, p.visionHalfAngle, p);
      if (seen >= 0) {
        s.target = seen;
        setPhase(s, 'notice');
        // A shorter beat the second time.
        s.t = p.noticeTime * 0.5;
      } else if (s.unseen >= p.giveUpTime) startLeave(s, input, p);
      return;
    }
    case 'leave': {
      // Away from the sisters (and from any guard), out of view.
      const g = guardNear(s, input, p);
      const want = Math.atan2(-0.15, s.passDir);
      // Scared of a guard it turns quickly; otherwise it just drifts off.
      s.turning = turnToward(s, want, g >= 0 ? p.noticeTurnRate * 1.5 : p.patrolTurnRate * 1.5, dt, p, world);
      approachSpeed(s, p.leaveSpeed, p, dt);
      move(s, p, world, dt);
      const out = s.x < v.left - p.exitMargin - p.halfLength || s.x > v.left + v.width + p.exitMargin + p.halfLength;
      if (out || s.t > 30) {
        setPhase(s, 'away');
        s.nextVisit = p.intervalMin + random() * (p.intervalMax - p.intervalMin);
        s.x = -1e5;
        s.speed = 0;
      }
      return;
    }
    default:
      return;
  }
}
