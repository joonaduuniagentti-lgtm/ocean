/**
 * Sea currents seen in the water: a faint glowing band along each stream, streaks rushing along
 * it, and turtles riding it (`src/core/currentRiders.ts`: never seen appearing or vanishing). In dark water (night, the deep) the stream glows with plankton:
 * glowing streaks over the darkness and soft lights along it. Only the stretch on screen is drawn,
 * from small fixed pools; nothing is allocated per frame.
 */
import Phaser from 'phaser';
import { pointAt, type PathPoint } from '../core/current.ts';
import { createRiders, stepRiders, WAIT, type CurrentRider, type SightBox } from '../core/currentRiders.ts';
import type { Atmosphere } from '../core/atmosphere.ts';
import { CURRENT } from '../config/tuning.ts';
import type { Stream } from '../systems/Currents.ts';
import { addImage, setArtScale } from './art.ts';
import type { LightList } from './LightPass.ts';
import type { View } from './View.ts';

const BAND_SPACING = 70;
const BAND_POOL = 90;
const STREAK_POOL = 48;
/** The band art is 200 × 240 units; it is laid lengthwise along the stream. */
const BAND_ART_W = 200;
const BAND_ART_H = 240;
/** The turtle art's length (creatures/turtle/body), for the riders' size. */
const TURTLE_SCALE = 0.7;
/** Room round the view for a turtle's size: further out it cannot be seen. */
const SIGHT_MARGIN = 260;

interface Rider {
  body: Phaser.GameObjects.Image;
  flipper: Phaser.GameObjects.Image;
}

interface StreamRiders {
  state: CurrentRider[];
  views: Rider[];
}

export class CurrentLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  /** After the light map: the glowing streaks in dark water. */
  readonly glowObjects: Phaser.GameObjects.Image[] = [];
  private readonly glows: Phaser.GameObjects.Image[] = [];
  private readonly bands: Phaser.GameObjects.Image[] = [];
  private readonly streaks: Phaser.GameObjects.Image[] = [];
  private readonly riders: StreamRiders[] = [];
  private readonly pt: PathPoint = { x: 0, y: 0, dx: 1, dy: 0 };
  private readonly range = { s0: 0, s1: 0 };
  private readonly box: SightBox = { l: 0, t: 0, r: 0, b: 0 };

  constructor(scene: Phaser.Scene, private readonly streams: readonly Stream[], private readonly atm: Atmosphere, private readonly floor: (x: number) => number) {
    for (let i = 0; i < BAND_POOL; i++) {
      const b = addImage(scene, 'fx/current-band').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.bands.push(b);
      this.objects.push(b);
    }
    for (const st of streams) {
      const views: Rider[] = [];
      for (let i = 0; i < st.def.turtles; i++) {
        const body = addImage(scene, 'creatures/turtle/body').setVisible(false);
        const flipper = addImage(scene, 'creatures/turtle/flipper').setVisible(false);
        views.push({ body, flipper });
        this.objects.push(flipper, body);
      }
      this.riders.push({ state: createRiders(st.def.turtles, st.path), views });
    }
    for (let i = 0; i < STREAK_POOL; i++) {
      const s = addImage(scene, 'fx/streak').setVisible(false);
      this.streaks.push(s);
      this.objects.push(s);
      const gl = addImage(scene, 'fx/streak').setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setTint(CURRENT.glowColor);
      this.glows.push(gl);
      this.glowObjects.push(gl);
    }
  }

  /** The stretch of a stream (distances along it) near the view, or false when none is. */
  private visibleRange(st: Stream, view: View): boolean {
    const m = 400;
    const l = view.left - m;
    const r = view.left + view.width + m;
    const t = view.top - m;
    const b = view.top + view.height + m;
    const p = st.path;
    if (p.maxX < l || p.minX > r || p.maxY < t || p.minY > b) return false;
    let s0 = Infinity;
    let s1 = -Infinity;
    for (let i = 0; i < p.n; i += 4) {
      const x = p.pts[i * 2] as number;
      const y = p.pts[i * 2 + 1] as number;
      if (x < l || x > r || y < t || y > b) continue;
      const s = i * p.step;
      if (s < s0) s0 = s;
      if (s > s1) s1 = s;
    }
    if (s0 > s1) return false;
    this.range.s0 = Math.max(0, s0 - 4 * p.step);
    this.range.s1 = Math.min(p.length, s1 + 4 * p.step);
    return true;
  }

  /** Soft plankton light along the streams in dark water (`dark(y)` is the darkness 0..1 there). */
  addLights(view: View, lights: LightList, dark: (y: number) => number): void {
    const pt = this.pt;
    for (const st of this.streams) {
      if (!this.visibleRange(st, view)) continue;
      const { s0, s1 } = this.range;
      const e = CURRENT.glowEvery;
      for (let s = Math.ceil(s0 / e) * e; s <= s1; s += e) {
        pointAt(st.path, s, pt);
        const k = dark(Math.max(0, pt.y)) * Math.min(1, s / 400, (st.path.length - s) / 400);
        if (k < 0.05) continue;
        const p = 0.85 + 0.15 * Math.sin(view.time * 1.7 + s * 0.01);
        lights.add(pt.x, pt.y, st.def.radius * 1.5, CURRENT.glowColor, CURRENT.glowPower * k * p, CURRENT.glowHalo * k * p);
      }
    }
  }

  update(view: View, dark: (y: number) => number): void {
    let nb = 0;
    let ns = 0;
    const pt = this.pt;
    const box = this.box;
    box.l = view.left - SIGHT_MARGIN;
    box.r = view.left + view.width + SIGHT_MARGIN;
    box.t = view.top - SIGHT_MARGIN;
    box.b = view.top + view.height + SIGHT_MARGIN;
    for (let si = 0; si < this.streams.length; si++) {
      const st = this.streams[si] as Stream;
      const def = st.def;
      const riders = this.riders[si] as StreamRiders;
      stepRiders(riders.state, st.path, { speed: def.speed * CURRENT.turtleSpeed, leaveSpeed: CURRENT.turtleLeaveSpeed, gap: CURRENT.turtleGap }, view.dt, box, this.floor);
      this.drawRiders(riders, view);
      if (!this.visibleRange(st, view)) continue;
      const { s0, s1 } = this.range;
      // The glowing band, in fixed places along the stream.
      for (let s = Math.ceil(s0 / BAND_SPACING) * BAND_SPACING; s <= s1 && nb < BAND_POOL; s += BAND_SPACING) {
        pointAt(st.path, s, pt);
        const b = this.bands[nb++] as Phaser.GameObjects.Image;
        b.setVisible(true).setPosition(pt.x, pt.y).setRotation(Math.atan2(pt.dy, pt.dx));
        setArtScale(b, (BAND_SPACING * 4) / BAND_ART_W, (def.radius * 2.2) / BAND_ART_H);
        b.setTint(CURRENT.bandColor).setAlpha(CURRENT.bandAlpha * Math.min(1, s / 400, (st.path.length - s) / 400));
      }
      // Streaks rushing along it, each on its own lane.
      const sp = CURRENT.streakSpacing;
      const shift = (view.time * def.speed * CURRENT.streakSpeed) % sp;
      for (let s = Math.floor((s0 - shift) / sp) * sp + shift; s <= s1 && ns < STREAK_POOL; s += sp) {
        if (s < 0) continue;
        const k = Math.round((s - shift) / sp);
        const lane = (((k * 7919) % 13) / 12 - 0.5) * def.radius * 1.3;
        pointAt(st.path, s, pt);
        const img = this.streaks[ns++] as Phaser.GameObjects.Image;
        const fade = Math.min(1, s / 300, (st.path.length - s) / 300);
        img.setVisible(true).setPosition(pt.x - pt.dy * lane, pt.y + pt.dx * lane).setRotation(Math.atan2(pt.dy, pt.dx));
        img.setAlpha(CURRENT.streakAlpha * fade).setTint(this.atm.tint(pt.x, Math.max(0, pt.y)));
        setArtScale(img, 1.2, 1.6);
        // Its glowing twin over the darkness, as bright as the water there is dark.
        const gl = this.glows[ns - 1] as Phaser.GameObjects.Image;
        const glow = dark(Math.max(0, pt.y)) * fade;
        gl.setVisible(glow > 0.03).setPosition(img.x, img.y).setRotation(img.rotation).setAlpha(CURRENT.glowStreakAlpha * glow);
        setArtScale(gl, 1.2, 1.6);
      }
    }
    for (; nb < BAND_POOL; nb++) (this.bands[nb] as Phaser.GameObjects.Image).setVisible(false);
    for (; ns < STREAK_POOL; ns++) {
      (this.streaks[ns] as Phaser.GameObjects.Image).setVisible(false);
      (this.glows[ns] as Phaser.GameObjects.Image).setVisible(false);
    }
  }

  /** The turtles of one stream that are near the view. */
  private drawRiders(riders: StreamRiders, view: View): void {
    for (let i = 0; i < riders.state.length; i++) {
      const st = riders.state[i] as CurrentRider;
      const r = riders.views[i] as Rider;
      const near = st.mode !== WAIT && st.x > this.box.l && st.x < this.box.r && st.y > this.box.t && st.y < this.box.b;
      r.body.setVisible(near);
      r.flipper.setVisible(near);
      if (!near) continue;
      const face = st.facing;
      const tint = this.atm.tint(st.x, Math.max(0, st.y));
      const y = st.y + Math.sin(view.time * 2 + i) * 14 + (i % 2 ? 40 : -40);
      r.body.setPosition(st.x, y).setRotation(st.angle).setTint(tint);
      setArtScale(r.body, TURTLE_SCALE * face, TURTLE_SCALE);
      r.flipper.setPosition(st.x + 30 * face * TURTLE_SCALE, y + 10 * TURTLE_SCALE).setTint(tint);
      r.flipper.setRotation(st.angle + face * (0.3 + Math.sin(view.time * 5 + i) * 0.5));
      setArtScale(r.flipper, TURTLE_SCALE * face, TURTLE_SCALE);
    }
  }
}
