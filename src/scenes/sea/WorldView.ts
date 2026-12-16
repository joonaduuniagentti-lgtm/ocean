/**
 * Builds every world render layer in the order of DESIGN §10 and updates them each frame:
 * 1 water gradient (+ sky), 2 far silhouettes (and the shark's shadow), 3 light rays, 4 play
 * layer (hiding creatures, seabed, decor, dock, surface, creatures, shark, swimmers, front
 * kelp), 5 foreground plants, 6 light pass (stage 5), 7 bubbles and motes, then the touch
 * marker. The DOM UI (8) sits above the canvas.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../../core/atmosphere.ts';
import type { Heightfield } from '../../core/seabed.ts';
import type { WorldDef } from '../../core/world/types.ts';
import { Backdrop } from '../../render/Backdrop.ts';
import { DecorLayer, type PusherList } from '../../render/DecorLayer.ts';
import { DockLayer } from '../../render/DockLayer.ts';
import { Effects } from '../../render/Effects.ts';
import { FarLayer } from '../../render/FarLayer.ts';
import { ForegroundLayer } from '../../render/ForegroundLayer.ts';
import { NoLightPass, type LightPass } from '../../render/LightPass.ts';
import { RaysLayer } from '../../render/RaysLayer.ts';
import { SeabedLayer } from '../../render/SeabedLayer.ts';
import { SkyLayer } from '../../render/SkyLayer.ts';
import { SurfaceLayer } from '../../render/SurfaceLayer.ts';
import { TouchMarker } from '../../render/TouchMarker.ts';
import type { View } from '../../render/View.ts';

export class WorldView {
  readonly backdrop: Backdrop;
  readonly sky: SkyLayer;
  readonly far: FarLayer;
  readonly rays: RaysLayer;
  readonly seabed: SeabedLayer;
  readonly decor: DecorLayer;
  readonly dock: DockLayer;
  readonly surface: SurfaceLayer;
  readonly foreground: ForegroundLayer;
  readonly light: LightPass;
  readonly effects: Effects;
  readonly marker: TouchMarker;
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

  /** `ground` includes rocks (things rest on it); `sand` is the seabed alone. */
  constructor(scene: Phaser.Scene, world: WorldDef, ground: Heightfield, sand: Heightfield, atm: Atmosphere) {
    const layer = (objs: readonly Phaser.GameObjects.GameObject[] = []): Phaser.GameObjects.Layer => {
      const l = scene.add.layer();
      for (const o of objs) l.add(o);
      return l;
    };
    this.backdrop = new Backdrop(scene, atm, world.sky.colors, world.skyTop);
    layer(this.backdrop.objects);
    this.sky = new SkyLayer(scene, world.sky);
    layer(this.sky.objects);
    this.far = new FarLayer(scene, world.far, sand, atm);
    this.farLayer = layer(this.far.objects);
    this.rays = new RaysLayer(scene, atm);
    layer(this.rays.objects);
    // 4: play layer.
    this.creatureBackSlot = layer();
    this.seabed = new SeabedLayer(scene, world, sand);
    this.decor = new DecorLayer(scene, world, ground, sand, atm);
    layer([this.seabed.mesh, ...this.decor.back]);
    this.dock = new DockLayer(scene, world.dock, sand, atm);
    layer(this.dock.back);
    this.surface = new SurfaceLayer(scene);
    layer(this.surface.objects);
    layer(this.dock.top);
    this.creatureSlot = layer();
    this.sharkSlot = layer();
    this.swimmerLayer = layer();
    layer(this.decor.front);
    // 5..7
    this.foreground = new ForegroundLayer(scene, world.foreground, sand, atm);
    layer(this.foreground.objects);
    this.light = new NoLightPass();
    layer(this.light.objects);
    this.effects = new Effects(scene, atm);
    layer(this.effects.objects);
    this.marker = new TouchMarker(scene);
    layer(this.marker.objects);
  }

  update(view: View, pushers: PusherList): void {
    this.backdrop.update(view);
    this.sky.update(view);
    this.far.update(view);
    this.rays.update(view);
    this.decor.update(view, pushers);
    this.dock.update(view);
    this.surface.update(view);
    this.foreground.update(view);
    this.effects.update(view);
  }
}
