import type { SpeciesDef } from '../../core/content/schema.ts';

/** Pallokala: tap it or bump into it and it puffs into a ball the sisters can nudge around. */
export const pufferfish: SpeciesDef = {
  id: 'pufferfish',
  name: 'species.pufferfish.name',
  hint: 'species.pufferfish.hint',
  art: {
    body: 'creatures/pufferfish/body',
    tail: 'creatures/pufferfish/tail',
    tailX: -24.5,
    parts: [
      { frame: 'creatures/pufferfish/spikes', x: 0, y: 0, motion: 'show', behind: true },
      { frame: 'creatures/pufferfish/fin', x: -2, y: 7, motion: 'fin', amp: 0.45 },
    ],
    pose: 'side',
    length: 58,
    scale: [0.85, 0.95],
  },
  habitat: {
    zones: ['reef', 'arches', 'city', 'coralValley'],
    depth: [6, 18],
    groups: 30,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'wander', params: { speed: 40, roamRadius: 220, bob: 8, edgeMargin: 80 } },
  play: { id: 'puffBall', params: { radius: 28, size: 1.75, puffTime: 7 } },
};
