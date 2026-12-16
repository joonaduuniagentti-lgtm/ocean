/**
 * The lead swimmer's recorded path, and the follower's target on it (DESIGN §5 "Follower").
 * A fixed-size ring buffer of samples with cumulative path length; no allocations after creation.
 */
import { clamp01, damp } from './math.ts';

export interface Point {
  x: number;
  y: number;
}

export class Trail {
  readonly capacity: number;
  private readonly xs: Float64Array;
  private readonly ys: Float64Array;
  private readonly ts: Float64Array;
  /** Cumulative path length at each sample. */
  private readonly ds: Float64Array;
  private head = -1;
  private count = 0;

  constructor(
    capacity = 240,
    private readonly minStep = 6,
  ) {
    this.capacity = capacity;
    this.xs = new Float64Array(capacity);
    this.ys = new Float64Array(capacity);
    this.ts = new Float64Array(capacity);
    this.ds = new Float64Array(capacity);
  }

  get length(): number {
    return this.count;
  }

  reset(x: number, y: number, t: number): void {
    this.head = 0;
    this.count = 1;
    this.xs[0] = x;
    this.ys[0] = y;
    this.ts[0] = t;
    this.ds[0] = 0;
  }

  /** Records a sample if the swimmer moved at least `minStep` since the last one. */
  push(x: number, y: number, t: number): void {
    if (this.count === 0) {
      this.reset(x, y, t);
      return;
    }
    const h = this.head;
    const dx = x - (this.xs[h] as number);
    const dy = y - (this.ys[h] as number);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < this.minStep) return;
    const n = (h + 1) % this.capacity;
    this.xs[n] = x;
    this.ys[n] = y;
    this.ts[n] = t;
    this.ds[n] = (this.ds[h] as number) + d;
    this.head = n;
    if (this.count < this.capacity) this.count++;
  }

  /** Replaces the trail with a straight line from (x0, y0) to (x1, y1), oldest first. */
  seedLine(x0: number, y0: number, x1: number, y1: number, t: number, secondsSpan = 1): void {
    const steps = 12;
    this.count = 0;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const x = x0 + (x1 - x0) * f;
      const y = y0 + (y1 - y0) * f;
      const st = t - secondsSpan * (1 - f);
      if (this.count === 0) this.reset(x, y, st);
      else this.forcePush(x, y, st);
    }
  }

  private forcePush(x: number, y: number, t: number): void {
    const h = this.head;
    const dx = x - (this.xs[h] as number);
    const dy = y - (this.ys[h] as number);
    const n = (h + 1) % this.capacity;
    this.xs[n] = x;
    this.ys[n] = y;
    this.ts[n] = t;
    this.ds[n] = (this.ds[h] as number) + Math.sqrt(dx * dx + dy * dy);
    this.head = n;
    if (this.count < this.capacity) this.count++;
  }

  /**
   * Writes the point that is at least `back` units of path behind the newest sample and at least
   * `minAge` seconds old. Falls back to the oldest sample when the trail is shorter.
   */
  sample(back: number, minAge: number, now: number, out: Point): void {
    if (this.count === 0) return;
    const h = this.head;
    const dNew = this.ds[h] as number;
    let newer = h;
    for (let k = 0; k < this.count; k++) {
      const i = (h - k + this.capacity) % this.capacity;
      const behind = dNew - (this.ds[i] as number);
      const age = now - (this.ts[i] as number);
      if (behind >= back && age >= minAge) {
        if (i === newer) {
          out.x = this.xs[i] as number;
          out.y = this.ys[i] as number;
          return;
        }
        const behindNewer = dNew - (this.ds[newer] as number);
        const ageNewer = now - (this.ts[newer] as number);
        const fd = behind > behindNewer ? (back - behindNewer) / (behind - behindNewer) : 1;
        const ft = age > ageNewer ? (minAge - ageNewer) / (age - ageNewer) : 1;
        const f = clamp01(Math.max(fd, ft));
        out.x = (this.xs[newer] as number) + ((this.xs[i] as number) - (this.xs[newer] as number)) * f;
        out.y = (this.ys[newer] as number) + ((this.ys[i] as number) - (this.ys[newer] as number)) * f;
        return;
      }
      newer = i;
    }
    out.x = this.xs[newer] as number;
    out.y = this.ys[newer] as number;
  }
}

export interface FollowParams {
  /** Path length kept between the two swimmers (a bit under two body lengths). */
  followDistance: number;
  /** The target is never newer than this many seconds. */
  minDelay: number;
  /** Lead speed below which she counts as stopped. */
  stillSpeed: number;
  /** Seconds the lead must be still before the follower drifts up beside her. */
  stillTime: number;
  /** Offset of the "beside" spot: behind the lead (along her facing) and below her. */
  besideBack: number;
  besideBelow: number;
  /** How fast the target blends between the trail and the beside spot, per second. */
  blendRate: number;
  /** Beyond this distance from her target the follower speeds up. */
  catchUpDistance: number;
  /** Speed multiplier when catching up (also used when the lead hides). */
  catchUpBoost: number;
}

export interface FollowMemory {
  stillFor: number;
  beside: number;
  tx: number;
  ty: number;
}

export function createFollowMemory(): FollowMemory {
  return { stillFor: 0, beside: 0, tx: 0, ty: 0 };
}

const scratch: Point = { x: 0, y: 0 };

/** Updates `mem.tx/ty`: the follower's target this frame. */
export function updateFollowTarget(
  trail: Trail,
  lead: { x: number; y: number; vx: number; vy: number },
  leadFacing: number,
  mem: FollowMemory,
  p: FollowParams,
  now: number,
  dt: number,
): void {
  const speed = Math.sqrt(lead.vx * lead.vx + lead.vy * lead.vy);
  mem.stillFor = speed < p.stillSpeed ? mem.stillFor + dt : 0;
  const wantBeside = mem.stillFor >= p.stillTime ? 1 : 0;
  mem.beside = damp(mem.beside, wantBeside, p.blendRate, dt);
  trail.sample(p.followDistance, p.minDelay, now, scratch);
  const bx = lead.x - leadFacing * p.besideBack;
  const by = lead.y + p.besideBelow;
  mem.tx = scratch.x + (bx - scratch.x) * mem.beside;
  mem.ty = scratch.y + (by - scratch.y) * mem.beside;
}

/** Speed multiplier for the follower: faster when far behind or when the lead is hiding. */
export function followerSpeedScale(distanceToTarget: number, leadHidden: boolean, p: FollowParams): number {
  if (leadHidden) return p.catchUpBoost;
  const over = clamp01((distanceToTarget - p.catchUpDistance) / p.catchUpDistance);
  return 1 + (p.catchUpBoost - 1) * over;
}

export interface ApartParams {
  /** Half the body length and half its height (scale 1): the ellipse they must not share. */
  halfLength: number;
  halfHeight: number;
  /** How quickly an overlap is resolved, per second. */
  rate: number;
  /** Seconds of look-ahead: when they swim toward each other the follower moves aside early. */
  lookAhead: number;
}

/**
 * Keeps the follower's body out of the lead's (DESIGN §5): when the two would overlap, as on a
 * sharp U-turn where the lead swims back through her, the follower slides up or down (to the
 * side she is already on, or below) so they pass side by side. Returns the overlap 0..1.
 */
export function keepApart(
  lead: { x: number; y: number; vx: number },
  fol: { x: number; y: number; vx: number; vy: number },
  scale: number,
  p: ApartParams,
  dt: number,
): number {
  const a = p.halfLength * scale;
  const b = p.halfHeight * scale;
  const dy = fol.y - lead.y;
  // Where she will be relative to the lead shortly (they may be closing in fast).
  const now = fol.x - lead.x;
  const later = now + (fol.vx - lead.vx) * p.lookAhead;
  const dx = Math.abs(later) < Math.abs(now) ? later : now;
  const ex = dx / a;
  if (Math.abs(ex) >= 1) return 0;
  // Vertical gap needed at this horizontal offset to be outside the ellipse.
  const need = b * Math.sqrt(1 - ex * ex);
  const gap = Math.abs(dy);
  if (gap >= need) return 0;
  const side = dy > 2 ? 1 : dy < -2 ? -1 : 1;
  const k = Math.min(1, p.rate * dt);
  const move = (need - gap) * k;
  fol.y += side * move;
  if (dt > 0 && fol.vy * side < 0) fol.vy *= 1 - k;
  return 1 - gap / need;
}
