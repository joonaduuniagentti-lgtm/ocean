/**
 * Plays by id (DESIGN §8): what a creature does when the sisters swim close, change pace or tap
 * it. To add one: write a module like `tapTrick.ts` implementing `PlayDef` and list it here.
 * Species pick a play by id in their data entry; the content validator checks the id and the
 * parameter names and ranges.
 */
import { bounceGlow } from './bounceGlow.ts';
import { clean } from './clean.ts';
import { followSchool } from './followSchool.ts';
import { hideSeek } from './hideSeek.ts';
import { lightAttract } from './lightAttract.ts';
import { peekFollow } from './peekFollow.ts';
import { puffBall } from './puffBall.ts';
import { ride } from './ride.ts';
import { shyFollow } from './shyFollow.ts';
import { tapTrick } from './tapTrick.ts';
import type { PlayDef } from './types.ts';
import { waitOpen } from './waitOpen.ts';

export type { PlayDef } from './types.ts';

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

registerPlay(followSchool);
registerPlay(tapTrick);
registerPlay(waitOpen);
registerPlay(peekFollow);
registerPlay(puffBall);
registerPlay(ride);
registerPlay(hideSeek);
registerPlay(shyFollow);
registerPlay(bounceGlow);
registerPlay(lightAttract);
registerPlay(clean);
