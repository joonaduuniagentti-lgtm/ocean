/** The wooden dock from the left shore: deck, posts, ladder, a towel, and the green shore. */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { mulRgb } from '../core/color.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { DockDef } from '../core/world/types.ts';
import { addImage, setArtScale } from './art.ts';
import type { View } from './View.ts';

const POST_W = 20;

export class DockLayer {
  /** Under-water parts and the shore, drawn behind the surface band. */
  readonly back: Phaser.GameObjects.Image[] = [];
  /** Deck and everything above water. */
  readonly top: Phaser.GameObjects.Image[] = [];
  private readonly right: number;
  /** Where the lantern's light shines from (lit at night). */
  readonly lanternX: number;
  readonly lanternY: number;

  constructor(scene: Phaser.Scene, dock: DockDef, ground: Heightfield, atm: Atmosphere) {
    this.right = dock.x1 + 200;
    const rect = (x: number, y: number, w: number, h: number, color: number, list: Phaser.GameObjects.Image[], alpha = 1): Phaser.GameObjects.Image => {
      const img = addImage(scene, 'fx/px', x, y).setOrigin(0, 0);
      setArtScale(img, w / 16, h / 16);
      img.setTint(mulRgb(color, y > 0 ? atm.tint(x, y + h / 2) : 0xffffff)).setAlpha(alpha);
      list.push(img);
      return img;
    };
    const deckBottom = dock.deckY + 25;
    for (const px of dock.posts) {
      const x = px - POST_W / 2;
      const bed = ground.groundY(px) + 30;
      rect(x, deckBottom, POST_W, -deckBottom, 0x8a5a3c, this.top);
      rect(x, 0, POST_W, bed, 0x7a6a5e, this.back);
      rect(x, 0, 6, bed, 0x93827a, this.back);
      rect(x, 0, POST_W, 26, 0x4e9a72, this.back, 0.75);
    }
    // Ladder at the end of the deck, reaching under the surface.
    const lx = dock.ladderX;
    const rail = 0xa9b6be;
    for (const rx of [lx, lx + 24]) {
      rect(rx - 2.5, dock.deckY - 4, 5, -dock.deckY + 4, rail, this.top);
      rect(rx - 2.5, 0, 5, 74, rail, this.back);
    }
    for (const ry of [dock.deckY + 22, dock.deckY + 50, 14, 44]) rect(lx, ry - 2, 24, 4, rail, ry < 0 ? this.top : this.back);
    const shore = addImage(scene, dock.shore.art, dock.shore.x, 2);
    this.back.push(shore);
    const deck = addImage(scene, 'dock/deck', dock.x0, dock.deckY).setOrigin(0, 0);
    setArtScale(deck, (dock.x1 - dock.x0) / 550, 1);
    this.top.push(deck);
    // A striped towel on the deck.
    const tw = dock.towel;
    rect(tw.x, dock.deckY - 7, tw.w, 8, 0xff8fb1, this.top);
    rect(tw.x, dock.deckY - 7, 20, 8, 0xffffff, this.top, 0.8);
    rect(tw.x + 48, dock.deckY - 7, 14, 8, 0xffffff, this.top, 0.8);
    // A lantern on a pole by the middle post (it lights up at night).
    const px = dock.posts[1] ?? (dock.x0 + dock.x1) / 2;
    this.top.push(addImage(scene, 'dock/lantern', px, dock.deckY + 2));
    this.lanternX = px + 12;
    this.lanternY = dock.deckY - 55;
  }

  update(view: View): void {
    const on = view.left < this.right;
    for (let i = 0; i < this.back.length; i++) (this.back[i] as Phaser.GameObjects.Image).setVisible(on);
    const top = on && view.top < 0;
    for (let i = 0; i < this.top.length; i++) (this.top[i] as Phaser.GameObjects.Image).setVisible(top);
  }
}
