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
import { ambientFor, darknessAt, liftColor, type DarknessParams } from '../core/light.ts';
import { hex } from '../core/color.ts';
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
  /** Drawn after the play layer and the foreground: the light map, then glow halos. */
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  /** Whether the pass runs this frame (set by `begin`). */
  active = false;
  /** Darkness 0..1 at the top and bottom of the view this frame. */
  topDark = 0;
  bottomDark = 0;
  private readonly params: DarknessParams;
  private readonly tex: Phaser.Textures.DynamicTexture;
  private readonly image: Phaser.GameObjects.Image;
  private readonly strip: Phaser.GameObjects.Rope;
  private readonly stripFrameW: number;
  private readonly halos: Phaser.GameObjects.Image[] = [];
  private readonly cones: Phaser.GameObjects.Image[] = [];
  private readonly darkColors: number[];
  private texW = 0;
  private texH = 0;
  private readonly glowUnit: number;
  private readonly discUnit: number;
  private readonly beamUnit: number;
  private readonly beamOriginX: number;
  private readonly beamOriginY: number;

  constructor(
    scene: Phaser.Scene,
    darkness: DarknessDef,
    private readonly areas: readonly DarkAreaDef[],
    readonly look: LightLook,
  ) {
    this.params = { from: darkness.from, full: darkness.full, night: hex(darkness.night) };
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
    this.objects.push(this.image);
    for (let i = 0; i < HALOS; i++) {
      const h = addImage(scene, 'fx/glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.halos.push(h);
      this.objects.push(h);
    }
  }

  /** Darkness 0..1 at a world y. */
  darkness(y: number): number {
    return darknessAt(y / UNITS_PER_METRE, this.params);
  }

  /** Ambient multiply colour at a world y. */
  ambient(y: number): number {
    return ambientFor(this.darkness(y), this.params);
  }

  /**
   * The colour to draw behind the light map so that it shows as `color` at world y (the water,
   * far silhouettes). Identity while the pass is off.
   */
  lift(color: number, y: number): number {
    return this.active ? liftColor(color, this.ambient(y)) : color;
  }

  /** Index of the dark area containing a point, or -1. */
  darkAreaAt(x: number, y: number): number {
    for (let i = 0; i < this.areas.length; i++) {
      const a = this.areas[i] as DarkAreaDef;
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
    this.topDark = this.darkness(Math.max(0, view.top));
    this.bottomDark = this.darkness(Math.max(0, view.top + view.height));
    let area = false;
    for (const a of this.areas) {
      if (a.x + a.rx > view.left && a.x - a.rx < view.left + view.width && a.y + a.ry > view.top && a.y - a.ry < view.top + view.height) area = true;
    }
    this.active = this.bottomDark > 0.002 || area;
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
      const c = this.ambient(Math.max(0, oy + py / s));
      cols[i * 2] = c;
      cols[i * 2 + 1] = c;
    }
    strip.setDirty();
    strip.setPosition(w / 2, 0);
    strip.setScale((w + 4) / this.stripFrameW, 1);
    tex.draw(strip);

    // Dark areas: soft darker patches (multiplied into the ambient).
    const gk = this.glowUnit * s;
    for (let i = 0; i < this.areas.length; i++) {
      const a = this.areas[i] as DarkAreaDef;
      if (a.x + a.rx < view.left || a.x - a.rx > view.left + view.width) continue;
      const cfg = this.stampCfg;
      cfg.alpha = 1;
      cfg.tint = this.darkColors[i] as number;
      cfg.scaleX = (a.rx / GLOW_RADIUS) * gk;
      cfg.scaleY = (a.ry / GLOW_RADIUS) * gk;
      cfg.rotation = ((a.angle ?? 0) * Math.PI) / 180;
      cfg.originX = 0.5;
      cfg.originY = 0.5;
      cfg.blendMode = Phaser.BlendModes.MULTIPLY;
      tex.stamp(ATLAS, 'fx/glow', (a.x - ox) * s, (a.y - oy) * s, cfg);
      tex.stamp(ATLAS, 'fx/glow', (a.x - ox) * s, (a.y - oy) * s, cfg);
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
      const cfg = this.stampCfg;
      cfg.alpha = Math.min(1, p);
      cfg.tint = lights.color[i] as number;
      cfg.scaleX = (rad / GLOW_RADIUS) * k;
      cfg.scaleY = (rad / GLOW_RADIUS) * k * (lights.sy[i] as number);
      cfg.rotation = lights.rot[i] as number;
      cfg.originX = 0.5;
      cfg.originY = 0.5;
      cfg.blendMode = Phaser.BlendModes.ADD;
      tex.stamp(ATLAS, disc ? 'fx/disc' : 'fx/glow', (x - ox) * s, (y - oy) * s, cfg);
    }
    const bk = this.beamUnit * s;
    for (let i = 0; i < beams.n; i++) {
      const p = beams.power[i] as number;
      if (p <= 0.003) continue;
      const cfg = this.stampCfg;
      cfg.alpha = Math.min(1, p * this.look.beamPower);
      cfg.tint = this.look.beamColor;
      cfg.scaleX = ((beams.length[i] as number) / BEAM_LENGTH) * bk;
      cfg.scaleY = (beams.width[i] as number) * bk;
      cfg.rotation = beams.angle[i] as number;
      cfg.originX = this.beamOriginX;
      cfg.originY = this.beamOriginY;
      cfg.blendMode = Phaser.BlendModes.ADD;
      tex.stamp(ATLAS, 'fx/beam', ((beams.x[i] as number) - ox) * s, ((beams.y[i] as number) - oy) * s, cfg);
    }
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

    // Halos over the darkness, stronger the darker it is around them.
    let hi = 0;
    for (let i = 0; i < lights.n && hi < HALOS; i++) {
      const a = lights.halo[i] as number;
      const x = lights.x[i] as number;
      const y = lights.y[i] as number;
      if (a <= 0.003 || x < l || x > r || y < t || y > b) continue;
      const d = this.darkness(Math.max(0, y));
      if (d < 0.05 && this.darkAreaAt(x, y) < 0) continue;
      const img = this.halos[hi++] as Phaser.GameObjects.Image;
      const rad = lights.r[i] as number;
      img.setVisible(true).setPosition(x, y).setRotation(lights.rot[i] as number).setTint(lights.color[i] as number).setAlpha(Math.min(1, a * Math.max(d, 0.6)));
      setArtScale(img, rad / GLOW_RADIUS, (rad / GLOW_RADIUS) * (lights.sy[i] as number));
    }
    for (; hi < HALOS; hi++) (this.halos[hi] as Phaser.GameObjects.Image).setVisible(false);
  }

  /** Reused stamp settings (no allocation per stamp). */
  private readonly stampCfg = {
    alpha: 1,
    tint: 0xffffff,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    originX: 0.5,
    originY: 0.5,
    blendMode: Phaser.BlendModes.ADD as Phaser.BlendModes,
  };
}
