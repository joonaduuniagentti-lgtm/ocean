/**
 * Darkness and headlamps (DESIGN §6, §7, §10). Pure and allocation-free.
 *
 * The light pass multiplies the play layer by a light map: the ambient light by depth (white in
 * daylight, the world's night colour in the dark), darker still in dark areas (the wreck's hold),
 * plus every light (headlamp beams, glowing creatures, the sisters' faint glow). Things drawn
 * behind the play layer that already have their final colour (the water, far silhouettes) are
 * "lifted" first (divided by the ambient), so after the multiply they look as the world data
 * says; inside a beam they show their lit colour instead.
 */
import { mixRgb } from './color.ts';
import { clamp01, smoothstep } from './math.ts';

export interface DarknessParams {
  /** Depth in metres where objects start to darken. */
  from: number;
  /** Depth in metres where the night colour is reached. */
  full: number;
  /** Multiply colour of unlit things in full darkness (0xRRGGBB). */
  night: number;
}

/** 0 (daylight) .. 1 (dark) at a depth in metres. */
export function darknessAt(depth: number, p: DarknessParams): number {
  return smoothstep(p.from, p.full, depth);
}

/**
 * Darkness at a depth with night mode `night` (0..1) blended in: at night even the water right
 * under the surface is dim (moonlight), and it is fully dark from `deepAt` metres.
 */
export function darknessWithNight(depth: number, p: DarknessParams, night: number, surfaceDark: number, deepAt: number): number {
  const day = darknessAt(depth, p);
  if (night <= 0) return day;
  const n = night * (surfaceDark + (1 - surfaceDark) * smoothstep(0, deepAt, depth));
  return Math.max(day, n);
}

/** Ambient light colour (multiply) for a darkness amount 0..1. */
export function ambientFor(darkness: number, p: DarknessParams): number {
  return darkness <= 0 ? 0xffffff : mixRgb(0xffffff, p.night, clamp01(darkness));
}

/**
 * The colour to draw so that, multiplied by `ambient`, it shows as `color` (each channel divided
 * by the ambient's, clamped to 255).
 */
export function liftColor(color: number, ambient: number): number {
  if (ambient === 0xffffff) return color;
  const lift = (c: number, a: number): number => (a <= 0 ? 255 : Math.min(255, Math.round((c * 255) / a)));
  const r = lift((color >> 16) & 255, (ambient >> 16) & 255);
  const g = lift((color >> 8) & 255, (ambient >> 8) & 255);
  const b = lift(color & 255, ambient & 255);
  return (r << 16) | (g << 8) | b;
}

// ------------------------------------------------------------------ headlamps

export interface LampParams {
  /** Switch on below this depth (metres)... */
  onBelow: number;
  /** ...and off again above this one (hysteresis). */
  offAbove: number;
  /** Seconds of the click-on flicker. */
  flickerTime: number;
  /** Seconds to fade out when switched off. */
  fadeOut: number;
}

export interface LampState {
  on: boolean;
  /** Beam brightness 0..1 (flickers when switching on, fades when switching off). */
  level: number;
  /** Seconds since the last switch. */
  t: number;
}

export function createLamp(): LampState {
  return { on: false, level: 0, t: 99 };
}

/** Switch event of one step: 1 = clicked on, -1 = clicked off, 0 = no change. */
export type LampEvent = -1 | 0 | 1;

/**
 * Brightness while switching on: a quick on-off-on flicker, then steady. `u` is seconds since
 * the click divided by the flicker time.
 */
export function flickerLevel(u: number): number {
  if (u >= 1) return 1;
  if (u < 0.18) return 0.85 * (u / 0.18);
  if (u < 0.34) return 0.15;
  if (u < 0.5) return 0.15 + 0.8 * ((u - 0.34) / 0.16);
  if (u < 0.62) return 0.55;
  return 0.55 + 0.45 * ((u - 0.62) / 0.38);
}

/**
 * Lamps switch on below `onBelow` or inside a dark area, and off again only above `offAbove`
 * and outside dark areas, so swimming around one depth never makes them blink.
 */
export function stepLamp(s: LampState, depth: number, inDark: boolean, p: LampParams, dt: number): LampEvent {
  s.t += dt;
  let ev: LampEvent = 0;
  if (!s.on && (depth > p.onBelow || inDark)) {
    s.on = true;
    s.t = 0;
    ev = 1;
  } else if (s.on && depth < p.offAbove && !inDark) {
    s.on = false;
    s.t = 0;
    ev = -1;
  }
  if (s.on) s.level = flickerLevel(s.t / Math.max(1e-3, p.flickerTime));
  else s.level = Math.max(0, s.level - dt / Math.max(1e-3, p.fadeOut));
  return ev;
}

/** Whether a point is inside a beam (cone) from (lx, ly) along unit (dx, dy); returns 0..1 strength. */
export function inBeam(x: number, y: number, lx: number, ly: number, dx: number, dy: number, range: number, cosHalf: number): number {
  const px = x - lx;
  const py = y - ly;
  const along = px * dx + py * dy;
  if (along <= 0 || along > range) return 0;
  const d = Math.sqrt(px * px + py * py);
  const c = along / (d || 1);
  if (c < cosHalf) return 0;
  // Brightest near the axis and the lamp.
  const axis = (c - cosHalf) / Math.max(1e-6, 1 - cosHalf);
  return Math.min(1, axis * 2) * (1 - along / range);
}
