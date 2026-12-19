/**
 * The pelican's dive for a fish, as a path through keyframes (`PELICAN_DIVE` in tuning): up off
 * the boat flapping, a glide at the top, folding its wings into an arrow and plunging beak first,
 * a turn under water, up out of it with the fish and back to the boat. Pure: the renderer asks
 * where the bird is at a time and draws it.
 */
export type DivePoseKind = 'fly' | 'glide' | 'plunge';

/** [seconds, units ahead of the boat, units below its seat, pose, flying back toward the boat]. */
export type DiveKey = readonly [t: number, ahead: number, down: number, pose: DivePoseKind, back: boolean];

export interface DivePose {
  ahead: number;
  down: number;
  pose: DivePoseKind;
  back: boolean;
  /** Its heading along the path, ahead and down units per second (for its angle). */
  vAhead: number;
  vDown: number;
  /** Past the last key: back in the boat. */
  done: boolean;
}

/** Catmull-Rom through four values. */
function cr(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

/** Where the bird is `t` seconds into its dive (written to `out`). */
export function divePose(t: number, keys: readonly DiveKey[], out: DivePose): DivePose {
  const last = keys[keys.length - 1] as DiveKey;
  if (t >= last[0]) {
    out.ahead = last[1];
    out.down = last[2];
    out.pose = last[3];
    out.back = last[4];
    out.vAhead = 0;
    out.vDown = 0;
    out.done = true;
    return out;
  }
  let i = 0;
  while (i < keys.length - 2 && t >= (keys[i + 1] as DiveKey)[0]) i++;
  const k0 = keys[Math.max(0, i - 1)] as DiveKey;
  const k1 = keys[i] as DiveKey;
  const k2 = keys[i + 1] as DiveKey;
  const k3 = keys[Math.min(keys.length - 1, i + 2)] as DiveKey;
  const span = k2[0] - k1[0];
  const u = Math.max(0, Math.min(1, (t - k1[0]) / span));
  out.ahead = cr(k0[1], k1[1], k2[1], k3[1], u);
  out.down = cr(k0[2], k1[2], k2[2], k3[2], u);
  const e = 0.001;
  const u2 = Math.min(1, u + e);
  out.vAhead = (cr(k0[1], k1[1], k2[1], k3[1], u2) - out.ahead) / (span * (u2 - u || e));
  out.vDown = (cr(k0[2], k1[2], k2[2], k3[2], u2) - out.down) / (span * (u2 - u || e));
  out.pose = k1[3];
  out.back = k1[4];
  out.done = false;
  return out;
}
