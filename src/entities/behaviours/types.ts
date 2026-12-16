/**
 * Creature movement behaviours: small, pure modules (no rendering) registered by id. A species
 * picks one in its data entry together with parameters.
 */
import type { ParamSpecs } from '../../core/content/schema.ts';
import type { Heightfield } from '../../core/seabed.ts';
import type { SpatialHash } from '../../core/spatialHash.ts';

export interface CreatureState {
  /** Slot in the spawner's arrays; also the spatial-hash id. */
  index: number;
  group: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Travel direction in radians. */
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
  awake: boolean;
}

export interface SwimmerInfo {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface BehaviourContext {
  time: number;
  /** Deterministic random numbers in [0, 1). */
  random: () => number;
  ground: Heightfield;
  hash: SpatialHash;
  creatures: readonly CreatureState[];
  groups: readonly GroupState[];
  swimmers: readonly SwimmerInfo[];
  /** Scratch buffer for neighbour queries. */
  neighbours: Int32Array;
  surfaceY: number;
}

export interface BehaviourDef {
  id: string;
  params: ParamSpecs;
  /** Called when a member is created. */
  init(c: CreatureState, p: Readonly<Record<string, number>>, ctx: BehaviourContext): void;
  /** Called every frame while the member's group is awake. Must not allocate. */
  update(c: CreatureState, p: Readonly<Record<string, number>>, dt: number, ctx: BehaviourContext): void;
}
