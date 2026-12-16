import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ART_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'art');

/** Every atlas frame name: SVG paths under art/ without the extension. */
export function listArtKeys(dir = ART_DIR): Set<string> {
  const keys = new Set<string>();
  const walk = (d: string): void => {
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith('.svg')) keys.add(relative(dir, full).split(sep).join('/').replace(/\.svg$/, ''));
    }
  };
  walk(dir);
  return keys;
}
