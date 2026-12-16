// Builds the production bundle when it is missing, so `npm run e2e` works on a fresh checkout.
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const outDir = process.argv[2] ?? 'dist';
if (!existsSync(`${outDir}/index.html`)) {
  console.log(`${outDir}/ is missing, building it first`);
  execSync('npm run build', { stdio: 'inherit' });
}
