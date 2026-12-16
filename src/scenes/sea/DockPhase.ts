/**
 * The dock (start screen): the sisters stand at the end of the dock, the big one waves; after a
 * while of idling they sit down on the edge. Coming back from the sea they sit there dripping
 * and laughing. When the fish book has just been completed they cheer instead, with confetti.
 */
import { CELEBRATION, DOCK, FOX, FRAMING } from '../../config/tuning.ts';
import type { SeaScene } from './SeaScene.ts';

export class DockPhase {
  private idle = 0;
  private readonly centre = { x: 0, y: 0 };
  private party = 0;
  private nextBurst = 0;

  constructor(private readonly sea: SeaScene) {}

  enter(wet: boolean): void {
    const { world } = this.sea;
    const d = world.dock;
    this.idle = 0;
    const celebrate = this.sea.book.celebrationDue();
    for (const s of this.sea.both) {
      const x = d.stand[s.id];
      if (wet && !celebrate) s.sitAt(x, d.deckY, true);
      else s.standAt(x, d.deckY, wet);
    }
    this.sea.fox.sitAt(d.stand.big + FOX.dockOffset, d.deckY);
    this.party = 0;
    if (celebrate) this.celebrate();
    this.sea.cam.framing = 1;
    this.frame();
  }

  /** The book is complete: cheering sisters, confetti and a golden book. */
  celebrate(): void {
    this.party = CELEBRATION.time;
    this.nextBurst = 0;
    for (const s of this.sea.both) {
      if (s.mode === 'sit') s.standAt(s.x, this.sea.world.dock.deckY, true);
      s.cheer = CELEBRATION.time;
    }
    this.sea.ctx.overlay.setCelebration(true);
    this.sea.ctx.audio.cue('bookComplete');
    this.sea.book.markCelebrated();
  }

  private frame(): void {
    const cam = this.sea.cam;
    cam.framing = FRAMING.dockZoom;
    cam.dockCentre(this.centre);
    cam.setCentre(this.centre.x, this.centre.y);
  }

  update(dt: number): void {
    this.idle += dt;
    if (this.party > 0) {
      this.party -= dt;
      this.idle = 0;
      if (this.party <= 0) this.sea.ctx.overlay.setCelebration(false);
      this.nextBurst -= dt;
      if (this.nextBurst <= 0) {
        this.nextBurst = CELEBRATION.burstInterval;
        const d = this.sea.world.dock;
        for (const s of this.sea.both) this.sea.effects.confetti(s.x, d.deckY - 180 * s.scale, CELEBRATION.confetti);
      }
    }
    for (const s of this.sea.both) {
      if (s.mode === 'stand' && this.idle > DOCK.sitAfter + (s.id === 'little' ? 0.6 : 0)) s.sitAt(s.x, s.y, false);
      s.updateDock(dt);
    }
    this.sea.fox.updateDock(dt);
    // Re-frame every frame so a resize or rotation keeps the composition.
    this.frame();
  }

  exit(): void {
    if (this.party > 0) this.sea.ctx.overlay.setCelebration(false);
    this.party = 0;
    for (const s of this.sea.both) s.cheer = 0;
  }
}
