/**
 * The catch (DESIGN §4): the shark's mouth reached a sister. No bite is shown: she vanishes into
 * a burst of bubbles at its mouth (a quick gulp), the bubbles fill the screen and it cuts to the
 * dock, where the sisters sit dripping and laughing, ready to jump again.
 */
import { clamp01 } from '../../core/math.ts';
import { sharkMouth } from '../../core/shark.ts';
import { SHARK, SHARK_FX } from '../../config/tuning.ts';
import type { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { SeaScene } from './SeaScene.ts';

export class CatchPhase {
  private t = 0;
  private wiped = false;
  private done = false;
  private victim: Swimmer | null = null;
  private readonly mouth = { x: 0, y: 0 };

  constructor(private readonly sea: SeaScene) {}

  /** `victim`: 0 the lead, 1 the follower (as the shark sees them). */
  enter(victim: number): void {
    this.t = 0;
    this.wiped = false;
    this.done = false;
    const sea = this.sea;
    this.victim = victim === 1 ? sea.follower : sea.lead;
    sea.swimInput.reset();
    sea.worldView.marker.update(false, 0, 0, 0, 0, 1, 0);
    for (const s of sea.both) s.setMood(2);
    sharkMouth(sea.shark.state, SHARK, this.mouth);
    sea.effects.bubbleBurst(this.mouth.x, this.mouth.y, 16);
  }

  update(dt: number): void {
    const sea = this.sea;
    this.t += dt;
    // Everyone freezes in surprise while the bubbles rise.
    sea.shark.update(dt, sea.view, sea.lead, sea.follower, sea.creatures, false);
    sharkMouth(sea.shark.state, SHARK, this.mouth);
    const gulp = clamp01(this.t / SHARK_FX.gulpTime);
    for (const s of sea.both) {
      s.vx *= Math.exp(-6 * dt);
      s.vy *= Math.exp(-6 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.setMood(2);
      if (s === this.victim) {
        // Pulled into the bubbles at the mouth, shrinking away.
        s.x += (this.mouth.x - s.x) * Math.min(1, dt * 14);
        s.y += (this.mouth.y - s.y) * Math.min(1, dt * 14);
      }
      if (s.mode === 'swim') s.updateSwim(dt, 0);
      if (s === this.victim) s.setGulp(gulp);
    }
    sea.cam.follow(sea.lead.x, sea.lead.y, 0, 0, dt);
    if (!this.wiped && this.t >= SHARK_FX.wipeAt) {
      this.wiped = true;
      sea.effects.bubbleBurst(this.mouth.x, this.mouth.y, 20);
      const cover = (SHARK_FX.cutAt - SHARK_FX.wipeAt) * 1000;
      sea.ctx.overlay.wipe(() => this.cut(), cover, SHARK_FX.wipeTime * 1000);
    }
  }

  /** Runs when the bubbles cover the screen. */
  cut(): void {
    if (this.done || this.sea.phaseName !== 'caught') return;
    this.done = true;
    for (const s of this.sea.both) s.setGulp(0);
    this.victim = null;
    this.sea.goToDock(true);
  }
}
