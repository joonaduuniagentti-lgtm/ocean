import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merisika: a softly glowing pink sea cucumber walking the deepest floor of the polar abyss on little legs; tap it and it hops and waves its feelers. */
export const seaPig: SpeciesDef = {
  id: 'seaPig',
  name: 'species.seaPig.name',
  hint: 'species.seaPig.hint',
  art: {
    body: 'creatures/sea-pig/body',
    parts: [{ frame: 'creatures/sea-pig/feelers', x: 18, y: -26, motion: 'wave', amp: 0.3 }],
    pose: 'side',
    length: 74,
    scale: [0.9, 1.2],
  },
  habitat: {
    zones: ['polarDeep'],
    depth: [93, 102],
    groups: 6,
    perGroup: [2, 4],
    placement: 'seabed',
    spread: 70,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 10, crawlRange: 80, pause: 3, sink: 2 } },
  play: { id: 'tapTrick', params: { duration: 1.4, wave: 1, hop: 26, cooldown: 0.6 } },
  // A faint pink glow: it lives where no daylight reaches.
  glow: { color: '#FFB8D0', radius: 80, intensity: 0.3, halo: 0.25, body: true },
};
