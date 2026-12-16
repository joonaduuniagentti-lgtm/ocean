/**
 * Touch and mouse for swimming (DESIGN §5): one finger steers toward its point, short still
 * touches are taps, a second finger can tap while the first steers. Mouse works like a finger.
 */
import Phaser from 'phaser';
import { eventTimeMs, PointerTracker } from '../core/gesture.ts';
import { GESTURE } from '../config/tuning.ts';

export class SwimInput {
  readonly tracker: PointerTracker;
  /** Whether a finger is steering this frame, and where (screen/game pixels). */
  steering = false;
  screenX = 0;
  screenY = 0;
  /** Taps since the last `drainTaps`, in game pixels (fixed-size queue). */
  private readonly tapXs = new Float64Array(8);
  private readonly tapYs = new Float64Array(8);
  private taps = 0;
  private readonly pos = { x: 0, y: 0 };
  enabled = true;

  constructor(private readonly scene: Phaser.Scene) {
    this.tracker = new PointerTracker(GESTURE, 1);
    const input = scene.input;
    input.addPointer(2);
    input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    input.on(Phaser.Input.Events.GAME_OUT, this.onOut, this);
  }

  setPxPerCss(v: number): void {
    this.tracker.pxPerCss = v;
  }

  private now(): number {
    return performance.now();
  }

  /** When the pointer's current event happened (not when this handler runs; see `eventTimeMs`). */
  private eventTime(p: Phaser.Input.Pointer): number {
    return eventTimeMs(p.event?.timeStamp, this.now());
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.enabled) return;
    if (!p.wasTouch && p.button !== 0) return;
    this.tracker.down(p.id, p.x, p.y, this.eventTime(p));
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.enabled || !p.isDown) return;
    this.tracker.move(p.id, p.x, p.y);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (!this.enabled) return;
    if (this.tracker.up(p.id, p.x, p.y, this.eventTime(p))) this.queueTap(this.tracker.tapX, this.tracker.tapY);
  }

  /** Adds a tap at a screen point (game pixels), handled next frame. */
  queueTap(x: number, y: number): void {
    if (this.taps >= this.tapXs.length) return;
    this.tapXs[this.taps] = x;
    this.tapYs[this.taps] = y;
    this.taps++;
  }

  private onOut(): void {
    // The mouse left the canvas: stop steering with it.
    this.tracker.cancel(0);
  }

  /** Call once per frame before reading `steering`. */
  update(): void {
    this.tracker.update(this.now());
    this.steering = this.enabled && this.tracker.steeringPosition(this.pos);
    this.screenX = this.pos.x;
    this.screenY = this.pos.y;
  }

  /** Calls `cb` for each tap since last frame, then clears them. */
  drainTaps(cb: (x: number, y: number) => void): void {
    for (let i = 0; i < this.taps; i++) cb(this.tapXs[i] as number, this.tapYs[i] as number);
    this.taps = 0;
  }

  /** Forget all fingers (pause, phase change). */
  reset(): void {
    this.tracker.cancelAll();
    this.taps = 0;
    this.steering = false;
  }

  destroy(): void {
    const input = this.scene.input;
    input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    input.off(Phaser.Input.Events.GAME_OUT, this.onOut, this);
  }
}
