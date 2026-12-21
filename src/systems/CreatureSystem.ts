/**
 * All creatures (DESIGN §8, §12): spawning from species data, waking and sleeping, movement
 * behaviours and plays, taps, meeting, friends greeting the sisters, and drawing.
 *
 * Every species' groups are planned from its habitat. A group wakes when it comes near the view
 * and sleeps again when it is well outside it: sleeping members keep their state but run nothing
 * and give their sprites back to a per-species pool. A group that is busy (a play holds a
 * member, a ride, a greeting) stays awake. Neighbour queries use a spatial hash rebuilt each
 * frame. Nothing here knows any species by id: it all comes from the species data and the
 * registered behaviour and play modules.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hex, mixRgb, mulRgb } from '../core/color.ts';
import { resolveParams, speciesParts, type ArtPart, type ArtPose, type SpeciesDef } from '../core/content/schema.ts';
import { clamp01 } from '../core/math.ts';
import { mulberry32 } from '../core/rng.ts';
import type { Heightfield } from '../core/seabed.ts';
import { SpatialHash } from '../core/spatialHash.ts';
import type { CaveShape } from '../core/cave.ts';
import { Tunnel, ceilingAt, floorAt } from '../core/tunnel.ts';
import { createOccupied, planGroups } from '../core/spawnPlan.ts';
import type { WorldDef } from '../core/world/types.ts';
import { CREATURES, GREET, SIGNALS, SPAWN } from '../config/tuning.ts';
import { getBehaviour } from '../entities/behaviours/registry.ts';
import {
  createCreature,
  createRideState,
  swimToward,
  type BehaviourDef,
  type CreatureContext,
  type CreatureFx,
  type CreatureState,
  type FollowChain,
  type GroupState,
  type RideState,
  type SwimmerInfo,
} from '../entities/behaviours/types.ts';
import { bodyToWorld, updatePose, type BodyPose } from '../entities/creatures/pose.ts';
import { getPlay, type PlayDef } from '../entities/plays/registry.ts';
import { SIG_AWAY, SignalReactions, type SignalKind } from '../entities/signals.ts';
import { ATLAS, artScale } from '../render/art.ts';
import type { LightList } from '../render/LightPass.ts';
import { LIGHT_FX } from '../config/tuning.ts';
import type { View } from '../render/View.ts';

interface CreatureView {
  body: Phaser.GameObjects.Image;
  /** One image per art part, in part order. */
  parts: Phaser.GameObjects.Image[];
  /** Which layer it is in. */
  behind: boolean;
}

/** A species at run time. */
interface Kind {
  def: SpeciesDef;
  index: number;
  behaviour: BehaviourDef;
  bParams: Record<string, number>;
  play: PlayDef | null;
  pParams: Record<string, number>;
  parts: ArtPart[];
  pose: ArtPose;
  /** Mask colour, or white for art in its own colours. */
  color: number;
  bodyScale: number;
  partScales: number[];
  /** Centre of the body art in body units (the pivot may be at the base). */
  centreX: number;
  centreY: number;
  meetRadius: number;
  guard: number;
  pool: CreatureView[];
  /** Member colours to pick from (the palette, or the one mask colour). */
  palette: number[];
  /** Glow in the dark, or null. `color` -1 means the member's own colour. */
  glow: { color: number; radius: number; power: number; halo: number; x: number; y: number; body: boolean } | null;
  /** Met already (no need to check distances). */
  known: boolean;
  friend: boolean;
  /** Only out at night (night mode). */
  nightOnly: boolean;
  /** Swims over to answer hand signals (mobile, in open water, not opted out). */
  answers: boolean;
  greetCooldown: number;
}

interface Group {
  state: GroupState;
  kind: Kind;
  members: number[];
  views: CreatureView[];
  reach: number;
}

export interface CreatureEvents {
  /** A species was met for the first time this session (the book decides if it is new). */
  met(kind: number, x: number, y: number): void;
  played(kind: number, x: number, y: number): void;
  greeted(kind: number, x: number, y: number): void;
  /** A play pushes a sister away (0 = lead, 1 = follower). */
  bounce(swimmer: number, vx: number, vy: number): void;
}

const NO_GREET = 0;
const APPROACH = 1;
const WIGGLE = 2;
const RETURN = 3;

export class CreatureSystem {
  /** In front of the seabed and plants. */
  readonly layer: Phaser.GameObjects.Layer;
  /** Behind the seabed and plants (hiding in an anemone, dug into the sand). */
  readonly backLayer: Phaser.GameObjects.Layer;
  /** Members currently awake (for the debug overlay). */
  awake = 0;
  /** Night mode 0..1 (set by the scene each frame): night-only species fade in with it. */
  night = 0;
  readonly ride: RideState = createRideState();
  readonly chain: FollowChain;
  readonly kinds: Kind[] = [];
  /** 0..1 while the shark is around. */
  alarm = 0;
  private readonly creatures: CreatureState[] = [];
  private readonly groups: Group[] = [];
  private readonly hash: SpatialHash;
  private readonly ctx: CreatureContext;
  private readonly swimmers: SwimmerInfo[];
  private readonly rng: () => number;
  private greetPhase = new Uint8Array(0);
  private greetT = new Float32Array(0);
  private greetBehind = new Uint8Array(0);
  private readonly pose: BodyPose = { rot: 0, sx: 1, sy: 1 };
  /** The caves' walls (set when the sisters first go there): creatures in the caves keep inside them. */
  cave: CaveShape | null = null;
  private readonly push = { x: 0, y: 0 };
  /** Where glowing members add their light each frame (set by the scene). */
  lights: LightList | null = null;
  private readonly pt = { x: 0, y: 0 };
  /** Creatures answering a hand signal. */
  signals = new SignalReactions(0);
  private readonly sigIds = new Int32Array(256);
  private readonly sigDists = new Float64Array(256);

  constructor(
    private readonly scene: Phaser.Scene,
    species: readonly SpeciesDef[],
    private readonly world: WorldDef,
    ground: Heightfield,
    private readonly atm: Atmosphere,
    fx: CreatureFx,
    private readonly events: CreatureEvents,
  ) {
    this.layer = scene.add.layer();
    this.backLayer = scene.add.layer();
    this.hash = new SpatialHash(SPAWN.hashCellSize, SPAWN.maxCreatures);
    this.rng = mulberry32(1234);
    const swimmer = (lead: boolean): SwimmerInfo => ({
      x: -1e6, y: -1e6, vx: 0, vy: 0, speed: 0, still: 0, scale: 1, hx: -1e6, hy: -1e6, tx: -1e6, ty: -1e6, r: 20, lead, riding: false, facing: 1,
      lamp: 0, lampX: 0, lampY: 0, lampDX: 1, lampDY: 0, lampRange: 0, lampCos: 1,
    });
    this.swimmers = [swimmer(true), swimmer(false)];
    this.chain = { ids: new Int32Array(64), count: 0, counted: false };
    const groupStates: GroupState[] = [];
    // Swimming creatures keep to a tunnel's passage when they are in one.
    const tunnels = world.tunnels.map((d) => new Tunnel(d));
    const bounds = { top: 0, bottom: 0 };
    this.ctx = {
      time: 0,
      random: this.rng,
      ground,
      floorAt: (x, y) => this.inCave(x) ? (this.cave ? this.cave.floorAt(x, y) : y + 500) : floorAt(tunnels, x, y, ground.groundY(x), bounds),
      ceilingAt: (x, y) => this.inCave(x) ? (this.cave ? this.cave.ceilingAt(x, y) : y - 500) : ceilingAt(tunnels, x, y, ground.groundY(x), this.ctx.surfaceY, bounds),
      hash: this.hash,
      creatures: this.creatures,
      groups: groupStates,
      swimmers: this.swimmers,
      neighbours: new Int32Array(64),
      surfaceY: 0,
      view: { left: 0, top: 0, width: 1280, height: 720 },
      alarm: 0,
      ride: this.ride,
      chain: this.chain,
      fx,
      played: (c) => this.onPlayed(c),
      coverColor: (x, y) => this.coverColor(x, y),
      bodyLength: (c) => ((this.kinds[c.species] as Kind).def.art.length * c.scale * c.size),
      bounce: (i, vx, vy) => this.events.bounce(i, vx, vy),
    };

    const occupied = createOccupied();
    species.forEach((sp, index) => {
      const behaviour = getBehaviour(sp.movement.id);
      if (!behaviour) throw new Error(`Species ${sp.id}: unknown behaviour ${sp.movement.id}`);
      const play = sp.play ? (getPlay(sp.play.id) ?? null) : null;
      if (sp.play && !play) throw new Error(`Species ${sp.id}: unknown play ${sp.play.id}`);
      const frame = scene.textures.getFrame(ATLAS, sp.art.body);
      const unit = artScale(sp.art.body);
      const parts = speciesParts(sp.art);
      const kind: Kind = {
        def: sp,
        index,
        behaviour,
        bParams: resolveParams(behaviour.params, sp.movement.params, {}),
        play,
        pParams: play && sp.play ? resolveParams(play.params, sp.play.params, {}) : {},
        parts,
        pose: sp.art.pose ?? 'swim',
        color: sp.art.color ? hex(sp.art.color) : 0xffffff,
        bodyScale: unit,
        partScales: parts.map((p) => artScale(p.frame)),
        centreX: frame ? (0.5 - frame.pivotX) * frame.width * unit : 0,
        centreY: frame ? (0.5 - frame.pivotY) * frame.height * unit : 0,
        meetRadius: Math.max(CREATURES.meetRadius, sp.art.length * 0.8),
        guard: sp.guard?.radius ?? 0,
        pool: [],
        palette: sp.art.palette ? sp.art.palette.map(hex) : [sp.art.color ? hex(sp.art.color) : 0xffffff],
        glow: sp.glow
          ? {
              color: sp.glow.color ? hex(sp.glow.color) : -1,
              radius: sp.glow.radius,
              power: sp.glow.intensity ?? LIGHT_FX.creaturePower,
              halo: sp.glow.halo ?? LIGHT_FX.creatureHalo,
              x: sp.glow.x ?? 0,
              y: sp.glow.y ?? 0,
              body: sp.glow.body ?? false,
            }
          : null,
        known: false,
        friend: false,
        nightOnly: sp.time === 'night',
        answers: behaviour.mobile && sp.habitat.placement !== 'seabed' && sp.signals !== false,
        greetCooldown: 0,
      };
      this.kinds.push(kind);
      for (const plan of planGroups(sp, world, (x) => ground.groundY(x), occupied)) {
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
          coverX: plan.coverX,
          coverY: plan.coverY,
          awake: false,
          busy: 0,
          playT: -1e9,
        };
        groupStates.push(state);
        const g: Group = { state, kind, members: [], views: [], reach: plan.r + behaviour.reach(kind.bParams) + 200 };
        for (let i = 0; i < plan.count; i++) {
          const c = createCreature(this.creatures.length, state.index, index);
          const home = plan.homes[i] ?? { x: plan.x, y: plan.y };
          c.x = c.hx = home.x;
          c.y = c.hy = home.y;
          c.scale = sp.art.scale[0] + (sp.art.scale[1] - sp.art.scale[0]) * this.rng();
          c.color = kind.palette[(this.creatures.length + i) % kind.palette.length] as number;
          c.seed = this.rng();
          this.creatures.push(c);
          g.members.push(c.index);
          behaviour.init(c, kind.bParams, this.ctx);
          play?.init?.(c, kind.pParams, this.ctx);
          c.flip = c.facing;
        }
        this.groups.push(g);
      }
    });
    const n = this.creatures.length;
    this.greetPhase = new Uint8Array(n);
    this.greetT = new Float32Array(n);
    this.greetBehind = new Uint8Array(n);
    this.signals = new SignalReactions(n);
  }

  get groupCount(): number {
    return this.groups.length;
  }

  get total(): number {
    return this.creatures.length;
  }

  /** Book state: which species are met (no need to report them) and which are friends. */
  setKnown(kind: number, met: boolean, friend: boolean): void {
    const k = this.kinds[kind];
    if (!k) return;
    k.known = met;
    k.friend = friend;
  }

  /** Writes a sister's state for the behaviours and plays (call before `update`). */
  setSwimmer(
    i: number,
    s: { x: number; y: number; vx: number; vy: number; scale: number; facing: number },
    headX: number,
    headY: number,
    hipX: number,
    hipY: number,
    lead: boolean,
    riding: boolean,
    dt: number,
  ): void {
    const w = this.swimmers[i];
    if (!w) return;
    w.x = s.x;
    w.y = s.y;
    w.vx = s.vx;
    w.vy = s.vy;
    w.speed = Math.hypot(s.vx, s.vy);
    w.still = w.speed < CREATURES.stillSpeed ? w.still + dt : 0;
    w.scale = s.scale;
    w.facing = s.facing;
    w.hx = headX;
    w.hy = headY;
    w.tx = hipX;
    w.ty = hipY;
    w.r = 26 * s.scale;
    w.lead = lead;
    w.riding = riding;
  }

  /** A sister's headlamp for plays that react to light (call after `setSwimmer`). */
  setLamp(i: number, level: number, x: number, y: number, dx: number, dy: number, range: number, cosHalf: number): void {
    const w = this.swimmers[i];
    if (!w) return;
    w.lamp = level;
    w.lampX = x;
    w.lampY = y;
    w.lampDX = dx;
    w.lampDY = dy;
    w.lampRange = range;
    w.lampCos = cosHalf;
  }

  /** Moves the sisters out of the way (dock, jump): nothing reacts to them. */
  clearSwimmers(): void {
    for (const w of this.swimmers) {
      w.x = w.hx = w.tx = -1e6;
      w.y = w.hy = w.ty = -1e6;
      w.speed = 0;
      w.riding = false;
      w.lamp = 0;
    }
  }

  // ------------------------------------------------------------------ queries

  /** Nearest awake creature to a point (for the swimmers' glance). */
  nearest(x: number, y: number, maxDist: number, out: { x: number; y: number }): boolean {
    let best = maxDist * maxDist;
    let found = false;
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake) continue;
      for (let k = 0; k < g.members.length; k++) {
        const c = this.creatures[g.members[k] as number] as CreatureState;
        if (c.camo > 0.5 || c.behind) continue;
        const cx = c.x + g.kind.centreX * c.scale;
        const cy = c.y + c.lift + g.kind.centreY * c.scale;
        const d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < best) {
          best = d;
          out.x = cx;
          out.y = cy;
          found = true;
        }
      }
    }
    return found;
  }

  /** Whether a point is within the guard radius of an awake guard creature (dolphins). */
  guarded(x: number, y: number): boolean {
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake || g.kind.guard <= 0) continue;
      for (let k = 0; k < g.members.length; k++) {
        const c = this.creatures[g.members[k] as number] as CreatureState;
        if (Math.hypot(c.x - x, c.y - y) < g.kind.guard) return true;
      }
    }
    return false;
  }

  /** Writes up to `max` guard points (awake guard creatures) into xs/ys; returns how many. */
  guardPoints(xs: Float64Array, ys: Float64Array, rs: Float64Array): number {
    let n = 0;
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake || g.kind.guard <= 0) continue;
      for (let k = 0; k < g.members.length && n < xs.length; k++) {
        const c = this.creatures[g.members[k] as number] as CreatureState;
        xs[n] = c.x;
        ys[n] = c.y;
        rs[n] = g.kind.guard;
        n++;
      }
    }
    return n;
  }

  /** The species index of the creature being ridden, or -1. */
  rideKind(): number {
    const c = this.ride.active ? this.creatures[this.ride.creature] : undefined;
    return c ? c.species : -1;
  }

  /** Read-only access for tests and tools. */
  creature(i: number): CreatureState | undefined {
    return this.creatures[i];
  }

  /** Member indices of a species (for tests and tools). */
  membersOf(kind: number): number[] {
    const out: number[] = [];
    for (const g of this.groups) if (g.kind.index === kind) out.push(...g.members);
    return out;
  }

  /**
   * Moves a member's home (and the member) to a new spot, for tests and screenshots: seabed
   * creatures are put on the ground there. Its group's home moves along.
   */
  moveHome(i: number, x: number, y: number): void {
    const c = this.creatures[i];
    if (!c) return;
    const g = this.groups[c.group] as Group;
    const kind = g.kind;
    const onGround = kind.def.habitat.placement === 'seabed';
    const gy = onGround ? this.ctx.ground.groundY(x) : y;
    const dx = x - c.x;
    const dy = gy - c.y;
    c.x = c.hx = x;
    c.y = c.hy = gy;
    c.px = x;
    c.py = gy;
    c.vx = 0;
    c.vy = 0;
    g.state.homeX += dx;
    g.state.homeY += dy;
    g.state.tx = g.state.homeX;
    g.state.ty = g.state.homeY;
    if (onGround) c.coverColor = this.coverColor(x, gy);
  }

  /** Index of the group of a member (tests). */
  groupOf(i: number): GroupState | undefined {
    const c = this.creatures[i];
    return c ? this.groups[c.group]?.state : undefined;
  }

  /** World centre of a creature's body (tap target). */
  centreOf(i: number, out: { x: number; y: number }): void {
    const c = this.creatures[i];
    if (!c) return;
    const kind = this.kinds[c.species] as Kind;
    out.x = c.x + kind.centreX * c.scale * c.size;
    out.y = c.y + c.lift + kind.centreY * c.scale * c.size;
  }

  // ------------------------------------------------------------------ input

  /**
   * Finds the creature under a tap at a world point and remembers it for `tapLastHit`. Returns
   * how close to its centre the tap was (0 = centre, 1 = edge of its tap area), or Infinity.
   */
  hitTest(x: number, y: number): number {
    let best = -1;
    let bestRatio = Number.POSITIVE_INFINITY;
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake) continue;
      for (let k = 0; k < g.members.length; k++) {
        const i = g.members[k] as number;
        const c = this.creatures[i] as CreatureState;
        if (c.behind && c.lift > -10) continue;
        if (g.kind.nightOnly && this.night < 0.5) continue;
        this.centreOf(i, this.pt);
        const r = Math.max(CREATURES.tapRadius, g.kind.def.art.length * c.scale * c.size * CREATURES.tapRadiusPerLength);
        const ratio = Math.hypot(this.pt.x - x, this.pt.y - y) / r;
        if (ratio <= 1 && ratio < bestRatio) {
          bestRatio = ratio;
          best = i;
        }
      }
    }
    this.lastHit = best;
    return best < 0 ? Number.POSITIVE_INFINITY : bestRatio;
  }

  private lastHit = -1;

  /** Taps the creature found by the last `hitTest`. Every tap gets a reaction. */
  tapLastHit(): void {
    const c = this.creatures[this.lastHit];
    if (!c) return;
    const kind = this.kinds[c.species] as Kind;
    if (this.greetPhase[c.index] !== NO_GREET) this.endGreet(c);
    this.signals.stop(c);
    const reacted = kind.play?.tap?.(c, kind.pParams, this.ctx) ?? false;
    if (!reacted) {
      c.tickle = CREATURES.tickleTime;
      this.centreOf(c.index, this.pt);
      this.ctx.fx.bubbles(this.pt.x, this.pt.y, 3);
    }
  }

  // ------------------------------------------------------------------ hand signals

  /**
   * The lead signs at (x, y): free mobile creatures near her answer (the nearest first), and
   * creatures that stay put (sitters, hiders) wiggle back for "come" and "play". Returns how
   * many swim over to answer.
   */
  signal(kind: SignalKind, x: number, y: number): number {
    const r = SIGNALS.radius;
    let n = 0;
    for (let gi = 0; gi < this.groups.length; gi++) {
      const g = this.groups[gi] as Group;
      if (!g.state.awake) continue;
      if (Math.abs(g.state.homeX - x) > r + g.reach) continue;
      const kd = g.kind;
      if (kd.nightOnly && this.night < 0.5) continue;
      for (let k = 0; k < g.members.length; k++) {
        const i = g.members[k] as number;
        const c = this.creatures[i] as CreatureState;
        const d = Math.hypot(c.x - x, c.y - y);
        if (d > r) continue;
        if (!kd.answers) {
          // Staying put: a little wiggle back (not to "go away").
          if (kind !== SIG_AWAY && !c.held && c.mode === 0 && c.camo < 0.5) c.tickle = CREATURES.tickleTime;
          continue;
        }
        if (c.held || c.mode !== 0 || c.air || c.behind || c.camo > 0.5) continue;
        if (this.greetPhase[i] !== NO_GREET || this.ride.creature === i) continue;
        if (n < this.sigIds.length) {
          this.sigIds[n] = i;
          this.sigDists[n] = d;
          n++;
        }
      }
    }
    const lead = this.swimmers[0] as SwimmerInfo;
    return this.signals.start(kind, this.sigIds, this.sigDists, n, this.creatures, lead, SIGNALS, this.rng);
  }

  // ------------------------------------------------------------------ resets

  /** Ends every play, ride, greeting and the following line (a catch, back to the dock). */
  resetPlays(): void {
    for (const c of this.creatures) {
      const kind = this.kinds[c.species] as Kind;
      if (this.greetPhase[c.index] !== NO_GREET) this.endGreet(c);
      kind.play?.reset(c, kind.pParams, this.ctx);
      c.held = false;
      c.mode = 0;
      c.tickle = 0;
      c.pace = 1;
      c.leap = false;
    }
    this.chain.count = 0;
    this.chain.counted = false;
    this.ride.active = false;
    this.ride.creature = -1;
    this.ride.letGo = false;
    for (const k of this.kinds) k.greetCooldown = 0;
    this.signals.clear(this.creatures);
  }

  // ------------------------------------------------------------------ frame

  update(view: View, dt: number): void {
    const ctx = this.ctx;
    ctx.time += dt;
    ctx.alarm = this.alarm;
    ctx.view.left = view.left;
    ctx.view.top = view.top;
    ctx.view.width = view.width;
    ctx.view.height = view.height;
    for (let i = 0; i < this.kinds.length; i++) (this.kinds[i] as Kind).greetCooldown -= dt;

    // Wake and sleep.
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
      // Night-only species are not out by day.
      const out = !g.kind.nightOnly || this.night > 0.02;
      if (!s.awake && out && d < SPAWN.wakeMargin && awake + g.members.length <= SPAWN.maxAwake) {
        s.awake = true;
        for (let i = 0; i < g.members.length; i++) {
          const c = this.creatures[g.members[i] as number] as CreatureState;
          g.views.push(this.acquire(g.kind, c.behind));
        }
      } else if (s.awake && (d > SPAWN.sleepMargin || !out) && !this.busy(g)) {
        s.awake = false;
        for (let k = 0; k < g.views.length; k++) this.release(g.kind, g.views[k] as CreatureView);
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
      const kind = g.kind;
      for (let k = 0; k < g.members.length; k++) {
        const c = this.creatures[g.members[k] as number] as CreatureState;
        if (this.greetPhase[c.index] !== NO_GREET) {
          this.updateGreet(c, kind, dt);
        } else if (this.signals.kind[c.index] !== 0 && this.signals.step(c, this.swimmers[0] as SwimmerInfo, kind.def.art.length * c.scale, SIGNALS, dt, ctx)) {
          // Answering a hand signal (instead of its behaviour and play).
        } else {
          if (!c.held) kind.behaviour.update(c, kind.bParams, dt, ctx);
          kind.play?.update(c, kind.pParams, dt, ctx);
          if (kind.friend && c.mode === 0 && !c.held && kind.greetCooldown <= 0) this.maybeGreet(c, kind);
        }
        if (c.tickle > 0) c.tickle = Math.max(0, c.tickle - dt);
        if (c.pushX !== 0 || c.pushY !== 0) {
          // A push fades out over about a second.
          c.x += c.pushX * dt;
          c.y += c.pushY * dt;
          const k = Math.exp(-CREATURES.pushFade * dt);
          c.pushX = Math.abs(c.pushX * k) < 1 ? 0 : c.pushX * k;
          c.pushY = Math.abs(c.pushY * k) < 1 ? 0 : c.pushY * k;
        }
        if (this.cave && this.inCave(c.x)) {
          // Walls all round: off the rock, and turned back from it.
          const r = Math.min(70, kind.def.art.length * 0.45 * c.scale);
          if (this.cave.pushOut(c.x, c.y, r, this.push)) {
            c.x += this.push.x;
            c.y += this.push.y;
            if (this.push.x * c.vx < 0) c.vx *= 0.8;
            if (this.push.y * c.vy < 0) c.vy *= 0.8;
          }
        }
        if (kind.nightOnly) {
          // Fading in and out with the night (and only met once it is properly dark).
          const a = c.alpha;
          c.alpha = a * this.night;
          if (!kind.known && !kind.play?.meetOnPlay && this.night > 0.5) this.checkMet(c, kind);
          this.draw(c, g.views[k] as CreatureView, kind, dt);
          c.alpha = a;
          continue;
        }
        if (!kind.known && !kind.play?.meetOnPlay) this.checkMet(c, kind);
        this.draw(c, g.views[k] as CreatureView, kind, dt);
      }
    }

    if (this.ride.active) this.updateRideAnchors();
  }

  /** Whether x is in the caves' part of the plane. */
  private inCave(x: number): boolean {
    return x >= this.world.cave.x0;
  }

  private busy(g: Group): boolean {
    for (let k = 0; k < g.members.length; k++) {
      const c = this.creatures[g.members[k] as number] as CreatureState;
      if (c.held || c.mode !== 0 || this.greetPhase[c.index] !== NO_GREET || this.ride.creature === c.index || this.signals.active(c.index)) return true;
    }
    return false;
  }

  private checkMet(c: CreatureState, kind: Kind): void {
    const r = kind.meetRadius;
    this.centreOf(c.index, this.pt);
    for (let i = 0; i < this.swimmers.length; i++) {
      const s = this.swimmers[i] as SwimmerInfo;
      if (Math.abs(s.x - this.pt.x) > r || Math.abs(s.y - this.pt.y) > r) continue;
      if (Math.hypot(s.x - this.pt.x, s.y - this.pt.y) < r) {
        kind.known = true;
        this.events.met(kind.index, this.pt.x, this.pt.y);
        return;
      }
    }
  }

  private onPlayed(c: CreatureState): void {
    const kind = this.kinds[c.species] as Kind;
    this.centreOf(c.index, this.pt);
    if (!kind.known) {
      kind.known = true;
      this.events.met(kind.index, this.pt.x, this.pt.y);
    }
    this.events.played(kind.index, this.pt.x, this.pt.y);
  }

  // ------------------------------------------------------------------ greeting (friend species)

  private maybeGreet(c: CreatureState, kind: Kind): void {
    const lead = this.swimmers[0] as SwimmerInfo;
    if (lead.riding) return;
    const d = Math.hypot(lead.x - c.x, lead.y - c.y);
    if (d > GREET.radius || d < 60) return;
    kind.greetCooldown = GREET.cooldown;
    this.greetPhase[c.index] = kind.behaviour.mobile ? APPROACH : WIGGLE;
    this.greetT[c.index] = 0;
    this.greetBehind[c.index] = c.behind ? 1 : 0;
    c.px = c.x;
    c.py = c.y;
    if (kind.behaviour.mobile) c.behind = false;
    this.centreOf(c.index, this.pt);
    this.events.greeted(kind.index, this.pt.x, this.pt.y);
  }

  private updateGreet(c: CreatureState, kind: Kind, dt: number): void {
    const i = c.index;
    const t = (this.greetT[i] as number) + dt;
    this.greetT[i] = t;
    const lead = this.swimmers[0] as SwimmerInfo;
    const phase = this.greetPhase[i];
    if (phase === APPROACH) {
      // In front of her face.
      const tx = lead.hx + lead.facing * GREET.keep;
      const ty = lead.hy - 20;
      const d = swimToward(c, tx, ty, GREET.speed, 4, dt);
      c.phase += dt * 16;
      if (d < 40 || t > GREET.approachTime) {
        this.greetPhase[i] = WIGGLE;
        this.greetT[i] = 0;
        this.centreOf(i, this.pt);
        this.ctx.fx.hearts(this.pt.x, this.pt.y - 20, 3);
      }
      return;
    }
    if (phase === WIGGLE) {
      const u = clamp01(t / GREET.wiggleTime);
      c.tickle = 0.3;
      c.act = Math.sin(Math.PI * u);
      if (!kind.behaviour.mobile) c.lift = -Math.abs(Math.sin(u * Math.PI * 2)) * 22;
      else {
        c.vx *= Math.exp(-4 * dt);
        c.vy *= Math.exp(-4 * dt);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.facing = lead.x > c.x ? 1 : -1;
      }
      if (t > GREET.wiggleTime) {
        c.act = 0;
        c.lift = 0;
        if (kind.behaviour.mobile && this.greetBehind[i]) {
          this.greetPhase[i] = RETURN;
          this.greetT[i] = 0;
        } else this.endGreet(c);
      }
      return;
    }
    // RETURN: back to a hidden home before hiding again.
    const d = swimToward(c, c.hx, c.hy, GREET.speed * 0.8, 3, dt);
    c.phase += dt * 12;
    if (d < 12 || t > GREET.returnTime) this.endGreet(c);
  }

  private endGreet(c: CreatureState): void {
    const i = c.index;
    if (this.greetPhase[i] === NO_GREET) return;
    this.greetPhase[i] = NO_GREET;
    c.behind = this.greetBehind[i] === 1;
    c.act = 0;
    c.lift = 0;
    c.tickle = 0;
  }

  // ------------------------------------------------------------------ rides

  private updateRideAnchors(): void {
    const r = this.ride;
    const c = this.creatures[r.creature];
    if (!c) {
      r.active = false;
      return;
    }
    const kind = this.kinds[c.species] as Kind;
    updatePose(c, kind.pose, 0, this.pose);
    const k = c.scale * c.size;
    bodyToWorld(c, this.pose, k, r.holdX, r.holdY, this.pt);
    r.ax = this.pt.x;
    r.ay = this.pt.y;
    bodyToWorld(c, this.pose, k, r.hold2X, r.hold2Y, this.pt);
    r.bx = this.pt.x;
    r.by = this.pt.y;
    const sp = Math.hypot(c.vx, c.vy);
    if (sp > 5) {
      r.facing = c.vx >= 0 ? 1 : -1;
      r.angle = -r.facing * Math.atan2(-c.vy, Math.max(Math.abs(c.vx), 1));
    }
    r.vx = c.vx;
    r.vy = c.vy;
  }

  // ------------------------------------------------------------------ cover colour (camouflage)

  private coverColor(x: number, y: number): number {
    for (const r of this.world.rocks) {
      if (Math.abs(x - r.x) < r.w * 0.45 && y > this.ctx.ground.groundY(x) - 30) return mixRgb(hex(r.color), hex(r.highlight), 0.35);
    }
    const g = this.world.ground;
    let a = g[0];
    let b = g[0];
    for (const s of g) {
      if (s.x <= x) a = s;
      if (s.x >= x) {
        b = s;
        break;
      }
    }
    if (!a || !b) return 0xffffff;
    const t = b.x > a.x ? (x - a.x) / (b.x - a.x) : 0;
    // The sand seen around a creature is mostly the lighter top edge of the seabed.
    return mixRgb(mixRgb(hex(a.body), hex(b.body), clamp01(t)), mixRgb(hex(a.edge), hex(b.edge), clamp01(t)), 0.6);
  }

  // ------------------------------------------------------------------ views

  private acquire(kind: Kind, behind: boolean): CreatureView {
    const v = kind.pool.pop();
    if (v) {
      v.body.setVisible(true);
      for (const p of v.parts) p.setVisible(true);
      if (v.behind !== behind) this.moveView(kind, v, behind);
      return v;
    }
    const parts: Phaser.GameObjects.Image[] = [];
    for (const p of kind.parts) parts.push(this.scene.make.image({ key: ATLAS, frame: p.frame }, false));
    const body = this.scene.make.image({ key: ATLAS, frame: kind.def.art.body }, false);
    const view: CreatureView = { body, parts, behind };
    this.addToLayer(kind, view, behind ? this.backLayer : this.layer);
    return view;
  }

  private addToLayer(kind: Kind, v: CreatureView, layer: Phaser.GameObjects.Layer): void {
    for (let i = 0; i < kind.parts.length; i++) if (kind.parts[i]?.behind) layer.add(v.parts[i] as Phaser.GameObjects.Image);
    layer.add(v.body);
    for (let i = 0; i < kind.parts.length; i++) if (!kind.parts[i]?.behind) layer.add(v.parts[i] as Phaser.GameObjects.Image);
  }

  private moveView(kind: Kind, v: CreatureView, behind: boolean): void {
    v.behind = behind;
    this.addToLayer(kind, v, behind ? this.backLayer : this.layer);
  }

  private release(kind: Kind, v: CreatureView): void {
    v.body.setVisible(false);
    for (const p of v.parts) p.setVisible(false);
    kind.pool.push(v);
  }

  private draw(c: CreatureState, v: CreatureView, kind: Kind, dt: number): void {
    if (v.behind !== c.behind) this.moveView(kind, v, c.behind);
    const p = this.pose;
    updatePose(c, kind.pose, dt, p);
    const wiggle = c.tickle > 0 ? Math.sin(c.tickle * 40) * 0.22 * (c.tickle / CREATURES.tickleTime) : 0;
    const rot = p.rot + wiggle;
    const k = c.scale * c.size;
    const sq = c.squash;
    const depth = mixRgb(0xffffff, this.atm.tint(c.x, Math.max(0, c.y)), CREATURES.tintAmount);
    const own = c.camo > 0.01 ? mixRgb(c.color, c.coverColor, c.camo) : c.color;
    const tint = mulRgb(own, depth);
    const sx = p.sx === 0 ? 0.001 : p.sx;
    const bk = kind.bodyScale * k;
    v.body
      .setPosition(c.x, c.y + c.lift)
      .setRotation(rot)
      .setScale(bk * sx * (1 + sq * 0.5), bk * p.sy * (1 - sq))
      .setTint(tint)
      .setAlpha(c.alpha);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const mirror = sx * p.sy;
    for (let i = 0; i < kind.parts.length; i++) {
      const part = kind.parts[i] as ArtPart;
      const img = v.parts[i] as Phaser.GameObjects.Image;
      let a = part.angle ?? 0;
      let sxp = 1;
      let syp = 1;
      let visible = true;
      let partTint = tint;
      switch (part.motion) {
        case 'tail':
          a += Math.sin(c.phase) * (part.amp ?? 0.5);
          break;
        case 'fin':
          a += Math.sin(c.phase * 0.8 + (part.offset ?? 0)) * (part.amp ?? 0.35);
          break;
        case 'wave':
          a += Math.sin(this.ctx.time * (4 + 9 * c.act) + (part.offset ?? 0)) * (part.amp ?? 0.4) * (0.2 + 0.8 * c.act);
          break;
        case 'open':
          a += (part.amp ?? -0.6) * c.act;
          break;
        case 'show': {
          const from = part.showAt ?? 0;
          const u = from > 0 ? Math.max(0, (c.act - from) / (1 - from)) : c.act;
          visible = u > 0.03;
          const s = backOut(u);
          sxp = s;
          syp = s;
          break;
        }
        case 'eyes':
          syp = 1 - 0.9 * c.blink;
          partTint = depth;
          break;
        default:
          break;
      }
      img.setVisible(visible);
      if (!visible) continue;
      if (part.mirror) a = -a;
      const lx = part.x * k * sx * (1 + sq * 0.5);
      const ly = part.y * k * p.sy * (1 - sq);
      const pk = (kind.partScales[i] as number) * k;
      img
        .setPosition(c.x + lx * cos - ly * sin, c.y + c.lift + lx * sin + ly * cos)
        .setRotation(rot + a * mirror)
        .setScale(pk * sx * sxp * (part.mirror ? -1 : 1), pk * p.sy * syp)
        .setTint(partTint)
        .setAlpha(c.alpha);
    }
    const g = kind.glow;
    if (g && this.lights) {
      // A glowing body shows its own colours (lit in a pale tint of its colour); every glow
      // lights its surroundings a little.
      if (g.body) {
        this.centreOf(c.index, this.pt);
        this.lights.add(this.pt.x, this.pt.y, kind.def.art.length * LIGHT_FX.selfLight * k, mixRgb(g.color < 0 ? c.color : g.color, 0xffffff, 0.6), c.alpha, 0, 1, 0, true);
      }
      bodyToWorld(c, p, k, g.x, g.y, this.pt);
      const boost = 1 + LIGHT_FX.playBoost * c.act;
      this.lights.add(this.pt.x, this.pt.y, g.radius * k * (1 + 0.25 * c.act), g.color < 0 ? c.color : g.color, Math.min(1, g.power * boost) * c.alpha, Math.min(1, g.halo * boost) * c.alpha);
    }
  }
}

/** 0..1 with a small overshoot (things popping into view). */
function backOut(t: number): number {
  const u = clamp01(t);
  const s = 1.7;
  return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2;
}
