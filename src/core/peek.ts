/**
 * Something peeking out of a window (PropDef `peek`): now and then it rises into view, looks
 * about and ducks back down. A sister rushing close makes it duck at once; one who stays still
 * near it makes it peek out again and stay to look at her.
 */
export interface PeekTuning {
  /** Seconds it stays hidden, and shown, between peeks (min, max). */
  hidden: readonly [number, number];
  shown: readonly [number, number];
  /** Seconds to rise up and to duck down. */
  rise: number;
  duck: number;
  /** Seconds a sister must stay still near it before it peeks at her. */
  stillTime: number;
}

export interface PeekState {
  /** 0 hidden .. 1 up. */
  k: number;
  want: 0 | 1;
  /** Seconds until it changes its mind on its own. */
  t: number;
  /** Seconds a sister has stayed still near it. */
  still: number;
}

export function createPeek(r: number, tun: PeekTuning): PeekState {
  return { k: 0, want: 0, t: tun.hidden[0] + r * (tun.hidden[1] - tun.hidden[0]), still: 0 };
}

/**
 * One step. `rushing`: a sister swims fast close by; `waiting`: one stays still near it.
 * `rnd` gives numbers in [0, 1) for the next wait.
 */
export function stepPeek(st: PeekState, rushing: boolean, waiting: boolean, dt: number, tun: PeekTuning, rnd: () => number): void {
  if (rushing) {
    st.want = 0;
    st.still = 0;
    st.t = tun.hidden[0];
  } else if (waiting) {
    st.still += dt;
    if (st.still >= tun.stillTime) {
      st.want = 1;
      st.t = tun.shown[0];
    }
  } else {
    st.still = 0;
    st.t -= dt;
    if (st.t <= 0) {
      st.want = st.want === 1 ? 0 : 1;
      const [a, b] = st.want === 1 ? tun.shown : tun.hidden;
      st.t = a + rnd() * (b - a);
    }
  }
  st.k = st.want === 1 ? Math.min(1, st.k + dt / tun.rise) : Math.max(0, st.k - dt / tun.duck);
}
