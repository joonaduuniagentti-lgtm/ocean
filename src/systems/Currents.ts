/**
 * Riding the sea currents (world.currents). When the lead swims into a stream it catches both
 * sisters and carries them along it like a water slide, the follower and the fox just behind,
 * all the way to its end; a tap (or holding a finger down) lets go. The swim phase treats this
 * like any ride: `ride` holds the same fields as a creature ride.
 *
 * No Phaser here: the logic works on plain positions, so it is unit tested.
 */
import { buildPath, nearestOnPath, pointAt, type CurrentPath, type PathPoint } from '../core/current.ts';
import { createRideState, type RideState } from '../entities/behaviours/types.ts';
import type { CurrentDef } from '../core/world/types.ts';
import { CURRENT } from '../config/tuning.ts';

export interface Stream {
  def: CurrentDef;
  path: CurrentPath;
  /** The lead has been outside it since she last rode it (so letting go does not re-catch her). */
  left: boolean;
  cooldown: number;
}

export class Currents {
  readonly streams: Stream[];
  /** The ride in progress (same shape as a creature ride; `creature` holds the stream index). */
  readonly ride: RideState = createRideState();
  /** Distance along the active stream of the lead's hands, and the speed along it. */
  s = 0;
  speed = 0;
  /** Where the fox is carried (valid while riding). */
  readonly fox: PathPoint = { x: 0, y: 0, dx: 1, dy: 0 };
  private readonly near = { s: 0, d: 0 };
  private readonly pt: PathPoint = { x: 0, y: 0, dx: 1, dy: 0 };

  constructor(defs: readonly CurrentDef[]) {
    this.streams = defs.map((def) => ({ def, path: buildPath(def.points), left: true, cooldown: 0 }));
  }

  get active(): boolean {
    return this.ride.active;
  }

  /** The active stream, or undefined. */
  get stream(): Stream | undefined {
    return this.ride.active ? this.streams[this.ride.creature] : undefined;
  }

  /**
   * Steps the currents: catches the lead when she swims into one (unless `blocked`, e.g. while
   * riding a creature), carries the riders along, and lets go at the end or when asked.
   */
  update(dt: number, lead: { x: number; y: number; vx: number; vy: number }, blocked: boolean): void {
    const r = this.ride;
    if (!r.active) {
      for (let i = 0; i < this.streams.length; i++) {
        const st = this.streams[i] as Stream;
        if (st.cooldown > 0) st.cooldown -= dt;
        nearestOnPath(st.path, lead.x, lead.y, st.def.radius * 2, this.near);
        if (this.near.d > st.def.radius) st.left = true;
        if (blocked || !st.left || st.cooldown > 0 || this.near.d > st.def.radius * CURRENT.catchAt) continue;
        // Caught: she keeps whatever speed she had along the stream, then it takes over.
        if (this.near.s >= st.path.length - 200) continue;
        pointAt(st.path, this.near.s, this.pt);
        r.active = true;
        r.creature = i;
        r.t = 0;
        r.letGo = false;
        this.s = this.near.s;
        this.speed = Math.max(200, lead.vx * this.pt.dx + lead.vy * this.pt.dy);
        st.left = false;
        break;
      }
      if (!r.active) return;
    }
    const st = this.streams[r.creature] as Stream;
    r.t += dt;
    this.speed = Math.min(st.def.speed, this.speed + CURRENT.accel * dt);
    this.s += this.speed * dt;
    const end = this.s >= st.path.length - 20;
    const p = pointAt(st.path, this.s, this.pt);
    r.ax = p.x;
    r.ay = p.y;
    r.vx = p.dx * this.speed;
    r.vy = p.dy * this.speed;
    r.facing = p.dx >= 0 ? 1 : -1;
    r.angle = -r.facing * Math.atan2(-p.dy, Math.max(Math.abs(p.dx), 1e-3));
    pointAt(st.path, Math.max(0, this.s - CURRENT.followerBack), this.pt);
    r.bx = this.pt.x;
    r.by = this.pt.y;
    pointAt(st.path, Math.max(0, this.s - CURRENT.foxBack), this.fox);
    if (end || r.letGo) this.stop();
  }

  /** Lets go of the stream (the riders keep part of its speed, as after any ride). */
  stop(): void {
    const r = this.ride;
    if (!r.active) return;
    const st = this.streams[r.creature];
    if (st) st.cooldown = CURRENT.cooldown;
    r.active = false;
    r.creature = -1;
    r.letGo = false;
  }

  /** Ends any ride at once (a catch, back to the dock). */
  reset(): void {
    this.ride.active = false;
    this.ride.creature = -1;
    this.ride.letGo = false;
    for (const st of this.streams) {
      st.cooldown = 0;
      st.left = true;
    }
  }
}
