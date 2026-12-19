/**
 * Turtles riding a sea current (DESIGN §7), so that nobody ever sees one appear out of nothing or
 * vanish: a turtle rides the stream to its end, swims on out of it on its own until it is out of
 * sight, and only then waits to join the stream again at its start, which it does only while the
 * start is out of sight too. Pure maths, unit tested.
 */
import { pointAt, type CurrentPath, type PathPoint } from './current.ts';

export const RIDE = 0;
export const LEAVE = 1;
export const WAIT = 2;

export interface CurrentRider {
  mode: number;
  /** Distance along the stream while riding. */
  s: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which way it faces (1 right, -1 left) and its heading (radians, for drawing). */
  facing: number;
  angle: number;
}

/** A box (the view with a margin): things outside it cannot be seen. */
export interface SightBox {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface RiderTuning {
  /** Riding speed along the stream (units/s). */
  speed: number;
  /** Swimming speed after leaving the stream (units/s), reached gently. */
  leaveSpeed: number;
  /** How close behind another riding turtle one may join (units along the stream). */
  gap: number;
}

const pt: PathPoint = { x: 0, y: 0, dx: 1, dy: 0 };

const inSight = (x: number, y: number, box: SightBox): boolean => x > box.l && x < box.r && y > box.t && y < box.b;

/** `n` turtles spread evenly along the stream, all riding. */
export function createRiders(n: number, path: CurrentPath): CurrentRider[] {
  const out: CurrentRider[] = [];
  for (let i = 0; i < n; i++) {
    const r: CurrentRider = { mode: RIDE, s: ((i + 0.5) / n) * path.length, x: 0, y: 0, vx: 0, vy: 0, facing: 1, angle: 0 };
    place(r, path);
    out.push(r);
  }
  return out;
}

function place(r: CurrentRider, path: CurrentPath): void {
  pointAt(path, r.s, pt);
  r.x = pt.x;
  r.y = pt.y;
  r.facing = pt.dx >= 0 ? 1 : -1;
  r.angle = Math.atan2(pt.dy, Math.abs(pt.dx)) * r.facing;
}

/**
 * Moves the turtles on by `dt`. `box` is what can be seen (with room for a turtle's size);
 * `floor(x)` keeps a turtle that has left the stream above the seabed.
 */
export function stepRiders(rs: CurrentRider[], path: CurrentPath, p: RiderTuning, dt: number, box: SightBox, floor: (x: number) => number): void {
  for (const r of rs) {
    if (r.mode === RIDE) {
      r.s += p.speed * dt;
      if (r.s >= path.length) {
        // Out of the end of the stream: swim on the way it was going.
        r.s = path.length;
        place(r, path);
        pointAt(path, path.length, pt);
        r.vx = pt.dx * p.speed;
        r.vy = pt.dy * p.speed;
        r.mode = LEAVE;
      } else {
        place(r, path);
      }
    } else if (r.mode === LEAVE) {
      // Slowing to its own pace, levelling out and rising a little, never into the seabed.
      const k = Math.min(1, dt * 0.8);
      const sp = Math.hypot(r.vx, r.vy) || 1;
      const want = sp + (p.leaveSpeed - sp) * k;
      r.vy += (-0.12 * want - r.vy) * k;
      r.vx = Math.sign(r.vx || r.facing) * Math.sqrt(Math.max(0, want * want - r.vy * r.vy));
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.y = Math.min(r.y, floor(r.x) - 160);
      r.facing = r.vx >= 0 ? 1 : -1;
      r.angle = Math.atan2(r.vy, Math.abs(r.vx)) * r.facing;
      if (!inSight(r.x, r.y, box)) r.mode = WAIT;
    } else {
      // Joins the stream at its start only out of sight, and not right on another one's tail.
      pointAt(path, 0, pt);
      if (inSight(pt.x, pt.y, box)) continue;
      let clear = true;
      for (const o of rs) if (o !== r && o.mode === RIDE && o.s < p.gap) clear = false;
      if (!clear) continue;
      r.mode = RIDE;
      r.s = 0;
      place(r, path);
    }
  }
}
