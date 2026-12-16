/** Colours are plain 0xRRGGBB numbers in game code; data files use '#RRGGBB' strings. */

export function hex(color: string): number {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error(`Bad colour "${color}"`);
  return parseInt(color.slice(1), 16);
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function mixRgb(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const r = Math.round(ar + (((b >> 16) & 255) - ar) * t);
  const g = Math.round(ag + (((b >> 8) & 255) - ag) * t);
  const bl = Math.round(ab + ((b & 255) - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Component-wise multiply, as a multiply tint does. */
export function mulRgb(a: number, b: number): number {
  const r = Math.round((((a >> 16) & 255) * ((b >> 16) & 255)) / 255);
  const g = Math.round((((a >> 8) & 255) * ((b >> 8) & 255)) / 255);
  const bl = Math.round(((a & 255) * (b & 255)) / 255);
  return (r << 16) | (g << 8) | bl;
}

export function scaleRgb(a: number, k: number): number {
  const r = Math.min(255, Math.round(((a >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((a >> 8) & 255) * k));
  const b = Math.min(255, Math.round((a & 255) * k));
  return (r << 16) | (g << 8) | b;
}

/** Perceived brightness 0..1. */
export function luma(a: number): number {
  return (0.299 * ((a >> 16) & 255) + 0.587 * ((a >> 8) & 255) + 0.114 * (a & 255)) / 255;
}

export function toCss(a: number): string {
  return `#${a.toString(16).padStart(6, '0')}`;
}

/** A colour ramp: stops sorted by `at` (any unit). Values outside the range clamp to the ends. */
export interface RampStop {
  at: number;
  color: number;
}

export function sampleRamp(stops: readonly RampStop[], v: number): number {
  const first = stops[0];
  if (!first) return 0;
  if (v <= first.at) return first.color;
  for (let i = 1; i < stops.length; i++) {
    const b = stops[i] as RampStop;
    if (v <= b.at) {
      const a = stops[i - 1] as RampStop;
      return mixRgb(a.color, b.color, (v - a.at) / (b.at - a.at || 1));
    }
  }
  return (stops[stops.length - 1] as RampStop).color;
}
