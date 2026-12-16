/** `npm run check:content`: validates species, world and strings data. */
import { validateContent } from '../src/core/content/validate.ts';
import { SPECIES } from '../src/data/species/index.ts';
import { strings } from '../src/data/strings.fi.ts';
import { WORLD } from '../src/data/world.ts';
import { getBehaviour } from '../src/entities/behaviours/registry.ts';
import { getPlay } from '../src/entities/plays/registry.ts';
import { SHARK_COVER_REACH } from '../src/config/tuning.ts';
import { listArtKeys } from './art-keys.ts';

const errors = validateContent({
  species: SPECIES,
  world: WORLD,
  strings,
  artKeys: listArtKeys(),
  behaviourParams: (id) => getBehaviour(id)?.params,
  playParams: (id) => getPlay(id)?.params,
  sharkCoverReach: SHARK_COVER_REACH,
});
if (errors.length > 0) {
  console.error(`Content check failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`Content OK: ${SPECIES.length} species, ${WORLD.zones.length} zones.`);
