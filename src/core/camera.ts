/**
 * Follow camera (DESIGN §5): follows the lead smoothly, looks ahead in the swim direction and
 * stays inside the world bounds. Works on the camera centre in world units.
 */
import { clamp, damp } from './math.ts';

export interface CameraParams {
  /** Seconds of velocity to look ahead. */
  lookAheadTime: number;
  maxLookAheadX: number;
  maxLookAheadY: number;
  /** How quickly the look-ahead offset follows the velocity, per second. */
  lookAheadRate: number;
  /** How quickly the camera centre follows its target, per second. */
  followRate: number;
}

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface CameraState {
  cx: number;
  cy: number;
  lookX: number;
  lookY: number;
}

export function createCameraState(cx = 0, cy = 0): CameraState {
  return { cx, cy, lookX: 0, lookY: 0 };
}

export function clampCenter(state: CameraState, viewW: number, viewH: number, b: Bounds): void {
  const halfW = viewW / 2;
  const halfH = viewH / 2;
  state.cx = b.right - b.left <= viewW ? (b.left + b.right) / 2 : clamp(state.cx, b.left + halfW, b.right - halfW);
  state.cy = b.bottom - b.top <= viewH ? (b.top + b.bottom) / 2 : clamp(state.cy, b.top + halfH, b.bottom - halfH);
}

export function followCamera(
  state: CameraState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  viewW: number,
  viewH: number,
  bounds: Bounds,
  p: CameraParams,
  dt: number,
): void {
  const wantLookX = clamp(vx * p.lookAheadTime, -p.maxLookAheadX, p.maxLookAheadX);
  const wantLookY = clamp(vy * p.lookAheadTime, -p.maxLookAheadY, p.maxLookAheadY);
  state.lookX = damp(state.lookX, wantLookX, p.lookAheadRate, dt);
  state.lookY = damp(state.lookY, wantLookY, p.lookAheadRate, dt);
  state.cx = damp(state.cx, x + state.lookX, p.followRate, dt);
  state.cy = damp(state.cy, y + state.lookY, p.followRate, dt);
  clampCenter(state, viewW, viewH, bounds);
}

/** Jumps straight to the target (no smoothing), e.g. after a teleport. */
export function snapCamera(state: CameraState, x: number, y: number, viewW: number, viewH: number, b: Bounds): void {
  state.cx = x;
  state.cy = y;
  state.lookX = 0;
  state.lookY = 0;
  clampCenter(state, viewW, viewH, b);
}
