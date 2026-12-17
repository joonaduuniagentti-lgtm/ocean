/**
 * The little speech bubble over a sister's head while she signs, showing the signal as a
 * picture (come, go away, shall we play?), so it reads even without words.
 */
import type Phaser from 'phaser';
import { clamp01 } from '../core/math.ts';
import { SIG_AWAY, SIG_COME, SIG_PLAY } from '../entities/signals.ts';
import type { Swimmer } from '../entities/swimmer/Swimmer.ts';
import { makeImage } from './art.ts';

const BUBBLE_SCALE = 0.5;
const ICON_SCALE = 0.5;
/** The bubble's tail this far above the middle of her head, in body units at scale 1. */
const ABOVE = 46;

interface Bubble {
  root: Phaser.GameObjects.Container;
  icons: Phaser.GameObjects.Image[];
}

export class SignBubbles {
  private readonly bubbles: Bubble[] = [];
  private readonly head = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, private readonly layer: Phaser.GameObjects.Layer) {
    for (let i = 0; i < 2; i++) {
      const root = scene.make.container({ x: 0, y: 0 }, false);
      root.add(makeImage(scene, 'npc/bubble', 0, 0, BUBBLE_SCALE));
      const icons = ['signs/come', 'signs/away', 'signs/play'].map((f) => makeImage(scene, f, -4, -98 * BUBBLE_SCALE, ICON_SCALE));
      root.add(icons);
      root.setVisible(false);
      layer.add(root);
      this.bubbles.push({ root, icons });
    }
  }

  /** Follows sister `i` (0 or 1) while she signs. */
  update(i: number, s: Swimmer): void {
    const b = this.bubbles[i] as Bubble;
    const pop = s.signPop;
    if (pop <= 0) {
      b.root.setVisible(false);
      return;
    }
    const kind = s.signing;
    (b.icons[0] as Phaser.GameObjects.Image).setVisible(kind === SIG_COME);
    (b.icons[1] as Phaser.GameObjects.Image).setVisible(kind === SIG_AWAY);
    (b.icons[2] as Phaser.GameObjects.Image).setVisible(kind === SIG_PLAY);
    const k = backOut(pop) * s.scale;
    s.headWorld(this.head);
    b.root.setVisible(true).setPosition(this.head.x, this.head.y - ABOVE * s.scale).setScale(k);
    this.layer.bringToTop(b.root);
  }

  hide(): void {
    for (const b of this.bubbles) b.root.setVisible(false);
  }
}

function backOut(t: number): number {
  const u = clamp01(t);
  const s = 1.7;
  return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2;
}
