/**
 * The one continuous sea (DESIGN §4, §7). The dock, the jump and free swimming are phases of
 * this scene, because the dock is a place in the same world and the jump is one camera move
 * from it into the water: no loading, no second copy of the world.
 */
import Phaser from 'phaser';
import { GameEvents, getContext, type GameContext, type PhaseName } from '../../app/context.ts';
import type { Atmosphere } from '../../core/atmosphere.ts';
import { hex, mixRgb } from '../../core/color.ts';
import { clamp } from '../../core/math.ts';
import { Heightfield, collideWithGround, type CollisionResult } from '../../core/seabed.ts';
import { buildAtmosphere } from '../../core/world/buildAtmosphere.ts';
import { UNITS_PER_METRE } from '../../core/world/expand.ts';
import { SEABED_CONTACT, SURFACE } from '../../config/tuning.ts';
import { CHARACTERS, FIRST_LEAD, type CharacterId } from '../../data/characters.ts';
import { SPECIES } from '../../data/species/index.ts';
import { WORLD } from '../../data/world.ts';
import { BODY_CIRCLES, Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { PusherList } from '../../render/DecorLayer.ts';
import type { Effects } from '../../render/Effects.ts';
import { createView, type View } from '../../render/View.ts';
import { CameraRig } from '../../systems/CameraRig.ts';
import { DrawCallCounter, type DebugStats } from '../../systems/DebugOverlay.ts';
import { onVisibilityChange } from '../../systems/lifecycle.ts';
import { Spawner } from '../../systems/Spawner.ts';
import { SwimInput } from '../../systems/SwimInput.ts';
import { DockPhase } from './DockPhase.ts';
import { JumpPhase } from './JumpPhase.ts';
import { SwimPhase } from './SwimPhase.ts';
import { WorldView } from './WorldView.ts';

export class SeaScene extends Phaser.Scene {
  ctx!: GameContext;
  readonly world = WORLD;
  /** Seabed with rock bumps: collision, and what corals and props rest on. */
  ground!: Heightfield;
  /** The sand alone (no rocks): the seabed mesh, rocks and kelp roots. */
  sand!: Heightfield;
  atm!: Atmosphere;
  readonly view: View = createView();
  cam!: CameraRig;
  swimInput!: SwimInput;
  worldView!: WorldView;
  spawner!: Spawner;
  effects!: Effects;
  sisters!: Record<CharacterId, Swimmer>;
  /** Both sisters, big first. */
  both: Swimmer[] = [];
  lead!: Swimmer;
  follower!: Swimmer;
  /** Seconds of game time. */
  clock = 0;
  timeScale = 1;
  dock!: DockPhase;
  jump!: JumpPhase;
  swim!: SwimPhase;
  phaseName: PhaseName = 'dock';
  private readonly pushers: PusherList = { count: 2, xs: new Float64Array(2), ys: new Float64Array(2) };
  private readonly hit: CollisionResult = { hit: false, x: 0, y: 0, impact: 0 };
  private readonly tmp = { x: 0, y: 0 };
  private readonly worldPoint = new Phaser.Math.Vector2();
  private lastPuff: Record<CharacterId, number> = { big: -10, little: -10 };
  private drawCalls: DrawCallCounter | null = null;
  private readonly stats: DebugStats = {
    fps: 0, updateMs: 0, awake: 0, particles: 0, tier: '', phase: '', leadX: 0, leadY: 0, followerCssX: 0, followerCssY: 0,
  };
  private frozen = false;

  constructor() {
    super('Sea');
  }

  create(): void {
    const ctx = getContext(this);
    this.ctx = ctx;
    const bumps = this.world.rocks
      .filter((r) => r.collide)
      .map((r) => ({ x: r.x, baseY: 0, w: r.w * 0.9, h: r.h * 0.95, sink: r.sink ?? 0 }));
    // Rocks rest on the sand; build it first to find their bases.
    this.sand = new Heightfield(this.world.seabed, this.world.width, 8);
    const sand = this.sand;
    this.ground = new Heightfield(
      this.world.seabed,
      this.world.width,
      8,
      bumps.map((b) => ({ x: b.x, baseY: sand.groundY(b.x) + b.sink, w: b.w, h: b.h })),
    );
    this.atm = buildAtmosphere(this.world);
    this.cam = new CameraRig(this.cameras.main, ctx.screen, this.world);
    this.cameras.main.setBackgroundColor('#58CFE2');
    this.worldView = new WorldView(this, this.world, this.ground, this.sand, this.atm);
    this.effects = this.worldView.effects;
    this.spawner = new Spawner(this, SPECIES, this.world, this.ground, this.atm);
    this.worldView.creatureSlot.add(this.spawner.layer);
    const events = {
      bubble: (x: number, y: number, size: number) => this.effects.bubble(x, y, size),
      drip: (x: number, y: number) => this.effects.drip(x, y),
    };
    this.sisters = {
      big: new Swimmer(this, 'big', CHARACTERS.big, events),
      little: new Swimmer(this, 'little', CHARACTERS.little, events),
    };
    this.both = [this.sisters.big, this.sisters.little];
    for (const s of this.both) this.worldView.swimmerLayer.add([s.side.root, s.front.root]);
    this.lead = this.sisters[FIRST_LEAD];
    this.follower = this.sisters[FIRST_LEAD === 'big' ? 'little' : 'big'];
    this.setLead(this.lead.id);
    this.swimInput = new SwimInput(this);
    this.swimInput.setPxPerCss(ctx.screen.model.pxPerCss);
    ctx.screen.onChange((m) => {
      this.swimInput.setPxPerCss(m.pxPerCss);
      this.refreshPause();
    });
    ctx.quality.onChange((tier) => {
      ctx.screen.setResolutionScale(tier.resolutionScale);
      this.effects.particleScale = tier.particles;
      this.effects.setMoteCount(70 * tier.particles);
      this.worldView.rays.setCount(tier.rays);
    });
    this.dock = new DockPhase(this);
    this.jump = new JumpPhase(this);
    this.swim = new SwimPhase(this);

    const ev = ctx.events;
    ev.on(GameEvents.JUMP, () => this.phaseName === 'dock' && this.setPhase('jump'));
    ev.on(GameEvents.SWAP, () => this.phaseName === 'swim' && !ctx.state.menuOpen && this.swim.swap());
    ev.on(GameEvents.PAUSE, () => this.openMenu(true));
    ev.on(GameEvents.RESUME, () => this.openMenu(false));
    ev.on(GameEvents.TO_DOCK, () => {
      ctx.state.menuOpen = false;
      this.goToDock(true);
      this.refreshPause();
    });
    onVisibilityChange((hidden) => {
      if (hidden && (this.phaseName === 'swim' || this.phaseName === 'jump')) this.openMenu(true);
    });

    if (ctx.params.debug) {
      const r = this.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
      if (r.gl) {
        this.drawCalls = new DrawCallCounter(r.gl);
        this.game.events.on(Phaser.Core.Events.PRE_STEP, () => this.drawCalls?.endFrame());
      }
    }

    const start = ctx.params.start;
    if (start) {
      const x = Number.isFinite(start.x) ? start.x : this.world.entry.x;
      const depth = Number.isFinite(start.depth) ? start.depth : this.world.entry.depth;
      this.placeAt(x, depth * UNITS_PER_METRE);
      this.startSwimming(true);
    } else {
      this.goToDock(false);
    }
    // The test API exists only in dev and test builds; production builds drop this import.
    if (import.meta.env.MODE !== 'production') void import('../../systems/testApi.ts').then((m) => m.installTestApi(this));
  }

  // ---------------------------------------------------------------- phases

  private setPhase(name: PhaseName): void {
    if (name === 'jump') {
      this.phaseName = 'jump';
      this.jump.enter();
    } else if (name === 'swim') {
      this.phaseName = 'swim';
      this.swim.enter();
    } else if (name === 'dock') {
      this.phaseName = 'dock';
    }
    this.ctx.state.phase = this.phaseName;
    this.ctx.events.emit(GameEvents.PHASE, this.phaseName);
  }

  goToDock(wet: boolean): void {
    this.swim.exit();
    this.swimInput.reset();
    this.dock.enter(wet);
    this.setPhase('dock');
  }

  startSwimming(snapCamera: boolean): void {
    this.cam.framing = 1;
    if (snapCamera) this.cam.snap(this.lead.x, this.lead.y);
    this.setPhase('swim');
  }

  /** Both sisters into the water at a point (start hook, skipped jump). */
  placeAt(x: number, y: number): void {
    const ly = Math.max(y, SURFACE.minY + 10);
    this.lead.placeInWater(x, ly, 1);
    this.follower.placeInWater(x - 230, ly + 50, 1);
    this.keepInWater(this.lead, 0);
    this.keepInWater(this.follower, 0);
  }

  placeAtEntry(): void {
    this.placeAt(this.world.entry.x, this.world.entry.depth * UNITS_PER_METRE);
  }

  setLead(id: CharacterId): void {
    this.lead = this.sisters[id];
    this.follower = this.sisters[id === 'big' ? 'little' : 'big'];
    // The leader is drawn in front.
    this.worldView.swimmerLayer.bringToTop(this.lead.side.root);
    this.worldView.swimmerLayer.bringToTop(this.lead.front.root);
    this.ctx.state.lead = id;
    this.ctx.events.emit(GameEvents.LEAD, id);
  }

  // ---------------------------------------------------------------- pause

  private openMenu(open: boolean): void {
    if (open && this.phaseName !== 'swim' && this.phaseName !== 'jump') return;
    this.ctx.state.menuOpen = open;
    this.refreshPause();
  }

  /** Paused while the menu is open or the phone is held upright. */
  refreshPause(): void {
    const s = this.ctx.state;
    const want = s.menuOpen || this.ctx.screen.model.portrait || this.frozen;
    if (want && !this.scene.isPaused()) {
      this.scene.pause();
      this.swimInput.reset();
    } else if (!want && this.scene.isPaused()) {
      this.swimInput.reset();
      this.scene.resume();
    }
    s.paused = want;
    this.ctx.events.emit(GameEvents.PAUSED, want);
  }

  /** Freezes the simulation (tests and screenshots). */
  setFrozen(f: boolean): void {
    this.frozen = f;
    this.refreshPause();
  }

  // ---------------------------------------------------------------- physics helpers

  screenToWorld(sx: number, sy: number, out: { x: number; y: number }): void {
    this.cameras.main.getWorldPoint(sx, sy, this.worldPoint);
    out.x = this.worldPoint.x;
    out.y = this.worldPoint.y;
  }

  /** Keeps a swimmer in the water: world sides, the surface (head out) and the seabed and rocks. */
  keepInWater(s: Swimmer, _dt: number): void {
    const b = this.world.swimBounds;
    if (s.x < b.left) {
      s.x = b.left;
      if (s.vx < 0) s.vx = 0;
    } else if (s.x > b.right) {
      s.x = b.right;
      if (s.vx > 0) s.vx = 0;
    }
    if (s.y < SURFACE.minY) {
      s.y = SURFACE.minY;
      if (s.vy < 0) s.vy = 0;
    }
    // Only the head may come out of the water.
    s.headWorld(this.tmp);
    if (this.tmp.y < -26 * s.scale) s.y += -26 * s.scale - this.tmp.y;
    collideWithGround(s, BODY_CIRCLES, s.scale, this.ground, this.hit);
    if (this.hit.hit && this.hit.impact > SEABED_CONTACT.puffSpeed && this.clock - this.lastPuff[s.id] > SEABED_CONTACT.puffInterval) {
      this.lastPuff[s.id] = this.clock;
      this.effects.sandPuff(this.hit.x, this.hit.y, this.groundColor(this.hit.x));
    }
    s.y = Math.min(s.y, this.world.bottom - 40);
  }

  private groundColor(x: number): number {
    const g = this.world.ground;
    let c = g[0];
    for (const s of g) if (s.x <= x) c = s;
    return c ? mixRgb(hex(c.body), 0xffffff, 0.25) : 0xffffff;
  }

  // ---------------------------------------------------------------- frame

  override update(_time: number, delta: number): void {
    const started = performance.now();
    const dt = clamp(delta, 0, 66) / 1000 * this.timeScale;
    this.clock += dt;
    this.view.time = this.clock;
    this.view.dt = dt;
    this.ctx.quality.frame(this.game.loop.delta);

    if (this.phaseName === 'dock') this.dock.update(dt);
    else if (this.phaseName === 'jump') this.jump.update(dt);
    else if (this.phaseName === 'swim') this.swim.update(dt);

    this.cam.apply(this.view);
    const lead = this.lead;
    const fol = this.follower;
    this.pushers.xs[0] = lead.x;
    this.pushers.ys[0] = lead.y;
    this.pushers.xs[1] = fol.x;
    this.pushers.ys[1] = fol.y;
    this.pushers.count = this.phaseName === 'dock' ? 0 : 2;
    this.worldView.update(this.view, this.pushers);
    this.spawner.setSwimmer(0, lead.x, lead.y, lead.vx, lead.vy);
    this.spawner.setSwimmer(1, fol.x, fol.y, fol.vx, fol.vy);
    this.spawner.update(this.view, dt);
    lead.setDepthTint(this.atm.tint(lead.x, Math.max(0, lead.y)));
    fol.setDepthTint(this.atm.tint(fol.x, Math.max(0, fol.y)));

    const debug = this.ctx.debug;
    if (debug) {
      debug.sampleUpdate(performance.now() - started);
      const k = this.view.zoom / this.ctx.screen.model.pxPerCss;
      const st = this.stats;
      st.fps = this.game.loop.actualFps;
      st.awake = this.spawner.awake + 2;
      st.particles = this.effects.aliveCount();
      st.tier = this.ctx.quality.tier.name;
      st.phase = this.phaseName;
      st.leadX = lead.x;
      st.leadY = lead.y;
      st.followerCssX = (fol.x - this.view.left) * k;
      st.followerCssY = (fol.y - this.view.top) * k;
      debug.render(performance.now(), st, this.drawCalls?.lastFrame ?? -1);
    }
  }
}
