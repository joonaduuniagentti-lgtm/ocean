/**
 * Creature simulation types shared by movement behaviours and plays. Both are small, pure
 * modules (no rendering) registered by id; a species picks one of each in its data entry.
 * Behaviours move a creature; plays react to the sisters and may take over movement
 * (`held`). Both only write the fields below, and the creature renderer draws from them.
 */
import type { ParamSpecs } from '../../core/content/schema.ts';
import type { Heightfield } from '../../core/seabed.ts';
import type { SpatialHash } from '../../core/spatialHash.ts';

export interface CreatureState {
  /** Slot in the creature arrays; also the spatial-hash id. */
  index: number;
  group: number;
  /** Index of the species in the species list. */
  species: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Travel direction in radians. For `flat` creatures: the seabed slope under it. */
  heading: number;
  /** +1 facing right, -1 facing left. */
  facing: number;
  scale: number;
  /** Swim cycle phase in radians (tail wiggle). */
  phase: number;
  /** Per-member random number 0..1. */
  seed: number;
  /** Behaviour scratch values. */
  a: number;
  b: number;
  /** The member's own home (seabed spot, plant), set at spawn. */
  hx: number;
  hy: number;
  /** Speed multiplier for the behaviour (a ride speeds a turtle up). */
  pace: number;
  /** Set by a play: the behaviour should leap out of the water when it can. */
  leap: boolean;
  /** Out of the water in a leap. */
  air: boolean;

  // Animation channels, read by the renderer.
  /** Smoothed drawn body angle and left/right flip (-1..1), kept by the renderer. */
  drawRot: number;
  flip: number;
  /** Play activity 0..1: waves claws, opens a shell, shows a pearl or spikes. */
  act: number;
  /** Size multiplier (a puffed pufferfish). */
  size: number;
  /** Extra rotation in radians (spins, flips). */
  spin: number;
  /** Vertical offset in units, negative is up (hops); positive sinks into the sand. */
  lift: number;
  /** Squash 0..1: wider and flatter. Negative stretches. */
  squash: number;
  /** The member's own mask colour (from `art.color` or its pick from `art.palette`). */
  color: number;
  /** Camouflage 0..1: the colour blends toward `coverColor`. */
  camo: number;
  coverColor: number;
  /** Seconds of a small wiggle after a tap that started no play (every tap gets a reaction). */
  tickle: number;
  /** Eyelids 0 (open) .. 1 (closed). */
  blink: number;
  alpha: number;
  /** Drawn behind the seabed and the plants (hiding in an anemone, dug into the sand). */
  behind: boolean;
  /**
   * An outside push in units per second (a sister brushing past), applied by the framework on
   * top of the behaviour and fading out by itself.
   */
  pushX: number;
  pushY: number;

  // Play state.
  /** The play moves the creature itself; the behaviour is skipped. */
  held: boolean;
  /** Play state; 0 always means idle. */
  mode: number;
  /** Play timers and scratch. */
  t: number;
  t2: number;
  px: number;
  py: number;
  /** Index of the swimmer the play is about, or -1. */
  target: number;
}

export interface GroupState {
  index: number;
  /** The group's home and how far it may roam. */
  homeX: number;
  homeY: number;
  homeR: number;
  /** Current roaming target. */
  tx: number;
  ty: number;
  /** Seconds until the target moves. */
  retarget: number;
  /** Depth limits in world units. */
  minY: number;
  maxY: number;
  /** Nearest cover (hide zone or seabed) for when the shark comes. */
  coverX: number;
  coverY: number;
  awake: boolean;
  /** Play scratch shared by the group: members busy in the play, and when it last counted. */
  busy: number;
  playT: number;
}

export interface SwimmerInfo {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  /** Seconds she has been nearly still. */
  still: number;
  scale: number;
  /** Body as a capsule from the head centre (hx, hy) to the hips (tx, ty) with radius r. */
  hx: number;
  hy: number;
  tx: number;
  ty: number;
  r: number;
  lead: boolean;
  riding: boolean;
  facing: number;
  /** Headlamp: brightness 0..1, the lens position, the beam's unit direction and reach. */
  lamp: number;
  lampX: number;
  lampY: number;
  lampDX: number;
  lampDY: number;
  lampRange: number;
  /** Cosine of half the beam's opening. */
  lampCos: number;
}

/** A ride in progress: where the sisters hold on (written by the `ride` play). */
export interface RideState {
  active: boolean;
  /** Creature index, or -1. */
  creature: number;
  t: number;
  /** Hold points in the creature's body units (art facing right, scale 1), set by the play. */
  holdX: number;
  holdY: number;
  hold2X: number;
  hold2Y: number;
  /** Where the lead's and the follower's hands hold on (world), filled in by the framework. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Direction of travel for the riders' bodies (radians) and facing. */
  angle: number;
  facing: number;
  vx: number;
  vy: number;
  /** The player let go (set by input, read and cleared by the play). */
  letGo: boolean;
}

export function createRideState(): RideState {
  return { active: false, creature: -1, t: 0, holdX: 0, holdY: 0, hold2X: 0, hold2Y: 0, ax: 0, ay: 0, bx: 0, by: 0, angle: 0, facing: 1, vx: 0, vy: 0, letGo: false };
}

/** The line of small fish following the sisters (shared by all schools). */
export interface FollowChain {
  ids: Int32Array;
  count: number;
  /** This line has already counted as a play. */
  counted: boolean;
}

/** Effects a play may trigger. */
export interface CreatureFx {
  sparkle(x: number, y: number, n: number): void;
  bubbles(x: number, y: number, n: number): void;
  sandPuff(x: number, y: number): void;
  splash(x: number): void;
  /** Colour flash ring (found!). */
  ring(x: number, y: number, color: number): void;
  /** Little hearts rising (a friend says hello). */
  hearts(x: number, y: number, n: number): void;
  /** A musical note (semitones above the audio system's base note), heard near (x, y). */
  note(x: number, y: number, semitone: number): void;
  /** Tickles sister `swimmer` (a cleaner nibbling her): she giggles. */
  tickle(swimmer: number): void;
}

export interface CreatureContext {
  time: number;
  /** Deterministic random numbers in [0, 1). */
  random: () => number;
  ground: Heightfield;
  /**
   * The floor under a swimming creature at (x, y): the seabed, or a tunnel's floor when it is in
   * a tunnel. Use this rather than `ground` for anything that swims (`ground` for things on it).
   */
  floorAt(x: number, y: number): number;
  /** The ceiling over (x, y): the surface, or a tunnel's rock ceiling. */
  ceilingAt(x: number, y: number): number;
  hash: SpatialHash;
  creatures: readonly CreatureState[];
  groups: readonly GroupState[];
  swimmers: readonly SwimmerInfo[];
  /** Scratch buffer for neighbour queries. */
  neighbours: Int32Array;
  surfaceY: number;
  /** Visible world rectangle. */
  view: { left: number; top: number; width: number; height: number };
  /** 0..1 while the shark is around: small fish dart into cover. */
  alarm: number;
  ride: RideState;
  chain: FollowChain;
  fx: CreatureFx;
  /** The play of this creature counted (fish book). */
  played(c: CreatureState): void;
  /** Colour of the cover (rock or sand) at a seabed point, for camouflage. */
  coverColor(x: number, y: number): number;
  /** Current body length of a member in units (art length × its scale × size). */
  bodyLength(c: CreatureState): number;
  /** Pushes a sister away (a trampoline bounce): swimmer index and the new velocity. */
  bounce(swimmer: number, vx: number, vy: number): void;
}

/** Kept for existing imports: behaviours get the same context as plays. */
export type BehaviourContext = CreatureContext;

export interface BehaviourDef {
  id: string;
  /** One-line description for the docs. */
  doc: string;
  params: ParamSpecs;
  /** Can swim over to greet the sisters (friend species); sitters greet in place. */
  mobile: boolean;
  /** How far members may get from the group's home (keeps the group awake while in view). */
  reach(p: Readonly<Record<string, number>>): number;
  /** Called when a member is created. */
  init(c: CreatureState, p: Readonly<Record<string, number>>, ctx: CreatureContext): void;
  /** Called every frame while the member's group is awake and no play holds it. Must not allocate. */
  update(c: CreatureState, p: Readonly<Record<string, number>>, dt: number, ctx: CreatureContext): void;
}

/** Initial values for a new member (the spawner fills position and identity). */
export function createCreature(index: number, group: number, species: number): CreatureState {
  return {
    index, group, species, x: 0, y: 0, vx: 0, vy: 0, heading: 0, facing: 1, scale: 1, phase: 0, seed: 0, a: 0, b: 0,
    hx: 0, hy: 0, pace: 1, leap: false, air: false,
    drawRot: 0, flip: 1, act: 0, size: 1, spin: 0, lift: 0, squash: 0, color: 0xffffff, camo: 0, coverColor: 0xffffff, tickle: 0, blink: 0, alpha: 1, behind: false, pushX: 0, pushY: 0,
    held: false, mode: 0, t: 0, t2: 0, px: 0, py: 0, target: -1,
  };
}

/** Steepest tilt a creature sitting on the seabed takes (radians), so it never stands on end. */
export const MAX_GROUND_TILT = 0.4;

/** The angle of the seabed under `x`, for a creature sitting on it (limited to a gentle tilt). */
export function groundTilt(ground: Heightfield, x: number): number {
  const a = Math.atan2(ground.groundY(x + 20) - ground.groundY(x - 20), 40);
  return a > MAX_GROUND_TILT ? MAX_GROUND_TILT : a < -MAX_GROUND_TILT ? -MAX_GROUND_TILT : a;
}

/** Index of the nearest swimmer to a point (writes the distance to `out.d`), or -1. */
export function nearestSwimmer(ctx: CreatureContext, x: number, y: number, out: { d: number }): number {
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  for (let i = 0; i < ctx.swimmers.length; i++) {
    const s = ctx.swimmers[i] as SwimmerInfo;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  out.d = bd;
  return best;
}

/** Steers a creature's velocity toward a point (arrives softly) and moves it. */
export function swimToward(c: CreatureState, tx: number, ty: number, speed: number, turnRate: number, dt: number): number {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const d = Math.hypot(dx, dy);
  const want = d > 1e-6 ? Math.min(speed, d * 2.5) : 0;
  const wx = d > 1e-6 ? (dx / d) * want : 0;
  const wy = d > 1e-6 ? (dy / d) * want : 0;
  const k = 1 - Math.exp(-turnRate * dt);
  c.vx += (wx - c.vx) * k;
  c.vy += (wy - c.vy) * k;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  if (Math.abs(c.vx) > 6) c.facing = c.vx > 0 ? 1 : -1;
  if (c.vx * c.vx + c.vy * c.vy > 4) c.heading = Math.atan2(c.vy, c.vx);
  return d;
}

/** Keeps a swimming creature between the surface and the seabed. */
export function keepInWater(c: CreatureState, ctx: CreatureContext, bottomGap: number, topGap: number): void {
  const g = ctx.floorAt(c.x, c.y) - bottomGap;
  if (c.y > g) {
    c.y = g;
    if (c.vy > 0) c.vy = 0;
  }
  const top = ctx.ceilingAt(c.x, c.y) + topGap;
  if (c.y < top) {
    c.y = top;
    if (c.vy < 0) c.vy = 0;
  }
}
