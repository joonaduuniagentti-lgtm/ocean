/**
 * Where the seabed rises out of the water (a beach), swimmers stop in the water: the nearest x
 * back toward the sea where there is at least `need` units of water. Pure, unit tested.
 */
export function shoreStop(groundY: (x: number) => number, x: number, need: number): number {
  if (groundY(x) >= need) return x;
  // Back down the slope (toward deeper water).
  const dir = groundY(x - 40) > groundY(x + 40) ? -1 : 1;
  let s = x;
  for (let i = 0; i < 400 && groundY(s) < need; i++) s += dir * 10;
  return s;
}
