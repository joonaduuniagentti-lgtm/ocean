/**
 * Access to the texture atlas built from `art/`. Frames are rasterised at ART_RASTER_SCALE pixels
 * per unit, so images are shown at 1 / scale to measure in world units.
 *
 * Colouring (see docs/ADDING_CONTENT.md):
 * - white masks are tinted with one colour (MULTIPLY);
 * - black/white masks take two colours (MULTIPLY_TWO: black → `main`, white → `second`);
 * - baked art keeps its own colours and only takes the depth tint.
 */
import type Phaser from 'phaser';
import { mulRgb } from '../core/color.ts';

export const ATLAS = 'atlas';

/** Units per atlas pixel, by frame name (frames can be rasterised at different densities). */
const unitsPerPixel = new Map<string, number>();

interface AtlasPage {
  frames: Record<string, { ppu?: number }>;
}

/** Reads the per-frame raster density from the atlas data (call once at boot). */
export function registerAtlas(pages: readonly AtlasPage[]): void {
  for (const page of pages) {
    for (const [name, f] of Object.entries(page.frames)) unitsPerPixel.set(name, 1 / (f.ppu ?? 1));
  }
}

/** Image scale that shows a frame at its authored size. */
export function artScale(frame: string): number {
  return unitsPerPixel.get(frame) ?? 1;
}

export function frameExists(scene: Phaser.Scene, frame: string): boolean {
  return scene.textures.get(ATLAS).has(frame);
}

export function addImage(scene: Phaser.Scene, frame: string, x = 0, y = 0, scale = 1): Phaser.GameObjects.Image {
  return scene.add.image(x, y, ATLAS, frame).setScale(scale * artScale(frame));
}

/** An image not yet on the display list (for containers). */
export function makeImage(scene: Phaser.Scene, frame: string, x = 0, y = 0, scale = 1): Phaser.GameObjects.Image {
  return scene.make.image({ x, y, key: ATLAS, frame }, false).setScale(scale * artScale(frame));
}

/** Sets an image's scale in authored units (keeps the raster correction). */
export function setArtScale(obj: Phaser.GameObjects.Image, sx: number, sy = sx): void {
  const k = artScale(obj.frame.name);
  obj.setScale(sx * k, sy * k);
}

export type PaintMode = 'mask' | 'two' | 'baked';

/** Suffix of the second-colour layer of two-colour art (made by the atlas build). */
export const DETAIL = '.hi';

/**
 * How a part is coloured. Only the plain multiply tint is used: two-colour art is drawn as a
 * base layer and a `.hi` detail layer on top (see docs/DECISIONS.md).
 */
export class Paint {
  constructor(
    public mode: PaintMode,
    public main = 0xffffff,
    public second = 0xffffff,
  ) {}

  static mask(color: number): Paint {
    return new Paint('mask', color);
  }

  static two(main: number, second: number): Paint {
    return new Paint('two', main, second);
  }

  static baked(): Paint {
    return new Paint('baked');
  }

  apply(base: Tintable, depthTint: number, detail?: Tintable | null): void {
    base.setTint(this.mode === 'baked' ? depthTint : mulRgb(this.main, depthTint));
    if (detail) detail.setTint(mulRgb(this.second, depthTint));
  }
}

export interface Tintable {
  setTint(color: number): unknown;
}

/** Creates the detail layer for a two-colour image (not yet on any display list). */
export function makeDetail(scene: Phaser.Scene, base: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  const d = scene.make.image({ key: ATLAS, frame: base.frame.name + DETAIL }, false);
  syncDetail(base, d);
  return d;
}

/** Copies position, rotation, scale, flip, alpha and visibility from the base to its detail. */
export function syncDetail(base: Phaser.GameObjects.Image, d: Phaser.GameObjects.Image): void {
  d.setPosition(base.x, base.y);
  d.setRotation(base.rotation);
  d.setScale(base.scaleX, base.scaleY);
  d.setFlip(base.flipX, base.flipY);
  d.setAlpha(base.alpha);
  d.setVisible(base.visible);
}
