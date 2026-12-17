/**
 * `window.__ocean`: hooks for automated tests and screenshots. Loaded only in dev and test
 * builds (the import is removed from production builds).
 */
import { GameEvents } from '../app/context.ts';
import type { BookEntry } from '../core/save.ts';
import type { SharkPhase } from '../core/shark.ts';
import { SHARK } from '../config/tuning.ts';
import { SPECIES } from '../data/species/index.ts';
import type { Expression } from '../entities/swimmer/SideRig.ts';
import type { SeaScene } from '../scenes/sea/SeaScene.ts';
import type { CharacterId } from '../data/characters.ts';

export interface CreatureInfo {
  i: number;
  x: number;
  y: number;
  mode: number;
  act: number;
  held: boolean;
  camo: number;
  size: number;
}

export interface SwimmerState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mode: string;
  angle: number;
  facing: number;
  lampOn: boolean;
  lampLevel: number;
}

export interface TestState {
  phase: string;
  lead: SwimmerState;
  follower: SwimmerState;
  view: { left: number; top: number; width: number; height: number; zoom: number };
  awake: number;
  creatures: number;
  chain: number;
  riding: boolean;
  /** Riding a sea current (its id), or ''. */
  current: string;
  /** Helping: things given back, families together, the octopus game's phase, babies following. */
  helping: { returned: number; reunions: number; seekPhase: number; following: number };
  shark: SharkPhase;
  tier: string;
  paused: boolean;
  /** The darkness pass runs this frame. */
  dark: boolean;
  /** Hand signals: what each sister shows (0 none, 1 come, 2 away, 3 play), creatures answering, signals given. */
  signs: { lead: number; follower: number; answering: number; given: number };
}

export interface OceanTestApi {
  ready: true;
  /** The scene itself, for poking at objects from a test. */
  scene: SeaScene;
  phase(): string;
  lead(): string;
  state(): TestState;
  jump(): void;
  skipJump(): void;
  teleport(x: number, depthMetres: number): void;
  /** Holds a virtual finger at a world point (screen-converted), until `release`. */
  steer(worldX: number, worldY: number): void;
  release(): void;
  /** Taps the hide-and-seek octopus where it is now. */
  tapOctopus(): boolean;
  /** Presses a hand-signal button. */
  signal(name: 'come' | 'away' | 'play'): void;
  /** Whether creature `i` is answering a signal (0 no, else the signal). */
  answering(i: number): number;
  /** Where the octopus is. */
  octopus(): { x: number; y: number; phase: number };
  /** Night mode on or off at once (no fade). */
  night(on: boolean): void;
  swap(): void;
  pause(): void;
  resume(): void;
  toDock(wet?: boolean): void;
  freeze(on: boolean): void;
  setTimeScale(s: number): void;
  emote(id: CharacterId, e: Expression): void;
  sit(): void;
  /** Species ids in book order. */
  species(): string[];
  /** Members of a species. */
  members(id: string): CreatureInfo[];
  /** Puts the sisters next to the first member of a species (offset in units); returns its index. */
  visit(id: string, dx?: number, dy?: number, member?: number): number;
  /** Moves a member to a spot (its home moves too); seabed creatures land on the ground. */
  place(i: number, x: number, y: number): void;
  /** Taps a creature like a finger would. */
  tapCreature(i: number): void;
  book(): Record<string, BookEntry>;
  setBook(entries: Record<string, BookEntry>): void;
  openBook(): void;
  closeBook(): void;
  calm(on: boolean): void;
  shark(): { phase: SharkPhase; x: number; y: number; hidden: boolean };
  /** Starts a shark visit now (the warning). */
  sharkVisit(): void;
  /** Puts the shark at a spot in a phase (patrol, chase, search...). */
  sharkAt(phase: SharkPhase, x: number, y: number, heading: number): void;
  /** The shark catches the lead sister now. */
  sharkCatch(): void;
}

const VIRTUAL_POINTER = 77;

export function installTestApi(sea: SeaScene): void {
  const kindOf = (id: string): number => SPECIES.findIndex((s) => s.id === id);
  const info = (i: number): CreatureInfo => {
    const c = sea.creatures.creature(i);
    return c
      ? { i, x: c.x, y: c.y, mode: c.mode, act: c.act, held: c.held, camo: c.camo, size: c.size }
      : { i, x: 0, y: 0, mode: 0, act: 0, held: false, camo: 0, size: 1 };
  };
  const centre = { x: 0, y: 0 };
  const api: OceanTestApi = {
    ready: true,
    scene: sea,
    phase: () => sea.phaseName,
    lead: () => sea.lead.id,
    state: () => {
      const s = (w: typeof sea.lead): SwimmerState => ({
        id: w.id, x: w.x, y: w.y, vx: w.vx, vy: w.vy, mode: w.mode, angle: w.angle, facing: w.facing, lampOn: w.lamp.on, lampLevel: w.lamp.level,
      });
      return {
        phase: sea.phaseName,
        lead: s(sea.lead),
        follower: s(sea.follower),
        view: { ...sea.view },
        awake: sea.creatures.awake,
        creatures: sea.creatures.total,
        chain: sea.creatures.chain.count,
        riding: sea.creatures.ride.active,
        current: sea.currents.stream?.def.id ?? '',
        helping: { ...sea.helpers.progress, following: sea.helpers.following },
        shark: sea.shark.phase,
        tier: sea.ctx.quality.tier.name,
        paused: sea.ctx.state.paused,
        dark: sea.worldView.light.active,
        signs: { lead: sea.lead.signing, follower: sea.follower.signing, answering: sea.creatures.signals.count, given: sea.swim.signals },
      };
    },
    jump: () => sea.ctx.events.emit(GameEvents.JUMP),
    skipJump: () => sea.jump.requestSkip(),
    teleport: (x, depth) => {
      sea.placeAt(x, depth * 90);
      sea.startSwimming(true);
    },
    steer: (wx, wy) => {
      const v = sea.view;
      const sx = (wx - v.left) * v.zoom;
      const sy = (wy - v.top) * v.zoom;
      const t = sea.swimInput.tracker;
      t.cancel(VIRTUAL_POINTER);
      t.down(VIRTUAL_POINTER, sx, sy, performance.now() - 1000);
      t.move(VIRTUAL_POINTER, sx + 100, sy);
      t.move(VIRTUAL_POINTER, sx, sy);
    },
    release: () => sea.swimInput.tracker.cancel(VIRTUAL_POINTER),
    signal: (name) => sea.ctx.events.emit(GameEvents.SIGNAL, name),
    answering: (i) => sea.creatures.signals.kind[i] ?? 0,
    tapOctopus: () => sea.helpers.tap(sea.helpers.seek.x, sea.helpers.seek.y - 40),
    octopus: () => ({ x: sea.helpers.seek.x, y: sea.helpers.seek.y, phase: sea.helpers.seek.phase }),
    night: (on) => {
      sea.ctx.save.night = on;
      sea.night = on ? 1 : 0;
      sea.ctx.overlay.setNight(on);
    },
    swap: () => sea.ctx.events.emit(GameEvents.SWAP),
    pause: () => sea.ctx.events.emit(GameEvents.PAUSE),
    resume: () => sea.ctx.events.emit(GameEvents.RESUME),
    toDock: (wet = true) => {
      sea.ctx.state.menuOpen = false;
      sea.goToDock(wet);
      sea.refreshPause();
    },
    freeze: (on) => sea.setFrozen(on),
    setTimeScale: (s) => {
      sea.timeScale = s;
    },
    emote: (id, e) => sea.sisters[id].setEmote(e),
    sit: () => {
      for (const s of sea.both) s.sitAt(s.x, sea.world.dock.deckY, false);
    },
    species: () => SPECIES.map((s) => s.id),
    members: (id) => sea.creatures.membersOf(kindOf(id)).map(info),
    visit: (id, dx = -260, dy = 0, member = 0) => {
      const list = sea.creatures.membersOf(kindOf(id));
      const i = list[Math.min(member, list.length - 1)] ?? -1;
      if (i < 0) return -1;
      sea.creatures.centreOf(i, centre);
      sea.placeAt(centre.x + dx, centre.y + dy);
      sea.startSwimming(true);
      return i;
    },
    place: (i, x, y) => sea.creatures.moveHome(i, x, y),
    tapCreature: (i) => {
      sea.creatures.centreOf(i, centre);
      const v = sea.view;
      sea.swimInput.queueTap((centre.x - v.left) * v.zoom, (centre.y - v.top) * v.zoom);
    },
    book: () => sea.ctx.save.book,
    setBook: (entries) => {
      sea.ctx.save.book = { ...entries };
      sea.book.sync(sea.creatures);
      sea.ctx.persist();
    },
    openBook: () => sea.ctx.events.emit(GameEvents.BOOK_OPEN),
    closeBook: () => sea.ctx.events.emit(GameEvents.BOOK_CLOSE),
    calm: (on) => {
      if (sea.ctx.save.settings.calmMode !== on) sea.ctx.events.emit(GameEvents.CALM);
    },
    shark: () => ({ phase: sea.shark.phase, x: sea.shark.state.x, y: sea.shark.state.y, hidden: sea.shark.bothHidden }),
    sharkVisit: () => {
      const s = sea.shark.state;
      if (s.phase === 'away') s.nextVisit = 0;
    },
    sharkAt: (phase, x, y, heading) => {
      const s = sea.shark.state;
      s.phase = phase;
      s.t = 0;
      s.x = x;
      s.y = y;
      s.heading = heading;
      s.speed = phase === 'chase' ? SHARK.chaseSpeed * 0.8 : SHARK.patrolSpeed;
      s.visitT = 0;
      s.passDir = Math.cos(heading) >= 0 ? 1 : -1;
      s.passX = x + s.passDir * SHARK.passLength * 2;
      s.entryY = y;
      s.lastX = sea.lead.x;
      s.lastY = sea.lead.y;
      s.target = 0;
      s.unseen = 0;
    },
    sharkCatch: () => sea.startCatch(0),
  };
  (window as unknown as { __ocean: OceanTestApi }).__ocean = api;
}
