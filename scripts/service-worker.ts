/**
 * Build-time service worker (DESIGN §2 PWA): after the bundle is written, lists every file of
 * the build and writes `sw.js`, which precaches them for offline play.
 *
 * Update strategy (safe): a new version's worker precaches its files in the background and
 * waits; it takes over only when no page uses the old one, so a running game never mixes old
 * and new files. The page itself is fetched network-first (so a new version is found when
 * online) and falls back to the precached one offline. Assets have hashed names and are served
 * cache-first (ignoring `Vary`, which differs between the precache and module requests). All URLs are relative, so it works under a GitHub Pages sub-path.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

/** Files worth precaching: everything except the worker itself, dotfiles and the woff fallbacks (browsers here use woff2). */
export function precacheList(outDir: string): string[] {
  return walk(outDir)
    .map((p) => relative(outDir, p).split(sep).join('/'))
    .filter((f) => f !== 'sw.js' && !f.split('/').some((part) => part.startsWith('.')) && !f.endsWith('.woff'))
    .sort();
}

export function serviceWorkerSource(version: string, assets: readonly string[]): string {
  return `// Generated at build time by scripts/service-worker.ts. Do not edit.
const CACHE = 'ocean-${version}';
const ASSETS = ${JSON.stringify(assets)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ocean-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    const page = new URL('index.html', self.registration.scope).href;
    event.respondWith(fetch(req).catch(() => caches.open(CACHE).then((c) => c.match(page, { ignoreVary: true })).then((hit) => hit || Response.error())));
    return;
  }
  event.respondWith(
    caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true, ignoreVary: true })).then((hit) => hit || fetch(req)),
  );
});
`;
}

/** Vite plugin: writes sw.js into the build output once everything else is written. */
export function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'ocean-service-worker',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const assets = precacheList(outDir);
      const h = createHash('sha1');
      for (const a of assets) h.update(a).update(readFileSync(join(outDir, a)));
      writeFileSync(join(outDir, 'sw.js'), serviceWorkerSource(h.digest('hex').slice(0, 12), assets));
    },
  };
}
