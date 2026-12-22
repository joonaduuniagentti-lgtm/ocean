/**
 * Playing as the fox: near a burrow its stone rolls away and the fox goes to sniff at the mouth. A
 * tap on the mouth and the player steers the fox, alone, through the small tunnel to its far end,
 * picking up pearls on the way, to fetch what waits there. Then it is back with the sisters.
 */
import { BurrowRun } from '../../core/burrow.ts';
import { PENTATONIC } from '../../core/chime.ts';
import { glide, integrate, steerToward } from '../../core/steering.ts';
import type { CaveBurrowDef } from '../../core/world/types.ts';
import { CAVE_GATE, FOX_RUN } from '../../config/tuning.ts';
import { BurrowLayer, MOUTH_UP } from '../../render/BurrowLayer.ts';
import type { SeaScene } from './SeaScene.ts';

export class FoxRun {
  /** The burrow the fox is in, or -1. */
  active = -1;
  layer: BurrowLayer | null = null;
  readonly runs: BurrowRun[];
  /** Which finds have been given to the sisters. */
  readonly given: boolean[];
  private readonly feet: { x: number; y: number }[] = [];
  private near = -1;
  private fading = false;
  private readonly target = { x: 0, y: 0 };
  private readonly spotAt = { x: 0, y: 0 };
  private readonly helmet = { x: 0, y: 0, vx: 0, vy: 0 };
  private readonly noTap = (): void => undefined;

  constructor(private readonly sea: SeaScene, private readonly defs: readonly CaveBurrowDef[], private readonly golden: (x: number, y: number) => void) {
    this.runs = defs.map((d) => new BurrowRun(d.points, d.pockets ?? [], FOX_RUN.pearlEvery));
    this.given = defs.map(() => false);
  }

  /** Makes the pictures (once the caves' shape is known). */
  build(floorAt: (x: number, y: number) => number, rockAt: (x: number, y: number) => number): BurrowLayer {
    for (const d of this.defs) this.feet.push({ x: d.hole.x, y: floorAt(d.hole.x, d.hole.y) });
    this.layer = new BurrowLayer(this.sea, this.defs, this.runs, this.feet, rockAt);
    return this.layer;
  }

  /** Where the golden seed would lie: at the mouth of the burrow it comes from. */
  static goldenHome(defs: readonly CaveBurrowDef[]): { x: number; y: number } {
    const d = defs.find((q) => !q.gift.wear);
    return { x: (d?.hole.x ?? 0) - 190, y: (d?.hole.y ?? 0) + 20 };
  }

  /** The fox would rather be here than at the big sister's side: sniffing at a burrow's mouth. */
  get spot(): { x: number; y: number } | null {
    return this.near >= 0 && this.active < 0 ? this.spotAt : null;
  }

  /** A tap at a world point: sends the fox in if it was on an open mouth. */
  tap(x: number, y: number): boolean {
    if (this.active >= 0 || this.fading || this.near < 0) return false;
    const f = this.feet[this.near] as { x: number; y: number };
    if (Math.hypot(x - f.x, y - (f.y - MOUTH_UP - 20)) > FOX_RUN.tapRadius) return false;
    this.start(this.near);
    return true;
  }

  private start(i: number): void {
    const sea = this.sea;
    this.fade(() => {
      if (sea.phaseName !== 'swim' || !sea.caves.inside) return;
      const run = this.runs[i] as BurrowRun;
      run.start();
      this.active = i;
      sea.fox.placeInWater(run.startX, run.startY, 1);
      sea.swimInput.reset();
      sea.cam.framing = FOX_RUN.zoom;
      sea.cam.snap(run.startX, run.startY);
      sea.signBubbles.hide();
      sea.ctx.overlay.setSignals(false);
      sea.ctx.overlay.setSwap(false);
      sea.worldView.marker.update(false, 0, 0, 0, 0, 1, 0);
    });
  }

  private fade(covered: () => void): void {
    this.fading = true;
    this.sea.ctx.audio.cue('gate');
    this.sea.ctx.overlay.fade(
      () => {
        this.fading = false;
        covered();
      },
      CAVE_GATE.coverMs, CAVE_GATE.holdMs, CAVE_GATE.revealMs,
    );
  }

  /** One frame of steering the fox (instead of the sisters' swimming). */
  update(dt: number): void {
    const sea = this.sea;
    const input = sea.swimInput;
    const fox = sea.fox;
    const run = this.runs[this.active] as BurrowRun;
    input.update();
    input.drainTaps(this.noTap);
    if (input.steering) {
      sea.screenToWorld(input.screenX, input.screenY, this.target);
      steerToward(fox, this.target.x, this.target.y, FOX_RUN.steer, dt);
    } else glide(fox, FOX_RUN.steer, dt);
    integrate(fox, dt);
    sea.caves.shape.collideRound(fox, FOX_RUN.body);
    // The diving helmet reaches out in front of it and stays clear of the rock too.
    const h = this.helmet;
    const hx = fox.x + fox.facing * FOX_RUN.helmetX;
    const hy = fox.y + FOX_RUN.helmetY;
    h.x = hx;
    h.y = hy;
    h.vx = fox.vx;
    h.vy = fox.vy;
    sea.caves.shape.collideRound(h, FOX_RUN.helmet);
    fox.x += h.x - hx;
    fox.y += h.y - hy;
    fox.vx = h.vx;
    fox.vy = h.vy;
    fox.updateSteered(dt);
    const ev = run.update(dt, fox.x, fox.y, FOX_RUN.reach, (x, y, n) => {
      sea.ctx.audio.chime(PENTATONIC[n % PENTATONIC.length] as number);
      sea.effects.sparkle(x, y, 4);
    });
    if (ev === 'found') {
      sea.ctx.audio.cue(this.given[this.active] ? 'found' : 'treasure');
      sea.effects.sparkle(run.endX, run.endY, 16);
      sea.effects.ring(run.endX, run.endY, 0xffe08a);
      if (this.given[this.active]) sea.effects.gems(run.endX, run.endY, 8);
    } else if (ev === 'home' && !this.fading) this.home();
    sea.cam.follow(fox.x, fox.y, fox.vx, fox.vy, dt);
    sea.worldView.marker.update(input.steering, this.target.x, this.target.y, fox.x + fox.facing * 50, fox.y, dt, sea.clock);
  }

  /** Back to the sisters, with what it found. */
  private home(): void {
    const i = this.active;
    const sea = this.sea;
    this.fade(() => {
      if (this.active !== i || sea.phaseName !== 'swim') return;
      const got = (this.runs[i] as BurrowRun).got && !this.given[i];
      this.stop();
      const f = this.feet[i] as { x: number; y: number };
      sea.fox.placeInWater(f.x, f.y - MOUTH_UP - 30, sea.lead.x < f.x ? -1 : 1);
      sea.cam.snap(sea.lead.x, sea.lead.y);
      sea.swim.enter();
      if (!got) return;
      this.given[i] = true;
      const gift = (this.defs[i] as CaveBurrowDef).gift;
      if (gift.wear) sea.fox.wear(gift.wear.art, gift.wear.x, gift.wear.y, gift.wear.scale);
      else this.golden(sea.fox.x, sea.fox.y);
      sea.effects.hearts(sea.fox.x, sea.fox.y - 40, 5);
      sea.effects.sparkle(sea.fox.x, sea.fox.y - 20, 14);
      sea.ctx.audio.cue('friend');
      for (const s of sea.both) s.setEmote('delighted');
    });
  }

  private stop(): void {
    this.active = -1;
    this.sea.cam.framing = 1;
    this.sea.ctx.overlay.setSignals(true);
    this.sea.ctx.overlay.setSwap(true);
  }

  /** The sisters were put somewhere else (the dock, the developer menu): the run is over. */
  reset(): void {
    if (this.active >= 0) this.stop();
    this.near = -1;
  }

  /** Every frame in the caves: which burrow is near, the stones, the pearls and the lights. */
  draw(): void {
    const sea = this.sea;
    if (!this.layer) return;
    if (this.active < 0) {
      this.near = -1;
      for (let i = 0; i < this.feet.length; i++) {
        const f = this.feet[i] as { x: number; y: number };
        if (sea.phaseName !== 'swim' || Math.hypot(sea.lead.x - f.x, sea.lead.y - (f.y - 120)) > FOX_RUN.near) continue;
        this.near = i;
        this.spotAt.x = f.x + (sea.lead.x < f.x ? -96 : 96);
        this.spotAt.y = f.y - MOUTH_UP - 6;
      }
    }
    this.layer.update(sea.view, this.near, this.active, this.given, sea.fox.x, sea.fox.y);
    this.layer.addLights(sea.view, sea.lightList, this.active, this.given, sea.fox.x, sea.fox.y);
  }
}
