import type { SpeciesDef } from '../../core/content/schema.ts';

/** Maitovalas: white whales swimming in pods in the cold sea; tap one and it rolls over happily. */
export const beluga: SpeciesDef = {
  id: 'beluga',
  name: 'species.beluga.name',
  hint: 'species.beluga.hint',
  art: {
    body: 'creatures/beluga/body',
    parts: [
      { frame: 'creatures/beluga/tail', x: -128, y: 0, motion: 'tail', amp: 0.3, behind: true },
      { frame: 'creatures/beluga/flipper', x: 52, y: 22, motion: 'fin', amp: 0.35 },
    ],
    length: 280,
    scale: [0.85, 1.05],
  },
  habitat: {
    zones: ['polar', 'polarDeep'],
    depth: [4, 22],
    groups: 3,
    perGroup: [2, 3],
    placement: 'water',
    spread: 260,
  },
  movement: { id: 'patrol', params: { speed: 80, range: 1200, swing: 110, turnRate: 0.6, edgeMargin: 140, wiggleRate: 3 } },
  play: { id: 'tapTrick', params: { reach: 520, duration: 1.8, wave: 0, spin: 1, hop: 40, cooldown: 1 } },
};
