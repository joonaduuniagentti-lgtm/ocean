/**
 * Fish book portraits: a species drawn at rest from its atlas art (body and parts, mask colour)
 * onto a small canvas, or as a dark silhouette while it is still unmet. Works from the species
 * data alone, so new species get their portrait automatically.
 */
import { speciesParts, type SpeciesDef } from '../core/content/schema.ts';
import { atlasPageImage, frameInfoOf, type FrameInfo } from '../render/art.ts';

interface Placed {
  info: FrameInfo;
  /** Pivot position in body units, rotation, mirror. */
  x: number;
  y: number;
  angle: number;
  mirror: boolean;
  /** Colour mask (white art filled with this colour), or null for baked colours. */
  color: string | null;
}

function placedParts(sp: SpeciesDef): Placed[] {
  const out: Placed[] = [];
  const mask = sp.art.color ?? sp.art.palette?.[0] ?? null;
  const parts = speciesParts(sp.art);
  const push = (frame: string, x: number, y: number, angle: number, mirror: boolean, color: string | null): void => {
    const info = frameInfoOf(frame);
    if (info) out.push({ info, x, y, angle, mirror, color });
  };
  for (const p of parts) if (p.behind && p.motion !== 'show') push(p.frame, p.x, p.y, (p.angle ?? 0) * (p.mirror ? -1 : 1), !!p.mirror, p.motion === 'eyes' ? null : mask);
  push(sp.art.body, 0, 0, 0, false, mask);
  for (const p of parts) if (!p.behind && p.motion !== 'show') push(p.frame, p.x, p.y, (p.angle ?? 0) * (p.mirror ? -1 : 1), !!p.mirror, p.motion === 'eyes' ? null : mask);
  return out;
}

/** Bounds of the drawing in body units. */
function bounds(list: readonly Placed[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of list) {
    const w = p.info.w * p.info.unit;
    const h = p.info.h * p.info.unit;
    const ox = -p.info.pivotX * w;
    const oy = -p.info.pivotY * h;
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    for (const [cx, cy] of [
      [ox, oy],
      [ox + w, oy],
      [ox, oy + h],
      [ox + w, oy + h],
    ] as const) {
      const lx = (p.mirror ? -cx : cx) * c - cy * s + p.x;
      const ly = (p.mirror ? -cx : cx) * s + cy * c + p.y;
      x0 = Math.min(x0, lx);
      y0 = Math.min(y0, ly);
      x1 = Math.max(x1, lx);
      y1 = Math.max(y1, ly);
    }
  }
  return { x0, y0, x1, y1 };
}

let scratch: HTMLCanvasElement | null = null;

/** Largest magnification of atlas pixels in a portrait. */
const MAX_UPSCALE = 2.2;

function drawPart(g: CanvasRenderingContext2D, p: Placed, k: number): void {
  const img = atlasPageImage(p.info.page);
  if (!img) return;
  const w = p.info.w * p.info.unit * k;
  const h = p.info.h * p.info.unit * k;
  let src: CanvasImageSource = img;
  let sx = p.info.x;
  let sy = p.info.y;
  if (p.color) {
    // Tint the white mask: multiply with the colour, keep the mask's alpha.
    scratch ??= document.createElement('canvas');
    scratch.width = p.info.w;
    scratch.height = p.info.h;
    const t = scratch.getContext('2d');
    if (!t) return;
    t.clearRect(0, 0, p.info.w, p.info.h);
    t.globalCompositeOperation = 'source-over';
    t.drawImage(img, p.info.x, p.info.y, p.info.w, p.info.h, 0, 0, p.info.w, p.info.h);
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = p.color;
    t.fillRect(0, 0, p.info.w, p.info.h);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(img, p.info.x, p.info.y, p.info.w, p.info.h, 0, 0, p.info.w, p.info.h);
    src = scratch;
    sx = 0;
    sy = 0;
  }
  g.save();
  g.translate(p.x * k, p.y * k);
  g.rotate(p.angle);
  if (p.mirror) g.scale(-1, 1);
  g.drawImage(src, sx, sy, p.info.w, p.info.h, -p.info.pivotX * w, -p.info.pivotY * h, w, h);
  g.restore();
}

/**
 * Draws the species into `canvas`, fitted into `cssW` × `cssH` CSS pixels. A silhouette is
 * one flat colour.
 */
export function drawPortrait(canvas: HTMLCanvasElement, sp: SpeciesDef, cssW: number, cssH: number, silhouette: string | null): void {
  const list = placedParts(sp);
  const g = canvas.getContext('2d');
  if (!g || list.length === 0) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const b = bounds(list);
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  // Fit the card, but do not blow small art up beyond its atlas resolution (it would blur).
  const density = Math.min(...list.map((p) => 1 / p.info.unit));
  const k = Math.min((canvas.width * 0.9) / bw, (canvas.height * 0.9) / bh, density * MAX_UPSCALE);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = 'source-over';
  g.translate(canvas.width / 2 - ((b.x0 + b.x1) / 2) * k, canvas.height / 2 - ((b.y0 + b.y1) / 2) * k);
  for (const p of list) drawPart(g, p, k);
  if (silhouette) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = silhouette;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'source-over';
  }
}
