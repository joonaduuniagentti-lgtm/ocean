import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merihevonen: swim slowly past and it shyly follows; tap it for a flip. */
export const seahorse: SpeciesDef = {
  id: 'seahorse',
  name: 'species.seahorse.name',
  hint: 'species.seahorse.hint',
  art: {
    body: 'creatures/seahorse/body',
    parts: [{ frame: 'creatures/seahorse/fin', x: -13, y: -2, motion: 'fin', amp: 0.45, behind: true }],
    pose: 'upright',
    length: 72,
    scale: [0.95, 1.1],
  },
  habitat: {
    zones: ['seagrass', 'kelp', 'tropic'],
    depth: [6, 21],
    groups: 22,
    perGroup: [1, 1],
    placement: 'plant',
    plant: 'kelp',
    spread: 0,
  },
  movement: { id: 'wander', params: { speed: 22, roamRadius: 24, bob: 9, bobRate: 1.1, edgeMargin: 40, turnRate: 2, wiggleRate: 4 } },
  play: { id: 'shyFollow', params: { keep: 135, speed: 95 } },
};
