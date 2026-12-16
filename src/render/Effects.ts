/**
 * Render layer 7: bubbles, sand puffs, the splash on the jump and drips on the dock (particle
 * emitters, which pool their particles), and drifting motes in the water (a fixed pool).
 */
import Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { mixRgb } from '../core/color.ts';
import { hash01 } from '../core/rng.ts';
import { ATLAS, addImage, artScale } from './art.ts';
import type { View } from './View.ts';

const MOTES = 90;

export class Effects {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly bubbles: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly drops: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly foam: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly drips: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly motes: Phaser.GameObjects.Image[] = [];
  private moteCount = MOTES;
  /** Particle amount multiplier from the quality tier. */
  particleScale = 1;

  constructor(
    scene: Phaser.Scene,
    private readonly atm: Atmosphere,
  ) {
    const surfaceKill = new Phaser.Geom.Rectangle(-100000, -100000, 200000, 100000 - 2);
    const bs = artScale('fx/bubble');
    this.bubbles = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/bubble',
      emitting: false,
      lifespan: { min: 1800, max: 3200 },
      speedY: { min: -95, max: -55 },
      speedX: { min: -14, max: 14 },
      accelerationY: -18,
      scale: { min: 0.35 * bs, max: 1 * bs },
      alpha: { start: 1, end: 0.35 },
      maxAliveParticles: 160,
      deathZone: { type: 'onEnter', source: surfaceKill },
    });
    const ps = artScale('fx/puff');
    this.puffs = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/puff',
      emitting: false,
      lifespan: { min: 700, max: 1200 },
      speed: { min: 25, max: 90 },
      angle: { min: 195, max: 345 },
      accelerationY: 30,
      scale: { start: 0.7 * ps, end: 2.1 * ps },
      alpha: { start: 0.75, end: 0 },
      maxAliveParticles: 60,
    });
    const ds = artScale('fx/drop');
    this.drops = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/drop',
      emitting: false,
      lifespan: { min: 650, max: 1100 },
      speed: { min: 180, max: 430 },
      angle: { min: 235, max: 305 },
      gravityY: 900,
      scale: { min: 0.8 * ds, max: 1.6 * ds },
      alpha: { start: 1, end: 0.6 },
      tint: 0xeafdff,
      maxAliveParticles: 120,
      deathZone: { type: 'onEnter', source: new Phaser.Geom.Rectangle(-100000, 6, 200000, 100000) },
    });
    const fs = artScale('fx/foam');
    this.foam = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/foam',
      emitting: false,
      lifespan: 1100,
      speed: 0,
      scale: { start: 0.5 * fs, end: 2.2 * fs },
      alpha: { start: 0.95, end: 0 },
      maxAliveParticles: 12,
    });
    this.drips = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/drop',
      emitting: false,
      lifespan: 700,
      speedY: { min: 10, max: 40 },
      gravityY: 700,
      scale: { min: 0.45 * ds, max: 0.75 * ds },
      alpha: { start: 0.95, end: 0.5 },
      tint: 0xdff8ff,
      maxAliveParticles: 40,
    });
    for (let i = 0; i < MOTES; i++) {
      const m = addImage(scene, 'fx/mote', 0, 0, 0.5 + hash01(i, 21) * 0.9).setScrollFactor(0);
      this.motes.push(m);
    }
    this.objects.push(this.puffs, this.drops, this.foam, this.drips, this.bubbles, ...this.motes);
  }

  /** Live particles across all emitters (debug overlay). */
  aliveCount(): number {
    return (
      this.bubbles.getAliveParticleCount() +
      this.puffs.getAliveParticleCount() +
      this.drops.getAliveParticleCount() +
      this.foam.getAliveParticleCount() +
      this.drips.getAliveParticleCount()
    );
  }

  setMoteCount(n: number): void {
    this.moteCount = Math.max(0, Math.min(MOTES, Math.round(n)));
  }

  bubble(x: number, y: number, size = 1): void {
    if (Math.random() > this.particleScale) return;
    const s = artScale('fx/bubble') * size;
    const p = this.bubbles.emitParticleAt(x, y, 1);
    if (p) p.scaleX = p.scaleY = s * (0.5 + Math.random() * 0.5);
  }

  bubbleBurst(x: number, y: number, n: number): void {
    this.bubbles.explode(Math.max(1, Math.round(n * this.particleScale)), x, y);
  }

  sandPuff(x: number, y: number, color: number): void {
    this.puffs.setParticleTint(color);
    this.puffs.explode(Math.max(2, Math.round(6 * this.particleScale)), x, y);
  }

  splash(x: number, n: number): void {
    this.drops.explode(Math.max(4, Math.round(n * this.particleScale)), x, -2);
    this.foam.explode(2, x, 4);
    this.bubbleBurst(x, 50, 14);
  }

  drip(x: number, y: number): void {
    this.drips.emitParticleAt(x, y, 1);
  }

  update(view: View): void {
    // Motes: a field of specks in view space that drifts slowly and slides a little against the
    // camera, so the water feels deep. They are only shown under water.
    const under = view.top + view.height > 0;
    const midY = view.top + view.height / 2;
    const color = mixRgb(0xffffff, this.atm.waterColor(view.left + view.width / 2, midY), 0.25);
    // Fewer, dimmer motes in dark water (glowing plankton takes over in stage 5).
    const dim = 1 - 0.55 * Math.min(1, Math.max(0, (midY - 1100) / 1400));
    const w = view.width + 40;
    const h = view.height + 40;
    for (let i = 0; i < MOTES; i++) {
      const m = this.motes[i] as Phaser.GameObjects.Image;
      if (!under || i >= this.moteCount) {
        m.setVisible(false);
        continue;
      }
      const depth = 0.2 + hash01(i, 31) * 0.5;
      let x = hash01(i, 1) * w - view.left * depth + Math.sin(view.time * 0.3 + i) * 6;
      let y = hash01(i, 2) * h - view.top * depth - view.time * (4 + hash01(i, 3) * 8);
      x = ((x % w) + w) % w - 20;
      y = ((y % h) + h) % h - 20;
      const wy = view.top + y;
      m.setVisible(wy > 6);
      m.setPosition(x, y);
      m.setTint(color);
      m.setAlpha((0.18 + hash01(i, 4) * 0.35) * dim);
    }
  }
}
