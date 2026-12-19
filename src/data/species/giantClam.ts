import type { SpeciesDef } from '../../core/content/schema.ts';

/** Jättiläissimpukka: huge, it breathes slowly open and shut; wait still beside it and it opens wide to show a pearl. */
export const giantClam: SpeciesDef = {
  id: 'giantClam',
  name: 'species.giantClam.name',
  hint: 'species.giantClam.hint',
  art: {
    body: 'creatures/giantClam/body',
    parts: [
      { frame: 'creatures/giantClam/pearl', x: 0, y: -34, motion: 'show', showAt: 0.55 },
      { frame: 'creatures/giantClam/lid', x: -68, y: -24, motion: 'open', amp: -0.62 },
    ],
    pose: 'flat',
    length: 150,
    scale: [1.15, 1.5],
  },
  habitat: {
    zones: ['clamField'],
    depth: [6, 12],
    groups: 14,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { sink: 4, breathe: 0.01 } },
  play: { id: 'waitOpen', params: { radius: 240, waitTime: 1.6, openTime: 5, sparkleY: -36, breathe: 0.42, breatheRate: 0.1, cooldown: 3 } },
};
