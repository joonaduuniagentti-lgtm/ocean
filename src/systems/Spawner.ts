/**
 * Creature spawning, sleeping and pooling (DESIGN §8, §12). Every species' groups are planned
 * from its habitat data. A group wakes when it comes near the view and sleeps again when it is
 * well outside it: sleeping members keep their state but run no behaviour and give their sprites
 * back to a per-species pool. Neighbour queries use a spatial hash rebuilt each frame.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { resolveParams, type SpeciesDef } from '../core/content/schema.ts';
import { mulberry32 } from '../core/rng.ts';
import type { Heightfield } from '../core/seabed.ts';
import { SpatialHash } from '../core/spatialHash.ts';
import { planGroups } from '../core/spawnPlan.ts';
import type { WorldDef } from '../core/world/types.ts';
import { SPAWN } from '../config/tuning.ts';
import { getBehaviour } from '../entities/behaviours/registry.ts';
import type { BehaviourContext, BehaviourDef, CreatureState, GroupState, SwimmerInfo } from '../entities/behaviours/types.ts';
import { ATLAS, artScale } from '../render/art.ts';
import type { View } from '../render/View.ts';

interface CreatureView {
  body: Phaser.GameObjects.Image;
  tail: Phaser.GameObjects.Image | null;
}

interface Group {
  state: GroupState;
  species: SpeciesDef;
  behaviour: BehaviourDef;
  params: Record<string, number>;
  members: number[];
  views: CreatureView[];
  reach: number;
  tailX: number;
}

export class Spawner {
  readonly layer: Phaser.GameObjects.Layer;
  /** Members currently awake (for the debug overlay). */
  awake = 0;
  private readonly creatures: CreatureState[] = [];
  private readonly groups: Group[] = [];
  private readonly pools = new Map<string, CreatureView[]>();
  private readonly hash: SpatialHash;
  private readonly ctx: BehaviourContext;
  private readonly swimmers: SwimmerInfo[];
  private readonly rng: () => number;

  constructor(
    private readonly scene: Phaser.Scene,
    species: readonly SpeciesDef[],
    world: WorldDef,
    ground: Heightfield,
    private readonly atm: Atmosphere,
  ) {
    this.layer = scene.add.layer();
    this.hash = new SpatialHash(SPAWN.hashCellSize, SPAWN.maxCreatures);
    this.rng = mulberry32(1234);
    this.swimmers = [
      { x: -1e6, y: -1e6, vx: 0, vy: 0 },
      { x: -1e6, y: -1e6, vx: 0, vy: 0 },
    ];
    const groupStates: GroupState[] = [];
    this.ctx = {
      time: 0,
      random: this.rng,
      ground,
      hash: this.hash,
      creatures: this.creatures,
      groups: groupStates,
      swimmers: this.swimmers,
      neighbours: new Int32Array(64),
      surfaceY: 0,
    };
    for (const sp of species) {
      const behaviour = getBehaviour(sp.movement.id);
      if (!behaviour) throw new Error(`Species ${sp.id}: unknown behaviour ${sp.movement.id}`);
      const params = resolveParams(behaviour.params, sp.movement.params, {});
      const tailFrame = sp.art.tail;
      for (const plan of planGroups(sp, world, (x) => ground.groundY(x))) {
        if (this.creatures.length + plan.count > SPAWN.maxCreatures) break;
        const state: GroupState = {
          index: groupStates.length,
          homeX: plan.x,
          homeY: plan.y,
          homeR: plan.r,
          tx: plan.x,
          ty: plan.y,
          retarget: 0,
          minY: plan.minY,
          maxY: plan.maxY,
          awake: false,
        };
        groupStates.push(state);
        const g: Group = {
          state,
          species: sp,
          behaviour,
          params,
          members: [],
          views: [],
          reach: plan.r + (params.roamRadius ?? 0) + 200,
          tailX: -13,
        };
        for (let i = 0; i < plan.count; i++) {
          const c: CreatureState = {
            index: this.creatures.length,
            group: state.index,
            x: plan.x + (this.rng() - 0.5) * 2 * sp.habitat.spread,
            y: plan.y + (this.rng() - 0.5) * sp.habitat.spread * 0.6,
            vx: 0,
            vy: 0,
            heading: 0,
            facing: 1,
            scale: sp.art.scale[0] + (sp.art.scale[1] - sp.art.scale[0]) * this.rng(),
            phase: 0,
            seed: this.rng(),
            a: 0,
            b: 0,
          };
          this.creatures.push(c);
          g.members.push(c.index);
          behaviour.init(c, params, this.ctx);
        }
        if (!tailFrame) g.tailX = 0;
        this.groups.push(g);
      }
      this.pools.set(sp.id, []);
    }
  }

  get groupCount(): number {
    return this.groups.length;
  }

  get total(): number {
    return this.creatures.length;
  }

  /** Nearest awake creature to a point (for the swimmers' glance), or -1. */
  nearest(x: number, y: number, maxDist: number, out: { x: number; y: number }): boolean {
    let best = maxDist * maxDist;
    let found = false;
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake) continue;
      for (let k = 0; k < g.members.length; k++) {
        const c = this.creatures[g.members[k] as number] as CreatureState;
        const d = (c.x - x) ** 2 + (c.y - y) ** 2;
        if (d < best) {
          best = d;
          out.x = c.x;
          out.y = c.y;
          found = true;
        }
      }
    }
    return found;
  }

  private acquire(sp: SpeciesDef): CreatureView {
    const pool = this.pools.get(sp.id) as CreatureView[];
    const v = pool.pop();
    if (v) {
      v.body.setVisible(true);
      v.tail?.setVisible(true);
      return v;
    }
    const tail = sp.art.tail ? this.scene.make.image({ key: ATLAS, frame: sp.art.tail }, false) : null;
    const body = this.scene.make.image({ key: ATLAS, frame: sp.art.body }, false);
    if (tail) this.layer.add(tail);
    this.layer.add(body);
    return { body, tail };
  }

  private release(sp: SpeciesDef, v: CreatureView): void {
    v.body.setVisible(false);
    v.tail?.setVisible(false);
    (this.pools.get(sp.id) as CreatureView[]).push(v);
  }

  setSwimmer(i: number, x: number, y: number, vx: number, vy: number): void {
    const s = this.swimmers[i];
    if (!s) return;
    s.x = x;
    s.y = y;
    s.vx = vx;
    s.vy = vy;
  }

  update(view: View, dt: number): void {
    this.ctx.time += dt;
    const cx = view.left + view.width / 2;
    const cy = view.top + view.height / 2;
    const hw = view.width / 2;
    const hh = view.height / 2;
    let awake = 0;
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      const s = g.state;
      const dx = Math.max(0, Math.abs(s.homeX - cx) - hw - g.reach);
      const dy = Math.max(0, Math.abs(s.homeY - cy) - hh - g.reach);
      const d = Math.max(dx, dy);
      if (!s.awake && d < SPAWN.wakeMargin && awake + g.members.length <= SPAWN.maxAwake) {
        s.awake = true;
        for (let i = 0; i < g.members.length; i++) g.views.push(this.acquire(g.species));
      } else if (s.awake && d > SPAWN.sleepMargin) {
        s.awake = false;
        for (let k = 0; k < g.views.length; k++) this.release(g.species, g.views[k] as CreatureView);
        g.views.length = 0;
      }
      if (s.awake) awake += g.members.length;
    }
    this.awake = awake;

    this.hash.clear();
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake) continue;
      for (let k = 0; k < g.members.length; k++) {
        const i = g.members[k] as number;
        const c = this.creatures[i] as CreatureState;
        this.hash.insert(i, c.x, c.y);
      }
    }
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake) continue;
      g.state.retarget -= dt;
      const tint = this.atm.tint(g.state.homeX, g.state.homeY);
      for (let k = 0; k < g.members.length; k++) {
        const c = this.creatures[g.members[k] as number] as CreatureState;
        g.behaviour.update(c, g.params, dt, this.ctx);
        this.draw(c, g.views[k] as CreatureView, g, tint);
      }
    }
  }

  private draw(c: CreatureState, v: CreatureView, g: Group, tint: number): void {
    // Fish art faces right; heading left flips it vertically so it never swims upside down.
    const left = Math.cos(c.heading) < 0;
    const sy = left ? -1 : 1;
    const k = artScale(g.species.art.body) * c.scale;
    const wave = Math.sin(c.phase + 1.2) * 0.07;
    const rot = c.heading + wave * sy;
    v.body.setPosition(c.x, c.y).setRotation(rot).setScale(k, k * sy).setTint(tint);
    if (v.tail) {
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const tx = g.tailX * c.scale;
      v.tail
        .setPosition(c.x + cos * tx, c.y + sin * tx)
        .setRotation(rot + Math.sin(c.phase) * 0.5 * sy)
        .setScale(k, k * sy)
        .setTint(tint);
    }
  }
}
