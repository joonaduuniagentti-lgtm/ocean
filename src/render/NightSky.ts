/**
 * The sky at night (night mode): the moon, twinkling stars and, over the polar sea, northern
 * lights. Drawn after the light map so they keep their own glow; they sit in the strip of sky
 * the camera shows above the surface and fade in and out with the night.
 */
import Phaser from 'phaser';
import { hash01 } from '../core/rng.ts';
import { smoothstep } from '../core/math.ts';
import { NIGHT } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { View } from './View.ts';

export class NightSky {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly moon: Phaser.GameObjects.Image;
  private readonly aurora: Phaser.GameObjects.Image;
  private readonly stars: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    this.aurora = addImage(scene, 'sky/aurora').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.objects.push(this.aurora);
    for (let i = 0; i < NIGHT.stars; i++) {
      const s = addImage(scene, 'sky/star').setVisible(false);
      this.stars.push(s);
      this.objects.push(s);
    }
    this.moon = addImage(scene, 'sky/moon').setVisible(false);
    this.objects.push(this.moon);
  }

  update(view: View): void {
    const n = view.night;
    const sky = -view.top;
    const show = n > 0.01 && sky > 40;
    if (!show) {
      this.moon.setVisible(false);
      this.aurora.setVisible(false);
      for (const s of this.stars) s.setVisible(false);
      return;
    }
    const fade = n * smoothstep(40, 160, sky);
    this.moon.setVisible(true).setPosition(view.left + view.width * 0.7, view.top + Math.min(sky * 0.42, 190)).setAlpha(fade);
    setArtScale(this.moon, 1.1);
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i] as Phaser.GameObjects.Image;
      const u = hash01(i, 3);
      const v = hash01(i, 5);
      const y = view.top + 16 + v * Math.max(0, sky - 70);
      const tw = 1 - NIGHT.twinkle * (0.5 + 0.5 * Math.sin(view.time * (1.2 + hash01(i, 7) * 2.4) + i));
      s.setVisible(true).setPosition(view.left + u * view.width, y).setAlpha(fade * tw * (0.55 + 0.45 * hash01(i, 9)));
      setArtScale(s, 0.45 + hash01(i, 11) * 0.7);
    }
    // Northern lights over the polar sea, slowly waving.
    const cx = view.left + view.width / 2;
    // Over the cold sea only: it fades in toward the polar sea and out again over the warm sea.
    const polar = smoothstep(NIGHT.auroraFrom, NIGHT.auroraFull, cx) * (1 - smoothstep(NIGHT.auroraFade, NIGHT.auroraUntil, cx));
    if (polar > 0.01) {
      this.aurora.setVisible(true).setPosition(cx, view.top + sky * 0.38).setAlpha(fade * polar * NIGHT.aurora * (0.8 + 0.2 * Math.sin(view.time * 0.7)));
      setArtScale(this.aurora, (view.width * 1.1) / 800, (0.8 + 0.25 * Math.sin(view.time * 0.5)) * Math.min(1.2, sky / 260));
    } else this.aurora.setVisible(false);
  }
}
