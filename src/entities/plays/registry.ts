/**
 * Plays by id (DESIGN §8): what a creature does when the sisters swim close, change pace or tap
 * it. Plays arrive in stage 3; the registry exists now so species data and the content validator
 * already work against it. A play module registers itself here the same way behaviours do.
 */
import type { ParamSpecs } from '../../core/content/schema.ts';

export interface PlayDef {
  id: string;
  params: ParamSpecs;
}

const plays = new Map<string, PlayDef>();

export function registerPlay(def: PlayDef): void {
  if (plays.has(def.id)) throw new Error(`Play "${def.id}" registered twice`);
  plays.set(def.id, def);
}

export function getPlay(id: string): PlayDef | undefined {
  return plays.get(id);
}

export function playIds(): string[] {
  return [...plays.keys()];
}
