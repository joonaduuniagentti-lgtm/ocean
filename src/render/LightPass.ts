/**
 * Render layer 6: darkness and lights (DESIGN §6, §7, §10, §12).
 *
 * One reduced-resolution render target, the light map, is drawn each frame where it is needed
 * (twilight, dark water, dark areas) and laid over the play layer with a multiply blend:
 * - the ambient light by depth (a vertex-coloured strip: white in daylight, the world's night
 *   colour in the dark) and darker patches for dark areas (the wreck's hold);
 * - every light added on top: the two headlamp beams, the sisters' faint cool glow, glowing
 *   creatures and plants.
 * Inside a beam the world shows its real colours, outside it stays a dark silhouette. Upscaling
 * the small target with linear filtering makes every light edge soft for free.
 *
 * Two cheap extras complete the look: the beams as soft warm cones in the water, drawn just
 * behind the play layer (so creatures and rocks in the beam cover them, like the visual guide's
 * trench), and glow halos drawn additively over the darkness.
 */
import Phaser from 'phaser';
import { ambientFor, darknessWithNight, inBeam, liftColor, type DarknessParams } from '../core/light.ts';
import { hex, mixRgb } from '../core/color.ts';
import { smoothstep } from '../core/math.ts';
import { NIGHT } from '../config/tuning.ts';
import type { DarkAreaDef, DarknessDef } from '../core/world/types.ts';
import { UNITS_PER_METRE } from '../core/world/expand.ts';
import { ATLAS, addImage, artScale, frameInfoOf, setArtScale } from './art.ts';
import type { View } from './View.ts';

const KEY = 'lightmap';
const STRIP_POINTS = 20;
const HALOS = 48;
const CONES = 4;
const GLOW_RADIUS = 64;
const BEAM_LENGTH = 640;
/** Cosine of half the beam art's opening (about 15°). */
const BEAM_COS = Math.cos((16 * Math.PI) / 180);
/** How much of a halo shows in the bright parts of a place with its own light. */
const REGION_HALO = 0.3;
/** Most pieces drawn into the light map in one frame. */
const MAX_PIECES = 200;

/** Round lights collected each frame (fixed-size arrays; nothing is allocated per frame). */
export class LightList {
  n = 0;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly r: Float32Array;
  /** Stretch of the light vertically (1 = round). */
  readonly sy: Float32Array;
  readonly color: Uint32Array;
  /** How much it lights its surroundings (0..1). */
  readonly power: Float32Array;
  /** Opacity of its visible halo (0..1). */
  readonly halo: Float32Array;
  /** Rotation in radians (for stretched lights). */
  readonly rot: Float32Array;
  /** 1 for a flat disc of light (a body that should show its real colours), 0 for a soft glow. */
  readonly disc: Uint8Array;

  constructor(readonly max: number) {
    this.rot = new Float32Array(max);
    this.disc = new Uint8Array(max);
    this.x = new Float32Array(max);
    this.y = new Float32Array(max);
    this.r = new Float32Array(max);
    this.sy = new Float32Array(max);
    this.color = new Uint32Array(max);
    this.power = new Float32Array(max);
    this.halo = new Float32Array(max);
  }

  add(x: number, y: number, r: number, color: number, power: number, halo: number, sy = 1, rot = 0, disc = false): void {
    const i = this.n;
    if (i >= this.max) return;
    this.rot[i] = rot;
    this.disc[i] = disc ? 1 : 0;
    this.x[i] = x;
    this.y[i] = y;
    this.r[i] = r;
    this.sy[i] = sy;
    this.color[i] = color;
    this.power[i] = power;
    this.halo[i] = halo;
    this.n = i + 1;
  }
}

/** Headlamp beams collected each frame. */
export class BeamList {
  n = 0;
  readonly x = new Float32Array(4);
  readonly y = new Float32Array(4);
  readonly angle = new Float32Array(4);
  readonly length = new Float32Array(4);
  /** Half the cone's opening, relative to the art (1 = about 15°). */
  readonly width = new Float32Array(4);
  readonly power = new Float32Array(4);

  add(x: number, y: number, angle: number, length: number, width: number, power: number): void {
    const i = this.n;
    if (i >= this.x.length) return;
    this.x[i] = x;
    this.y[i] = y;
    this.angle[i] = angle;
    this.length[i] = length;
    this.width[i] = width;
    this.power[i] = power;
    this.n = i + 1;
  }
}

/** A place with its own light instead of the sea's depths: the caves. */
export interface LightRegion {
  /** Texture with the light of each place, laid over x0..x1, y0..y1. */
  texture: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** The light at a point (0xRRGGBB, white = bright) and how dark that is (0..1). */
  lightAt(x: number, y: number): number;
  darkAt(x: number, y: number): number;
}

export interface LightLook {
  /** Light-map pixels per world unit (quality tiers lower it). */
  scale: number;
  /** Beam colour in the light map, and its strength. */
  beamColor: number;
  beamPower: number;
  /** The visible cone in the water: colour and opacity. */
  coneColor: number;
  coneAlpha: number;
}

export class LightPass {
  /** Drawn just behind the play layer (the beams' soft cones in the water). */
  readonly behind: Phaser.GameObjects.GameObject[] = [];
  /** The light map, multiplied over everything drawn before it. */
  readonly mapObjects: Phaser.GameObjects.GameObject[] = [];
  /** Glow halos, added over the darkness (drawn after the swimmers). */
  readonly haloObjects: Phaser.GameObjects.GameObject[] = [];
  /** Whether the pass runs this frame (set by `begin`). */
  active = false;
  /** Night mode 0..1 this frame (from the view). */
  night = 0;
  /** Darkness 0..1 at the top and bottom of the view this frame. */
  topDark = 0;
  bottomDark = 0;
  private readonly params: DarknessParams;
  private readonly tex: Phaser.Textures.DynamicTexture;
  private readonly image: Phaser.GameObjects.Image;
  /** Set while the sisters are in a place with its own light. */
  private region: LightRegion | null = null;
  private regionImage: Phaser.GameObjects.Image | null = null;
  private readonly strip: Phaser.GameObjects.Rope;
  private readonly stripFrameW: number;
  private readonly halos: Phaser.GameObjects.Image[] = [];
  /** Images drawn into the light map (not on the display list), reused every frame. */
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private readonly drawList: Phaser.GameObjects.GameObject[] = [];
  private used = 0;
  private readonly beamDx = new Float32Array(4);
  private readonly beamDy = new Float32Array(4);
  private readonly scene: Phaser.Scene;
  private readonly cones: Phaser.GameObjects.Image[] = [];
  private readonly darkColors: number[];
  private texW = 0;
  private texH = 0;
  private readonly glowUnit: number;
  private readonly discUnit: number;
  private readonly abyssDef: { from: number; full: number } | null;
  private readonly abyssColor: number;
  private readonly beamUnit: number;
  private readonly beamOriginX: number;
  private readonly beamOriginY: number;

  constructor(
    scene: Phaser.Scene,
    darkness: DarknessDef,
    private readonly areas: readonly DarkAreaDef[],
    readonly look: LightLook,
  ) {
    this.scene = scene;
    this.params = { from: darkness.from, full: darkness.full, night: hex(darkness.night) };
    this.abyssDef = darkness.abyss ?? null;
    this.abyssColor = darkness.abyss ? hex(darkness.abyss.color) : 0;
    this.darkColors = areas.map((a) => hex(a.color));
    const tex = scene.textures.addDynamicTexture(KEY, 4, 4);
    if (!tex) throw new Error('Could not create the light map');
    this.tex = tex;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < STRIP_POINTS; i++) pts.push({ x: 0, y: i });
    this.strip = new Phaser.GameObjects.Rope(scene, 0, 0, ATLAS, 'fx/px', pts, false);
    this.stripFrameW = scene.textures.getFrame(ATLAS, 'fx/px').width;
    this.glowUnit = artScale('fx/glow');
    this.discUnit = artScale('fx/disc');
    this.beamUnit = artScale('fx/beam');
    const bi = frameInfoOf('fx/beam');
    this.beamOriginX = bi?.pivotX ?? 0;
    this.beamOriginY = bi?.pivotY ?? 0.5;

    for (let i = 0; i < CONES; i++) {
      const c = addImage(scene, 'fx/beam').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      c.setTint(look.coneColor);
      this.cones.push(c);
      this.behind.push(c);
    }
    this.image = scene.add.image(0, 0, KEY).setOrigin(0, 0).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    this.mapObjects.push(this.image);
    for (let i = 0; i < HALOS; i++) {
      const h = addImage(scene, 'fx/glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.halos.push(h);
      this.haloObjects.push(h);
    }
  }

  /** Uses a place's own light (the caves), or the sea's again (null). */
  setRegion(r: LightRegion | null): void {
    this.region = r;
    if (r && !this.regionImage) this.regionImage = new Phaser.GameObjects.Image(this.scene, 0, 0, r.texture).setOrigin(0, 0);
  }

  /** How dark a point is, 0..1: the depth's darkness, or the place's own. */
  darkAt(x: number, y: number): number {
    if (this.region) return this.region.darkAt(x, y);
    return this.darkAreaAt(x, y) >= 0 ? 1 : this.darkness(Math.max(0, y));
  }

  /** Darkness 0..1 at a world y in the water (night mode included). */
  darkness(y: number): number {
    if (this.region) return 0;
    return darknessWithNight(Math.max(0, y) / UNITS_PER_METRE, this.params, this.night, NIGHT.surfaceDark, NIGHT.deepAt);
  }

  /** 0..1: how far into the abyss's extra darkness a world y is (0 above it). */
  abyss(y: number): number {
    if (this.region) return 0;
    const a = this.abyssDef;
    return a ? smoothstep(a.from * UNITS_PER_METRE, a.full * UNITS_PER_METRE, y) : 0;
  }

  /** Ambient multiply colour at a world y (above the surface: moonlight at night). */
  ambient(y: number): number {
    if (y < 0) return this.night <= 0 ? 0xffffff : mixRgb(0xffffff, NIGHT.airColor, this.night);
    const d = this.darkness(y);
    const day = ambientFor(d, this.params);
    // Moonlit water is a clear deep blue rather than the grey-blue of the deep's darkness.
    const c = this.night <= 0 ? day : mixRgb(day, mixRgb(0xffffff, NIGHT.water, d), this.night);
    // The very deep is darker still: nearly black, only lights show.
    const k = this.abyss(y);
    return k <= 0 ? c : mixRgb(c, this.abyssColor, k);
  }

  /**
   * The colour to draw behind the light map so that it shows as `color` at world y (the water,
   * far silhouettes). Identity while the pass is off.
   */
  lift(color: number, y: number): number {
    return this.active ? liftColor(color, this.ambient(y)) : color;
  }

  /** Index of the dark area a swimmer at a point is in, or -1 (one only behind her does not count). */
  darkAreaAt(x: number, y: number): number {
    for (let i = 0; i < this.areas.length; i++) {
      const a = this.areas[i] as DarkAreaDef;
      if (a.behind) continue;
      const r = ((a.angle ?? 0) * Math.PI) / 180;
      const c = Math.cos(r);
      const sn = Math.sin(r);
      const px = x - a.x;
      const py = y - a.y;
      const dx = (px * c + py * sn) / a.rx;
      const dy = (-px * sn + py * c) / a.ry;
      if (dx * dx + dy * dy < 0.6) return i;
    }
    return -1;
  }

  /** Decides whether the pass runs this frame; call before the layers that use `lift`. */
  begin(view: View): void {
    this.night = view.night;
    this.topDark = this.darkness(Math.max(0, view.top));
    this.bottomDark = this.darkness(Math.max(0, view.top + view.height));
    let area = false;
    for (const a of this.areas) {
      if (a.x + a.rx > view.left && a.x - a.rx < view.left + view.width && a.y + a.ry > view.top && a.y - a.ry < view.top + view.height) area = true;
    }
    this.active = this.bottomDark > 0.002 || area || this.night > 0.002 || this.region !== null;
  }

  /** Draws the light map and places the cones and halos. */
  update(view: View, lights: LightList, beams: BeamList): void {
    if (!this.active) {
      this.image.setVisible(false);
      for (const c of this.cones) c.setVisible(false);
      for (const h of this.halos) h.setVisible(false);
      return;
    }
    const s = this.look.scale;
    const w = Math.ceil(view.width * s) + 2;
    const h = Math.ceil(view.height * s) + 2;
    if (w !== this.texW || h !== this.texH) {
      this.tex.setSize(w, h);
      this.texW = w;
      this.texH = h;
    }
    const ox = view.left - 1 / s;
    const oy = view.top - 1 / s;
    const tex = this.tex;

    // Ambient light by depth: a vertical strip with per-vertex colours over the whole target.
    const strip = this.strip;
    const pts = strip.points;
    const cols = strip.colors;
    for (let i = 0; i < STRIP_POINTS; i++) {
      const py = (h * i) / (STRIP_POINTS - 1);
      const p = pts[i] as Phaser.Types.Math.Vector2Like;
      p.x = 0;
      p.y = py;
      const c = this.ambient(oy + py / s);
      cols[i * 2] = c;
      cols[i * 2 + 1] = c;
    }
    strip.setDirty();
    strip.setPosition(w / 2, 0);
    strip.setScale((w + 4) / this.stripFrameW, 1);
    const list = this.drawList;
    list.length = 0;
    this.used = 0;
    const region = this.region;
    if (region && this.regionImage) {
      const img = this.regionImage;
      const fr = img.frame;
      img.setPosition((region.x0 - ox) * s, (region.y0 - oy) * s).setScale(((region.x1 - region.x0) * s) / fr.width, ((region.y1 - region.y0) * s) / fr.height);
      list.push(img);
    } else list.push(strip);

    // Dark areas: soft darker patches (multiplied into the ambient), twice for depth.
    const gk = this.glowUnit * s;
    for (let i = 0; i < this.areas.length && !region; i++) {
      const a = this.areas[i] as DarkAreaDef;
      if (a.x + a.rx < view.left || a.x - a.rx > view.left + view.width) continue;
      for (let k = 0; k < 2; k++) {
        const img = this.take('fx/glow', Phaser.BlendModes.MULTIPLY, this.darkColors[i] as number, 1);
        img?.setPosition((a.x - ox) * s, (a.y - oy) * s).setRotation(((a.angle ?? 0) * Math.PI) / 180).setScale((a.rx / GLOW_RADIUS) * gk, (a.ry / GLOW_RADIUS) * gk);
      }
    }

    // Lights.
    const l = view.left - 300;
    const r = view.left + view.width + 300;
    const t = view.top - 300;
    const b = view.top + view.height + 300;
    for (let i = 0; i < lights.n; i++) {
      const p = lights.power[i] as number;
      const x = lights.x[i] as number;
      const y = lights.y[i] as number;
      if (p <= 0.003 || x < l || x > r || y < t || y > b) continue;
      const rad = lights.r[i] as number;
      const disc = lights.disc[i] === 1;
      const k = (disc ? this.discUnit : this.glowUnit) * s;
      const img = this.take(disc ? 'fx/disc' : 'fx/glow', Phaser.BlendModes.ADD, lights.color[i] as number, Math.min(1, p));
      if (!img) break;
      img.setPosition((x - ox) * s, (y - oy) * s).setRotation(lights.rot[i] as number).setScale((rad / GLOW_RADIUS) * k, (rad / GLOW_RADIUS) * k * (lights.sy[i] as number));
    }
    const bk = this.beamUnit * s;
    for (let i = 0; i < beams.n; i++) {
      const p = beams.power[i] as number;
      if (p <= 0.003) continue;
      const img = this.take('fx/beam', Phaser.BlendModes.ADD, this.look.beamColor, Math.min(1, p * this.look.beamPower));
      if (!img) break;
      img
        .setPosition(((beams.x[i] as number) - ox) * s, ((beams.y[i] as number) - oy) * s)
        .setRotation(beams.angle[i] as number)
        .setScale(((beams.length[i] as number) / BEAM_LENGTH) * bk, (beams.width[i] as number) * bk);
    }
    // One draw command with every piece (no per-light allocations), then render.
    tex.draw(list);
    tex.render();
    this.image.setVisible(true).setPosition(ox, oy).setDisplaySize(w / s, h / s);

    // The visible cones in the water (behind the play layer).
    for (let i = 0; i < CONES; i++) {
      const c = this.cones[i] as Phaser.GameObjects.Image;
      const p = i < beams.n ? (beams.power[i] as number) : 0;
      if (p <= 0.003) {
        c.setVisible(false);
        continue;
      }
      c.setVisible(true).setPosition(beams.x[i] as number, beams.y[i] as number).setRotation(beams.angle[i] as number);
      setArtScale(c, (beams.length[i] as number) / BEAM_LENGTH, beams.width[i] as number);
      c.setAlpha(p * this.look.coneAlpha);
    }

    // Halos over the darkness, stronger the darker it is around them; inside a beam they fade
    // (the beam already lights the creature, and the two together would wash it out).
    for (let i = 0; i < beams.n; i++) {
      const a = beams.angle[i] as number;
      this.beamDx[i] = Math.cos(a);
      this.beamDy[i] = Math.sin(a);
    }
    let hi = 0;
    for (let i = 0; i < lights.n && hi < HALOS; i++) {
      const a = lights.halo[i] as number;
      const x = lights.x[i] as number;
      const y = lights.y[i] as number;
      if (a <= 0.003 || x < l || x > r || y < t || y > b) continue;
      const d = region ? region.darkAt(x, y) : this.darkness(Math.max(0, y));
      if (!region && d < 0.05 && this.darkAreaAt(x, y) < 0) continue;
      let lit = 0;
      for (let b = 0; b < beams.n; b++) {
        const v = inBeam(x, y, beams.x[b] as number, beams.y[b] as number, this.beamDx[b] as number, this.beamDy[b] as number, beams.length[b] as number, BEAM_COS);
        lit = Math.max(lit, v * (beams.power[b] as number));
      }
      const img = this.halos[hi++] as Phaser.GameObjects.Image;
      const rad = lights.r[i] as number;
      img.setVisible(true).setPosition(x, y).setRotation(lights.rot[i] as number).setTint(lights.color[i] as number).setAlpha(Math.min(1, a * Math.max(d, region ? REGION_HALO : 0.6) * (1 - 0.85 * Math.min(1, lit * 2.5))));
      setArtScale(img, rad / GLOW_RADIUS, (rad / GLOW_RADIUS) * (lights.sy[i] as number));
    }
    for (; hi < HALOS; hi++) (this.halos[hi] as Phaser.GameObjects.Image).setVisible(false);
  }

  /** Next pooled light-map image, set up with a frame, blend, tint and alpha (null when full). */
  private take(frame: string, blend: Phaser.BlendModes, tint: number, alpha: number): Phaser.GameObjects.Image | null {
    if (this.used >= MAX_PIECES) return null;
    let img = this.pool[this.used];
    if (!img) {
      img = new Phaser.GameObjects.Image(this.scene, 0, 0, ATLAS, frame);
      this.pool.push(img);
    }
    this.used++;
    if (img.frame.name !== frame) {
      img.setFrame(frame);
      if (frame === 'fx/beam') img.setOrigin(this.beamOriginX, this.beamOriginY);
      else img.setOrigin(0.5, 0.5);
    }
    img.setBlendMode(blend).setTint(tint).setAlpha(alpha);
    this.drawList.push(img);
    return img;
  }
}
