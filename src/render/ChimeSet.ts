/**
 * Singing crystals (in the snow tunnel and the crystal hall): a crystal rings when a sister's body
 * touches it, wobbles, swells and flashes, and fades out. Swimming past without touching it leaves
 * it quiet.
 */
import type Phaser from 'phaser';
import { mixRgb } from '../core/color.ts';
import { CHIME } from '../config/tuning.ts';

/** Where a sister's body is: circles (x, y, radius), `count` of them. */
export interface TouchPoints {
  xs: Float64Array;
  ys: Float64Array;
  rs: Float64Array;
  count: number;
}

export interface ChimeEvents {
  /** A crystal rang: its middle, its note (semitones) and its colour. */
  rang(x: number, y: number, note: number, color: number): void;
}

/** A crystal's ring as its light sees it: 1 just struck .. 0. */
export interface Ringing {
  ring: number;
}

interface Chime {
  img: Phaser.GameObjects.Image;
  light: Ringing;
  note: number;
  rot: number;
  sx: number;
  sy: number;
  color: number;
  cool: number;
  /** Its body as a circle (middle and radius): a sister must touch it. */
  mx: number;
  my: number;
  r: number;
}

export class ChimeSet {
  private readonly chimes: Chime[] = [];

  /** Adds a placed, tinted crystal whose body is the circle (mx, my, r). */
  add(img: Phaser.GameObjects.Image, light: Ringing, note: number, color: number, mx: number, my: number, r: number): void {
    this.chimes.push({ img, light, note, rot: img.rotation, sx: img.scaleX, sy: img.scaleY, color, cool: 0, mx, my, r });
  }

  touch(dt: number, time: number, body: TouchPoints, events: ChimeEvents): void {
    for (let i = 0; i < this.chimes.length; i++) {
      const c = this.chimes[i] as Chime;
      const l = c.light;
      if (c.cool > 0) c.cool -= dt;
      if (l.ring > 0) l.ring = Math.max(0, l.ring - dt / CHIME.fade);
      if (!c.img.visible) continue;
      if (c.cool <= 0) {
        for (let k = 0; k < body.count; k++) {
          const dx = (body.xs[k] as number) - c.mx;
          const dy = (body.ys[k] as number) - c.my;
          const rr = c.r + (body.rs[k] as number);
          if (dx * dx + dy * dy < rr * rr) {
            l.ring = 1;
            c.cool = CHIME.cooldown;
            events.rang(c.mx, c.my, c.note, c.color);
            break;
          }
        }
      }
      const r = l.ring;
      c.img.setRotation(c.rot + Math.sin(time * CHIME.wobbleRate) * CHIME.wobble * r);
      c.img.setScale(c.sx * (1 + CHIME.swell * r), c.sy * (1 + CHIME.swell * r));
      c.img.setTint(r > 0 ? mixRgb(c.color, 0xffffff, r * 0.6) : c.color);
    }
  }

  /** A crystal's state (tests): where its body is, whether it hangs from the roof, its note and ring. */
  at(i: number): { x: number; y: number; r: number; roof: boolean; note: number; ring: number } | null {
    const c = this.chimes[i];
    return c ? { x: c.mx, y: c.my, r: c.r, roof: Math.cos(c.rot) < 0, note: c.note, ring: c.light.ring } : null;
  }

  get count(): number {
    return this.chimes.length;
  }
}
