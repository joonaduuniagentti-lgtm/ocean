/**
 * Game time per frame (DECISIONS: frame time): the loop's frame interval, clamped so a long
 * frame slows the game down instead of making it jump, then scaled (slow motion, freezing).
 */
export function stepSeconds(deltaMs: number, maxStepMs: number, timeScale: number): number {
  const ms = deltaMs > 0 ? Math.min(deltaMs, maxStepMs) : 0;
  return (ms / 1000) * timeScale;
}
