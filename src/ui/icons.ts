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

/** Night mode button: a moon (it is day; tap for night) or a sun (it is night; tap for day). */
export const ICON_MOON = line('<path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5a7.8 7.8 0 1 0 10 10z" fill="#fff"/><path d="M17 3.5v3M15.5 5h3M20.5 8.5v2M19.5 9.5h2" stroke-width="1.8"/>');
export const ICON_SUN = line('<circle cx="12" cy="12" r="4.2" fill="#FFD34E" stroke="#FFD34E"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" stroke="#FFD34E"/>');
export const ICON_BOOK = line('<path d="M12 6.5C9.5 4.8 6.5 4.5 3.5 5.2v13c3-0.7 6-0.4 8.5 1.3 2.5-1.7 5.5-2 8.5-1.3v-13c-3-0.7-6-0.4-8.5 1.3zM12 6.5v13"/>');
export const ICON_CLOSE = line('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
export const ICON_HEART =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C7 16.5 3 13.4 3 9.2 3 6.5 5 4.6 7.4 4.6c1.9 0 3.3 1 4.6 2.6 1.3-1.6 2.7-2.6 4.6-2.6C19 4.6 21 6.5 21 9.2c0 4.2-4 7.3-9 11.3z" fill="#FF8FB1" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/** A rounded five-point star; colour comes from CSS (`currentColor`). */
export function starIcon(): string {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.7 5.9 6.4.6-4.8 4.3 1.4 6.3L12 16.6l-5.7 3.3 1.4-6.3-4.8-4.3 6.4-.6z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
}

/** A shark fin cutting the water (the warning indicator and the calm-mode toggle). */
export const ICON_FIN = line(
  '<path d="M4 17.5c2-0.2 3.5-1.5 5-4.5 1.7-3.4 3.6-6.6 7.8-8-1 2.6-1.2 6.2 0.4 12.5" fill="#fff" stroke="none"/><path d="M2.5 19c1.6 1 3.2 1 4.8 0s3.2-1 4.8 0 3.2 1 4.8 0 3.2-1 4.8 0"/>',
);
export const ICON_NO_FIN = line(
  '<path d="M4 17.5c2-0.2 3.5-1.5 5-4.5 1.7-3.4 3.6-6.6 7.8-8-1 2.6-1.2 6.2 0.4 12.5" fill="#fff" stroke="none"/><path d="M2.5 19c1.6 1 3.2 1 4.8 0s3.2-1 4.8 0 3.2 1 4.8 0 3.2-1 4.8 0"/><path d="M3.5 3.5l17 17" stroke="#FF6B6B" stroke-width="2.8"/>',
);

export const ICON_GEAR = line(
  '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9"/><circle cx="12" cy="12" r="6.4"/>',
);
export const ICON_SOUND = line('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#fff"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>');
export const ICON_SOUND_OFF = line('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="#fff"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke="#FF6B6B" stroke-width="2.8"/>');
export const ICON_MUSIC = line('<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5" fill="#fff"/><circle cx="16.5" cy="15.5" r="2.5" fill="#fff"/>');
export const ICON_MUSIC_OFF = line(
  '<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5" fill="#fff"/><circle cx="16.5" cy="15.5" r="2.5" fill="#fff"/><path d="M3.5 3.5l17 17" stroke="#FF6B6B" stroke-width="2.8"/>',
);
export const ICON_CHECK = line('<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3"/>');
export const ICON_RESET = line('<path d="M5 7h14M10 7V4.8h4V7M7 7l1 12.5h8L17 7"/><path d="M10.5 10.5v6M13.5 10.5v6"/>');

/** One sister's face (for the names panel), drawn like the swap button's faces. */
export function faceIcon(look: CharacterLook): string {
  return (
    '<svg viewBox="0 0 44 44" aria-hidden="true">' +
    `<circle cx="22" cy="24" r="17" fill="${look.skin}"/><path d="M5 26 C2 4 42 2 40 24 C32 12 16 12 5 26 Z" fill="${look.hair.base}"/>` +
    '<circle cx="16" cy="26" r="2.2" fill="#3A2A2A"/><circle cx="28" cy="26" r="2.2" fill="#3A2A2A"/>' +
    '<path d="M18 32 q4 3.5 8 0" stroke="#C4574B" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'
  );
}

/** A friendly pointing hand for the first-run hints. */
export const ICON_HAND =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 30V10.5a4.5 4.5 0 0 1 9 0V27l1.5-.4a4.4 4.4 0 0 1 5.4 3.1l.1.4 1.9-.4a4.3 4.3 0 0 1 5 3.2l.2.6 1.6-.2a4.3 4.3 0 0 1 4.9 4.2V45c0 8.8-7.2 16-16 16h-4.3c-5.2 0-9.9-2.9-12.3-7.5L13.6 41a4.4 4.4 0 0 1 7.6-4.5L24 40z" fill="#FFE6D6" stroke="#0B2B45" stroke-width="3" stroke-linejoin="round"/></svg>';

/** Hand signals (the buttons at the top centre): a little figure signing, arrows for come and away. */
const FIGURE = '<circle cx="12" cy="6.2" r="2.4" fill="#fff" stroke="none"/><path d="M12 9.4v5.8M12 15.2l-2.2 4.6M12 15.2l2.2 4.6"/>';
export const ICON_SIGN_COME = line(
  `${FIGURE}<path d="M12 11l-2.4 3M12 11l3.6-1-1-3.6" stroke-width="2"/><path d="M1.8 13.5h4.4M4.4 11.6l1.9 1.9-1.9 1.9M22.2 15.5h-4.2M19.8 13.6l-1.9 1.9 1.9 1.9" stroke="#8FE3FF" stroke-width="2"/>`,
);
export const ICON_SIGN_AWAY = line(
  `${FIGURE}<path d="M12 11l-2.4 3M12 11l4 .4 1-2.6" stroke-width="2"/><path d="M6.4 13.5H2M3.9 11.6L2 13.5l1.9 1.9M18 15.5h4.2M20.3 13.6l1.9 1.9-1.9 1.9" stroke="#8FE3FF" stroke-width="2"/>`,
);
export const ICON_SIGN_PLAY = line(
  '<circle cx="12" cy="7.6" r="2.4" fill="#fff" stroke="none"/><path d="M12 10.8v5M12 15.8l-2.2 4.4M12 15.8l2.2 4.4M12 12.2l-4.4 1.6-2-2.2M12 12.2l4.4 1.6 2-2.2" stroke-width="2"/>' +
    '<path d="M4.2 6.8C2.6 5.6 1.6 4.7 1.6 3.6c0-.8.6-1.4 1.3-1.4.5 0 .9.3 1.3.8.4-.5.8-.8 1.3-.8.7 0 1.3.6 1.3 1.4 0 1.1-1 2-2.6 3.2zM19.8 6.8c-1.6-1.2-2.6-2.1-2.6-3.2 0-.8.6-1.4 1.3-1.4.5 0 .9.3 1.3.8.4-.5.8-.8 1.3-.8.7 0 1.3.6 1.3 1.4 0 1.1-1 2-2.6 3.2z" fill="#FF8FB1" stroke="none"/>',
);
