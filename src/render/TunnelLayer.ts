/**
 * Tunnels through the ground (world.tunnels), drawn once in chunks along their length:
 * - cave rock round the passage (fading into the seabed above it), with a dark rim along every
 *   rock edge (solid things have a rim: VISUAL_GUIDE) and a wet, lighter edge on the walls;
 * - the passage itself, dark water with uneven walls, stalactites and stalagmites;
 * - glowing crystal clusters on the floor and the ceiling, warm by the trench and icy by the cold
 *   sea, each with its own light;
 * - glow worms: tiny lights on threads under the ceiling, drawn after the light map so they shine
 *   in the dark, twinkling in three groups.
 * In full darkness only the crystals, the glow worms and the headlamps show the way.
 * Only the chunks near the view are visible; nothing is allocated per frame.
 */
import type Phaser from 'phaser';
import { hex, mixRgb } from '../core/color.ts';
import { clamp01 } from '../core/math.ts';
import { hash01 } from '../core/rng.ts';
import { crystalNote } from '../core/chime.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { Tunnel } from '../core/tunnel.ts';
import { CHIME, LAYERS, TUNNEL_FX } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { LightList } from './LightPass.ts';
import type { View } from './View.ts';

const STEP = 12;
const CHUNK = 1200;
const TWINKLE_GROUPS = 3;

interface Chunk {
  x0: number;
  x1: number;
  /** What it covers up and down (rock fading in above to rock under the floor). */
  y0: number;
  y1: number;
  g: Phaser.GameObjects.Graphics;
  crystals: Phaser.GameObjects.Image[];
  worms: Phaser.GameObjects.Graphics[];
}

interface CrystalLight {
  x: number;
  y: number;
  radius: number;
  color: number;
  phase: number;
  /** A singing crystal's ring, 1 just struck .. 0. */
  ring: number;
}

/** A crystal that sings (a tunnel with `chime`). */
interface Chime {
  img: Phaser.GameObjects.Image;
  light: CrystalLight;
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

/** Where a sister's body is: circles (x, y, radius), `count` of them. */
export interface TouchPoints {
  xs: Float64Array;
  ys: Float64Array;
  rs: Float64Array;
  count: number;
}

/** A crystal's foot: half its width at scale 1 (decor/crystal). */
const CRYSTAL_FOOT = 34;
/** How far a crystal leans with the slope of the rock it grows on (share of the slope's angle). */
const CRYSTAL_LEAN = 0.6;

export interface ChimeEvents {
  /** A crystal rang: its middle, its note (semitones) and its colour. */
  rang(x: number, y: number, note: number, color: number): void;
}

/** Uneven walls: a few sines, in units (deterministic). */
function wobble(x: number, seed: number): number {
  return 8 * Math.sin(x / 41 + seed) + 5 * Math.sin(x / 17 + seed * 2.3) + 3 * Math.sin(x / 7.3 + seed * 0.7);
}

export class TunnelLayer {
  /** In the play layer, after the seabed and before the creatures. */
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  /** After the light map: the glow worms. */
  readonly glowObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly chunks: Chunk[] = [];
  private readonly lightsList: CrystalLight[] = [];
  private readonly chimes: Chime[] = [];

  constructor(scene: Phaser.Scene, tunnels: readonly Tunnel[], sand: Heightfield) {
    for (const t of tunnels) {
      // The mouths: where the ceiling first and last goes under the ground. Bright crystals
      // there show the way in from either side.
      let mouthIn = t.x0;
      let mouthOut = t.x1;
      for (let x = t.x0; x <= t.x1; x += 20) {
        if (t.centreAt(x) - t.halfAt(x) > sand.groundY(x) + 20) {
          if (mouthIn === t.x0) mouthIn = x;
          mouthOut = x;
        }
      }
      const beacons: [number, boolean][] = [
        [mouthIn - 70, false], [mouthIn + 40, true], [mouthIn + 170, false],
        [mouthOut + 70, false], [mouthOut - 40, true], [mouthOut - 170, false],
      ];
      for (let cx = t.x0; cx < t.x1; cx += CHUNK) {
        const chunk = this.buildChunk(scene, t, sand, cx, Math.min(t.x1, cx + CHUNK), beacons);
        this.chunks.push(chunk);
        this.objects.push(chunk.g, ...chunk.crystals);
        this.glowObjects.push(...chunk.worms);
      }
    }
  }

  private buildChunk(scene: Phaser.Scene, t: Tunnel, sand: Heightfield, x0: number, x1: number, beacons: readonly (readonly [number, boolean])[]): Chunk {
    const d = t.def;
    const g = scene.add.graphics();
    const rock = hex(d.rock);
    const rockFar = hex(d.rockFar);
    const edge = hex(d.edge);
    const water = hex(d.water);
    const xs: number[] = [];
    for (let x = x0; x < x1; x += STEP) xs.push(x);
    xs.push(x1);
    const ground = xs.map((x) => sand.groundY(x));
    const top = xs.map((x) => t.centreAt(x) - t.halfAt(x) + 2 + wobble(x, 1.7) * 0.7);
    const bot = xs.map((x) => t.centreAt(x) + t.halfAt(x) - 4 + wobble(x, 4.1) * 0.6);

    // A quad as two triangles with colours and alphas at its top and bottom edges.
    const quad = (i: number, ya: number[], yb: number[], ca: number, cb: number, aa = 1, ab = 1): void => {
      const xa = xs[i] as number;
      const xb = xs[i + 1] as number;
      const a1 = ya[i] as number;
      const a2 = ya[i + 1] as number;
      const b1 = yb[i] as number;
      const b2 = yb[i + 1] as number;
      if (b1 - a1 < 0.5 && b2 - a2 < 0.5) return;
      g.fillGradientStyle(ca, ca, cb, cb, aa, aa, ab, ab);
      g.fillTriangle(xa, a1, xb, a2, xa, b1);
      g.fillGradientStyle(ca, cb, cb, cb, aa, ab, ab, ab);
      g.fillTriangle(xb, a2, xb, b2, xa, b1);
    };

    const n = xs.length;
    const rockTop: number[] = [];
    const fadeEnd: number[] = [];
    const passTop: number[] = [];
    const below: number[] = [];
    for (let i = 0; i < n; i++) {
      const gy = ground[i] as number;
      const tp = top[i] as number;
      // Rock over the passage, fading in from the seabed's own colour above it: at most `rockAbove`
      // thick, and where the ground is close above (near a mouth, under shallow water) only part of
      // what there is, so the sand never turns into a flat slab of cave rock right under its surface.
      const thick = Math.min(TUNNEL_FX.rockAbove, Math.max(0, tp - (gy + 24)));
      const start = tp - thick;
      rockTop.push(start);
      fadeEnd.push(start + Math.min(TUNNEL_FX.rockFade, thick * 0.7));
      passTop.push(Math.max(tp, gy));
      // Thinner where the floor comes up to the ground at a mouth, so it ends without an edge.
      below.push((bot[i] as number) + TUNNEL_FX.rockBelow * clamp01(((bot[i] as number) - gy) / TUNNEL_FX.rockBelowFade));
    }
    for (let i = 0; i < n - 1; i++) {
      // Above the passage (only where the ceiling is under the ground).
      if ((top[i] as number) > (ground[i] as number) + 2 || (top[i + 1] as number) > (ground[i + 1] as number) + 2) {
        quad(i, rockTop, fadeEnd, rockFar, rockFar, 0, 1);
        quad(i, fadeEnd, top, rockFar, rock);
      }
      // The passage's water (only under the ground surface; out in the open it is the sea).
      if ((bot[i] as number) > (ground[i] as number) || (bot[i + 1] as number) > (ground[i + 1] as number)) {
        quad(i, passTop, bot, mixRgb(water, 0x000000, 0.15), water);
        // Rock under the floor.
        quad(i, bot, below, rock, rockFar);
      }
    }

    // Stalactites from the ceiling and stalagmites from the floor.
    const at = (x: number, arr: number[]): number => {
      const k = Math.max(0, Math.min(n - 1, Math.round((x - x0) / STEP)));
      return arr[k] as number;
    };
    const spike = (x: number, w: number, len: number, down: boolean): void => {
      const base = down ? top : bot;
      const ya = at(x - w / 2, base);
      const yb = at(x + w / 2, base);
      const tipY = at(x, base) + (down ? len : -len);
      const tipX = x + (hash01(x, 9) - 0.5) * w * 0.5;
      g.fillGradientStyle(rock, rock, mixRgb(rock, edge, 0.35), 0, 1, 1, 1, 1);
      g.fillTriangle(x - w / 2, ya + (down ? -4 : 4), x + w / 2, yb + (down ? -4 : 4), tipX, tipY);
      g.lineStyle(LAYERS.solidOutlineWidth * 0.8, LAYERS.solidOutline, LAYERS.solidOutlineAlpha);
      g.beginPath();
      g.moveTo(x - w / 2, ya);
      g.lineTo(tipX, tipY);
      g.lineTo(x + w / 2, yb);
      g.strokePath();
    };
    for (let x = x0 + hash01(x0, 3) * 160; x < x1 - 30; x += 150 + hash01(x, 5) * 230) {
      const k = Math.round((x - x0) / STEP);
      const roof = (top[k] as number) > (ground[k] as number) + 40;
      const h = (bot[k] as number) - (top[k] as number);
      if (roof && h > 200) spike(x, 26 + hash01(x, 6) * 34, Math.min(h * 0.22, 26 + hash01(x, 7) * 58), true);
      if (hash01(x, 8) < 0.45 && (bot[k] as number) > (ground[k] as number) + 40 && h > 200) spike(x + 70, 22 + hash01(x, 11) * 26, Math.min(h * 0.14, 16 + hash01(x, 12) * 34), false);
    }

    // Rims: the passage's walls where they are rock, and a wet, lighter edge just inside the rock.
    const line = (ys: number[], width: number, color: number, alpha: number, offset: number, when: (i: number) => boolean): void => {
      g.lineStyle(width, color, alpha);
      let open = false;
      for (let i = 0; i < n; i++) {
        if (!when(i)) {
          if (open) g.strokePath();
          open = false;
          continue;
        }
        const x = xs[i] as number;
        const y = (ys[i] as number) + offset;
        if (!open) {
          g.beginPath();
          g.moveTo(x, y);
          open = true;
        } else g.lineTo(x, y);
      }
      if (open) g.strokePath();
    };
    const roofRock = (i: number): boolean => (top[i] as number) > (ground[i] as number) + 2;
    const floorRock = (i: number): boolean => (bot[i] as number) > (ground[i] as number) + 2;
    line(top, 5, edge, 0.45, -7, roofRock);
    line(bot, 5, edge, 0.45, 7, floorRock);
    line(top, LAYERS.solidOutlineWidth * 2, LAYERS.solidOutline, LAYERS.solidOutlineAlpha, 0, roofRock);
    line(bot, LAYERS.solidOutlineWidth * 2, LAYERS.solidOutline, LAYERS.solidOutlineAlpha, 0, floorRock);

    // Glowing crystals: on the floor and hanging from the ceiling, more in the grottos.
    const crystals: Phaser.GameObjects.Image[] = [];
    const span = t.x1 - t.x0;
    const colorAt = (x: number): number => {
      const u = Math.max(0, Math.min(1, (x - t.x0) / span)) * (d.crystals.length - 1);
      const k = Math.floor(u);
      const a = hex(d.crystals[k] as string);
      const b = hex(d.crystals[Math.min(d.crystals.length - 1, k + 1)] as string);
      return mixRgb(a, b, u - k);
    };
    const crystal = (x: number, onRoof: boolean, sc: number, boost: number): void => {
      const k = Math.round((x - x0) / STEP);
      if (k < 0 || k >= n) return;
      // The rock's slope here (over about a crystal's width): on a slope the cluster leans with it
      // and sits deeper, so no side of its foot hangs in the water.
      const line = onRoof ? top : bot;
      const ka = Math.max(0, k - 4);
      const kb = Math.min(n - 1, k + 4);
      const slope = ((line[kb] as number) - (line[ka] as number)) / Math.max(1, (xs[kb] as number) - (xs[ka] as number));
      const along = Math.atan(slope);
      const lean = along * CRYSTAL_LEAN;
      const sink = CRYSTAL_FOOT * sc * Math.abs(Math.tan(along - lean)) + 6;
      const y = onRoof ? (line[k] as number) - sink : (line[k] as number) + sink;
      const img = addImage(scene, 'decor/crystal', x, y);
      setArtScale(img, sc * (hash01(x, 24) < 0.5 ? -1 : 1), sc);
      img.setRotation((onRoof ? Math.PI : 0) + lean + (hash01(x, 25) - 0.5) * 0.2);
      const color = colorAt(x);
      img.setTint(color);
      crystals.push(img);
      // The light sits in the middle of the cluster.
      const ly = y + (onRoof ? 1 : -1) * 45 * sc;
      const light: CrystalLight = { x, y: ly, radius: TUNNEL_FX.crystalRadius * (0.7 + sc * 0.5) * boost, color, phase: hash01(x, 26) * 6.28, ring: 0 };
      this.lightsList.push(light);
      if (d.chime) {
        // Where a sister touches it: round the middle of the cluster (it leans with the rock).
        const mx = x + Math.sin(img.rotation) * 42 * sc;
        const my = y - Math.cos(img.rotation) * 42 * sc;
        this.chimes.push({ img, light, note: crystalNote(sc, CHIME.small, CHIME.big), rot: img.rotation, sx: img.scaleX, sy: img.scaleY, color, cool: 0, mx, my, r: CHIME.body * sc });
      }
    };
    for (let x = x0 + 120 + hash01(x0, 21) * 300; x < x1 - 60; ) {
      const k = Math.round((x - x0) / STEP);
      const grotto = t.radiusAt(x) > TUNNEL_FX.grottoRadius;
      const onRoof = hash01(x, 22) < 0.4;
      const ok = onRoof ? roofRock(k) : floorRock(k);
      // Not right at the mouths (they have their own, brighter ones).
      if (ok && x > t.x0 + 900 && x < t.x1 - 600) crystal(x, onRoof, (grotto ? 0.8 : 0.55) + hash01(x, 23) * 0.5, 1);
      // Singing crystals stand closer together, so swimming along plays a tune.
      const every = TUNNEL_FX.crystalEvery[0] + hash01(x, 28) * (TUNNEL_FX.crystalEvery[1] - TUNNEL_FX.crystalEvery[0]);
      x += grotto ? 170 + hash01(x, 27) * 200 : every * (d.chime ? CHIME.spacing : 1);
    }
    for (const [x, onRoof] of beacons) {
      const k = Math.round((x - x0) / STEP);
      if (k >= 0 && k < n && (onRoof ? roofRock(k) : floorRock(k))) crystal(x, onRoof, 1.05, 1.35);
    }

    // Glow worms: threads under the ceiling (in the rock graphics) with tiny lights at their ends.
    const worms: Phaser.GameObjects.Graphics[] = [];
    for (let k = 0; k < TWINKLE_GROUPS; k++) worms.push(scene.add.graphics());
    const wormColor = hex(d.worms);
    g.lineStyle(1.5, edge, 0.5);
    for (let x = x0 + hash01(x0, 31) * 400; x < x1 - 20; ) {
      const grotto = t.radiusAt(x) > TUNNEL_FX.grottoRadius;
      const cluster = grotto ? 14 + Math.floor(hash01(x, 32) * 12) : 5 + Math.floor(hash01(x, 33) * 7);
      for (let j = 0; j < cluster; j++) {
        const wx = x + (hash01(x + j, 34) - 0.5) * (grotto ? 520 : 240);
        const k = Math.round((wx - x0) / STEP);
        if (k < 0 || k >= n || !roofRock(k) || wx < t.x0 + 400 || wx > t.x1 - 300) continue;
        const ty = top[k] as number;
        const len = 10 + hash01(wx, 35) * (grotto ? 70 : 40);
        g.beginPath();
        g.moveTo(wx, ty - 2);
        g.lineTo(wx, ty + len);
        g.strokePath();
        const w = worms[j % TWINKLE_GROUPS] as Phaser.GameObjects.Graphics;
        const r = 2 + hash01(wx, 36) * 1.8;
        w.fillStyle(wormColor, 0.22);
        w.fillCircle(wx, ty + len + 1, r * 3.2);
        w.fillStyle(mixRgb(wormColor, 0xffffff, 0.5), 1);
        w.fillCircle(wx, ty + len + 1, r);
      }
      x += grotto ? 380 : TUNNEL_FX.wormEvery[0] + hash01(x, 37) * (TUNNEL_FX.wormEvery[1] - TUNNEL_FX.wormEvery[0]);
    }
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      y0 = Math.min(y0, rockTop[i] as number, passTop[i] as number);
      y1 = Math.max(y1, below[i] as number);
    }
    return { x0, x1, y0, y1, g, crystals, worms };
  }

  /** The crystals' lights near the view. */
  addLights(view: View, lights: LightList): void {
    const l = view.left - 300;
    const r = view.left + view.width + 300;
    const t = view.top - 300;
    const b = view.top + view.height + 300;
    for (const c of this.lightsList) {
      if (c.x < l || c.x > r || c.y < t || c.y > b) continue;
      const p = (0.85 + 0.15 * Math.sin(view.time * TUNNEL_FX.crystalPulse + c.phase)) * (1 + c.ring * CHIME.flash);
      lights.add(c.x, c.y, c.radius, c.color, TUNNEL_FX.crystalPower * p, TUNNEL_FX.crystalHalo * p);
    }
  }

  /**
   * Singing crystals: a sister whose body (`body`: circles) touches one rings it. It wobbles,
   * swells and flashes, fading out. Swimming past without touching it leaves it quiet.
   */
  touch(dt: number, view: View, body: TouchPoints, events: ChimeEvents): void {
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
      c.img.setRotation(c.rot + Math.sin(view.time * CHIME.wobbleRate) * CHIME.wobble * r);
      c.img.setScale(c.sx * (1 + CHIME.swell * r), c.sy * (1 + CHIME.swell * r));
      c.img.setTint(r > 0 ? mixRgb(c.color, 0xffffff, r * 0.6) : c.color);
    }
  }

  /** A singing crystal's state (tests): where its body is, whether it hangs from the roof, its note and ring. */
  chime(i: number): { x: number; y: number; r: number; roof: boolean; note: number; ring: number } | null {
    const c = this.chimes[i];
    return c ? { x: c.mx, y: c.my, r: c.r, roof: Math.cos(c.rot) < 0, note: c.note, ring: c.light.ring } : null;
  }

  get chimeCount(): number {
    return this.chimes.length;
  }

  update(view: View): void {
    const l = view.left - 200;
    const r = view.left + view.width + 200;
    const t = view.top - 400;
    const b = view.top + view.height + 400;
    for (const c of this.chunks) {
      // Visible only when it overlaps the view: swimming over the reefs far above the tunnel
      // draws none of it.
      const on = c.x1 > l && c.x0 < r && c.y1 > view.top - 100 && c.y0 < view.top + view.height + 100;
      c.g.setVisible(on);
      for (const img of c.crystals) img.setVisible(on && img.y > t && img.y < b);
      for (let k = 0; k < c.worms.length; k++) {
        const w = c.worms[k] as Phaser.GameObjects.Graphics;
        w.setVisible(on);
        if (on) w.setAlpha(0.55 + 0.45 * Math.sin(view.time * TUNNEL_FX.wormTwinkle + k * 2.1));
      }
    }
  }
}
