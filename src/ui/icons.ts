/** Icon SVG markup for the DOM UI (white line icons on the dark round buttons). */
import type { CharacterLook } from '../data/characters.ts';

const line = (body: string, size = 24): string =>
  `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICON_PAUSE = line('<path d="M9 5v14M15 5v14"/>');
export const ICON_PLAY = line('<path d="M8 5.5v13l10.5-6.5z" fill="#fff"/>');
export const ICON_DOCK = line('<path d="M3 10h18M5 10v9M12 10v9M19 10v9M2 19c2 1.4 4 1.4 6 0s4-1.4 6 0 4 1.4 6 0"/>');
export const ICON_ROTATE =
  '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' +
  '<rect class="phone" x="20" y="8" width="24" height="44" rx="5"/><path d="M29 46h6"/>' +
  '<path d="M50 22a18 18 0 0 1 2 14l-4-3M14 42a18 18 0 0 1-2-14l4 3"/></svg>';

/** The swap button: both sisters' faces with exchange arrows; the leader's face is the larger. */
export function swapIcon(lead: CharacterLook, follow: CharacterLook): string {
  return (
    '<svg viewBox="0 0 96 44" aria-hidden="true">' +
    `<circle cx="22" cy="24" r="14" fill="${follow.skin}"/><path d="M8 24 C6 8 38 6 37 22 C30 12 18 12 8 24 Z" fill="${follow.hair.base}"/>` +
    `<circle cx="72" cy="22" r="17" fill="${lead.skin}"/><path d="M55 24 C52 2 92 0 90 22 C82 10 66 10 55 24 Z" fill="${lead.hair.base}"/>` +
    '<path d="M40 16 h12 m-4 -4 l4 4 l-4 4 M54 32 h-12 m4 -4 l-4 4 l4 4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
}
