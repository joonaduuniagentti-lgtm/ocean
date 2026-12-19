import type { SpeciesDef } from '../../core/content/schema.ts';

/** Rausku: lies hidden in the sand with only its eyes showing; tap the eyes and it glides off to a new spot. */
export const stingray: SpeciesDef = {
  id: 'stingray',
  name: 'species.stingray.name',
  hint: 'species.stingray.hint',
  art: {
    body: 'creatures/stingray/body',
    parts: [
      { frame: 'creatures/stingray/tail', x: -58, y: -3, motion: 'fin', amp: 0.12, behind: true },
      { frame: 'creatures/stingray/eyes', x: 26, y: -19, motion: 'eyes' },
    ],
    pose: 'flat',
    color: '#C8AE84',
    length: 128,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['seagrass', 'plain', 'clamField'],
    depth: [7, 25],
    groups: 13,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'hider', params: { camo: 0.8, spotRange: 420, creepInterval: 40, sink: 2 } },
  play: { id: 'hideSeek', params: { revealTime: 1.8, jetSpeed: 260, spotRange: 520, minMove: 220, hop: 40 } },
};
