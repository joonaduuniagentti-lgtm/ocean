import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merikrotti: a round little fish with a glowing lure, deep in the trench; tap it and it waggles its lantern. */
export const anglerfish: SpeciesDef = {
  id: 'anglerfish',
  name: 'species.anglerfish.name',
  hint: 'species.anglerfish.hint',
  art: {
    body: 'creatures/anglerfish/body',
    parts: [{ frame: 'creatures/anglerfish/lure', x: 6, y: -38, motion: 'wave', amp: 0.35 }],
    pose: 'side',
    length: 88,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['trench', 'polarDeep'],
    depth: [30, 100],
    groups: 9,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'wander', params: { speed: 20, roamRadius: 200, bob: 8, bobRate: 0.8, edgeMargin: 80, turnRate: 1.4, wiggleRate: 4 } },
  play: { id: 'tapTrick', params: { reach: 400, duration: 1.6, wave: 1, hop: 24, cooldown: 0.8 } },
  glow: { color: '#9BFFB0', radius: 70, intensity: 0.5, halo: 0.5, x: 37, y: -68 },
};
