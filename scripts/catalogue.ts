/**
 * `npm run docs:catalogue`: writes the catalogue of movement behaviours and plays, with every
 * parameter, into docs/ADDING_CONTENT.md (between the catalogue markers), straight from the
 * registered modules so it never goes stale. The unit tests check it is complete.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ParamSpecs } from '../src/core/content/schema.ts';
import { behaviourIds, getBehaviour } from '../src/entities/behaviours/registry.ts';
import { getPlay, playIds } from '../src/entities/plays/registry.ts';

const START = '<!-- catalogue:start -->';
const END = '<!-- catalogue:end -->';

function table(params: ParamSpecs): string {
  const rows = Object.entries(params).map(([name, p]) => `| \`${name}\` | ${p.default} | ${p.min}..${p.max} | ${p.doc} |`);
  return ['| Parameter | Default | Range | What it does |', '| --- | --- | --- | --- |', ...rows].join('\n');
}

export function catalogue(): string {
  const out: string[] = [START, '', '### Movement behaviours', ''];
  for (const id of behaviourIds()) {
    const b = getBehaviour(id);
    if (!b) continue;
    out.push(`#### \`${id}\`${b.mobile ? '' : ' (stays put: greets in place)'}`, '', `${b.doc[0]?.toUpperCase()}${b.doc.slice(1)}.`, '', table(b.params), '');
  }
  out.push('### Plays', '');
  for (const id of playIds()) {
    const p = getPlay(id);
    if (!p) continue;
    const meet = p.meetOnPlay ? ' The species only counts as met once found.' : '';
    out.push(`#### \`${id}\` — ${p.trigger}`, '', `${p.doc[0]?.toUpperCase()}${p.doc.slice(1)}.${meet}`, '', table(p.params), '');
  }
  out.push(END);
  return out.join('\n');
}

const docPath = join(import.meta.dirname, '..', 'docs', 'ADDING_CONTENT.md');
const doc = readFileSync(docPath, 'utf8');
const a = doc.indexOf(START);
const b = doc.indexOf(END);
if (a < 0 || b < 0) throw new Error('catalogue markers missing in docs/ADDING_CONTENT.md');
writeFileSync(docPath, doc.slice(0, a) + catalogue() + doc.slice(b + END.length));
console.log('docs/ADDING_CONTENT.md: catalogue updated');
