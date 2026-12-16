/**
 * Tap versus steer (DESIGN §5): steering starts immediately on touch-down. A touch that ends
 * quickly and barely moved is also a tap on whatever is under it. Extra fingers only tap, but a
 * finger that is held takes over steering when the steering finger lifts.
 */

export interface GestureParams {
  /** A tap must end within this many milliseconds. */
  tapMaxMs: number;
  /** ...and move less than this many CSS pixels. */
  tapMaxMoveCss: number;
}

const MAX = 12;

/** Event stamps older than this are not trusted (a different clock, or a stale event). */
const STAMP_MAX_AGE_MS = 10_000;

/**
 * When a pointer event really happened, in `performance.now()` time. A touch that starts and ends
 * during one long frame is handled late, so the handler's own clock would make a quick tap look
 * long (or a hold look short); the event's `timeStamp` says when the finger actually moved. Falls
 * back to `nowMs` when the stamp is missing or not on the same clock.
 */
export function eventTimeMs(stamp: number | undefined, nowMs: number): number {
  if (stamp === undefined || !(stamp > 0) || stamp > nowMs + 1 || nowMs - stamp > STAMP_MAX_AGE_MS) return nowMs;
  return stamp;
}

export class PointerTracker {
  /** Pointer id currently steering, or -1. */
  steeringId = -1;
  /** Position of the last tap, valid right after `up` returned true. */
  tapX = 0;
  tapY = 0;

  private readonly ids = new Int32Array(MAX).fill(-1);
  private readonly downT = new Float64Array(MAX);
  private readonly downX = new Float64Array(MAX);
  private readonly downY = new Float64Array(MAX);
  private readonly lastX = new Float64Array(MAX);
  private readonly lastY = new Float64Array(MAX);
  private readonly moved = new Float64Array(MAX);

  constructor(
    private readonly params: GestureParams,
    /** Device (game) pixels per CSS pixel; the move limit is in CSS pixels. */
    public pxPerCss = 1,
  ) {}

  private slot(id: number): number {
    for (let i = 0; i < MAX; i++) if (this.ids[i] === id) return i;
    return -1;
  }

  down(id: number, x: number, y: number, tMs: number): void {
    let s = this.slot(id);
    if (s < 0) s = this.slot(-1);
    if (s < 0) return;
    this.ids[s] = id;
    this.downT[s] = tMs;
    this.downX[s] = x;
    this.downY[s] = y;
    this.lastX[s] = x;
    this.lastY[s] = y;
    this.moved[s] = 0;
    if (this.steeringId < 0) this.steeringId = id;
  }

  move(id: number, x: number, y: number): void {
    const s = this.slot(id);
    if (s < 0) return;
    this.lastX[s] = x;
    this.lastY[s] = y;
    const dx = x - (this.downX[s] as number);
    const dy = y - (this.downY[s] as number);
    const d = Math.sqrt(dx * dx + dy * dy) / this.pxPerCss;
    if (d > (this.moved[s] as number)) this.moved[s] = d;
  }

  /** Releases a pointer. Returns true if it was a tap; the tap position is in `tapX/tapY`. */
  up(id: number, x: number, y: number, tMs: number): boolean {
    const s = this.slot(id);
    if (s < 0) return false;
    this.move(id, x, y);
    const tap =
      tMs - (this.downT[s] as number) <= this.params.tapMaxMs && (this.moved[s] as number) < this.params.tapMaxMoveCss;
    this.ids[s] = -1;
    if (tap) {
      this.tapX = x;
      this.tapY = y;
    }
    if (this.steeringId === id) {
      this.steeringId = -1;
      this.handOver(tMs);
    }
    return tap;
  }

  /** Forgets a pointer without a tap (pointer cancelled, game paused). */
  cancel(id: number): void {
    const s = this.slot(id);
    if (s >= 0) this.ids[s] = -1;
    if (this.steeringId === id) this.steeringId = -1;
  }

  cancelAll(): void {
    this.ids.fill(-1);
    this.steeringId = -1;
  }

  /** Call every frame: a held extra finger takes over steering once it can no longer be a tap. */
  update(tMs: number): void {
    if (this.steeringId < 0) this.handOver(tMs);
  }

  private handOver(tMs: number): void {
    for (let i = 0; i < MAX; i++) {
      const id = this.ids[i] as number;
      if (id < 0) continue;
      const held = tMs - (this.downT[i] as number) > this.params.tapMaxMs;
      if (held || (this.moved[i] as number) >= this.params.tapMaxMoveCss) {
        this.steeringId = id;
        return;
      }
    }
  }

  /** Current position of the steering pointer, or false when nobody steers. */
  steeringPosition(out: { x: number; y: number }): boolean {
    if (this.steeringId < 0) return false;
    const s = this.slot(this.steeringId);
    if (s < 0) return false;
    out.x = this.lastX[s] as number;
    out.y = this.lastY[s] as number;
    return true;
  }

  get activeCount(): number {
    let n = 0;
    for (let i = 0; i < MAX; i++) if ((this.ids[i] as number) >= 0) n++;
    return n;
  }
}
