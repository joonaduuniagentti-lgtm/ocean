/**
 * Trailing hair as a short chain of points in body-local space (x toward the head, y down).
 * Point 0 is pinned to the head; the others lag behind body turns and acceleration, spring back
 * to their styled rest shape and keep their segment lengths.
 *
 * HARD RULE (VISUAL_GUIDE): the hair must never reach below the lower back. After every step each
 * point is clamped so that it, plus its half-thickness, stays at or above `limitX` along the body.
 */

export interface HairParams {
  /** Rest offsets of points 1..n from the anchor, in body-local units. */
  rest: readonly (readonly [number, number])[];
  /** Half-thickness of the drawn strand at each point 1..n (keeps the drawn edge inside the limit). */
  halfWidth: readonly number[];
  /** How strongly each point springs back to rest, per second. */
  stiffness: number;
  /** How much of a body turn the hair resists (0 = turns rigidly with the body, 1 = stays put in the world). */
  turnLag: number;
  /** How far acceleration pushes the hair backwards (seconds squared). */
  accelLag: number;
  /** Amplitude of the swim wave at the tip, in units. */
  wave: number;
  /** Lowest allowed body-local x for any drawn part of the hair (the lower back). */
  limitX: number;
}

export class HairChain {
  readonly n: number;
  readonly px: Float64Array;
  readonly py: Float64Array;
  private readonly seg: Float64Array;

  constructor(readonly params: HairParams) {
    this.n = params.rest.length + 1;
    this.px = new Float64Array(this.n);
    this.py = new Float64Array(this.n);
    this.seg = new Float64Array(this.n);
    let lx = 0;
    let ly = 0;
    for (let i = 1; i < this.n; i++) {
      const [rx, ry] = params.rest[i - 1] as readonly [number, number];
      this.seg[i] = Math.hypot(rx - lx, ry - ly);
      lx = rx;
      ly = ry;
    }
    this.reset(0, 0);
  }

  reset(anchorX: number, anchorY: number): void {
    this.px[0] = anchorX;
    this.py[0] = anchorY;
    for (let i = 1; i < this.n; i++) {
      const [rx, ry] = this.params.rest[i - 1] as readonly [number, number];
      this.px[i] = anchorX + rx;
      this.py[i] = anchorY + ry;
    }
    this.clamp();
  }

  /**
   * @param angVel body angular velocity (rad/s) in body-local terms (already includes facing)
   * @param accX body acceleration in body-local axes (units/s²)
   * @param phase swim cycle phase in radians, for the wave
   * @param waveScale 0..1, how strongly the wave shows (with swim speed)
   */
  step(
    dt: number,
    anchorX: number,
    anchorY: number,
    angVel: number,
    accX: number,
    accY: number,
    phase: number,
    waveScale: number,
  ): void {
    const p = this.params;
    if (!(dt > 0)) return;
    this.px[0] = anchorX;
    this.py[0] = anchorY;
    // A body turn rotates the hair the other way around the anchor (it stays behind in the world).
    const turn = -angVel * dt * p.turnLag;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const pull = 1 - Math.exp(-p.stiffness * dt);
    for (let i = 1; i < this.n; i++) {
      const dx = (this.px[i] as number) - anchorX;
      const dy = (this.py[i] as number) - anchorY;
      let x = anchorX + dx * c - dy * s;
      let y = anchorY + dx * s + dy * c;
      const f = i / (this.n - 1);
      x -= accX * p.accelLag * f;
      y -= accY * p.accelLag * f;
      const [rx, ry] = p.rest[i - 1] as readonly [number, number];
      const tx = anchorX + rx;
      const ty = anchorY + ry + Math.sin(phase - i * 0.9) * p.wave * f * waveScale;
      x += (tx - x) * pull;
      y += (ty - y) * pull;
      this.px[i] = x;
      this.py[i] = y;
    }
    // Keep segment lengths, from the anchor outward.
    for (let i = 1; i < this.n; i++) {
      const ax = this.px[i - 1] as number;
      const ay = this.py[i - 1] as number;
      const dx = (this.px[i] as number) - ax;
      const dy = (this.py[i] as number) - ay;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const k = (this.seg[i] as number) / d;
      this.px[i] = ax + dx * k;
      this.py[i] = ay + dy * k;
    }
    this.clamp();
  }

  /** Enforces the hard length rule. */
  private clamp(): void {
    const p = this.params;
    for (let i = 1; i < this.n; i++) {
      const min = p.limitX + (p.halfWidth[i - 1] ?? 0);
      if (!((this.px[i] as number) >= min)) this.px[i] = min;
      if (!Number.isFinite(this.py[i] as number)) this.py[i] = this.py[i - 1] as number;
    }
  }

  /** Lowest body-local x reached by any drawn part (points minus their half-thickness). */
  lowestX(): number {
    let m = Number.POSITIVE_INFINITY;
    for (let i = 1; i < this.n; i++) {
      m = Math.min(m, (this.px[i] as number) - (this.params.halfWidth[i - 1] ?? 0));
    }
    return m;
  }
}
