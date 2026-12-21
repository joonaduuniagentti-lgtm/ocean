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
import { PLANKTON } from '../config/tuning.ts';

const MOTES = 90;
const RINGS = 3;
const CROWNS = 3;
const RIPPLES = 6;

/** An image that plays a short animation (rings, splash crowns, ripples); a fixed pool. */
interface Pulse {
  img: Phaser.GameObjects.Image;
  t: number;
  life: number;
  base: number;
}

export class Effects {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly bubbles: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly drops: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly foam: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly drips: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly sparkles: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly glints: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly coinFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly gemFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly rainFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly heartFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly confettiFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly planktonFx: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly planktonCloud: Phaser.GameObjects.Particles.ParticleEmitter;
  private cloudDue = 0;
  private readonly rings: Pulse[] = [];
  private readonly crowns: Pulse[] = [];
  private readonly ripples: Pulse[] = [];
  /** Drifting motes (drawn before the light pass, so they are lit by it). */
  readonly motes: Phaser.GameObjects.Image[] = [];
  /** Night surface sparkles owed (fractional). */
  private moteCount = MOTES;
  /** Particle amount multiplier from the quality tier. */
  particleScale = 1;

  /** Rock that bubbles cannot rise through (set in the caves). */
  solid: ((x: number, y: number) => boolean) | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly atm: Atmosphere,
  ) {
    // Bubbles pop at the surface and at a cave's rock, and coins and gems vanish into its floor.
    const surfaceKill = { contains: (x: number, y: number): boolean => y < -2 || (this.solid !== null && this.solid(x, y)) };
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
      speed: { min: 220, max: 520 },
      angle: { min: 232, max: 308 },
      gravityY: 1000,
      scale: { min: 1.1 * ds, max: 2.3 * ds },
      alpha: { start: 1, end: 0.6 },
      tint: 0xeafdff,
      maxAliveParticles: 120,
      deathZone: { type: 'onEnter', source: new Phaser.Geom.Rectangle(-100000, 6, 200000, 100000) },
    });
    const fs = artScale('fx/foam');
    this.foam = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/foam',
      emitting: false,
      lifespan: 1200,
      speed: 0,
      scale: { start: 0.8 * fs, end: 3 * fs },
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
    const ss = artScale('fx/star');
    this.sparkles = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/star',
      emitting: false,
      lifespan: { min: 500, max: 900 },
      speed: { min: 60, max: 170 },
      angle: { min: 0, max: 360 },
      rotate: { min: -90, max: 90 },
      scale: { start: 0.9 * ss, end: 0.2 * ss },
      alpha: { start: 1, end: 0 },
      tint: [0xfff6b0, 0xffffff, 0xffd34e],
      maxAliveParticles: 60,
    });
    // Glitter off a mermaid's tail: single stars that hang and twinkle out.
    this.glints = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/star',
      emitting: false,
      lifespan: { min: 700, max: 1300 },
      speed: { min: 4, max: 24 },
      angle: { min: 0, max: 360 },
      rotate: { min: -40, max: 40 },
      scale: { start: 0.55 * ss, end: 0.05 * ss },
      alpha: { start: 0.95, end: 0 },
      maxAliveParticles: 70,
    });
    const co = artScale('fx/coin');
    // Coins kicked up from a heap: a little spray that sinks back.
    this.coinFx = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/coin',
      emitting: false,
      lifespan: { min: 900, max: 1500 },
      speed: { min: 90, max: 260 },
      angle: { min: 215, max: 325 },
      gravityY: 330,
      rotate: { min: 0, max: 360 },
      scale: { min: 0.75 * co, max: 1.15 * co },
      alpha: { onEmit: () => 1, onUpdate: (_p, _k, t) => (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3) },
      deathZone: { type: 'onEnter', source: surfaceKill },
      maxAliveParticles: 110,
    });
    const ge = artScale('fx/gem');
    // Gems flying up out of a chest with the coins.
    this.gemFx = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/gem',
      emitting: false,
      lifespan: { min: 1000, max: 1700 },
      speed: { min: 150, max: 380 },
      angle: { min: 230, max: 310 },
      gravityY: 330,
      rotate: { min: -60, max: 60 },
      scale: { min: 0.8 * ge, max: 1.35 * ge },
      alpha: { onEmit: () => 1, onUpdate: (_p, _k, t) => (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3) },
      tint: [0xff5c86, 0x5c9dff, 0x46dca0, 0xc080ff, 0x5ce6f5],
      deathZone: { type: 'onEnter', source: surfaceKill },
      maxAliveParticles: 50,
    });
    // Coins sinking slowly from the roof when every chest is open.
    this.rainFx = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/coin',
      emitting: false,
      lifespan: { min: 2600, max: 3600 },
      speedY: { min: 120, max: 210 },
      speedX: { min: -24, max: 24 },
      gravityY: 30,
      rotate: { start: 0, end: 360 },
      scale: { min: 0.8 * co, max: 1.4 * co },
      alpha: { onEmit: () => 1, onUpdate: (_p, _k, t) => (t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15) },
      deathZone: { type: 'onEnter', source: surfaceKill },
      maxAliveParticles: 110,
    });
    const hs = artScale('fx/heart');
    this.heartFx = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/heart',
      emitting: false,
      lifespan: { min: 1100, max: 1600 },
      speedY: { min: -90, max: -50 },
      speedX: { min: -40, max: 40 },
      scale: { start: 0.9 * hs, end: 1.4 * hs },
      alpha: { start: 1, end: 0 },
      tint: [0xff8fb1, 0xff7fb0, 0xffb3cb],
      maxAliveParticles: 24,
    });
    const cs = artScale('fx/confetti');
    this.confettiFx = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/confetti',
      emitting: false,
      lifespan: { min: 1800, max: 2800 },
      speed: { min: 260, max: 620 },
      angle: { min: 235, max: 305 },
      gravityY: 520,
      rotate: { min: 0, max: 360 },
      scale: { min: 0.9 * cs, max: 1.5 * cs },
      alpha: { start: 1, end: 0.8 },
      tint: [0xffd34e, 0xff8e7a, 0x4b84d8, 0x7fe0c0, 0xff8fb1, 0xc58bea],
      maxAliveParticles: 140,
    });
    const pls = artScale('fx/plankton');
    // Glowing plankton: each speck flares up at once when stirred, then fades slowly as it drifts.
    const flare = (t: number): number => (t < 0.08 ? t / 0.08 : 1 - Math.pow((t - 0.08) / 0.92, 0.7));
    this.planktonFx = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/plankton',
      emitting: false,
      lifespan: { min: 1200, max: 2600 },
      speed: { min: 6, max: 26 },
      angle: { min: 0, max: 360 },
      accelerationY: -4,
      scale: { min: 0.55 * pls, max: 1.25 * pls },
      alpha: { onEmit: () => 1, onUpdate: (_p, _k, t) => flare(t) },
      tint: [0x6fe9ff, 0xb8f7ff, 0x4fd2ff, 0xe8ffff, 0x6fe9ff],
      blendMode: Phaser.BlendModes.ADD,
      maxAliveParticles: 320,
    });
    // Soft glow clouds round the brightest stirring.
    const gls = artScale('fx/glow');
    this.planktonCloud = scene.add.particles(0, 0, ATLAS, {
      frame: 'fx/glow',
      emitting: false,
      lifespan: { min: 700, max: 1300 },
      speed: { min: 2, max: 10 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.12 * gls, end: 0.32 * gls },
      alpha: { onEmit: () => 0.4, onUpdate: (_p, _k, t) => 0.4 * flare(t) },
      tint: 0x3fc8ff,
      blendMode: Phaser.BlendModes.ADD,
      maxAliveParticles: 60,
    });
    const pulse = (frame: string, n: number, list: Pulse[]): void => {
      for (let i = 0; i < n; i++) {
        const img = addImage(scene, frame).setVisible(false);
        list.push({ img, t: 1, life: 1, base: artScale(frame) });
      }
    };
    pulse('fx/ripple', RIPPLES, this.ripples);
    pulse('fx/splash', CROWNS, this.crowns);
    pulse('fx/ring', RINGS, this.rings);
    for (const c of this.crowns) c.img.setOrigin(c.img.originX, c.img.originY);
    for (let i = 0; i < MOTES; i++) {
      const m = addImage(scene, 'fx/mote', 0, 0, 0.5 + hash01(i, 21) * 0.9).setScrollFactor(0);
      this.motes.push(m);
    }
    this.objects.push(
      this.puffs,
      ...this.ripples.map((r) => r.img),
      this.drops,
      this.foam,
      ...this.crowns.map((r) => r.img),
      this.drips,
      this.bubbles,
      ...this.rings.map((r) => r.img),
      this.planktonCloud,
      this.planktonFx,
      this.glints,
      this.rainFx,
      this.coinFx,
      this.gemFx,
      this.sparkles,
      this.heartFx,
      this.confettiFx,
    );
  }

  private startPulse(list: Pulse[], x: number, y: number, life: number, tint: number): void {
    let p = list[0] as Pulse;
    for (const q of list) if (q.t / q.life > p.t / p.life) p = q;
    p.t = 0;
    p.life = life;
    p.img.setPosition(x, y).setVisible(true).setTint(tint);
  }

  sparkle(x: number, y: number, n: number): void {
    this.sparkles.explode(Math.max(1, Math.round(n * this.particleScale)), x, y);
  }

  /** Coins spraying up from a heap. */
  coins(x: number, y: number, n: number): void {
    this.coinFx.explode(Math.max(2, Math.round(n * this.particleScale)), x, y);
  }

  /** Gems flying up out of a chest. */
  gems(x: number, y: number, n: number): void {
    this.gemFx.explode(Math.max(1, Math.round(n * this.particleScale)), x, y);
  }

  /** One coin sinking from the roof. */
  coinDrop(x: number, y: number): void {
    if (Math.random() <= this.particleScale) this.rainFx.emitParticleAt(x, y, 1);
  }

  /** One slow twinkle in a colour. */
  glint(x: number, y: number, color: number): void {
    if (Math.random() > this.particleScale) return;
    this.glints.setParticleTint(color);
    this.glints.emitParticleAt(x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 24, 1);
  }

  hearts(x: number, y: number, n: number): void {
    this.heartFx.explode(Math.max(1, n), x, y);
  }

  confetti(x: number, y: number, n: number): void {
    this.confettiFx.explode(Math.max(6, Math.round(n * this.particleScale)), x, y);
  }

  /** A coloured ring that grows and fades (a creature found). */
  ring(x: number, y: number, color: number): void {
    this.startPulse(this.rings, x, y, 0.7, color);
  }

  /** Glowing plankton stirred up at night near the surface (moving hands and feet). */
  plankton(x: number, y: number, spread: number): void {
    this.planktonFx.emitParticleAt(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, 1);
    if (++this.cloudDue >= PLANKTON.cloudEvery) {
      this.cloudDue = 0;
      this.planktonCloud.emitParticleAt(x, y, 1);
    }
  }

  /** Live particles across all emitters (debug overlay). */
  aliveCount(): number {
    return (
      this.bubbles.getAliveParticleCount() +
      this.puffs.getAliveParticleCount() +
      this.drops.getAliveParticleCount() +
      this.foam.getAliveParticleCount() +
      this.drips.getAliveParticleCount() +
      this.sparkles.getAliveParticleCount() +
      this.glints.getAliveParticleCount() +
      this.coinFx.getAliveParticleCount() +
      this.gemFx.getAliveParticleCount() +
      this.rainFx.getAliveParticleCount() +
      this.heartFx.getAliveParticleCount() +
      this.confettiFx.getAliveParticleCount() +
      this.planktonFx.getAliveParticleCount() +
      this.planktonCloud.getAliveParticleCount()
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

  /** A splash at the surface: a crown of water, flying drops, ripples, foam and bubbles. */
  splash(x: number, n: number): void {
    const k = Math.min(1.6, Math.max(0.4, n / 34));
    this.drops.explode(Math.max(4, Math.round(n * 1.6 * this.particleScale)), x, -2);
    this.drops.explode(Math.max(2, Math.round(n * 0.5 * this.particleScale)), x - 30 * k, -2);
    this.drops.explode(Math.max(2, Math.round(n * 0.5 * this.particleScale)), x + 30 * k, -2);
    this.foam.explode(3, x, 4);
    this.startPulse(this.crowns, x, 4, 0.75, 0xeafdff);
    (this.crowns.find((c) => c.t === 0) as Pulse).base = artScale('fx/splash') * k;
    for (let i = 0; i < 3; i++) {
      this.startPulse(this.ripples, x, 2, 1.1 + i * 0.35, 0xffffff);
      const r = this.ripples.find((q) => q.t === 0) as Pulse;
      r.base = artScale('fx/ripple') * k * (1 - i * 0.12);
      r.t = -i * 0.12;
    }
    this.bubbleBurst(x, 60, Math.round(18 * k));
  }

  private updatePulses(dt: number): void {
    for (const r of this.rings) {
      if (r.t >= r.life) continue;
      r.t += dt;
      const u = Math.min(1, r.t / r.life);
      r.img.setScale(r.base * (0.4 + 1.6 * u)).setAlpha(1 - u);
      if (u >= 1) r.img.setVisible(false);
    }
    for (const c of this.crowns) {
      if (c.t >= c.life) continue;
      c.t += dt;
      const u = Math.min(1, c.t / c.life);
      // Shoots up fast, then sinks back and fades.
      const rise = u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75;
      c.img.setScale(c.base * (0.85 + 0.3 * u), c.base * Math.max(0.05, 0.2 + rise * 0.9)).setAlpha(u < 0.6 ? 0.95 : 0.95 * (1 - (u - 0.6) / 0.4));
      if (u >= 1) c.img.setVisible(false);
    }
    for (const r of this.ripples) {
      if (r.t >= r.life) continue;
      r.t += dt;
      const u = Math.max(0, Math.min(1, r.t / r.life));
      r.img.setVisible(r.t > 0);
      r.img.setScale(r.base * (0.5 + 2.4 * u), r.base * (0.5 + 1.2 * u)).setAlpha(0.8 * (1 - u));
      if (r.t >= r.life) r.img.setVisible(false);
    }
  }

  drip(x: number, y: number): void {
    this.drips.emitParticleAt(x, y, 1);
  }

  update(view: View): void {
    this.updatePulses(view.dt);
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
