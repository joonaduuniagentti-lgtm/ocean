import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { precacheList, serviceWorkerSource } from '../scripts/service-worker.ts';

describe('offline play (service worker)', () => {
  it('precaches every built file with relative URLs, but not itself, dotfiles or woff fallbacks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ocean-sw-'));
    mkdirSync(join(dir, 'assets'));
    mkdirSync(join(dir, 'icons'));
    for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'assets/a-1.js', 'assets/f.woff2', 'assets/f.woff', 'icons/i.png', 'icons/.hash']) writeFileSync(join(dir, f), 'x');
    expect(precacheList(dir)).toEqual(['assets/a-1.js', 'assets/f.woff2', 'icons/i.png', 'index.html', 'manifest.webmanifest']);
    const src = serviceWorkerSource('v1', ['index.html']);
    expect(src).toContain("const CACHE = 'ocean-v1'");
    expect(src).not.toContain('skipWaiting');
    expect(src).not.toMatch(/['"]\/[a-z]/);
  });

  it('the manifest uses relative URLs (works under a sub-path), fullscreen and landscape', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as Record<string, unknown> & { icons: { src: string; purpose?: string }[] };
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
    expect(m.display).toBe('fullscreen');
    expect(m.orientation).toBe('landscape');
    for (const i of m.icons) expect(i.src.startsWith('/')).toBe(false);
    expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });
});
