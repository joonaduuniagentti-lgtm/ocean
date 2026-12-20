/**
 * A shoal of very small reef fish (WorldDef.shoals): they hover in a loose cloud round a point
 * over the coral and, when a swimmer comes close, dart one after another into their hiding place
 * (a thicket), where they stay until the swimmer has been gone a moment; then they drift back out.
 * Pure logic: positions in typed arrays, nothing allocated while stepping.
 */
import type { ShoalDef } from './world/types.ts';

export interface ShoalTuning {
  /** A swimmer this close to where they hover (or hide) frightens them. */
  scare: number;
  /** Seconds with no swimmer near before they come out again. */
  calmAfter: number;
  /** The last fish reacts this many seconds after the first (and comes out four times as slowly). */
  stagger: number;
  /** How quickly a fish closes on where it is going (per second), darting and drifting, and its top speeds. */
  dartRate: number;
  driftRate: number;
  dartSpeed: number;
  driftSpeed: number;
  /** How far from the heart of the hiding place the fish tuck themselves. */
  hideSpread: number;
  /** Within this distance of its hiding spot a fish fades out of sight (it is in among the branches). */
  fade: number;
  /** How fast each fish wanders round its place in the cloud (radians per second). */
  wander: number;
}

export interface ShoalState {
  /** Hiding (or on the way), and seconds since that last changed. */
  hiding: boolean;
  since: number;
  /** Seconds since a swimmer was last near. */
  calm: number;
  xs: Float32Array;
  ys: Float32Array;
  /** Per fish: which way it faces (1 right, -1 left), how hidden it is (0..1), and its own numbers. */
  facing: Float32Array;
  hidden: Float32Array;
  seeds: Float32Array;
}

/** Where fish `i` hovers at `time`: its own slow loop inside the cloud. */
function hoverX(def: ShoalDef, seed: number, time: number, T: ShoalTuning): number {
  return def.x + Math.cos(time * T.wander * (0.6 + seed * 0.8) + seed * 40) * def.rx * (0.35 + 0.65 * ((seed * 7.3) % 1));
}
function hoverY(def: ShoalDef, seed: number, time: number, T: ShoalTuning): number {
  return def.y + Math.sin(time * T.wander * (0.9 + seed * 0.7) + seed * 91) * def.ry * (0.3 + 0.7 * ((seed * 3.7) % 1));
}

export function createShoal(def: ShoalDef, rng: () => number, T: ShoalTuning): ShoalState {
  const n = def.count;
  const st: ShoalState = {
    hiding: false, since: 99, calm: 99,
    xs: new Float32Array(n), ys: new Float32Array(n), facing: new Float32Array(n), hidden: new Float32Array(n), seeds: new Float32Array(n),
  };
  for (let i = 0; i < n; i++) {
    const seed = (i + 0.2 + rng() * 0.6) / n;
    st.seeds[i] = seed;
    st.xs[i] = hoverX(def, seed, 0, T);
    st.ys[i] = hoverY(def, seed, 0, T);
    st.facing[i] = rng() < 0.5 ? -1 : 1;
  }
  return st;
}

/** Moves the shoal by `dt`. `count`/`xs`/`ys` are the swimmers. */
export function stepShoal(st: ShoalState, def: ShoalDef, dt: number, time: number, count: number, xs: ArrayLike<number>, ys: ArrayLike<number>, T: ShoalTuning): void {
  let near = false;
  const r2 = T.scare * T.scare;
  for (let k = 0; k < count; k++) {
    const sx = xs[k] as number;
    const sy = ys[k] as number;
    const a = (sx - def.x) * (sx - def.x) + (sy - def.y) * (sy - def.y);
    const b = (sx - def.hideX) * (sx - def.hideX) + (sy - def.hideY) * (sy - def.hideY);
    if (a < r2 || b < r2 * 0.64) near = true;
  }
  st.calm = near ? 0 : st.calm + dt;
  st.since += dt;
  const want = near || (st.hiding && st.calm < T.calmAfter);
  if (want !== st.hiding) {
    st.hiding = want;
    st.since = 0;
  }
  const n = st.xs.length;
  for (let i = 0; i < n; i++) {
    const seed = st.seeds[i] as number;
    // One after another: the first darts at once, the last a moment later; coming out is slower.
    const hide = st.hiding ? st.since >= seed * T.stagger : st.since < seed * T.stagger * 4;
    const x = st.xs[i] as number;
    const y = st.ys[i] as number;
    let tx: number;
    let ty: number;
    if (hide) {
      tx = def.hideX + (((seed * 13.7) % 1) - 0.5) * 2 * T.hideSpread;
      ty = def.hideY + (((seed * 29.3) % 1) - 0.5) * 1.4 * T.hideSpread;
    } else {
      tx = hoverX(def, seed, time, T);
      ty = hoverY(def, seed, time, T);
    }
    const rate = hide ? T.dartRate : T.driftRate;
    const top = hide ? T.dartSpeed : T.driftSpeed;
    let vx = (tx - x) * rate;
    let vy = (ty - y) * rate;
    const v = Math.hypot(vx, vy);
    if (v > top) {
      vx *= top / v;
      vy *= top / v;
    }
    st.xs[i] = x + vx * dt;
    st.ys[i] = y + vy * dt;
    if (vx > 12) st.facing[i] = 1;
    else if (vx < -12) st.facing[i] = -1;
    const d = hide ? Math.hypot(tx - (st.xs[i] as number), ty - (st.ys[i] as number)) : T.fade;
    const h = hide ? Math.max(0, 1 - d / T.fade) : 0;
    // Fading in takes a moment (it slips out from among the branches); fading out follows the distance.
    const was = st.hidden[i] as number;
    st.hidden[i] = h >= was ? h : Math.max(h, was - dt * 3);
  }
}
