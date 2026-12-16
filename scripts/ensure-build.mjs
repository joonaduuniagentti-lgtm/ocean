// Builds the bundle for the browser tests when it is missing or older than its sources, so
// `npm run e2e` never tests a stale build. Usage: node scripts/ensure-build.mjs dist|dist-test
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2] ?? 'dist';
const command = outDir === 'dist-test' ? 'npm run build:test' : 'npm run build';

function newest(path) {
  if (!existsSync(path)) return 0;
  const st = statSync(path);
  if (!st.isDirectory()) return st.mtimeMs;
  let t = 0;
  for (const e of readdirSync(path)) if (e !== 'generated') t = Math.max(t, newest(join(path, e)));
  return t;
}

const built = existsSync(`${outDir}/index.html`) ? statSync(`${outDir}/index.html`).mtimeMs : 0;
const sources = Math.max(newest('src'), newest('art'), newest('public'), newest('scripts'), newest('index.html'), newest('package.json'), newest('vite.config.ts'));
if (built < sources) {
  console.log(built ? `${outDir}/ is older than its sources, rebuilding` : `${outDir}/ is missing, building it first`);
  execSync(command, { stdio: 'inherit' });
}
