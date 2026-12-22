/**
 * The fox's burrows (world.cave.burrows): the heap of boulders with a small round mouth and the
 * stone that rolls away from it, and inside the tunnel the pearls along the way and what waits at
 * its end.
 */
import type Phaser from 'phaser';
import type { BurrowPearl, BurrowRun } from '../core/burrow.ts';
import { hex, mixRgb } from '../core/color.ts';
import { clamp01, smoothstep } from '../core/math.ts';
import type { CaveBurrowDef } from '../core/world/types.ts';
import { FOX_RUN } from '../config/tuning.ts';
import { makeImage, setArtScale } from './art.ts';
import type { LightList } from './LightPass.ts';
import type { View } from './View.ts';

/** The mouth's middle above the heap's foot. */
export const MOUTH_UP = 52;

interface Mouth {
  x: number;
  y: number;
  stone: Phaser.GameObjects.Image;
  hole: Phaser.GameObjects.Image;
  heap: Phaser.GameObjects.Image;
  open: number;
}

export class BurrowLayer {
  /** The mouths, among the decor. */
  readonly mouths: Phaser.GameObjects.Image[] = [];
  /** Pearls and finds in the tunnels. */
  readonly inside: Phaser.GameObjects.Image[] = [];
  private readonly list: Mouth[] = [];
  private readonly pearls: Phaser.GameObjects.Image[][] = [];
  private readonly gifts: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, private readonly defs: readonly CaveBurrowDef[], private readonly runs: readonly BurrowRun[], feet: readonly { x: number; y: number }[], rockAt: (x: number, y: number) => number) {
    defs.forEach((d, i) => {
      const f = feet[i] as { x: number; y: number };
      const tint = rockAt(f.x, f.y);
      const heap = makeImage(scene, 'cave/burrow', f.x, f.y + 8).setTint(tint);
      const hole = makeImage(scene, 'cave/burrow-hole', f.x, f.y + 8 - MOUTH_UP);
      const stone = makeImage(scene, 'cave/burrow-stone', f.x, f.y + 8 - MOUTH_UP).setTint(mixRgb(tint, 0xffffff, 0.12));
      this.mouths.push(heap, hole, stone);
      this.list.push({ x: f.x, y: f.y + 8 - MOUTH_UP, stone, hole, heap, open: 0 });
      this.pearls.push((runs[i] as BurrowRun).pearls.map((p) => makeImage(scene, 'quest/pearl', p.x, p.y, 0.62).setVisible(false)));
      const g = makeImage(scene, d.gift.art, 0, 0, d.gift.scale).setVisible(false);
      if (d.gift.color) g.setTint(hex(d.gift.color));
      this.gifts.push(g);
      this.inside.push(...(this.pearls[i] as Phaser.GameObjects.Image[]), g);
    });
  }

  /** `near`: the mouth the sisters are at (its stone rolls away), or -1; `active`: the burrow the fox is in, or -1. */
  update(view: View, near: number, active: number, given: readonly boolean[], foxX: number, foxY: number): void {
    for (let i = 0; i < this.list.length; i++) {
      const m = this.list[i] as Mouth;
      m.open = clamp01(m.open + (near === i || active === i ? 1 : -1) * view.dt * 1.7);
      const u = smoothstep(0, 1, m.open);
      m.stone.setPosition(m.x + 150 * u, m.y + 16 * u).setRotation(u * 2.1);
    }
    for (let i = 0; i < this.defs.length; i++) {
      const d = this.defs[i] as CaveBurrowDef;
      const run = this.runs[i] as BurrowRun;
      const here = active === i;
      const imgs = this.pearls[i] as Phaser.GameObjects.Image[];
      for (let k = 0; k < imgs.length; k++) {
        const p = run.pearls[k] as BurrowPearl;
        const img = imgs[k] as Phaser.GameObjects.Image;
        const on = here && !p.taken && Math.abs(p.x - view.left - view.width / 2) < view.width / 2 + 60;
        img.setVisible(on);
        if (on) img.setPosition(p.x, p.y + Math.sin(view.time * 2.2 + k * 0.7) * 5);
      }
      const g = this.gifts[i] as Phaser.GameObjects.Image;
      // Its find is there until it has been given; then only pearls are left to pick up.
      const show = here && !given[i];
      g.setVisible(show);
      if (!show) continue;
      if (run.got) g.setPosition(foxX, foxY - 74 + Math.sin(view.time * 4) * 3).setRotation(Math.sin(view.time * 5) * 0.12);
      else g.setPosition(run.endX, run.endY - 6 + Math.sin(view.time * 2) * 7).setRotation(Math.sin(view.time * 1.5) * 0.12);
      setArtScale(g, d.gift.scale * (run.got ? 1.1 : 1));
    }
  }

  addLights(view: View, lights: LightList, active: number, given: readonly boolean[], foxX: number, foxY: number): void {
    if (active < 0) return;
    const run = this.runs[active] as BurrowRun;
    lights.add(foxX, foxY, FOX_RUN.lightRadius, 0xfff0d0, 0.5, 0.12);
    if (!given[active]) lights.add(run.got ? foxX : run.endX, run.got ? foxY - 74 : run.endY, 170, 0xffe08a, 0.6, 0.75 + 0.12 * Math.sin(view.time * 3));
    for (const p of run.pearls) if (!p.taken && Math.abs(p.x - foxX) < 700) lights.add(p.x, p.y, 58, 0xdff6ff, 0.3, 0.5);
  }
}
