/**
 * Something to find (a treasure chest in the wreck): it opens when a sister swims close and
 * closes again a while after they leave, so it can be found again. Pure and allocation-free.
 */
export interface FindParams {
  /** Seconds to open and to close. */
  openTime: number;
  closeTime: number;
  /** Seconds with nobody near before it closes. */
  closeAfter: number;
}

export interface FindState {
  /** 0 closed .. 1 open. */
  open: number;
  opening: boolean;
  /** Seconds since a sister was last near. */
  away: number;
}

export function createFind(): FindState {
  return { open: 0, opening: false, away: 99 };
}

/** Advances a find; returns true on the frame it starts to open (the "found it!" moment). */
export function stepFind(s: FindState, near: boolean, p: FindParams, dt: number): boolean {
  let found = false;
  if (near) {
    s.away = 0;
    if (!s.opening && s.open < 0.05) found = true;
    s.opening = true;
  } else {
    s.away += dt;
    if (s.away > p.closeAfter) s.opening = false;
  }
  s.open = s.opening ? Math.min(1, s.open + dt / p.openTime) : Math.max(0, s.open - dt / p.closeTime);
  return found;
}
