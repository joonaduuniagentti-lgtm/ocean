/**
 * The wall in bright light (world.cave.shadow): a big pool of light on the back wall, and the
 * shadows of whoever swims before it, bigger than they are and running ahead of them, away from
 * the middle of the light. The swimmers are drawn once more into a small texture, which is laid on
 * the wall in the wall's own unlit colour: so a shadow shows only where the light is, with soft
 * edges for free.
 */
import Phaser from 'phaser';
import { hex } from '../core/color.ts';
import type { CaveDef } from '../core/world/types.ts';
import { SHADOW } from '../config/tuning.ts';
import { makeImage, setArtScale } from './art.ts';
import type { View } from './View.ts';

const KEY = 'cave-shadows';
/** The light: a wide soft pool with brighter ones inside it (size, strength). */
const POOLS = [[1.35, 0.5], [1, 0.75], [0.72, 0.6]] as const;
/** The glow art's radius at scale 1. */
const GLOW = 64;

export class ShadowWall {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly pools: Phaser.GameObjects.Image[] = [];
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly tex: Phaser.Textures.DynamicTexture;
  private w = 0;
  private h = 0;
  /** What casts shadows, filled by the caller each frame before `update`. */
  readonly casters: Phaser.GameObjects.GameObject[] = [];

  constructor(scene: Phaser.Scene, private readonly def: CaveDef['shadow']) {
    for (const [k, a] of POOLS) {
      const p = makeImage(scene, 'fx/glow', def.x, def.y).setTint(hex(def.color)).setAlpha(a);
      setArtScale(p, (def.rx * k * 1.25) / GLOW, (def.ry * k * 1.25) / GLOW);
      this.pools.push(p);
      this.objects.push(p);
    }
    const tex = scene.textures.addDynamicTexture(KEY, 4, 4);
    if (!tex) throw new Error('Could not create the shadows');
    this.tex = tex;
    this.shadow = scene.make.image({ x: 0, y: 0, key: KEY }, false).setOrigin(0, 0).setTint(hex(def.wall)).setTintMode(Phaser.TintModes.FILL).setAlpha(SHADOW.alpha);
    this.objects.push(this.shadow);
  }

  /** Whether the wall can be seen. */
  inView(view: View): boolean {
    const d = this.def;
    return d.x + d.rx * 1.5 > view.left && d.x - d.rx * 1.5 < view.left + view.width && d.y + d.ry * 1.5 > view.top && d.y - d.ry * 1.5 < view.top + view.height;
  }

  /** `leadY`: she always sees her own shadow: when she is down by the floor, the light throws it up the wall. */
  update(view: View, leadY: number): void {
    const on = this.inView(view);
    for (const o of this.objects) o.setVisible(on);
    if (!on) return;
    const d = this.def;
    const k = d.grow;
    const s = SHADOW.texels;
    // The part of the scene whose shadows fall into the view.
    const left = d.x + (view.left - d.x) / k;
    const y = Math.max(d.y, leadY + SHADOW.rise);
    const top = y + (view.top - y) / k;
    const w = Math.ceil((view.width / k) * s) + 2;
    const h = Math.ceil((view.height / k) * s) + 2;
    if (w !== this.w || h !== this.h) {
      this.tex.setSize(w, h);
      // Smooth edges, however big a shadow gets.
      this.tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.w = w;
      this.h = h;
    }
    const cam = this.tex.camera;
    cam.setOrigin(0, 0).setZoom(s).setScroll(left, top);
    this.tex.clear();
    if (this.casters.length > 0) this.tex.draw(this.casters);
    this.tex.render();
    this.shadow.setPosition(view.left, view.top).setDisplaySize((w / s) * k, (h / s) * k);
    const breath = 1 + 0.02 * Math.sin(view.time * 1.7);
    for (let i = 0; i < POOLS.length; i++) this.pools[i]?.setAlpha((POOLS[i] as (typeof POOLS)[number])[1] * breath);
  }
}
