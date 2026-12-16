/**
 * Renders the home-screen icons (PWA manifest, iOS, favicon) from the game's own art: the two
 * sisters' faces with their headlamps (the same shapes as the swap button) over the sea.
 * Output (git-ignored): public/icons/*.png. Skipped when nothing changed.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { CHARACTERS, SHARED_LOOK, type CharacterLook } from '../src/data/characters.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');

function face(look: CharacterLook, x: number, y: number, s: number): string {
  return (
    `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<circle cx="0" cy="2" r="17" fill="${look.skin}"/>` +
    `<path d="M-17 4 C-20 -18 20 -20 18 2 C10 -10 -6 -10 -17 4 Z" fill="${look.hair.base}"/>` +
    `<path d="M-15 -7 C-7 -14 7 -14 15 -7" stroke="${SHARED_LOOK.lampBand}" stroke-width="2.6" fill="none" stroke-linecap="round"/>` +
    `<rect x="-4" y="-17" width="8" height="7" rx="2" fill="${SHARED_LOOK.lampBody}"/><circle cx="0" cy="-13.5" r="2" fill="${SHARED_LOOK.lampLens}"/>` +
    `<circle cx="-6" cy="4" r="2.1" fill="${SHARED_LOOK.eye}"/><circle cx="6" cy="4" r="2.1" fill="${SHARED_LOOK.eye}"/>` +
    `<circle cx="-10" cy="9" r="2.6" fill="${SHARED_LOOK.cheek}" opacity="0.6"/><circle cx="10" cy="9" r="2.6" fill="${SHARED_LOOK.cheek}" opacity="0.6"/>` +
    `<path d="M-4 10 q4 3.5 8 0" stroke="${SHARED_LOOK.mouth}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`
  );
}

/** The icon on a 512 square; `k` shrinks the content for maskable icons (their safe zone). */
function iconSvg(k: number): string {
  const c = 256;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
    '<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B4F3F2"/><stop offset="0.45" stop-color="#58CFE2"/><stop offset="1" stop-color="#1F90C8"/></linearGradient></defs>' +
    '<rect width="512" height="512" fill="url(#w)"/>' +
    `<g transform="translate(${c} ${c}) scale(${k}) translate(${-c} ${-c})">` +
    '<path d="M0 150 Q64 128 128 150 T256 150 T384 150 T512 150" stroke="#E9FEFF" stroke-width="14" fill="none" opacity="0.8"/>' +
    face(CHARACTERS.little, 196, 300, 4.4) +
    face(CHARACTERS.big, 316, 262, 5.4) +
    '<g fill="#FFFFFF" fill-opacity="0.25" stroke="#FFFFFF" stroke-width="5" stroke-opacity="0.85"><circle cx="420" cy="140" r="16"/><circle cx="446" cy="92" r="10"/><circle cx="96" cy="196" r="11"/></g>' +
    '</g></svg>'
  );
}

const outputs: [string, number, number][] = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['maskable-512.png', 512, 0.78],
  ['apple-touch-icon.png', 180, 0.92],
  ['favicon.png', 64, 1.1],
];

const hash = createHash('sha1').update(readFileSync(fileURLToPath(import.meta.url))).update(JSON.stringify(CHARACTERS)).digest('hex');
const stamp = join(outDir, '.hash');
if (existsSync(stamp) && readFileSync(stamp, 'utf8') === hash && outputs.every(([n]) => existsSync(join(outDir, n)))) {
  console.log('icons: up to date');
} else {
  mkdirSync(outDir, { recursive: true });
  for (const [name, size, k] of outputs) {
    const png = new Resvg(iconSvg(k), { fitTo: { mode: 'width', value: size } }).render().asPng();
    writeFileSync(join(outDir, name), png);
  }
  writeFileSync(stamp, hash);
  console.log(`icons: ${outputs.length} written`);
}
