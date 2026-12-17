/**
 * Render layer 1: the water colour gradient that depends on depth (and the sky above the
 * surface). Two vertical strips with per-vertex colours cover the view; colours come from the
 * atmosphere every frame, so diving deeper changes them smoothly. No allocations per frame.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hex, mixRgb, sampleRamp, type RampStop } from '../core/color.ts';
import { NIGHT } from '../config/tuning.ts';
import { ATLAS } from './art.ts';
import type { View } from './View.ts';

const WATER_POINTS = 20;
const SKY_POINTS = 8;

export class Backdrop {
  private readonly water: Phaser.GameObjects.Rope;
  private readonly sky: Phaser.GameObjects.Rope;
  private readonly frameWidth: number;
  private readonly skyRamp: RampStop[];
  private readonly nightRamp: RampStop[];
  private night = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly atmosphere: Atmosphere,
    skyColors: readonly string[],
    skyTop: number,
    /** Water colour as drawn under the light pass (see LightPass.lift). */
    private readonly lift: (color: number, y: number) => number = (c) => c,
  ) {
    const mk = (n: number): Phaser.GameObjects.Rope => {
      const pts: Phaser.Types.Math.Vector2Like[] = [];
      for (let i = 0; i < n; i++) pts.push({ x: 0, y: i });
      return scene.add.rope(0, 0, ATLAS, 'fx/px', pts, false);
    };
    this.water = mk(WATER_POINTS);
    this.sky = mk(SKY_POINTS);
    this.frameWidth = scene.textures.getFrame(ATLAS, 'fx/px').width;
    const n = skyColors.length;
    this.skyRamp = skyColors.map((c, i) => ({ at: skyTop * (1 - (i / (n - 1)) ** 0.6), color: hex(c) }));
    const m = NIGHT.sky.length;
    this.nightRamp = NIGHT.sky.map((c, i) => ({ at: skyTop * (1 - (i / (m - 1)) ** 0.6), color: c }));
  }

  get objects(): Phaser.GameObjects.GameObject[] {
    return [this.sky, this.water];
  }

  update(view: View): void {
    this.night = view.night;
    const cx = view.left + view.width / 2;
    const top = view.top - 4;
    const bottom = view.top + view.height + 4;
    const sx = (view.width + 8) / this.frameWidth;
    // Sky: from the top of the view down to the surface.
    if (top < 0) {
      const end = Math.min(0, bottom);
      this.fill(this.sky, SKY_POINTS, cx, top, end, sx, true);
      this.sky.setVisible(true);
    } else {
      this.sky.setVisible(false);
    }
    if (bottom > 0) {
      this.fill(this.water, WATER_POINTS, cx, Math.max(0, top), bottom, sx, false);
      this.water.setVisible(true);
    } else {
      this.water.setVisible(false);
    }
  }

  private fill(rope: Phaser.GameObjects.Rope, n: number, cx: number, y0: number, y1: number, sx: number, sky: boolean): void {
    rope.setPosition(cx, 0);
    rope.setScale(sx, 1);
    const pts = rope.points;
    const colors = rope.colors;
    for (let i = 0; i < n; i++) {
      const y = y0 + ((y1 - y0) * i) / (n - 1);
      const p = pts[i] as Phaser.Types.Math.Vector2Like;
      p.x = 0;
      p.y = y;
      // The night sky is drawn lifted, so that under the moonlit light map it shows its own colours.
      const c = sky
        ? this.night > 0
          ? this.lift(mixRgb(sampleRamp(this.skyRamp, y), sampleRamp(this.nightRamp, y), this.night), y)
          : sampleRamp(this.skyRamp, y)
        : this.lift(this.atmosphere.waterColor(cx, y), y);
      colors[i * 2] = c;
      colors[i * 2 + 1] = c;
    }
    rope.setDirty();
  }
}
