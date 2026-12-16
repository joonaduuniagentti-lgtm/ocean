import { describe, expect, it } from 'vitest';
import { validateContent, type ContentInput } from '../src/core/content/validate.ts';
import type { SpeciesDef } from '../src/core/content/schema.ts';
import { SPECIES } from '../src/data/species/index.ts';
import { strings } from '../src/data/strings.fi.ts';
import { WORLD } from '../src/data/world.ts';
import { getBehaviour } from '../src/entities/behaviours/registry.ts';
import { getPlay } from '../src/entities/plays/registry.ts';
import { listArtKeys } from '../scripts/art-keys.ts';

const base: ContentInput = {
  species: SPECIES,
  world: WORLD,
  strings,
  artKeys: listArtKeys(),
  behaviourParams: (id) => getBehaviour(id)?.params,
  playParams: (id) => getPlay(id)?.params,
};

function withSpecies(patch: (s: SpeciesDef) => SpeciesDef): string[] {
  const s = SPECIES[0] as SpeciesDef;
  return validateContent({ ...base, species: [patch(structuredClone(s))] });
}

describe('content validation (npm run check:content)', () => {
  it('all shipped content is valid', () => {
    expect(validateContent(base)).toEqual([]);
  });

  it('every shipped species has a registered movement behaviour', () => {
    for (const s of SPECIES) expect(getBehaviour(s.movement.id)).toBeDefined();
  });

  it('catches unknown behaviours, plays, params, art, strings and zones', () => {
    expect(withSpecies((s) => ({ ...s, movement: { id: 'nope', params: {} } }))[0]).toMatch(/unknown movement behaviour "nope"/);
    expect(withSpecies((s) => ({ ...s, play: { id: 'nope', params: {} } }))[0]).toMatch(/unknown play "nope"/);
    expect(withSpecies((s) => ({ ...s, movement: { id: 'school', params: { speeed: 3 } } }))[0]).toMatch(/unknown parameter "speeed"/);
    expect(withSpecies((s) => ({ ...s, movement: { id: 'school', params: { speed: -5 } } }))[0]).toMatch(/outside/);
    expect(withSpecies((s) => ({ ...s, art: { ...s.art, body: 'creatures/missing' } }))[0]).toMatch(/not found in art/);
    expect(withSpecies((s) => ({ ...s, name: 'missing.key' }))[0]).toMatch(/missing from strings/);
    expect(withSpecies((s) => ({ ...s, habitat: { ...s.habitat, zones: ['moon'] } }))[0]).toMatch(/unknown zone "moon"/);
    expect(withSpecies((s) => ({ ...s, id: 'Bad-Id' }))[0]).toMatch(/camelCase/);
  });

  it('catches broken world data', () => {
    const world = { ...WORLD, seabed: [[0, 0], [100, 50], [90, 60], [WORLD.width, 100]] as const };
    expect(validateContent({ ...base, world }).some((e) => e.includes('x must increase'))).toBe(true);
    const rocks = [{ ...WORLD.rocks[0], art: 'decor/none' }] as typeof WORLD.rocks;
    expect(validateContent({ ...base, world: { ...WORLD, rocks } }).some((e) => e.includes('decor/none'))).toBe(true);
  });
});
