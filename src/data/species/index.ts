/** Every species in the game. Add new entries here (see docs/ADDING_CONTENT.md). */
import type { SpeciesDef } from '../../core/content/schema.ts';
import { smallFish } from './smallFish.ts';

export const SPECIES: readonly SpeciesDef[] = [smallFish];
