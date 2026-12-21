/**
 * The key and the door in the caves. The key waits on its stand; the first sister to touch it
 * carries it (it floats over her head). Near the door it flies to the lock and turns, and the door
 * rolls open for good (until the game is started again). Pure state, stepped by the caves' scene part.
 */
import { clamp01, damp, smoothstep } from './math.ts';

export type KeyPhase = 'waiting' | 'carried' | 'turning' | 'open';

export interface CaveDoorTuning {
  /** Touching distance of the key, and how near the door the key flies off to the lock. */
  keyRadius: number;
  doorRadius: number;
  /** Seconds the key takes to fly into the lock, to turn there, and the door to roll away. */
  flyTime: number;
  turnTime: number;
  openTime: number;
  /** How far over the carrier's middle the key floats (at scale 1). */
  above: number;
}

export interface Carrier {
  x: number;
  y: number;
  scale: number;
}

export type DoorEvent = 'none' | 'taken' | 'inLock' | 'opening';

export class CaveDoor {
  phase: KeyPhase = 'waiting';
  /** Where the key is. */
  x: number;
  y: number;
  /** The key's turn in the lock, 0..1, and how far the door has rolled away, 0..1. */
  turn = 0;
  open = 0;
  carrier = -1;
  private t = 0;
  private fromX = 0;
  private fromY = 0;

  constructor(
    readonly keyX: number,
    readonly keyY: number,
    readonly doorX: number,
    readonly doorY: number,
    private readonly tuning: CaveDoorTuning,
  ) {
    this.x = keyX;
    this.y = keyY;
  }

  /** The door still blocks the passage. */
  get blocks(): boolean {
    return this.open < 0.55;
  }

  update(dt: number, sisters: readonly Carrier[]): DoorEvent {
    const k = this.tuning;
    if (this.phase === 'waiting') {
      this.x = damp(this.x, this.keyX, 6, dt);
      this.y = damp(this.y, this.keyY, 6, dt);
      for (let i = 0; i < sisters.length; i++) {
        const s = sisters[i] as Carrier;
        if (Math.hypot(s.x - this.keyX, s.y - this.keyY) < k.keyRadius) {
          this.phase = 'carried';
          this.carrier = i;
          return 'taken';
        }
      }
      return 'none';
    }
    if (this.phase === 'carried') {
      const s = sisters[this.carrier];
      if (!s) return 'none';
      this.x = damp(this.x, s.x, 9, dt);
      this.y = damp(this.y, s.y - k.above * s.scale, 9, dt);
      if (sisters.some((q) => Math.hypot(q.x - this.doorX, q.y - this.doorY) < k.doorRadius)) {
        this.phase = 'turning';
        this.t = 0;
        this.fromX = this.x;
        this.fromY = this.y;
      }
      return 'none';
    }
    if (this.phase === 'turning') {
      const before = this.t;
      this.t += dt;
      const u = smoothstep(0, 1, clamp01(this.t / k.flyTime));
      this.x = this.fromX + (this.doorX - this.fromX) * u;
      // A little arc on the way.
      this.y = this.fromY + (this.doorY - this.fromY) * u - Math.sin(Math.PI * u) * 40;
      this.turn = clamp01((this.t - k.flyTime) / k.turnTime);
      if (this.turn >= 1) {
        this.phase = 'open';
        return 'opening';
      }
      return before < k.flyTime && this.t >= k.flyTime ? 'inLock' : 'none';
    }
    this.open = clamp01(this.open + dt / k.openTime);
    return 'none';
  }

  /** Back to the dock with the key still in hand: it is on its stand again. An open door stays open. */
  drop(): void {
    if (this.phase !== 'carried' && this.phase !== 'turning') return;
    this.phase = 'waiting';
    this.carrier = -1;
    this.turn = 0;
    this.x = this.keyX;
    this.y = this.keyY;
  }
}
