/**
 * Shows the wordless first-run hints (DESIGN §15 stage 6): a hand holding a finger ahead of the
 * lead ("touch and hold to swim"), then a hand tapping a nearby creature. Each is shown once
 * (remembered in the save). The decisions are the pure `src/core/hints.ts`. The same tapping hand
 * shows at the reef's cave mouth until someone has gone in.
 */
import { createHints, stepHints, type HintInput, type HintStage } from '../core/hints.ts';
import { clamp } from '../core/math.ts';
import { HINTS } from '../config/tuning.ts';
import type { SeaScene } from '../scenes/sea/SeaScene.ts';

export class FirstRunHints {
  private readonly state = createHints();
  private readonly input: HintInput = { swimming: false, steering: false, creature: false, tapped: false, swimSeen: false, tapSeen: false };
  private readonly pt = { x: 0, y: 0 };
  private shown: HintStage | 'cave' = 'off';

  constructor(private readonly sea: SeaScene) {}

  /** The player tapped a creature (the tap hint has done its job). */
  onCreatureTapped(): void {
    this.input.tapped = true;
  }

  get stage(): HintStage {
    return this.state.stage;
  }

  update(dt: number): void {
    const sea = this.sea;
    const ctx = sea.ctx;
    const seen = ctx.save.seen;
    const i = this.input;
    const lead = sea.lead;
    const view = sea.view;
    i.swimming = sea.phaseName === 'swim' && !sea.creatures.ride.active && !ctx.state.paused;
    i.steering = sea.swimInput.steering;
    i.swimSeen = seen.swimHint;
    i.tapSeen = seen.tapHint;
    i.creature = false;
    const st = this.state.stage;
    if (i.swimming && (st === 'waitTap' || st === 'tap') && sea.creatures.nearest(lead.x, lead.y, HINTS.tapReach, this.pt)) {
      const p = this.pt;
      i.creature = p.x > view.left + 80 && p.x < view.left + view.width - 80 && p.y > view.top + 140 && p.y < view.top + view.height - 60;
    }
    const ev = stepHints(this.state, i, HINTS, dt);
    i.tapped = false;
    if (ev === 'swimDone') seen.swimHint = true;
    if (ev === 'tapDone') seen.tapHint = true;
    if (ev) ctx.persist();

    let now: HintStage | 'cave' = i.swimming ? this.state.stage : 'off';
    const mouth = now === 'swim' || now === 'tap' || !i.swimming || seen.caveHint ? null : sea.caves.mouthNear();
    if (sea.caves.trips > 0 && !seen.caveHint) {
      seen.caveHint = true;
      ctx.persist();
    }
    if (mouth && mouth.x > view.left + 60 && mouth.x < view.left + view.width - 60 && mouth.y > view.top && mouth.y < view.top + view.height - 30) now = 'cave';
    const k = view.zoom / ctx.screen.model.pxPerCss;
    const m = ctx.screen.model;
    if (now === 'swim') {
      // A finger held a little ahead of the lead, where she would swim to.
      const x = clamp((lead.x + lead.facing * HINTS.swimAhead - view.left) * k, m.cssWidth * 0.25, m.cssWidth * 0.85);
      const y = clamp((lead.y - 20 - view.top) * k, m.cssHeight * 0.3, m.cssHeight * 0.8);
      ctx.overlay.showSwimHint(x, y);
    } else if (now === 'tap') {
      ctx.overlay.showTapHint((this.pt.x - view.left) * k, (this.pt.y - view.top) * k);
    } else if (now === 'cave' && mouth) {
      ctx.overlay.showTapHint((mouth.x - view.left) * k, (mouth.y - view.top) * k);
    } else if (this.shown === 'swim' || this.shown === 'tap' || this.shown === 'cave') {
      ctx.overlay.hideHints();
    }
    this.shown = now;
  }
}
