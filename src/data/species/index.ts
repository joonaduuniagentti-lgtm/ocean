/**
 * Every species in the game, in fish book order. Add new entries here (see
 * docs/ADDING_CONTENT.md); the spawner, the fish book and the content check pick them up.
 */
import type { SpeciesDef } from '../../core/content/schema.ts';
import { clam } from './clam.ts';
import { clownfish } from './clownfish.ts';
import { crab } from './crab.ts';
import { dolphin } from './dolphin.ts';
import { jellyfish } from './jellyfish.ts';
import { lanternFish } from './lanternFish.ts';
import { octopus } from './octopus.ts';
import { pufferfish } from './pufferfish.ts';
import { seahorse } from './seahorse.ts';
import { smallFish } from './smallFish.ts';
import { starfish } from './starfish.ts';
import { turtle } from './turtle.ts';
import { blueFish } from './blueFish.ts';
import { butterflyfish } from './butterflyfish.ts';
import { gardenEel } from './gardenEel.ts';
import { hermitCrab } from './hermitCrab.ts';
import { lobster } from './lobster.ts';
import { nudibranch } from './nudibranch.ts';
import { stingray } from './stingray.ts';
import { whale } from './whale.ts';

export const SPECIES: readonly SpeciesDef[] = [
  smallFish, crab, hermitCrab, starfish, clam, blueFish, stingray, clownfish, pufferfish, butterflyfish, nudibranch,
  turtle, lobster, seahorse, octopus, gardenEel, whale, dolphin, jellyfish, lanternFish,
];
