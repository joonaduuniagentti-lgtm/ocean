/**
 * The catch (DESIGN §4): the shark lunges, no bite is shown — bubbles fill the screen at once
 * and it cuts to the dock, where the sisters sit dripping and laughing, ready to jump again.
 */
import { SHARK_FX } from '../../config/tuning.ts';
import type { SeaScene } from './SeaScene.ts';

export class CatchPhase {
  private t = 0;
  private wiped = false;
  private done = false;

  constructor(private readonly sea: SeaScene) {}

  enter(_victim: number): void {
    this.t = 0;
    this.wiped = false;
    this.done = false;
    this.sea.swimInput.reset();
    this.sea.worldView.marker.update(false, 0, 0, 0, 0, 1, 0);
    for (const s of this.sea.both) s.setMood(2);
  }

  update(dt: number): void {
    const sea = this.sea;
    this.t += dt;
    // Everyone freezes in surprise while the bubbles rise.
    sea.shark.update(dt, sea.view, sea.lead, sea.follower, sea.creatures, false);
    for (const s of sea.both) {
      s.vx *= Math.exp(-6 * dt);
      s.vy *= Math.exp(-6 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.setMood(2);
      if (s.mode === 'swim') s.updateSwim(dt, 0);
    }
    sea.cam.follow(sea.lead.x, sea.lead.y, 0, 0, dt);
    if (!this.wiped && this.t >= SHARK_FX.wipeAt) {
      this.wiped = true;
      sea.effects.bubbleBurst(sea.lead.x, sea.lead.y, 20);
      const cover = (SHARK_FX.cutAt - SHARK_FX.wipeAt) * 1000;
      sea.ctx.overlay.wipe(() => this.cut(), cover, SHARK_FX.wipeTime * 1000);
    }
  }

  /** Runs when the bubbles cover the screen. */
  cut(): void {
    if (this.done || this.sea.phaseName !== 'caught') return;
    this.done = true;
    this.sea.goToDock(true);
  }
}
