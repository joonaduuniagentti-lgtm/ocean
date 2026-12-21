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
import { penguin } from './penguin.ts';
import { seal } from './seal.ts';
import { krill } from './krill.ts';
import { icefish } from './icefish.ts';
import { tubeWorm } from './tubeWorm.ts';
import { yetiCrab } from './yetiCrab.ts';
import { moonJelly } from './moonJelly.ts';
import { flashlightFish } from './flashlightFish.ts';
import { giantSquid } from './giantSquid.ts';
import { caveFish } from './caveFish.ts';
import { blueTang } from './blueTang.ts';
import { crystalJelly } from './crystalJelly.ts';
import { angelfish } from './angelfish.ts';
import { anglerfish } from './anglerfish.ts';
import { boxfish } from './boxfish.ts';
import { cuttlefish } from './cuttlefish.ts';
import { flounder } from './flounder.ts';
import { lionfish } from './lionfish.ts';
import { mantaRay } from './mantaRay.ts';
import { morayEel } from './morayEel.ts';
import { parrotfish } from './parrotfish.ts';
import { seaUrchin } from './seaUrchin.ts';
import { shrimp } from './shrimp.ts';
import { squid } from './squid.ts';
import { sunfish } from './sunfish.ts';
import { tuna } from './tuna.ts';
import { giantClam } from './giantClam.ts';
import { cleanerShrimp } from './cleanerShrimp.ts';
import { cleanerWrasse } from './cleanerWrasse.ts';
import { beluga } from './beluga.ts';
import { polarCod } from './polarCod.ts';
import { combJelly } from './combJelly.ts';
import { seaAngel } from './seaAngel.ts';
import { lumpfish } from './lumpfish.ts';
import { seaPig } from './seaPig.ts';
import { dugong } from './dugong.ts';
import { olm } from './olm.ts';

export const SPECIES: readonly SpeciesDef[] = [
  smallFish, crab, hermitCrab, starfish, flounder, clam, blueFish, stingray, clownfish, pufferfish, butterflyfish, nudibranch,
  angelfish, parrotfish, boxfish, turtle, lobster, seahorse, octopus, morayEel, gardenEel, tuna, dolphin, sunfish, mantaRay,
  whale, squid, jellyfish, lanternFish, anglerfish, tubeWorm, yetiCrab, seaUrchin, shrimp, lionfish, cuttlefish,
  penguin, seal, krill, icefish, giantSquid, caveFish, crystalJelly, blueTang, moonJelly, flashlightFish, giantClam,
  cleanerShrimp, cleanerWrasse, beluga, polarCod, lumpfish, seaAngel, combJelly, seaPig, dugong, olm,
];
