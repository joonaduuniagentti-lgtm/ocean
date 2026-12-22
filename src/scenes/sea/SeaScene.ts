/**
 * The one continuous sea (DESIGN §4, §7). The dock, the jump and free swimming are phases of
 * this scene, because the dock is a place in the same world and the jump is one camera move
 * from it into the water: no loading, no second copy of the world.
 */
import Phaser from 'phaser';
import { GameEvents, getContext, type GameContext, type PhaseName } from '../../app/context.ts';
import type { Atmosphere } from '../../core/atmosphere.ts';
import { hex, mixRgb } from '../../core/color.ts';
import { stepSeconds } from '../../core/frameTime.ts';
import { Heightfield, collideWithGround, type CollisionResult } from '../../core/seabed.ts';
import { rockBumps } from '../../core/world/expand.ts';
import { buildAtmosphere } from '../../core/world/buildAtmosphere.ts';
import { resetProgress } from '../../core/save.ts';
import { UNITS_PER_METRE } from '../../core/world/expand.ts';
import { CAVE_FX, FOX, FOX_RUN, FRAME, GIGGLE, LAMP, LEAD, LIGHT_FX, MERMAID, NIGHT, PLANKTON, SEABED_CONTACT, SHORE, SURFACE } from '../../config/tuning.ts';
import { clamp01, smoothstep } from '../../core/math.ts';
import { stepLamp } from '../../core/light.ts';
import { createMagic, resetMagic, stepMagic } from '../../core/magic.ts';
import { BeamList, LightList } from '../../render/LightPass.ts';
import { CHARACTERS, FIRST_LEAD, type CharacterId } from '../../data/characters.ts';
import { SPECIES } from '../../data/species/index.ts';
import { WORLD } from '../../data/world.ts';
import { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { TouchPoints } from '../../render/ChimeSet.ts';
import { Fox } from '../../entities/fox/Fox.ts';
import { SharkView } from '../../entities/shark/SharkView.ts';
import type { PusherList } from '../../render/DecorLayer.ts';
import type { Effects } from '../../render/Effects.ts';
import { createView, type View } from '../../render/View.ts';
import { CameraRig } from '../../systems/CameraRig.ts';
import { DrawCallCounter, type DebugStats } from '../../systems/DebugOverlay.ts';
import { onVisibilityChange } from '../../systems/lifecycle.ts';
import { BookKeeper } from '../../systems/BookKeeper.ts';
import { CreatureSystem } from '../../systems/CreatureSystem.ts';
import { SharkDirector } from '../../systems/SharkDirector.ts';
import { Currents } from '../../systems/Currents.ts';
import { shoreStopFront } from '../../core/shore.ts';
import { collideWithTunnels, floorAt, pushOut, tunnelNear } from '../../core/tunnel.ts';
import { SignBubbles } from '../../render/SignBubble.ts';
import { DEV_PLACES } from '../../data/devPlaces.ts';
import { SIG_PLAY, signalOf, type SignalName } from '../../entities/signals.ts';
import { Helpers } from '../../systems/Helpers.ts';
import { SwimInput } from '../../systems/SwimInput.ts';
import { FirstRunHints } from '../../systems/FirstRunHints.ts';
import { CatchPhase } from './CatchPhase.ts';
import { DockPhase } from './DockPhase.ts';
import { JumpPhase } from './JumpPhase.ts';
import { SwimPhase } from './SwimPhase.ts';
import { WorldView } from './WorldView.ts';
import { CaveMode } from './CaveMode.ts';


/** Near a tunnel (this far from its line's ends) the sisters and the fox use its collision. */
const TUNNEL_MARGIN = 400;
/** The caves tint things only a little: their light does the rest. */
const CAVE_TINT = 0xeef2ff;
/** The rings of sound round a ringing bell. */
const BELL_RING_COLOR = 0xffe6a0;

/** How strongly a swimmer at depth y moving at (vx, vy) stirs up plankton at night (0..1). */
function planktonStrength(y: number, vx: number, vy: number): number {
  const near = 1 - smoothstep(PLANKTON.band, PLANKTON.band + PLANKTON.fade, y);
  const speed = Math.hypot(vx, vy);
  return near * clamp01((speed - PLANKTON.minSpeed) / (LEAD.maxSpeed - PLANKTON.minSpeed));
}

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
  /** The caves behind the coral valley's cave mouth. */
  caves!: CaveMode;
  creatures!: CreatureSystem;
  book!: BookKeeper;
  shark!: SharkDirector;
  /** The sea currents the sisters can ride like a water slide. */
  currents!: Currents;
  /** The turtle granny, the lost babies and the hide-and-seek octopus. */
  helpers!: Helpers;
  signBubbles!: SignBubbles;
  effects!: Effects;
  sisters!: Record<CharacterId, Swimmer>;
  /** The little fox who swims with the big sister. */
  fox!: Fox;
  /** Both sisters, big first. */
  both: Swimmer[] = [];
  /** Lead and follower, in that order (reused every frame). */
  private readonly pair: Swimmer[] = [];
  lead!: Swimmer;
  follower!: Swimmer;
  /** Seconds of game time. */
  clock = 0;
  timeScale = 1;
  dock!: DockPhase;
  jump!: JumpPhase;
  swim!: SwimPhase;
  caught!: CatchPhase;
  hints!: FirstRunHints;
  phaseName: PhaseName = 'dock';
  /** Night mode 0..1, easing toward the saved setting. */
  night = 0;
  private readonly pushers: PusherList = { count: 2, xs: new Float64Array(2), ys: new Float64Array(2) };
  /** The sisters' bodies as circles (their collision circles and their reaching hands), for touching things. */
  /** Where the lead and the follower are (set every frame). */
  get leadXs(): Float64Array {
    return this.pushers.xs;
  }

  get leadYs(): Float64Array {
    return this.pushers.ys;
  }

  readonly bodies: TouchPoints = { count: 0, xs: new Float64Array(16), ys: new Float64Array(16), rs: new Float64Array(16) };
  private readonly bodyPt = { x: 0, y: 0 };
  private readonly hit: CollisionResult = { hit: false, x: 0, y: 0, impact: 0 };
  /** The last touch of the ground or a cave's wall (see keepInWater). */
  get contact(): CollisionResult {
    return this.hit;
  }
  private readonly tmp = { x: 0, y: 0 };
  private readonly worldPoint = new Phaser.Math.Vector2();
  private lastPuff: Record<CharacterId, number> = { big: -10, little: -10 };
  private drawCalls: DrawCallCounter | null = null;
  private readonly stats: DebugStats = {
    fps: 0, updateMs: 0, awake: 0, particles: 0, tier: '', phase: '', leadX: 0, leadY: 0, followerCssX: 0, followerCssY: 0, lights: 0, audio: '',
  };
  private frozen = false;
  /** Lights and headlamp beams gathered each frame for the light pass. */
  readonly lightList = new LightList(220);
  readonly beamList = new BeamList();
  private readonly lampOut = { x: 0, y: 0, dx: 0, dy: 0, k: 0 };
  private readonly tmpPt = { x: 0, y: 0 };
  private readonly bounds = { top: 0, bottom: 0 };
  private readonly groundAt = (x: number): number => this.ground.groundY(x);
  /** The fox's floor: the tunnel's where it swims in one. */
  private readonly foxFloor = (x: number): number => this.floorAt(x, this.fox.y);
  readonly findEvents = {
    found: (x: number, y: number): void => {
      this.effects.sparkle(x, y, 14);
      this.effects.bubbleBurst(x, y, 6);
      for (const s of this.both) s.setEmote('delighted');
      this.ctx.audio.cue('found');
    },
  };
  /** The sisters' sideways and full speeds, for pushing bells. */
  private readonly bellPush = { vx: new Float64Array(2), speed: new Float64Array(2) };
  /** When each sister last giggled (clock seconds). */
  private readonly giggledAt = [-1e9, -1e9];
  /** A singing crystal rang as a sister swam past. */
  private readonly chimeEvents = {
    rang: (x: number, y: number, note: number): void => {
      this.ctx.audio.chime(note);
      this.effects.sparkle(x, y, 3);
    },
  };
  private readonly bellEvents = {
    pushed: (_x: number, _y: number, sister: number): void => {
      // The fish round the lead come to play, as if she had signed "shall we play?".
      if (sister === 0) this.creatures.signal(SIG_PLAY, this.lead.x, this.lead.y);
      this.lead.setEmote('delighted');
    },
    rang: (x: number, y: number, strength: number, small: boolean): void => {
      this.effects.ring(x, y, BELL_RING_COLOR);
      if (strength > 0.5) this.effects.sparkle(x, y + 30, 4);
      this.ctx.audio.cue(small ? 'bellSmall' : 'bell');
    },
  };
  /** The mermaid magic of the palace's shell. */
  readonly magic = createMagic();
  private magicW = -1;
  private readonly glitterDue = [0, 0];
  /** The night where the sisters are: the caves are the same day and night. */
  get nightHere(): number {
    return this.caves.inside ? 0 : this.night;
  }

  /** Fractional plankton specks owed per sister. */
  private readonly planktonDue = [0, 0, 0];

  constructor() {
    super('Sea');
  }

  create(): void {
    const ctx = getContext(this);
    this.ctx = ctx;
    // Rocks rest on the sand; build it first to find their bases.
    this.sand = new Heightfield(this.world.seabed, this.world.width, 8);
    this.ground = new Heightfield(this.world.seabed, this.world.width, 8, rockBumps(this.world.rocks, this.sand));
    this.atm = buildAtmosphere(this.world);
    this.cam = new CameraRig(this.cameras.main, ctx.screen, this.world);
    this.cameras.main.setBackgroundColor('#58CFE2');
    this.currents = new Currents(this.world.currents);
    this.worldView = new WorldView(this, this.world, this.ground, this.sand, this.atm, this.currents.streams);
    this.effects = this.worldView.effects;
    this.book = new BookKeeper(ctx, SPECIES);
    const fx = this.effects;
    this.creatures = new CreatureSystem(
      this,
      SPECIES,
      this.world,
      this.ground,
      this.atm,
      {
        sparkle: (x, y, n) => fx.sparkle(x, y, n),
        bubbles: (x, y, n) => fx.bubbleBurst(x, y, n),
        sandPuff: (x, y) => fx.sandPuff(x, y, this.groundColor(x)),
        splash: (x) => fx.splash(x, 20),
        ring: (x, y, c) => fx.ring(x, y, c),
        hearts: (x, y, n) => fx.hearts(x, y, n),
        note: (_x, _y, n) => ctx.audio.note(n),
        tickle: (i) => this.tickle(i),
      },
      {
        met: (kind, x, y) => this.onMet(kind, x, y),
        played: (kind, x, y) => this.onPlayed(kind, x, y),
        greeted: (kind, x, y) => this.onGreeted(kind, x, y),
        bounce: (i, vx, vy) => this.swim.bounce(i, vx, vy),
      },
    );
    this.book.sync(this.creatures);
    this.caves = new CaveMode(this);
    this.atm.region = { x0: this.world.cave.x0, tint: CAVE_TINT };
    this.helpers = new Helpers(this, this.atm, {
      hearts: (x, y, n) => fx.hearts(x, y, n),
      sparkle: (x, y, n) => fx.sparkle(x, y, n),
      bubbles: (x, y, n) => fx.bubbleBurst(x, y, n),
      cue: (name) => ctx.audio.cue(name),
      splash: (x) => fx.splash(x, 26),
      delight: () => {
        for (const s of this.both) s.setEmote('delighted');
      },
      groundColor: (x) => this.groundColor(x),
    });
    this.creatures.lights = this.lightList;
    this.worldView.creatureSlot.add(this.creatures.layer);
    this.worldView.creatureBackSlot.add(this.creatures.backLayer);
    this.worldView.creatureSlot.add(this.helpers.objects);
    const sharkView = new SharkView(this);
    for (const o of sharkView.objects) this.worldView.sharkSlot.add(o);
    for (const o of sharkView.shadowObjects) this.worldView.farLayer.add(o);
    this.shark = new SharkDirector(this.world, this.ground, this.atm, sharkView, ctx.overlay, ctx.audio);
    this.shark.lift = (c, y) => this.worldView.light.lift(c, y);
    const events = {
      bubble: (x: number, y: number, size: number) => this.effects.bubble(x, y, size),
      drip: (x: number, y: number) => this.effects.drip(x, y),
    };
    this.sisters = {
      big: new Swimmer(this, 'big', CHARACTERS.big, events),
      little: new Swimmer(this, 'little', CHARACTERS.little, events),
    };
    this.both = [this.sisters.big, this.sisters.little];
    // The fox first: it paddles behind the sisters.
    this.fox = new Fox(this);
    this.worldView.swimmerLayer.add(this.fox.root);
    for (const s of this.both) this.worldView.swimmerLayer.add([s.side.root, s.front.root]);
    this.signBubbles = new SignBubbles(this, this.worldView.swimmerLayer);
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
      this.worldView.light.look.scale = tier.light;
    });
    this.dock = new DockPhase(this);
    this.jump = new JumpPhase(this);
    this.swim = new SwimPhase(this);
    this.caught = new CatchPhase(this);
    this.hints = new FirstRunHints(this);

    this.night = ctx.save.night ? 1 : 0;
    this.creatures.night = this.night;
    ctx.overlay.setNight(ctx.save.night);
    const ev = ctx.events;
    ev.on(GameEvents.NIGHT, () => {
      ctx.save.night = !ctx.save.night;
      ctx.persist();
      ctx.overlay.setNight(ctx.save.night);
      ctx.audio.cue(ctx.save.night ? 'lampOn' : 'lampOff');
    });
    ev.on(GameEvents.SIGNAL, (name: SignalName) => {
      if (this.phaseName === 'swim' && !ctx.state.menuOpen) this.swim.signal(signalOf(name));
    });
    ev.on(GameEvents.JUMP, () => this.phaseName === 'dock' && this.setPhase('jump'));
    ev.on(GameEvents.SWAP, () => this.phaseName === 'swim' && !ctx.state.menuOpen && this.swim.swap());
    ev.on(GameEvents.PAUSE, () => this.openMenu(true));
    ev.on(GameEvents.RESUME, () => this.openMenu(false));
    ev.on(GameEvents.TO_DOCK, () => {
      ctx.state.menuOpen = false;
      this.goToDock(true);
      this.refreshPause();
    });
    ev.on(GameEvents.DEV_OPEN, () => this.openDev(true));
    ev.on(GameEvents.DEV_CLOSE, () => this.openDev(false));
    ev.on(GameEvents.DEV_GO, (id: string) => {
      const place = DEV_PLACES.find((p) => p.id === id);
      if (!place || this.phaseName !== 'swim') return;
      ctx.state.devOpen = false;
      ctx.state.menuOpen = false;
      this.placeAt(place.x, place.depth * UNITS_PER_METRE);
      this.startSwimming(true);
      this.refreshPause();
    });
    ev.on(GameEvents.BOOK_OPEN, () => this.openBook(true));
    ev.on(GameEvents.BOOK_CLOSE, () => this.openBook(false));
    ev.on(GameEvents.CALM, () => {
      const st = ctx.save.settings;
      st.calmMode = !st.calmMode;
      ctx.persist();
      ctx.overlay.refreshSettings(ctx.save);
    });
    ev.on(GameEvents.SETTINGS_OPEN, () => this.openSettings(true));
    ev.on(GameEvents.SETTINGS_CLOSE, () => this.openSettings(false));
    ev.on(GameEvents.RESET_BOOK, () => {
      resetProgress(ctx.save);
      ctx.persist();
      this.book.sync(this.creatures);
      ctx.overlay.refreshBook(ctx.save);
    });
    ev.on(GameEvents.NAMES_DONE, (big: string, little: string) => {
      ctx.save.names.big = big;
      ctx.save.names.little = little;
      ctx.save.seen.names = true;
      ctx.persist();
      ctx.overlay.setNames(ctx.save);
      ctx.state.namesOpen = false;
      this.refreshPause();
    });
    onVisibilityChange((hidden) => {
      ctx.audio.setHidden(hidden);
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
    } else if (name === 'caught') {
      this.phaseName = 'caught';
    }
    this.ctx.state.phase = this.phaseName;
    this.ctx.events.emit(GameEvents.PHASE, this.phaseName);
  }

  /**
   * Back on the dock (after a catch or from the menu): everything a dive started ends here —
   * plays, rides, the following school, the shark. The book and the settings stay.
   */
  goToDock(wet: boolean): void {
    this.caves.reset();
    this.swim.exit();
    this.swimInput.reset();
    this.creatures.resetPlays();
    this.currents.reset();
    this.helpers.reset();
    this.creatures.clearSwimmers();
    this.worldView.finds.reset();
    this.worldView.bells.reset();
    this.shark.resetDive();
    resetMagic(this.magic);
    this.applyMagic();
    for (const s of this.both) {
      s.setMood(0);
      s.lamp.on = false;
      s.lamp.level = 0;
    }
    this.dock.enter(wet);
    this.caves.sync();
    this.setPhase('dock');
    // First launch: who is swimming? (asked once, skippable)
    if (!this.ctx.save.seen.names && !this.ctx.state.namesOpen) {
      this.ctx.state.namesOpen = true;
      this.refreshPause();
    }
  }

  startSwimming(snapCamera: boolean): void {
    this.caves.sync();
    this.cam.framing = 1;
    if (snapCamera) this.cam.snap(this.lead.x, this.lead.y);
    // A new dive: no shark for a while.
    this.shark.resetDive();
    this.setPhase('swim');
  }

  /** The shark caught a sister: the bubble wipe and the cut to the dock. */
  startCatch(index: number): void {
    if (this.phaseName !== 'swim') return;
    for (const s of this.both) s.stopSign();
    this.signBubbles.hide();
    this.setPhase('caught');
    this.caught.enter(index);
  }

  /** Both sisters into the water at a point (start hook, skipped jump). */
  placeAt(x: number, y: number, facing: 1 | -1 = 1): void {
    if (this.creatures.ride.active) this.creatures.resetPlays();
    this.caves.fox.reset();
    this.currents.reset();
    const ly = Math.max(y, SURFACE.minY + 10);
    this.lead.placeInWater(x, ly, facing);
    this.follower.placeInWater(x - 230 * facing, ly + 50, facing);
    this.caves.sync();
    this.keepInWater(this.lead, 0);
    this.keepInWater(this.follower, 0);
    const big = this.sisters.big;
    this.fox.placeInWater(big.x - FOX.behind * facing, big.y + FOX.below, facing);
  }

  /** The fox paddling along with the big sister (while swimming, and through a catch). */
  private updateFox(dt: number): void {
    const p = this.phaseName;
    if ((p === 'swim' || p === 'caught') && this.currents.active) {
      const c = this.currents.fox;
      const r = this.currents.ride;
      this.fox.updateCarried(dt, c.x, c.y, r.vx, r.vy);
    } else if (this.caves.fox.active >= 0) {
      // The player steers it (FoxRun).
    } else if (p === 'swim' || p === 'caught') {
      this.fox.updateSwim(dt, this.sisters.big, SURFACE.minY + 4, this.foxFloor, this.caves.inside ? this.caves.fox.spot : null);
      this.keepFoxInWater();
    }
    const f = this.fox;
    f.setTint(this.atm.tint(f.x, Math.max(0, f.y)), this.swimmerDim(f));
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

  /** The developer menu over the sea; the game waits meanwhile. */
  private openDev(open: boolean): void {
    if (open && this.phaseName !== 'swim') return;
    this.ctx.state.devOpen = open;
    this.refreshPause();
  }

  /** Settings over the dock or the pause menu; the game waits meanwhile. */
  openSettings(open: boolean): void {
    if (open && this.phaseName !== 'dock' && !this.ctx.state.menuOpen) return;
    this.ctx.state.settingsOpen = open;
    this.refreshPause();
  }

  /** The fish book over the dock, the sea or the pause menu; the game waits meanwhile. */
  openBook(open: boolean): void {
    if (open && this.phaseName !== 'dock' && this.phaseName !== 'swim') return;
    this.ctx.state.bookOpen = open;
    this.refreshPause();
  }

  /** Paused while the menu or the book is open or the phone is held upright. */
  refreshPause(): void {
    const s = this.ctx.state;
    // (The names panel does not pause: the dock keeps moving behind it.)
    const want = s.menuOpen || s.bookOpen || s.settingsOpen || s.devOpen || this.ctx.screen.model.portrait || this.frozen;
    if (want && !this.scene.isPaused()) {
      this.scene.pause();
      this.swimInput.reset();
    } else if (!want && this.scene.isPaused()) {
      this.swimInput.reset();
      this.scene.resume();
    }
    s.paused = want;
    this.ctx.audio.setPaused(want);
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
    if (this.caves.inside) {
      this.caves.keepIn(s);
      this.puffSand(s);
      return;
    }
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
    const tunnels = this.worldView.tunnels;
    if (tunnelNear(tunnels, s.x, TUNNEL_MARGIN)) collideWithTunnels(s, s.circles, s.scale, this.groundAt, tunnels, this.bounds, this.hit);
    else collideWithGround(s, s.circles, s.scale, this.ground, this.hit);
    this.keepOffShore(s, SHORE.reach * s.scale);
    this.puffSand(s);
    s.y = Math.min(s.y, this.world.bottom - 40);
  }

  /** A little cloud of sand where she bumped into the ground. */
  private puffSand(s: Swimmer): void {
    if (!this.hit.hit || this.hit.impact <= SEABED_CONTACT.puffSpeed || this.clock - this.lastPuff[s.id] <= SEABED_CONTACT.puffInterval) return;
    this.lastPuff[s.id] = this.clock;
    this.effects.sandPuff(this.hit.x, this.hit.y, this.groundColor(this.hit.x));
  }

  /**
   * Where the seabed rises out of the water (the snowy shore, the beaches of the warm sea), the
   * sisters stay in the water: not even their reaching hands go up onto the beach. `reach` is how far ahead of the middle the
   * front of the body is.
   */
  private keepOffShore(s: { x: number; y: number; vx: number; facing: number }, reach: number): void {
    // Under the ground (in the snow tunnel under the land), there is no beach to stop at.
    if (s.y > this.groundAt(s.x)) return;
    const x = shoreStopFront(this.groundAt, s.x, s.facing, reach, SURFACE.minY + SHORE.minDepth);
    if (x === s.x) return;
    if (s.vx * (x - s.x) < 0) s.vx = 0;
    s.x = x;
  }


  /** The fox keeps in the tunnel's passage and off the shore too (as one round body). */
  private keepFoxInWater(): void {
    const f = this.fox;
    if (this.caves.inside) {
      this.caves.keepFoxIn(f);
      return;
    }
    const tunnels = this.worldView.tunnels;
    if (tunnelNear(tunnels, f.x, TUNNEL_MARGIN)) f.y += pushOut(tunnels, f.x, f.y, FOX.bodyRadius, this.ground.groundY(f.x), this.bounds);
    this.keepOffShore(f, FOX.bodyRadius);
  }

  /** The floor under a point: the tunnel's floor inside a tunnel, the seabed elsewhere. */
  floorAt(x: number, y: number): number {
    if (this.caves.inside) return this.caves.shape.floorAt(x, y);
    return floorAt(this.worldView.tunnels, x, y, this.ground.groundY(x), this.bounds);
  }

  // ---------------------------------------------------------------- creatures and the book

  private onMet(kind: number, x: number, y: number): void {
    const change = this.book.met(kind);
    if (change?.newSpecies) {
      for (const s of this.both) s.setEmote('delighted');
      this.effects.sparkle(x, y, 10);
      this.ctx.audio.cue('newSpecies');
    }
  }

  private onPlayed(kind: number, x: number, y: number): void {
    // Something a quest is waiting for may come out of it (a giant clam's pearl).
    const species = SPECIES[kind];
    if (species && this.phaseName === 'swim') this.helpers.release(species.id, x, y);
    const change = this.book.played(kind);
    // The sister closest to the fun is delighted; both are for something new.
    const near = Math.hypot(this.lead.x - x, this.lead.y - y) < Math.hypot(this.follower.x - x, this.follower.y - y) ? this.lead : this.follower;
    near.setEmote('delighted');
    if (change?.newStar) {
      for (const s of this.both) s.setEmote('delighted');
      this.effects.sparkle(x, y, 8);
    }
    if (change?.newFriend) {
      this.creatures.setKnown(kind, true, true);
      this.effects.hearts(x, y - 20, 4);
      this.ctx.audio.cue('friend');
    } else this.ctx.audio.cue('play');
  }

  /** Where the sisters' bodies are this frame (none on the dock), or the fox's while the player steers it. */
  private fillBodies(): void {
    const b = this.bodies;
    b.count = 0;
    if (this.phaseName !== 'swim') return;
    if (this.caves.fox.active >= 0) {
      b.xs[0] = this.fox.x;
      b.ys[0] = this.fox.y;
      b.rs[0] = FOX_RUN.body;
      b.count = 1;
      return;
    }
    for (const s of this.both) {
      for (const c of s.circles) {
        s.localToWorld(c.ox, c.oy, this.bodyPt);
        b.xs[b.count] = this.bodyPt.x;
        b.ys[b.count] = this.bodyPt.y;
        b.rs[b.count] = c.r * s.scale;
        b.count++;
      }
      // Her reaching hands.
      s.localToWorld(100, 8, this.bodyPt);
      b.xs[b.count] = this.bodyPt.x;
      b.ys[b.count] = this.bodyPt.y;
      b.rs[b.count] = 12 * s.scale;
      b.count++;
    }
  }

  /** The magic shell: a touch turns the legs into tails, the next touch turns them back. */
  private updateMagic(dt: number): void {
    const m = this.magic;
    const at = this.worldView.charms.touch(this.bodies, MERMAID.away);
    const ev = stepMagic(m, at.touching, at.away, MERMAID, dt);
    if (ev !== 0) {
      this.ctx.audio.cue(ev > 0 ? 'magicOn' : 'magicOff');
      for (const s of this.both) {
        s.setEmote('delighted');
        this.effects.ring(s.x, s.y, hex(s.look.tail.accent));
        this.effects.sparkle(s.x, s.y, MERMAID.sparkles);
        this.effects.bubbleBurst(s.x, s.y + 20, 5);
      }
      this.effects.sparkle(this.fox.x, this.fox.y, 6);
    }
    this.applyMagic();
    if (m.w < 1) return;
    // Glitter trails off a moving tail now and then.
    for (let i = 0; i < 2; i++) {
      const s = this.both[i] as Swimmer;
      let due = (this.glitterDue[i] as number) + MERMAID.glitter * clamp01(Math.hypot(s.vx, s.vy) / LEAD.maxSpeed) * dt;
      if (due >= 1) {
        due -= 1;
        s.localToWorld(s.side.frontFootAt.x, s.side.frontFootAt.y, this.tmpPt);
        this.effects.glint(this.tmpPt.x, this.tmpPt.y, hex(s.look.tail.accent));
      }
      this.glitterDue[i] = due;
    }
  }

  private applyMagic(): void {
    if (this.magic.w === this.magicW) return;
    this.magicW = this.magic.w;
    const w = smoothstep(0, 1, this.magic.w);
    for (const s of this.both) s.setMermaid(w);
    this.fox.setMermaid(w);
  }

  /** A cleaner nibbles a sister (0 the lead, 1 the follower): she giggles (not more often than GIGGLE.every). */
  private tickle(i: number): void {
    const s = i === 0 ? this.lead : this.follower;
    if (this.clock - (this.giggledAt[i] ?? -1e9) < GIGGLE.every) return;
    this.giggledAt[i] = this.clock;
    s.giggle();
    this.ctx.audio.cue('giggle');
  }

  private onGreeted(_kind: number, x: number, y: number): void {
    for (const s of this.both) s.setEmote('delighted');
    this.effects.hearts(x, y - 30, 3);
  }

  /** Switches the headlamps by depth and dark areas (a click on the way down and up). */
  updateLamps(dt: number): void {
    const light = this.worldView.light;
    for (const s of this.both) {
      // At night the lamps are on all the time in the water.
      const ev = stepLamp(s.lamp, this.caves.inside ? 0 : s.y / UNITS_PER_METRE, (this.caves.inside ? light.darkAt(s.x, s.y) > CAVE_FX.lampDark : light.darkAreaAt(s.x, s.y) >= 0) || this.nightHere > 0.5, LAMP, dt);
      if (ev !== 0) this.ctx.audio.cue(ev > 0 ? 'lampOn' : 'lampOff');
    }
  }

  /**
   * Glowing plankton at night: swimming near the surface stirs it up round the moving hands and
   * feet (and the fox's paws). Nothing while floating still, nothing deeper down, nothing by day.
   */
  private stirPlankton(dt: number): void {
    if (this.phaseName !== 'swim' && this.phaseName !== 'caught') return;
    if (this.nightHere < 0.05) return;
    const rate = this.ctx.quality.tier.plankton * this.night * PLANKTON.rate;
    const strength = planktonStrength;
    for (let i = 0; i < 3; i++) {
      const s = i < 2 ? (this.both[i] as Swimmer) : null;
      const f = this.fox;
      const k = s ? strength(s.y, s.vx, s.vy) : strength(f.y, f.vx, f.vy) * 0.6;
      if (k <= 0) {
        this.planktonDue[i] = 0;
        continue;
      }
      let due = (this.planktonDue[i] as number) + rate * k * dt;
      while (due >= 1) {
        due -= 1;
        const p = this.tmpPt;
        if (s) {
          // Mostly from the kicking feet, some from the hands.
          const r = Math.random();
          const at = r < 0.35 ? s.side.frontFootAt : r < 0.7 ? s.side.backFootAt : s.side.frontHandAt;
          s.localToWorld(at.x, at.y, p);
        } else {
          p.x = f.x;
          p.y = f.y + 10;
        }
        if (p.y > 6) this.effects.plankton(p.x, p.y, PLANKTON.spread * (s ? s.scale : 1));
      }
      this.planktonDue[i] = due;
    }
  }

  /**
   * The sisters' colour at their depth. They are drawn after the light map (no light is shone on
   * them, so nothing glows round them), so they take part of the darkness here instead: dimmer
   * and bluer in the deep, but always readable.
   */
  swimmerDim(s: { x: number; y: number }): number {
    const light = this.worldView.light;
    const dark = light.darkAt(s.x, s.y);
    const dim = dark <= 0 ? 0xffffff : mixRgb(0xffffff, LIGHT_FX.swimmerNight, dark * LIGHT_FX.swimmerDark);
    // In the abyss only a faint shape of them shows through the dark.
    const abyss = light.abyss(s.y);
    return abyss <= 0 ? dim : mixRgb(dim, LIGHT_FX.swimmerAbyss, abyss * LIGHT_FX.swimmerAbyssAmount);
  }

  /** The headlamps' lenses and beams. */
  private addSwimmerLights(): void {
    const o = this.lampOut;
    for (const s of this.both) {
      if (s.mode === 'stand' || s.mode === 'sit') continue;
      const level = s.lamp.level;
      if (level <= 0) continue;
      s.lampPose(o);
      const len = LIGHT_FX.beamLength * (0.55 + 0.45 * s.scale) * (0.2 + 0.8 * o.k);
      this.beamList.add(o.x, o.y, Math.atan2(o.dy, o.dx), len, LIGHT_FX.beamWidth, level);
      this.lightList.add(o.x, o.y, LIGHT_FX.lensRadius * s.scale, LIGHT_FX.lensColor, LIGHT_FX.lensPower * level, LIGHT_FX.lensHalo * level);
    }
  }

  groundColor(x: number): number {
    if (this.caves.inside) return 0xd8c8dc;
    const g = this.world.ground;
    let c = g[0];
    for (const s of g) if (s.x <= x) c = s;
    return c ? mixRgb(hex(c.body), 0xffffff, 0.25) : 0xffffff;
  }

  // ---------------------------------------------------------------- frame

  override update(_time: number, delta: number): void {
    const started = performance.now();
    const dt = stepSeconds(delta, FRAME.maxStepMs, this.timeScale);
    this.clock += dt;
    this.view.time = this.clock;
    this.view.dt = dt;
    const want = this.ctx.save.night ? 1 : 0;
    if (this.night !== want) this.night = want > this.night ? Math.min(1, this.night + dt / NIGHT.fadeTime) : Math.max(0, this.night - dt / NIGHT.fadeTime);
    this.view.night = this.nightHere;
    this.creatures.night = this.nightHere;
    this.ctx.quality.frame(this.game.loop.delta);

    if (this.phaseName === 'dock') this.dock.update(dt);
    else if (this.phaseName === 'jump') this.jump.update(dt);
    else if (this.phaseName === 'swim') this.swim.update(dt);
    else if (this.phaseName === 'caught') this.caught.update(dt);
    this.updateFox(dt);

    this.cam.apply(this.view);
    const light = this.worldView.light;
    light.begin(this.view);
    this.lightList.n = 0;
    this.beamList.n = 0;
    const lead = this.lead;
    const fol = this.follower;
    this.pushers.xs[0] = lead.x;
    this.pushers.ys[0] = lead.y;
    this.pushers.xs[1] = fol.x;
    this.pushers.ys[1] = fol.y;
    this.pushers.count = this.phaseName === 'dock' ? 0 : 2;
    this.worldView.update(this.view, this.pushers);
    if (this.phaseName === 'swim' && !this.caves.inside) this.worldView.finds.update(dt, this.pushers.xs, this.pushers.ys, 2, this.findEvents);
    this.bellPush.vx[0] = lead.vx;
    this.bellPush.vx[1] = fol.vx;
    this.bellPush.speed[0] = Math.hypot(lead.vx, lead.vy);
    this.bellPush.speed[1] = Math.hypot(fol.vx, fol.vy);
    this.worldView.bells.update(dt, this.view, this.pushers.xs, this.pushers.ys, this.bellPush.vx, this.bellPush.speed, this.phaseName === 'swim' ? 2 : 0, this.bellEvents);
    this.fillBodies();
    if (this.phaseName === 'swim') this.updateMagic(dt);
    if (!this.caves.inside) this.worldView.tunnelLayer.touch(dt, this.view, this.bodies, this.chimeEvents);
    this.caves.update(dt);
    this.creatures.update(this.view, dt);
    if (this.phaseName === 'swim') {
      this.pair[0] = lead;
      this.pair[1] = fol;
      this.helpers.update(dt, this.view, this.pair);
    }
    else this.helpers.idle(dt, this.view);
    lead.setDepthTint(this.atm.tint(lead.x, Math.max(0, lead.y)), this.swimmerDim(lead));
    fol.setDepthTint(this.atm.tint(fol.x, Math.max(0, fol.y)), this.swimmerDim(fol));
    if (light.active) {
      this.stirPlankton(dt);
      this.addSwimmerLights();
      this.worldView.addLights(this.view, this.lightList);
    }
    this.caves.shine();
    light.update(this.view, this.lightList, this.beamList);
    // At night the sea sounds as calm as the deep.
    this.ctx.audio.setDepth(this.caves.inside ? 14 : Math.max(Math.max(0, lead.y) / UNITS_PER_METRE, this.night * 14), this.phaseName === 'dock' || this.phaseName === 'jump' && lead.y < 0);
    this.ctx.audio.update(dt);
    this.hints.update(dt);

    const debug = this.ctx.debug;
    if (debug) {
      debug.sampleUpdate(performance.now() - started);
      const k = this.view.zoom / this.ctx.screen.model.pxPerCss;
      const st = this.stats;
      st.fps = this.game.loop.actualFps;
      st.awake = this.creatures.awake + 2 + (this.shark.present ? 1 : 0);
      st.particles = this.effects.aliveCount();
      st.tier = this.ctx.quality.tier.name;
      st.phase = this.phaseName;
      st.leadX = lead.x;
      st.leadY = lead.y;
      st.followerCssX = (fol.x - this.view.left) * k;
      st.followerCssY = (fol.y - this.view.top) * k;
      st.lights = this.worldView.light.active ? this.lightList.n : 0;
      st.audio = this.ctx.audio.state;
      debug.render(performance.now(), st, this.drawCalls?.lastFrame ?? -1);
    }
  }
}
