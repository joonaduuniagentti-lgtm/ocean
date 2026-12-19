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

/**
 * Where a swimmer's middle may be so that the front of her body (`reach` ahead of her middle in
 * the direction she faces) stays in the water: x moved back by as much as the front had to be.
 * In deep enough water it is exactly `x`: computed as `x + stop - front`, rounding could move it
 * by a hair, which the caller would take for a shore and stop her (it did, where `x + reach`
 * crosses a power of two, such as right after the dive).
 */
export function shoreStopFront(groundY: (x: number) => number, x: number, facing: number, reach: number, need: number): number {
  const front = x + facing * reach;
  const stop = shoreStop(groundY, front, need);
  return stop === front ? x : x + (stop - front);
}
