/**
 * Swimmer movement as a steering behaviour: the swimmer has a velocity that is pulled toward a
 * desired velocity with limited acceleration, so starts, stops and turns are smooth (DESIGN §5).
 * All functions mutate the given state in place and allocate nothing.
 */
import { clamp01 } from './math.ts';

export interface Mover {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface SteerParams {
  /** Top speed in units per second. */
  maxSpeed: number;
  /** The swimmer stops this far short of the target. */
  stopRadius: number;
  /** Distance beyond the stop radius at which top speed is reached. */
  fullSpeedDistance: number;
  /** Shape of the speed ramp: below 1 reaches speed sooner. */
  speedCurve: number;
  /** Largest acceleration in units per second squared. */
  accel: number;
  /** How quickly the velocity converges on the desired velocity, per second. */
  responsiveness: number;
  /** Velocity decay per second while gliding with no target. */
  glideDrag: number;
}

export function desiredSpeed(distance: number, p: SteerParams): number {
  if (distance <= p.stopRadius) return 0;
  const t = clamp01((distance - p.stopRadius) / p.fullSpeedDistance);
  return p.maxSpeed * Math.pow(t, p.speedCurve);
}

/** Steers the velocity toward (tx, ty). `speedScale` scales the top speed (catch-up, dashes). */
export function steerToward(m: Mover, tx: number, ty: number, p: SteerParams, dt: number, speedScale = 1): void {
  const dx = tx - m.x;
  const dy = ty - m.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  let wantX = 0;
  let wantY = 0;
  if (dist > 1e-6) {
    const s = desiredSpeed(dist, p) * speedScale;
    wantX = (dx / dist) * s;
    wantY = (dy / dist) * s;
  }
  applyDesiredVelocity(m, wantX, wantY, p, dt);
}

export function applyDesiredVelocity(m: Mover, wantX: number, wantY: number, p: SteerParams, dt: number): void {
  let ax = (wantX - m.vx) * p.responsiveness;
  let ay = (wantY - m.vy) * p.responsiveness;
  const a = Math.sqrt(ax * ax + ay * ay);
  if (a > p.accel) {
    ax *= p.accel / a;
    ay *= p.accel / a;
  }
  // Never overshoot the desired velocity within one step.
  const k = Math.min(1, dt * p.responsiveness);
  const stepX = ax * dt;
  const stepY = ay * dt;
  const capX = (wantX - m.vx) * k;
  const capY = (wantY - m.vy) * k;
  m.vx += Math.abs(stepX) < Math.abs(capX) ? stepX : capX;
  m.vy += Math.abs(stepY) < Math.abs(capY) ? stepY : capY;
}

/** No target: drift to a stop. */
export function glide(m: Mover, p: SteerParams, dt: number): void {
  const k = Math.exp(-p.glideDrag * dt);
  m.vx *= k;
  m.vy *= k;
  if (m.vx * m.vx + m.vy * m.vy < 0.25) {
    m.vx = 0;
    m.vy = 0;
  }
}

export function integrate(m: Mover, dt: number): void {
  m.x += m.vx * dt;
  m.y += m.vy * dt;
}

export function speedOf(m: Mover): number {
  return Math.sqrt(m.vx * m.vx + m.vy * m.vy);
}
