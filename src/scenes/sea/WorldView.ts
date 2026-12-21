/**
 * Builds every world render layer in the order of DESIGN §10 and updates them each frame:
 * 1 water gradient (+ sky), 2 far silhouettes (and the shark's shadow), 3 light rays, 4 play
 * layer (hiding creatures, seabed, decor, dock, surface, creatures, shark, swimmers, front
 * kelp), 5 foreground plants, 6 light pass (stage 5), 7 bubbles and motes, then the touch
 * marker. The DOM UI (8) sits above the canvas.
 */
import Phaser from 'phaser';
import type { Atmosphere } from '../../core/atmosphere.ts';
import type { Heightfield } from '../../core/seabed.ts';
import type { WorldDef } from '../../core/world/types.ts';
import { Backdrop } from '../../render/Backdrop.ts';
import { ShoalLayer } from '../../render/ShoalLayer.ts';
import { DecorLayer, type PusherList } from '../../render/DecorLayer.ts';
import { DockLayer } from '../../render/DockLayer.ts';
import { Effects } from '../../render/Effects.ts';
import { FarLayer } from '../../render/FarLayer.ts';
import { BellLayer } from '../../render/BellLayer.ts';
import { CharmLayer } from '../../render/CharmLayer.ts';
import type { CaveLayer } from '../../render/CaveLayer.ts';
import { FindLayer } from '../../render/FindLayer.ts';
import { ForegroundLayer } from '../../render/ForegroundLayer.ts';
import { LightPass, type LightList } from '../../render/LightPass.ts';
import { LIGHT_FX, NIGHT } from '../../config/tuning.ts';
import { RaysLayer } from '../../render/RaysLayer.ts';
import { SeabedLayer } from '../../render/SeabedLayer.ts';
import { SkyLayer } from '../../render/SkyLayer.ts';
import { SurfaceLayer } from '../../render/SurfaceLayer.ts';
import { TouchMarker } from '../../render/TouchMarker.ts';
import { VentLayer } from '../../render/VentLayer.ts';
import { CurrentLayer } from '../../render/CurrentLayer.ts';
import { NightSky } from '../../render/NightSky.ts';
import { TunnelLayer } from '../../render/TunnelLayer.ts';
import { Tunnel } from '../../core/tunnel.ts';
import type { Stream } from '../../systems/Currents.ts';
import type { View } from '../../render/View.ts';
import { hex } from '../../core/color.ts';
import { addImage, setArtScale } from '../../render/art.ts';

interface StaticGlow {
  x: number;
  y: number;
  radius: number;
  color: number;
  intensity: number;
  halo: number;
  pulse: number;
  phase: number;
  /** Only lit at night. */
  night: boolean;
}

export class WorldView {
  /** Fixed lights (glowing plants), placed once. */
  private readonly glows: StaticGlow[];
  readonly backdrop: Backdrop;
  readonly sky: SkyLayer;
  readonly far: FarLayer;
  readonly finds: FindLayer;
  readonly charms: CharmLayer;
  readonly bells: BellLayer;
  readonly rays: RaysLayer;
  readonly seabed: SeabedLayer;
  readonly decor: DecorLayer;
  readonly dock: DockLayer;
  readonly surface: SurfaceLayer;
  readonly foreground: ForegroundLayer;
  readonly light: LightPass;
  readonly effects: Effects;
  readonly marker: TouchMarker;
  readonly vents: VentLayer;
  readonly currents: CurrentLayer;
  readonly nightSky: NightSky;
  readonly shoals: ShoalLayer;
  /** Tunnels through the ground (their geometry is shared with the collision). */
  readonly tunnels: Tunnel[];
  readonly tunnelLayer: TunnelLayer;
  /** Layer the creatures go in (filled by the creature system). */
  readonly creatureSlot: Phaser.GameObjects.Layer;
  /** Creatures hiding behind the seabed and plants (in an anemone, dug into the sand). */
  readonly creatureBackSlot: Phaser.GameObjects.Layer;
  /** The shark, in front of the creatures and behind the swimmers. */
  readonly sharkSlot: Phaser.GameObjects.Layer;
  /** Render layer 2 (the shark's shadow passes here). */
  readonly farLayer: Phaser.GameObjects.Layer;
  /** Layer the swimmers go in. */
  readonly swimmerLayer: Phaser.GameObjects.Layer;

  /** Everything of the open sea (hidden in the caves), and the caves' places in the layer order. */
  private readonly seaOnly: Phaser.GameObjects.Layer[] = [];
  private readonly caveSlots: { behind: Phaser.GameObjects.Layer; play: Phaser.GameObjects.Layer; glowing: Phaser.GameObjects.Layer; over: Phaser.GameObjects.Layer };
  private inCave = false;
  /** The reef's cave mouth glows softly when someone could go in. */
  private readonly gateGlow: Phaser.GameObjects.Image;
  private gateW = 0;
  private gateDue = 0;

  /** `ground` includes rocks (things rest on it); `sand` is the seabed alone. */
  constructor(scene: Phaser.Scene, world: WorldDef, ground: Heightfield, sand: Heightfield, atm: Atmosphere, streams: readonly Stream[]) {
    const all: Phaser.GameObjects.Layer[] = [];
    const layer = (objs: readonly Phaser.GameObjects.GameObject[] = []): Phaser.GameObjects.Layer => {
      const l = scene.add.layer();
      for (const o of objs) l.add(o);
      all.push(l);
      return l;
    };
    this.light = new LightPass(scene, world.darkness, world.darkAreas, {
      scale: 0.3,
      beamColor: LIGHT_FX.beamColor,
      beamPower: LIGHT_FX.beamPower,
      coneColor: LIGHT_FX.coneColor,
      coneAlpha: LIGHT_FX.coneAlpha,
    });
    const lift = (c: number, y: number): number => this.light.lift(c, y);
    this.backdrop = new Backdrop(scene, atm, world.sky.colors, world.skyTop, lift);
    layer(this.backdrop.objects);
    this.sky = new SkyLayer(scene, world.sky);
    layer(this.sky.objects);
    this.far = new FarLayer(scene, world.far, sand, atm, lift);
    this.farLayer = layer(this.far.objects);
    this.rays = new RaysLayer(scene, atm);
    layer(this.rays.objects);
    const caveBehind = layer();
    // The beams' soft cones in the water, behind everything in the play layer.
    const cones = layer(this.light.behind);
    const cavePlay = layer();
    // 4: play layer.
    this.creatureBackSlot = layer();
    this.seabed = new SeabedLayer(scene, world, sand);
    this.decor = new DecorLayer(scene, world, ground, sand, atm, (y) => this.light.ambient(y));
    layer([...this.decor.under, this.seabed.mesh, ...this.decor.back]);
    // Shoals of small fish over the reefs, in front of the coral.
    this.shoals = new ShoalLayer(scene, world.shoals, atm);
    layer(this.shoals.objects);
    // The tunnels' rock and passages over the seabed (out of sight under the ground).
    this.tunnels = world.tunnels.map((d) => new Tunnel(d));
    this.tunnelLayer = new TunnelLayer(scene, this.tunnels, sand);
    layer(this.tunnelLayer.objects);
    this.gateGlow = addImage(scene, 'fx/glow', world.cave.entrance.x, world.cave.entrance.y).setBlendMode(Phaser.BlendModes.ADD).setTint(0xa8fbff).setVisible(false);
    this.finds = new FindLayer(scene, world.finds, ground, atm);
    layer(this.finds.objects);
    this.charms = new CharmLayer(scene, world.charms, ground, atm);
    layer(this.charms.objects);
    this.bells = new BellLayer(scene, world.bells, atm);
    layer(this.bells.objects);
    // The sea currents, behind the creatures and the swimmers.
    this.currents = new CurrentLayer(scene, streams, atm, (x) => ground.groundY(x));
    layer(this.currents.objects);
    this.dock = new DockLayer(scene, world.dock, sand, atm);
    layer(this.dock.back);
    this.surface = new SurfaceLayer(scene);
    layer(this.surface.objects);
    layer(this.dock.top);
    this.creatureSlot = layer();
    this.sharkSlot = layer();
    this.effects = new Effects(scene, atm);
    // Drifting motes are lit like everything else: in the dark they show only in a beam.
    const motes = layer(this.effects.motes);
    // 6: the light map darkens everything above. The swimmers and what is in front of them come
    // after it: the sisters carry their own darkening (SeaScene), so no light needs to be shone on
    // them (a light around a body would also light the water round it); the front plants and the
    // foreground have the darkness of their depth baked into their colour.
    const map = layer(this.light.mapObjects);
    // Moon, stars and northern lights keep their own glow (after the moonlit light map).
    this.nightSky = new NightSky(scene);
    layer(this.nightSky.objects);
    const caveGlowing = layer();
    // The reef's cave mouth shines out of its own dark.
    layer([this.gateGlow]);
    // Glow worms in the tunnels and the sea currents' glow shine over the darkness.
    layer(this.tunnelLayer.glowObjects);
    layer(this.currents.glowObjects);
    // The hot springs' warm columns glow over the darkness, behind the swimmers.
    this.vents = new VentLayer(scene, world.vents, sand);
    layer(this.vents.objects);
    this.swimmerLayer = layer();
    layer(this.decor.front);
    const caveOver = layer();
    // 5
    this.foreground = new ForegroundLayer(scene, world.foreground, sand, atm, (y) => this.light.ambient(y));
    layer(this.foreground.objects);
    // 6 (halos) and 7
    const halos = layer(this.light.haloObjects);
    const fx = layer(this.effects.objects);
    this.marker = new TouchMarker(scene);
    const marker = layer(this.marker.objects);
    this.caveSlots = { behind: caveBehind, play: cavePlay, glowing: caveGlowing, over: caveOver };
    const always = [caveBehind, cones, cavePlay, this.creatureBackSlot, this.creatureSlot, this.sharkSlot, motes, map, caveGlowing, this.swimmerLayer, caveOver, halos, fx, marker];
    this.seaOnly = all.filter((l) => !always.includes(l));
    this.glows = world.glows.map((g, i) => {
      const base = g.y === 'seabed' ? ground.groundY(g.x) - (g.lift ?? 0) + 4 : g.y;
      return {
        x: g.x,
        y: base - (g.lightY ?? 0) * (g.scale ?? 1),
        radius: g.radius,
        color: hex(g.color),
        intensity: g.intensity,
        halo: g.halo,
        pulse: g.pulse ?? 0,
        phase: i * 1.7,
        night: g.night === true,
      };
    });
  }

  /** Puts the caves' pictures in their places in the layer order (made on the first visit). */
  addCave(c: CaveLayer): void {
    const s = this.caveSlots;
    for (const o of c.behind) s.behind.add(o);
    for (const o of c.play) s.play.add(o);
    for (const o of c.glowing) s.glowing.add(o);
    for (const o of c.over) s.over.add(o);
  }

  /** Shows the caves instead of the sea, or the sea again. */
  showCave(on: boolean): void {
    this.inCave = on;
    for (const l of this.seaOnly) l.setVisible(!on);
    for (const l of Object.values(this.caveSlots)) l.setVisible(on);
  }

  /** The reef's cave mouth shines and bubbles while someone is near enough to go in. */
  updateGate(view: View, near: { x: number; y: number } | null): void {
    this.gateW = Math.max(0, Math.min(1, this.gateW + (near ? 1 : -1) * view.dt * 1.4));
    const g = this.gateGlow;
    g.setVisible(this.gateW > 0.01);
    if (this.gateW <= 0.01) return;
    const pulse = 0.5 + 0.5 * Math.sin(view.time * 2.6);
    g.setAlpha(this.gateW * (0.68 + 0.32 * pulse));
    setArtScale(g, 2.5 + 0.3 * pulse, 1.75 + 0.2 * pulse);
    this.gateDue += view.dt * 3;
    if (this.gateDue >= 1) {
      this.gateDue -= 1;
      this.effects.bubble(g.x + (Math.random() - 0.5) * 170, g.y + 30 + Math.random() * 40, 1);
      if (Math.random() < 0.5) this.effects.glint(g.x + (Math.random() - 0.5) * 220, g.y + (Math.random() - 0.5) * 120, 0xd8fbff);
    }
  }

  /** Lights of the world itself: glowing far creatures and plants. */
  addLights(view: View, lights: LightList): void {
    if (this.inCave) return;
    this.far.addLights(view, lights);
    this.finds.addLights(lights);
    this.charms.addLights(view, lights);
    this.tunnelLayer.addLights(view, lights);
    this.currents.addLights(view, lights, (y) => this.light.darkness(y));
    this.vents.addLights(view, lights);
    // The dock lantern at night.
    if (view.night > 0.01 && view.left < this.dock.lanternX + 900) {
      lights.add(this.dock.lanternX, this.dock.lanternY, NIGHT.lanternRadius, NIGHT.lanternColor, NIGHT.lanternPower * view.night, 0.6 * view.night);
    }
    const l = view.left - 400;
    const r = view.left + view.width + 400;
    for (let i = 0; i < this.glows.length; i++) {
      const g = this.glows[i] as StaticGlow;
      if (g.x < l || g.x > r) continue;
      // Lit windows only at night.
      const on = g.night ? view.night : 1;
      if (on < 0.01) continue;
      const pulse = (g.pulse > 0 ? 0.8 + 0.2 * Math.sin(view.time * g.pulse * Math.PI * 2 + g.phase) : 1) * on;
      lights.add(g.x, g.y, g.radius, g.color, g.intensity * pulse, g.halo * pulse);
    }
  }

  update(view: View, pushers: PusherList): void {
    if (this.inCave) {
      this.effects.update(view);
      return;
    }
    this.backdrop.update(view);
    this.sky.update(view);
    this.far.update(view);
    this.rays.update(view);
    this.decor.update(view, pushers);
    this.shoals.update(view, pushers);
    this.currents.update(view, (y) => this.light.darkness(y));
    this.tunnelLayer.update(view);
    this.dock.update(view);
    this.surface.update(view);
    this.foreground.update(view);
    this.effects.update(view);
    this.vents.update(view, this.effects);
    this.charms.update(view, this.effects);
    this.nightSky.update(view);
  }
}
