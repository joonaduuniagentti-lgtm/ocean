/**
 * The jump (DESIGN §4): each sister turns, runs to the end of the dock and jumps in as a
 * cannonball: knees hugged, a big splash and a cloud of bubbles; the camera follows under the
 * surface. About three seconds, skippable with a tap.
 */
import { clamp01, lerp, smoothstep } from '../../core/math.ts';
import { FOX, FRAMING, JUMP, LEAD, SURFACE } from '../../config/tuning.ts';
import { glide, integrate } from '../../core/steering.ts';
import type { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { SeaScene } from './SeaScene.ts';

type Stage = 'wait' | 'turn' | 'run' | 'air' | 'water';

interface Runner {
  s: Swimmer;
  delay: number;
  stage: Stage;
  t: number;
  x0: number;
  y0: number;
}

/** Height of the side rig's centre above the feet when standing upright (scale 1). */
const UPRIGHT_CENTRE = 118;

/** The fox's run-up and jump, behind the big sister. */
interface FoxRun {
  stage: 'wait' | 'run' | 'air' | 'water';
  t: number;
  x0: number;
  y0: number;
}

export class JumpPhase {
  private t = 0;
  private runners: Runner[] = [];
  private readonly foxRun: FoxRun = { stage: 'wait', t: 0, x0: 0, y0: 0 };
  private readonly dockCentre = { x: 0, y: 0 };
  private skipRequested = false;
  private readonly onTap = (): void => this.requestSkip();

  constructor(private readonly sea: SeaScene) {}

  enter(): void {
    this.sea.dock.exit();
    const { lead, follower, world } = this.sea;
    this.t = 0;
    this.skipRequested = false;
    this.runners = [lead, follower].map((s, i) => {
      if (s.mode === 'sit') s.standAt(s.x, world.dock.deckY);
      return { s, delay: i * JUMP.secondDelay, stage: 'wait' as Stage, t: 0, x0: s.x, y0: world.dock.deckY };
    });
    this.sea.cam.dockCentre(this.dockCentre);
    this.sea.swimInput.reset();
    this.sea.ctx.audio.cue('jump');
    const fr = this.foxRun;
    fr.stage = 'wait';
    fr.t = 0;
  }

  /** The fox waits for the big sister to start running, then runs and jumps in after her. */
  private updateFox(dt: number): void {
    const { fox, world, effects, sisters } = this.sea;
    const fr = this.foxRun;
    const d = world.dock;
    const big = this.runners.find((r) => r.s === sisters.big);
    fr.t += dt;
    switch (fr.stage) {
      case 'wait':
        fox.updateDock(dt);
        if (big && (big.stage === 'run' || big.stage === 'air' || big.stage === 'water') && big.t >= FOX.runDelay) {
          fr.stage = 'run';
          fr.t = 0;
        }
        break;
      case 'run': {
        const speed01 = clamp01(fr.t / 0.3);
        fox.x += JUMP.runSpeed * 1.05 * speed01 * dt;
        fox.y = lerp(fox.y, d.deckY - FOX.sitHeight * FOX.scale * 0.8, Math.min(1, dt * 10));
        fox.updateRun(dt, speed01);
        if (fox.x >= d.jumpX - 6) {
          fr.stage = 'air';
          fr.t = 0;
          fr.x0 = fox.x;
          fr.y0 = fox.y;
        }
        break;
      }
      case 'air': {
        const u = clamp01(fr.t / (JUMP.airTime * 0.9));
        fox.x = lerp(fr.x0, fr.x0 + JUMP.jumpDistance * 0.75, u);
        fox.y = lerp(fr.y0, 30, u * u) - JUMP.jumpHeight * 0.85 * 4 * u * (1 - u);
        fox.updateAir(dt, u);
        if (u >= 1) {
          fox.enterWater(60, 300);
          effects.splash(fox.x, Math.round(JUMP.splashDrops * 0.5));
          effects.bubbleBurst(fox.x, fox.y + 40, 10);
          fr.stage = 'water';
        }
        break;
      }
      case 'water':
        fox.updateSwim(dt, sisters.big, SURFACE.minY + 4, (x) => this.sea.ground.groundY(x));
        break;
    }
  }

  /** A tap skips to the end of the sequence. */
  requestSkip(): void {
    this.skipRequested = true;
  }

  update(dt: number): void {
    this.t += dt;
    const input = this.sea.swimInput;
    input.update();
    input.drainTaps(this.onTap);
    const { world, effects } = this.sea;
    const d = world.dock;
    for (const r of this.runners) {
      const s = r.s;
      r.t += dt;
      switch (r.stage) {
        case 'wait':
          s.updateDock(dt);
          if (this.t >= r.delay) {
            s.startTurn(1);
            r.stage = 'turn';
          }
          break;
        case 'turn':
          s.y = d.deckY - UPRIGHT_CENTRE * s.scale;
          if (s.updateTurn(dt, JUMP.turnTime)) {
            r.stage = 'run';
            r.t = 0;
          }
          break;
        case 'run': {
          const speed01 = clamp01(r.t / 0.35);
          s.vx = JUMP.runSpeed * speed01;
          s.vy = 0;
          s.x += s.vx * dt;
          s.y = d.deckY - UPRIGHT_CENTRE * s.scale;
          s.updateRun(dt, speed01);
          if (s.x >= d.jumpX - 10 * s.scale) {
            r.stage = 'air';
            r.t = 0;
            r.x0 = s.x;
            r.y0 = s.y;
          }
          break;
        }
        case 'air': {
          const u = clamp01(r.t / JUMP.airTime);
          const x1 = r.x0 + JUMP.jumpDistance * (s.id === 'little' ? 0.85 : 1);
          const y1 = 40;
          const px = s.x;
          const py = s.y;
          s.x = lerp(r.x0, x1, u);
          s.y = lerp(r.y0, y1, u * u) - JUMP.jumpHeight * 4 * u * (1 - u);
          s.vx = (s.x - px) / Math.max(dt, 1e-3);
          s.vy = (s.y - py) / Math.max(dt, 1e-3);
          s.updateAir(dt, u);
          if (u >= 1) {
            const a = JUMP.entryAngle;
            s.enterWater(Math.cos(a) * JUMP.entrySpeed, Math.sin(a) * JUMP.entrySpeed);
            effects.splash(s.x, JUMP.splashDrops * s.scale);
            effects.bubbleBurst(s.x, s.y + 60 * s.scale, Math.round(18 * s.scale));
            this.sea.ctx.audio.cue('splash');
            r.stage = 'water';
            r.t = 0;
          }
          break;
        }
        case 'water':
          glide(s, LEAD, dt * 0.6);
          integrate(s, dt);
          this.sea.keepInWater(s, dt);
          s.updateSwim(dt, 0);
          break;
      }
    }
    this.updateFox(dt);
    // Camera: hold the dock framing, then follow the leader down under the surface.
    const lead = this.runners[0]?.s;
    if (lead) {
      const k = smoothstep(0.95, 2.5, this.t);
      const follow = Math.max(lead.y, SURFACE.minY + 80);
      this.sea.cam.blend(this.dockCentre.x, this.dockCentre.y, FRAMING.dockZoom, Math.max(lead.x, this.dockCentre.x), follow, 1, k);
    }
    const allIn = this.runners.every((r) => r.stage === 'water');
    if (this.skipRequested || (allIn && this.t >= JUMP.totalTime)) this.finish(!allIn || this.skipRequested);
  }

  private finish(skipped: boolean): void {
    if (skipped) this.sea.placeAtEntry();
    this.sea.startSwimming(skipped);
  }

  exit(): void {}
}
