/**
 * Builds the texture atlas pages from the SVG sources in `art/`.
 *
 * Conventions for an SVG source:
 * - The frame name is the file path relative to `art/` without `.svg` (e.g. `rig/side/head`).
 * - User-space (0, 0) is the pivot of the frame. The viewBox only needs to contain the drawing;
 *   transparent borders are trimmed away.
 * - Optional attributes on the root `<svg>` element:
 *   - `data-scale`    raster scale relative to the global art scale (e.g. 0.5 for soft, blurred art)
 *   - `data-extrude`  copy the edge pixels outwards by N pixels (for tiles and stretched solids)
 *   - `data-two-tone` the art is drawn in black (main colour) and white (second colour): it is
 *     split into two white masks, `<name>` (the whole shape) and `<name>.hi` (the white parts),
 *     which the game tints separately. Use `data-two-tone="strip"` for art that is bent along a
 *     strip, so both masks keep exactly the same bounds.
 *
 * Output (git-ignored): `src/generated/atlas-<n>.png` and `src/generated/atlas.json`.
 * The build is skipped when neither the sources nor this script changed.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { MaxRectsPacker } from 'maxrects-packer';
import { PNG } from 'pngjs';
import { ART_RASTER_SCALE, ATLAS_MAX_SIZE, ATLAS_PADDING } from '../src/config/art.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artDir = join(root, 'art');
const outDir = join(root, 'src', 'generated');
const force = process.argv.includes('--force');

interface Raster {
  name: string;
  width: number;
  height: number;
  /** Straight-alpha RGBA pixels of the trimmed image. */
  rgba: Uint8Array;
  pivotX: number;
  pivotY: number;
  extrude: number;
  /** Atlas pixels per world unit for this frame. */
  ppu: number;
}

function listSvgs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listSvgs(full));
    else if (entry.endsWith('.svg')) out.push(full);
  }
  return out;
}

function attr(svg: string, name: string): string | undefined {
  const head = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
  return new RegExp(`\\s${name}="([^"]*)"`).exec(head)?.[1];
}

/** Splits a black/white drawing into a whole-shape mask and a mask of its light parts. */
function splitTwoTone(r: Raster): [Raster, Raster] {
  const base = new Uint8Array(r.rgba.length);
  const detail = new Uint8Array(r.rgba.length);
  for (let i = 0; i < r.rgba.length; i += 4) {
    const a = r.rgba[i + 3] ?? 0;
    if (a === 0) continue;
    const lum = ((r.rgba[i] ?? 0) * 0.299 + (r.rgba[i + 1] ?? 0) * 0.587 + (r.rgba[i + 2] ?? 0) * 0.114) / 255;
    base[i] = base[i + 1] = base[i + 2] = 255;
    base[i + 3] = a;
    detail[i] = detail[i + 1] = detail[i + 2] = 255;
    detail[i + 3] = Math.round(a * lum);
  }
  return [
    { ...r, rgba: base },
    { ...r, name: `${r.name}.hi`, rgba: detail },
  ];
}

/** Trims transparent borders again (keeping a 1 px margin) and moves the pivot to match. */
function retrim(r: Raster): Raster {
  let x0 = r.width;
  let y0 = r.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if ((r.rgba[(y * r.width + x) * 4 + 3] ?? 0) > 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
  }
  if (x1 < 0) return r;
  x0 = Math.max(0, x0 - 1);
  y0 = Math.max(0, y0 - 1);
  x1 = Math.min(r.width - 1, x1 + 1);
  y1 = Math.min(r.height - 1, y1 + 1);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    rgba.set(r.rgba.subarray(((y + y0) * r.width + x0) * 4, ((y + y0) * r.width + x0 + w) * 4), y * w * 4);
  }
  return { ...r, width: w, height: h, rgba, pivotX: (r.pivotX * r.width - x0) / w, pivotY: (r.pivotY * r.height - y0) / h };
}

function rasterise(file: string): Raster[] {
  const r = rasteriseOne(file);
  const mode = attr(readFileSync(file, 'utf8'), 'data-two-tone');
  if (!mode) return [r];
  const [base, detail] = splitTwoTone(r);
  return [base, mode === 'strip' ? detail : retrim(detail)];
}

function rasteriseOne(file: string): Raster {
  const svg = readFileSync(file, 'utf8');
  const name = relative(artDir, file).split(sep).join('/').replace(/\.svg$/, '');
  const viewBox = attr(svg, 'viewBox');
  if (!viewBox) throw new Error(`${name}: missing viewBox`);
  const [minX, minY] = viewBox.trim().split(/[\s,]+/).map(Number) as [number, number];
  const scale = ART_RASTER_SCALE * Number(attr(svg, 'data-scale') ?? '1');
  const extrude = Number(attr(svg, 'data-extrude') ?? '0');
  const rendered = new Resvg(svg, { fitTo: { mode: 'zoom', value: scale }, shapeRendering: 2 }).render();
  const { width: w, height: h } = rendered;
  const px = rendered.pixels;

  // Tight alpha bounds (with a 1 px transparent margin unless the frame is extruded).
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((px[(y * w + x) * 4 + 3] ?? 0) > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error(`${name}: nothing drawn`);
  const margin = extrude > 0 ? 0 : 1;
  x0 = Math.max(0, x0 - margin);
  y0 = Math.max(0, y0 - margin);
  x1 = Math.min(w - 1, x1 + margin);
  y1 = Math.min(h - 1, y1 + margin);
  const tw = x1 - x0 + 1;
  const th = y1 - y0 + 1;
  const rgba = new Uint8Array(tw * th * 4);
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const s = ((y + y0) * w + (x + x0)) * 4;
      const d = (y * tw + x) * 4;
      const a = px[s + 3] ?? 0;
      if (a === 0) continue;
      // resvg returns premultiplied colour; PNG stores straight alpha.
      rgba[d] = Math.min(255, Math.round(((px[s] ?? 0) * 255) / a));
      rgba[d + 1] = Math.min(255, Math.round(((px[s + 1] ?? 0) * 255) / a));
      rgba[d + 2] = Math.min(255, Math.round(((px[s + 2] ?? 0) * 255) / a));
      rgba[d + 3] = a;
    }
  }
  // Pivot: user-space origin, in trimmed-image pixels, normalised.
  const originX = -minX * scale - x0;
  const originY = -minY * scale - y0;
  return { name, width: tw, height: th, rgba, pivotX: originX / tw, pivotY: originY / th, extrude, ppu: scale };
}

function sourceHash(files: string[]): string {
  const hash = createHash('sha256');
  hash.update(readFileSync(fileURLToPath(import.meta.url)));
  hash.update(readFileSync(join(root, 'src', 'config', 'art.ts')));
  for (const f of files) {
    hash.update(f);
    hash.update(readFileSync(f));
  }
  return hash.digest('hex');
}

function main(): void {
  const files = listSvgs(artDir);
  const hash = sourceHash(files);
  const jsonPath = join(outDir, 'atlas.json');
  if (!force && existsSync(jsonPath)) {
    const prev = JSON.parse(readFileSync(jsonPath, 'utf8')) as { meta?: { sourceHash?: string } };
    if (prev.meta?.sourceHash === hash) {
      console.log('atlas: up to date');
      return;
    }
  }
  const started = Date.now();
  const rasters = files.flatMap(rasterise);

  const packer = new MaxRectsPacker<{ width: number; height: number; x: number; y: number; data: Raster }>(
    ATLAS_MAX_SIZE,
    ATLAS_MAX_SIZE,
    ATLAS_PADDING,
    { smart: true, pot: false, square: false, allowRotation: false },
  );
  for (const r of rasters) {
    const pad = r.extrude * 2;
    if (r.width + pad > ATLAS_MAX_SIZE || r.height + pad > ATLAS_MAX_SIZE) {
      throw new Error(`${r.name}: ${r.width}x${r.height} does not fit in an atlas page`);
    }
    packer.add(r.width + pad, r.height + pad, r);
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const pages: unknown[] = [];
  packer.bins.forEach((bin, pageIndex) => {
    const pw = Math.ceil(bin.width);
    const ph = Math.ceil(bin.height);
    const png = new PNG({ width: pw, height: ph });
    png.data.fill(0);
    const frames: Record<string, unknown> = {};
    for (const rect of bin.rects) {
      const r = rect.data;
      const fx = rect.x + r.extrude;
      const fy = rect.y + r.extrude;
      for (let y = -r.extrude; y < r.height + r.extrude; y++) {
        const sy = Math.min(r.height - 1, Math.max(0, y));
        for (let x = -r.extrude; x < r.width + r.extrude; x++) {
          const sx = Math.min(r.width - 1, Math.max(0, x));
          const s = (sy * r.width + sx) * 4;
          const d = ((fy + y) * pw + (fx + x)) * 4;
          png.data[d] = r.rgba[s] ?? 0;
          png.data[d + 1] = r.rgba[s + 1] ?? 0;
          png.data[d + 2] = r.rgba[s + 2] ?? 0;
          png.data[d + 3] = r.rgba[s + 3] ?? 0;
        }
      }
      frames[r.name] = {
        frame: { x: fx, y: fy, w: r.width, h: r.height },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: r.width, h: r.height },
        sourceSize: { w: r.width, h: r.height },
        pivot: { x: Number(r.pivotX.toFixed(5)), y: Number(r.pivotY.toFixed(5)) },
        ppu: r.ppu,
      };
    }
    const image = `atlas-${pageIndex}.png`;
    writeFileSync(join(outDir, image), PNG.sync.write(png, { colorType: 6, deflateLevel: 9 }));
    pages.push({ frames, meta: { image, size: { w: pw, h: ph }, scale: ART_RASTER_SCALE } });
  });
  writeFileSync(
    jsonPath,
    JSON.stringify({ meta: { sourceHash: hash, scale: ART_RASTER_SCALE, frameCount: rasters.length }, pages }),
  );
  console.log(
    `atlas: ${rasters.length} frames in ${packer.bins.length} page(s) ` +
      `(${packer.bins.map((b) => `${Math.ceil(b.width)}x${Math.ceil(b.height)}`).join(', ')}) in ${Date.now() - started} ms`,
  );
}

main();
