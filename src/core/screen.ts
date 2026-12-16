/**
 * Screen model (DESIGN §3): the logical screen is 720 units tall and as wide as the device's
 * aspect ratio allows (clamped). The canvas backing store is the CSS size times a capped device
 * pixel ratio, further capped on its long side, and scaled by the current quality tier.
 */

export interface ScreenConfig {
  logicalHeight: number;
  minLogicalWidth: number;
  maxLogicalWidth: number;
  maxDpr: number;
  maxLongSide: number;
}

export interface ScreenModel {
  cssWidth: number;
  cssHeight: number;
  /** Canvas backing store size in device pixels. */
  backingWidth: number;
  backingHeight: number;
  /** Device pixels per logical unit (the camera zoom). */
  zoom: number;
  /** Visible logical area. Normally viewHeight is exactly `logicalHeight`. */
  viewWidth: number;
  viewHeight: number;
  /** Backing pixels per CSS pixel. */
  pxPerCss: number;
  /** CSS pixels per logical unit, for sizing DOM UI. */
  cssPerUnit: number;
  portrait: boolean;
}

export function computeScreen(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
  resolutionScale: number,
  cfg: ScreenConfig,
): ScreenModel {
  const cw = Math.max(1, cssWidth);
  const ch = Math.max(1, cssHeight);
  let ratio = Math.min(Math.max(devicePixelRatio || 1, 1), cfg.maxDpr) * resolutionScale;
  const longSide = Math.max(cw, ch) * ratio;
  if (longSide > cfg.maxLongSide) ratio *= cfg.maxLongSide / longSide;
  const backingWidth = Math.max(1, Math.round(cw * ratio));
  const backingHeight = Math.max(1, Math.round(ch * ratio));

  // Fit 720 units to the height, unless the width would fall outside the allowed range;
  // then fit the width instead (never letterbox: the height shows a little more or less).
  let zoom = backingHeight / cfg.logicalHeight;
  const width = backingWidth / zoom;
  if (width > cfg.maxLogicalWidth) zoom = backingWidth / cfg.maxLogicalWidth;
  else if (width < cfg.minLogicalWidth) zoom = backingWidth / cfg.minLogicalWidth;

  return {
    cssWidth: cw,
    cssHeight: ch,
    backingWidth,
    backingHeight,
    zoom,
    viewWidth: backingWidth / zoom,
    viewHeight: backingHeight / zoom,
    pxPerCss: backingWidth / cw,
    cssPerUnit: (cw / backingWidth) * zoom,
    portrait: ch > cw,
  };
}
