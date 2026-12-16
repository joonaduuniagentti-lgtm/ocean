import { describe, expect, it } from 'vitest';
import { validateContent, type ContentInput } from '../src/core/content/validate.ts';
import type { SpeciesDef } from '../src/core/content/schema.ts';
import { SPECIES } from '../src/data/species/index.ts';
import { strings } from '../src/data/strings.fi.ts';
import { WORLD } from '../src/data/world.ts';
import { getBehaviour } from '../src/entities/behaviours/registry.ts';
import { getPlay } from '../src/entities/plays/registry.ts';
import { listArtKeys } from '../scripts/art-keys.ts';
import { SHARK_COVER_REACH } from '../src/config/tuning.ts';
import type { ParamSpecs } from '../src/core/content/schema.ts';

const base: ContentInput = {
  species: SPECIES,
  world: WORLD,
  strings,
  artKeys: listArtKeys(),
  behaviourParams: (id) => getBehaviour(id)?.params,
  playParams: (id) => getPlay(id)?.params,
  sharkCoverReach: SHARK_COVER_REACH,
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

  it('catches broken art parts, poses, plant homes and guards', () => {
    const part = { frame: 'creatures/crab/claw', x: 0, y: 0, motion: 'wave' as const };
    expect(withSpecies((s) => ({ ...s, art: { ...s.art, parts: [{ ...part, frame: 'creatures/none' }] } }))[0]).toMatch(/parts\[0\].*not found/);
    expect(withSpecies((s) => ({ ...s, art: { ...s.art, parts: [{ ...part, motion: 'dance' as never }] } }))[0]).toMatch(/unknown motion "dance"/);
    expect(withSpecies((s) => ({ ...s, art: { ...s.art, pose: 'sideways' as never } }))[0]).toMatch(/unknown art.pose/);
    expect(withSpecies((s) => ({ ...s, art: { ...s.art, color: 'pink' } }))[0]).toMatch(/art.color/);
    expect(withSpecies((s) => ({ ...s, habitat: { ...s.habitat, placement: 'plant' } })).join()).toMatch(/needs habitat.plant/);
    expect(withSpecies((s) => ({ ...s, habitat: { ...s.habitat, plant: 'kelp' } }))[0]).toMatch(/only used with placement 'plant'/);
    expect(withSpecies((s) => ({ ...s, guard: { radius: 0 } }))[0]).toMatch(/guard.radius/);
  });

  it('catches a habitat that fits nowhere in the world', () => {
    expect(withSpecies((s) => ({ ...s, habitat: { ...s.habitat, zones: ['trench'], depth: [1, 3] } })).join()).toMatch(/no room for any group/);
    expect(withSpecies((s) => ({ ...s, habitat: { ...s.habitat, placement: 'plant', plant: 'anemone', zones: ['kelp'] } })).join()).toMatch(/no room/);
  });

  it('every spot the shark can reach has cover within reach (a player who reacts can get away)', () => {
    expect(validateContent(base)).toEqual([]);
    const noCover = { ...WORLD, hideZones: WORLD.hideZones.filter((h) => h.kind !== 'kelp') };
    expect(validateContent({ ...base, world: noCover }).some((e) => e.includes('no cover within'))).toBe(true);
  });

  it('can already express the two trench species of the next stage', () => {
    // Their plays (bounceGlow, lightAttract) arrive in stage 5; with them registered, the data
    // below is all a new species needs.
    const stagePlays: Record<string, ParamSpecs> = {
      bounceGlow: { bounce: { min: 0, max: 2000, default: 600, doc: 'bounce speed' }, note: { min: 0, max: 24, default: 0, doc: 'its own note' } },
      lightAttract: { reach: { min: 0, max: 1500, default: 500, doc: 'beam reach' }, follow: { min: 0, max: 10, default: 1, doc: 'how eagerly it follows' } },
    };
    const jellyfish: SpeciesDef = {
      id: 'jellyfish', name: 'species.smallFish.name', hint: 'species.smallFish.hint',
      art: { body: 'creatures/pufferfish/body', pose: 'upright', length: 70, scale: [0.8, 1.2] },
      habitat: { zones: ['trench'], depth: [28, 46], groups: 6, perGroup: [1, 3], placement: 'water', spread: 200 },
      movement: { id: 'drifter', params: { pulseRate: 0.4 } },
      play: { id: 'bounceGlow', params: { note: 7 } },
      glow: { color: '#7CF3FF', radius: 90 },
    };
    const lanternFish: SpeciesDef = {
      id: 'lanternFish', name: 'species.smallFish.name', hint: 'species.smallFish.hint',
      art: { body: 'creatures/small-fish/body', tail: 'creatures/small-fish/tail', tailX: -13, color: '#FFB347', length: 36, scale: [0.9, 1.1] },
      habitat: { zones: ['trench'], depth: [30, 46], groups: 4, perGroup: [10, 16], placement: 'water', spread: 160 },
      movement: { id: 'school', params: { speed: 70 } },
      play: { id: 'lightAttract', params: { reach: 520 } },
      glow: { color: '#FFE27A', radius: 30 },
    };
    const errors = validateContent({
      ...base,
      species: [...SPECIES, jellyfish, lanternFish],
      playParams: (id) => stagePlays[id] ?? getPlay(id)?.params,
    });
    expect(errors).toEqual([]);
  });

  it('catches broken world data', () => {
    const world = { ...WORLD, seabed: [[0, 0], [100, 50], [90, 60], [WORLD.width, 100]] as const };
    expect(validateContent({ ...base, world }).some((e) => e.includes('x must increase'))).toBe(true);
    const rocks = [{ ...WORLD.rocks[0], art: 'decor/none' }] as typeof WORLD.rocks;
    expect(validateContent({ ...base, world: { ...WORLD, rocks } }).some((e) => e.includes('decor/none'))).toBe(true);
  });
});
