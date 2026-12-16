/**
 * The dock (start screen): the sisters stand at the end of the dock, the big one waves; after a
 * while of idling they sit down on the edge. Coming back from the sea they sit there dripping.
 */
import { DOCK, FRAMING } from '../../config/tuning.ts';
import type { SeaScene } from './SeaScene.ts';

export class DockPhase {
  private idle = 0;
  private readonly centre = { x: 0, y: 0 };

  constructor(private readonly sea: SeaScene) {}

  enter(wet: boolean): void {
    const { world } = this.sea;
    const d = world.dock;
    this.idle = 0;
    for (const s of this.sea.both) {
      const x = d.stand[s.id];
      if (wet) s.sitAt(x, d.deckY, true);
      else s.standAt(x, d.deckY);
    }
    this.sea.cam.framing = 1;
    this.frame();
  }

  private frame(): void {
    const cam = this.sea.cam;
    cam.framing = FRAMING.dockZoom;
    cam.dockCentre(this.centre);
    cam.setCentre(this.centre.x, this.centre.y);
  }

  update(dt: number): void {
    this.idle += dt;
    for (const s of this.sea.both) {
      if (s.mode === 'stand' && this.idle > DOCK.sitAfter + (s.id === 'little' ? 0.6 : 0)) s.sitAt(s.x, s.y, false);
      s.updateDock(dt);
    }
    // Re-frame every frame so a resize or rotation keeps the composition.
    this.frame();
  }

  exit(): void {}
}
