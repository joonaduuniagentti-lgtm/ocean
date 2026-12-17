/** The visible world rectangle this frame, shared by all layers. */
export interface View {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Camera zoom (device pixels per unit). */
  zoom: number;
  time: number;
  dt: number;
  /** Night mode, 0 (day) to 1 (night), easing between them. */
  night: number;
}

export function createView(): View {
  return { left: 0, top: 0, width: 1280, height: 720, zoom: 1, time: 0, dt: 0, night: 0 };
}

/**
 * Position in a parallax layer (scroll factor `f`) such that the object appears at world `x`
 * when the camera is centred on it. `ref` is the typical view size along that axis.
 */
export function parallaxPos(x: number, f: number, cameraCentre: number, ref: number): number {
  return x - (1 - f) * (cameraCentre - ref / 2);
}
