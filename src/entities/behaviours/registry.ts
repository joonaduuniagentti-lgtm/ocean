/**
 * Movement behaviours by id. To add one: write a module like `wander.ts` and list it here.
 * Species pick a behaviour by id in their data entry; the content validator checks the id and
 * the parameter names and ranges.
 */
import { drifter } from './drifter.ts';
import { hider } from './hider.ts';
import { patrol } from './patrol.ts';
import { school } from './school.ts';
import { sitter } from './sitter.ts';
import type { BehaviourDef } from './types.ts';
import { wander } from './wander.ts';

const behaviours = new Map<string, BehaviourDef>();

export function registerBehaviour(def: BehaviourDef): void {
  if (behaviours.has(def.id)) throw new Error(`Behaviour "${def.id}" registered twice`);
  behaviours.set(def.id, def);
}

export function getBehaviour(id: string): BehaviourDef | undefined {
  return behaviours.get(id);
}

export function behaviourIds(): string[] {
  return [...behaviours.keys()];
}

registerBehaviour(school);
registerBehaviour(wander);
registerBehaviour(sitter);
registerBehaviour(patrol);
registerBehaviour(hider);
registerBehaviour(drifter);
