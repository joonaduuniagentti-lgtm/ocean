/**
 * Boot (DESIGN §4): loads the atlas pages and the font while a small progress bar shows, builds
 * the atlas texture and starts the game scenes.
 */
import Phaser from 'phaser';
import atlasData from '../generated/atlas.json';
import { getContext } from '../app/context.ts';
import { ATLAS, registerAtlas } from '../render/art.ts';

interface AtlasFile {
  meta: { scale: number };
  pages: { frames: Record<string, { ppu?: number }>; meta: { image: string } }[];
}

const pageUrls = import.meta.glob<string>('../generated/atlas-*.png', { eager: true, query: '?url', import: 'default' });

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${url}`));
    img.src = url;
  });
}

function loadFonts(): Promise<unknown> {
  if (!document.fonts) return Promise.resolve();
  const fonts = Promise.all(['500', '600', '700'].map((w) => document.fonts.load(`${w} 32px Fredoka`, 'Hyppää')));
  const timeout = new Promise((r) => setTimeout(r, 2500));
  return Promise.race([fonts, timeout]);
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const ctx = getContext(this);
    ctx.screen.attach(this.game);
    const data = atlasData as unknown as AtlasFile;
    const urls = data.pages.map((p) => {
      const url = Object.entries(pageUrls).find(([k]) => k.endsWith(`/${p.meta.image}`))?.[1];
      if (!url) throw new Error(`Missing atlas page ${p.meta.image}`);
      return url;
    });
    let done = 0;
    const total = urls.length + 1;
    const tick = <T>(p: Promise<T>): Promise<T> =>
      p.then((v) => {
        done++;
        ctx.overlay.setProgress(done / total);
        return v;
      });
    ctx.overlay.setProgress(0.05);
    Promise.all([Promise.all(urls.map((u) => tick(loadImage(u)))), tick(loadFonts())])
      .then(([images]) => {
        this.textures.addAtlasJSONHash(ATLAS, images, data.pages as never);
        registerAtlas(data.pages, images);
        this.scene.launch('Sea');
        this.scene.launch('Ui');
        this.scene.stop();
      })
      .catch((e: unknown) => {
        console.error(e);
      });
  }
}
