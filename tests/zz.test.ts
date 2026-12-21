import { it } from 'vitest'; import { writeFileSync } from 'node:fs';
import { CAVE } from '../src/data/caves.ts'; import { CaveShape } from '../src/core/cave.ts';
it('x', () => { const t=performance.now(); const s = new CaveShape(CAVE); process.stderr.write(`Q ${s.cols}x${s.rows} ${(performance.now()-t).toFixed(0)}ms\n`);
 const b = Buffer.alloc(s.grid.length); for (let i=0;i<b.length;i++){ const g=s.grid[i] as number; b[i]= g>0 ? Math.min(255,140+g/4) : Math.max(0,90+g/6);} writeFileSync('/tmp/cave.gray', b); writeFileSync('/tmp/cave.txt', `${s.cols} ${s.rows}`); });
