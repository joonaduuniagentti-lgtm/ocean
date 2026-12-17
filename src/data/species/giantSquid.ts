import type { SpeciesDef } from '../../core/content/schema.ts';

/**
 * Jättiläiskalmari: a huge friendly squid in the dark of the polar abyss. Only a faint glint by its
 * eye shows in the dark; the headlamp reveals the rest. Tap it when close and both sisters ride along.
 */
export const giantSquid: SpeciesDef = {
  id: 'giantSquid',
  name: 'species.giantSquid.name',
  hint: 'species.giantSquid.hint',
  art: {
    body: 'creatures/giant-squid/body',
    tail: 'creatures/giant-squid/arms',
    tailX: -68,
    length: 380,
    scale: [1, 1.15],
  },
  habitat: {
    zones: ['polarDeep'],
    depth: [45, 95],
    groups: 3,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'patrol', params: { speed: 60, range: 1400, swing: 260, turnRate: 0.3, edgeMargin: 240, wiggleRate: 1.6 } },
  play: { id: 'ride', params: { reach: 260, time: 16, pace: 2.4, holdX: 60, holdY: -44, hold2X: -20, hold2Y: -40 } },
  glow: { color: '#FFC2B8', radius: 30, intensity: 0.3, halo: 0.25, x: -40, y: -4 },
};
