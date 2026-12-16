/**
 * Plays (DESIGN §8): what a creature does when the sisters swim close, change pace or tap it.
 * A play is a small, pure module registered by id. It reads the sisters from the context and
 * writes the creature's state and animation channels; it never touches rendering. When it needs
 * to move the creature itself it sets `held` and the movement behaviour pauses. `mode` 0 means
 * idle; the framework only lets a friend species greet the sisters while its play is idle.
 */
import type { ParamSpecs } from '../../core/content/schema.ts';
import type { CreatureContext, CreatureState } from '../behaviours/types.ts';

export type Params = Readonly<Record<string, number>>;

export interface PlayDef {
  id: string;
  /** One-line description for the docs. */
  doc: string;
  /** What the player does to start it, for the docs. */
  trigger: string;
  params: ParamSpecs;
  /** The species only counts as met once the play happened (it hides until found). */
  meetOnPlay?: boolean;
  /** Called once per member, after the behaviour's init. */
  init?(c: CreatureState, p: Params, ctx: CreatureContext): void;
  /** Every frame while awake, after the behaviour. Must not allocate. */
  update(c: CreatureState, p: Params, dt: number, ctx: CreatureContext): void;
  /** The player tapped this member. Returns true if the play reacted. */
  tap?(c: CreatureState, p: Params, ctx: CreatureContext): boolean;
  /** Ends a play in progress at once (a catch, back to the dock). */
  reset(c: CreatureState, p: Params, ctx: CreatureContext): void;
}
