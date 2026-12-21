/**
 * Paint that keeps the light (the painted cave): a point soaks up light quickly while a headlamp
 * shines on it and gives it back slowly afterwards, bright at first and then fainter and fainter.
 */
export interface PhosphorTuning {
  /** How fast it soaks up light (per second in full light). */
  soak: number;
  /** Seconds until the glow has faded to about a third. */
  fade: number;
}

/** The glow (0..1) after `dt` seconds with `light` (0..1) falling on it. */
export function stepPhosphor(glow: number, light: number, t: PhosphorTuning, dt: number): number {
  const kept = glow * Math.exp(-dt / t.fade);
  return light <= 0 ? kept : kept + (1 - kept) * (1 - Math.exp(-light * t.soak * dt));
}
