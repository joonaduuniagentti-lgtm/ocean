/** Guards for the content rules: engine code never names a species, the docs list every module. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPECIES } from '../src/data/species/index.ts';
import { behaviourIds, getBehaviour } from '../src/entities/behaviours/registry.ts';
import { getPlay, playIds } from '../src/entities/plays/registry.ts';

function files(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.(ts|css)$/.test(e)) out.push(p);
  }
  return out;
}

describe('content is data', () => {
  it('no engine code mentions a species by id', () => {
    const engine = files('src').filter((f) => !f.startsWith(join('src', 'data')) && !f.startsWith(join('src', 'generated')));
    const offenders: string[] = [];
    for (const f of engine) {
      const text = readFileSync(f, 'utf8');
      for (const s of SPECIES) if (new RegExp(`['"\`]${s.id}['"\`]`).test(text)) offenders.push(`${f}: ${s.id}`);
    }
    expect(offenders).toEqual([]);
  });

  it('docs/ADDING_CONTENT.md lists every behaviour and play with all their parameters', () => {
    const doc = readFileSync('docs/ADDING_CONTENT.md', 'utf8');
    const missing: string[] = [];
    for (const id of behaviourIds()) {
      if (!doc.includes(`\`${id}\``)) missing.push(`behaviour ${id}`);
      for (const p of Object.keys(getBehaviour(id)?.params ?? {})) if (!doc.includes(`\`${p}\``)) missing.push(`${id}.${p}`);
    }
    for (const id of playIds()) {
      if (!doc.includes(`\`${id}\``)) missing.push(`play ${id}`);
      for (const p of Object.keys(getPlay(id)?.params ?? {})) if (!doc.includes(`\`${p}\``)) missing.push(`${id}.${p}`);
    }
    expect(missing).toEqual([]);
  });
});
