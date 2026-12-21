/**
 * The caves as a part of the sea scene (world.cave): going in through the reef's cave mouth and
 * out again (a tap on the mouth, a moment of dark), and everything that is different while the
 * sisters are inside: the walls all round them, the camera's bounds, the light of each room, the
 * key and the door, singing crystals, waking plants, glowing paint, coins and treasure. The
 * caves' shape and pictures are made the first time they are needed, while the screen is dark.
 */
import { CaveShape, type CaveBlock } from '../../core/cave.ts';
import { CaveDoor, type Carrier } from '../../core/caveDoor.ts';
import { PENTATONIC } from '../../core/chime.ts';
import type { CaveGateDef } from '../../core/world/types.ts';
import { CAVE_DOOR, CAVE_FX, CAVE_GATE, FOX } from '../../config/tuning.ts';
import type { Fox } from '../../entities/fox/Fox.ts';
import type { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import { CaveLayer } from '../../render/CaveLayer.ts';
import { caveLightAt, darkOf } from '../../render/caveColors.ts';
import type { SeaScene } from './SeaScene.ts';

/** Half the opening of a headlamp's beam as the paint sees it (cosine). */
const BEAM_COS = Math.cos((15.5 * Math.PI) / 180);
/** A tap counts as "on the mouth" a little outside it too. */
const TAP_MARGIN = 60;

export class CaveMode {
  inside = false;
  layer: CaveLayer | null = null;
  readonly door: CaveDoor;
  private shapeMade: CaveShape | null = null;
  private readonly block: CaveBlock;
  private going = false;
  private readonly carriers: Carrier[] = [];
  private readonly push = { x: 0, y: 0 };
  /** Times gone through a gate (tests). */
  trips = 0;

  constructor(private readonly sea: SeaScene) {
    const c = sea.world.cave;
    this.block = { ...c.door, on: true };
    this.door = new CaveDoor(c.key.x, c.key.y, c.door.x, c.door.y, CAVE_DOOR);
  }

  get shape(): CaveShape {
    if (!this.shapeMade) {
      this.shapeMade = new CaveShape(this.sea.world.cave);
      this.shapeMade.blocks.push(this.block);
      this.sea.creatures.cave = this.shapeMade;
    }
    return this.shapeMade;
  }

  /** Whether a point is in the caves' part of the plane. */
  contains(x: number): boolean {
    return x >= this.sea.world.cave.x0;
  }

  private build(): CaveLayer {
    if (this.layer) return this.layer;
    const sea = this.sea;
    const def = sea.world.cave;
    const layer = new CaveLayer(sea, def, this.shape, sea.ground, sea.atm);
    this.layer = layer;
    const m = layer.maps;
    const tex = sea.textures.createCanvas('cave-light', m.cols, m.rows);
    if (!tex) throw new Error("Could not create the caves' light");
    const ctx = tex.getContext();
    const img = ctx.createImageData(m.cols, m.rows);
    img.data.set(m.light);
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    sea.worldView.addCave(layer);
    return layer;
  }

  /** Switches everything over to where the sisters now are (called whenever they are placed). */
  sync(): void {
    const sea = this.sea;
    const inside = this.contains(sea.lead.x);
    if (inside) this.build();
    if (inside === this.inside) return;
    this.inside = inside;
    const def = sea.world.cave;
    sea.worldView.showCave(inside);
    sea.cam.setArea(inside ? def : null);
    sea.ctx.audio.setEcho(inside);
    const layer = this.layer;
    sea.effects.solid = inside ? (x, y) => this.shape.distance(x, y) < 6 : null;
    sea.worldView.light.setRegion(
      inside && layer
        ? {
            texture: 'cave-light', x0: def.x0, y0: def.y0, x1: def.x1, y1: def.y1,
            lightAt: (x, y) => caveLightAt(def, layer.maps, x, y),
            darkAt: (x, y) => darkOf(caveLightAt(def, layer.maps, x, y)),
          }
        : null,
    );
  }

  // ------------------------------------------------------------------ the gates

  /** A tap at a world point: goes through a gate if it was on one. */
  tap(x: number, y: number): boolean {
    const def = this.sea.world.cave;
    const g = this.inside ? def.exit : def.entrance;
    const dx = (x - g.x) / (g.rx + TAP_MARGIN);
    const dy = (y - g.y) / (g.ry + TAP_MARGIN);
    if (dx * dx + dy * dy > 1) return false;
    this.go(g);
    return true;
  }

  /** The screen goes dark, the sisters move to the other side, and the light comes back. */
  go(g: CaveGateDef): void {
    if (this.going) return;
    this.going = true;
    const sea = this.sea;
    sea.ctx.audio.cue('gate');
    sea.ctx.overlay.fade(
      () => {
        this.going = false;
        if (sea.phaseName !== 'swim') return;
        this.trips++;
        sea.placeAt(g.toX, g.toY, g.facing);
        sea.startSwimming(true);
      },
      CAVE_GATE.coverMs, CAVE_GATE.holdMs, CAVE_GATE.revealMs,
    );
  }

  // ------------------------------------------------------------------ walls

  keepIn(s: Swimmer): void {
    this.shape.collide(s, s.circles, s.scale, this.sea.contact);
    const g = this.sea.world.cave.exit;
    // Swimming into the daylight of the mouth goes out to the sea.
    if (s === this.sea.lead && g.swimX !== undefined && s.x < g.swimX && s.vx < 0) this.go(g);
    if (s.x < g.x - 220) {
      s.x = g.x - 220;
      if (s.vx < 0) s.vx = 0;
    }
  }

  keepFoxIn(f: Fox): void {
    if (this.shape.pushOut(f.x, f.y, FOX.bodyRadius, this.push)) {
      f.x += this.push.x;
      f.y += this.push.y;
    }
  }

  // ------------------------------------------------------------------ frame

  private allOpen = false;

  /** A chest of the vault jumps open: coins and gems fly out of it. */
  private readonly chestEvents = {
    found: (x: number, y: number, color: number, index: number): void => {
      const { effects, ctx } = this.sea;
      effects.coins(x, y - 20, CAVE_FX.chestCoins);
      effects.gems(x, y - 20, CAVE_FX.chestGems);
      effects.sparkle(x, y - 20, CAVE_FX.chestSparkles);
      effects.ring(x, y, color);
      for (const s of this.sea.both) s.setEmote('delighted');
      ctx.audio.cue('treasure');
      // Each chest has a note of its own on top.
      ctx.audio.chime(PENTATONIC[index % PENTATONIC.length] as number);
    },
  };

  private readonly touchEvents = {
    rang: (x: number, y: number, note: number): void => {
      this.sea.ctx.audio.chime(note);
      this.sea.effects.sparkle(x, y, 3);
    },
    coins: (x: number, y: number): void => {
      this.sea.effects.coins(x, y, 14);
      this.sea.effects.gems(x, y, 2);
      this.sea.effects.sparkle(x, y, 4);
      this.sea.ctx.audio.cue('coins');
    },
    woke: (x: number, y: number, color: number): void => {
      this.sea.effects.glint(x, y, color);
      this.sea.ctx.audio.cue('plantWakes');
    },
  };

  update(dt: number): void {
    const layer = this.layer;
    if (!this.inside || !layer) return;
    const sea = this.sea;
    const def = sea.world.cave;
    const swimming = sea.phaseName === 'swim';
    if (swimming) {
      this.carriers[0] = sea.sisters.big;
      this.carriers[1] = sea.sisters.little;
      const ev = this.door.update(dt, this.carriers);
      if (ev === 'taken') {
        sea.ctx.audio.cue('keyTaken');
        sea.effects.sparkle(this.door.x, this.door.y, 14);
        for (const s of sea.both) s.setEmote('delighted');
      } else if (ev === 'inLock') {
        sea.ctx.audio.cue('keyTurn');
        sea.effects.ring(def.door.x, def.door.y, 0xffe08a);
      } else if (ev === 'opening') {
        sea.ctx.audio.cue('doorOpen');
        sea.effects.sparkle(def.door.x, def.door.y, 22);
        sea.effects.bubbleBurst(def.door.x, def.door.y + 160, 16);
        for (const s of sea.both) s.setEmote('delighted');
      }
      this.block.on = this.door.blocks;
      layer.finds.update(dt, sea.leadXs, sea.leadYs, 2, this.chestEvents);
      const all = layer.finds.opened === layer.finds.count;
      if (all && !this.allOpen) {
        // Every chest is open at once: gold sinks from the roof.
        layer.rain = CAVE_FX.rainTime;
        sea.effects.confetti(sea.lead.x, sea.lead.y - 60, 40);
        sea.ctx.audio.cue('allTreasure');
      }
      this.allOpen = all;
      const fast = Math.max(Math.hypot(sea.lead.vx, sea.lead.vy), Math.hypot(sea.follower.vx, sea.follower.vy)) > CAVE_FX.coinSpeed;
      layer.touch(dt, sea.view.time, sea.bodies, fast, this.touchEvents);
    }
    const wants = swimming && this.door.phase === 'waiting' && Math.hypot(sea.lead.x - def.door.x, sea.lead.y - def.door.y) < 760;
    layer.update(sea.view, sea.effects, this.door, wants);
    layer.addLights(sea.view, sea.lightList, this.door);
  }

  /** After the lights are gathered: the paint soaks up what the headlamps give. */
  shine(): void {
    if (this.inside) this.layer?.paintings.update(this.sea.view, this.sea.beamList, BEAM_COS);
  }

  /** Back on the dock: a carried key is on its stand again, the paint dark, the chests shut; an open door stays open. */
  reset(): void {
    this.door.drop();
    this.layer?.finds.reset();
    this.layer?.paintings.reset();
  }
}
