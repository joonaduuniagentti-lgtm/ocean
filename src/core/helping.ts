/**
 * Helping in the sea (DESIGN §8): small friendly tasks that need no reading: pictures and hearts only.
 *
 * - A quest: someone has lost things. Their speech bubble shows pictures of them; a sister swims
 *   to a thing to pick it up and brings it back. Hearts when it is returned. Some things are not
 *   lying anywhere yet: they come out when something gives them up (a giant clam opening shows a
 *   pearl, `release`).
 * - A reunion: lost babies wait at a spot; they follow the sisters to their mother when a sister
 *   comes by. Hearts when they are home.
 * - Hide and seek: an octopus hides, round by round in harder places and better camouflaged; tap
 *   it to find it.
 *
 * Pure logic on plain positions (no Phaser), so it is unit tested. The views draw from it.
 */

export interface Pos {
  x: number;
  y: number;
}

export interface Mover extends Pos {
  vx: number;
  vy: number;
}

// ------------------------------------------------------------------ quests

export interface QuestSpec {
  id: string;
  /** Where the owner sits. */
  x: number;
  y: number;
  /** `hidden` things wait to be released (see QuestState.release); their x, y are not used. */
  items: readonly { id: string; x: number; y: number; hidden?: boolean }[];
  /** A sister this close to a thing picks it up. */
  pickRadius: number;
  /** A sister carrying a thing this close to the owner gives it back. */
  giveRadius: number;
  /** The speech bubble shows while a sister is this close. */
  talkRadius: number;
  /** Only one thing may be carried at a time: the next is picked up once that one is given back. */
  oneAtATime?: boolean;
}

export const LOST = 0;
export const CARRIED = 1;
export const FLYING = 2;
export const RETURNED = 3;
/** Not out yet: waits for `release`. */
export const HIDDEN = 4;

export interface QuestItem {
  id: string;
  homeX: number;
  homeY: number;
  state: number;
  /** Which sister carries it (0 or 1), or -1. */
  carrier: number;
  /** Where it is drawn (follows the carrier; flies to the owner). */
  x: number;
  y: number;
  t: number;
  /** Where it was found: a dropped thing goes back there. */
  foundX: number;
  foundY: number;
}

export interface QuestEvents {
  picked(item: QuestItem): void;
  returned(item: QuestItem, all: boolean): void;
}

/** Seconds a given-back thing takes to fly to its owner. */
const FLY_TIME = 0.7;

export class QuestState {
  readonly items: QuestItem[];
  /** Whether the speech bubble shows. */
  talking = false;

  constructor(readonly spec: QuestSpec, returned: readonly string[]) {
    this.items = spec.items.map((it) => ({
      id: it.id,
      homeX: it.x,
      homeY: it.y,
      state: returned.includes(it.id) ? RETURNED : it.hidden ? HIDDEN : LOST,
      carrier: -1,
      x: it.x,
      y: it.y,
      t: 0,
      foundX: it.x,
      foundY: it.y,
    }));
  }

  /** The next thing still hidden comes out at (x, y), to be picked up there; null when none is left. */
  release(x: number, y: number): QuestItem | null {
    const it = this.items.find((i) => i.state === HIDDEN);
    if (!it) return null;
    it.state = LOST;
    it.x = it.homeX = it.foundX = x;
    it.y = it.homeY = it.foundY = y;
    return it;
  }

  get done(): boolean {
    return this.items.every((i) => i.state === RETURNED);
  }

  /** `carry` gives where a carried thing floats for each sister (above her head). */
  update(dt: number, sisters: readonly Pos[], carry: readonly Pos[], ev: QuestEvents): void {
    const s = this.spec;
    let near = false;
    for (const p of sisters) if (Math.hypot(p.x - s.x, p.y - s.y) < s.talkRadius) near = true;
    this.talking = near && !this.done;
    let carrying = false;
    if (s.oneAtATime === true) for (const it of this.items) if (it.state === CARRIED) carrying = true;
    for (const it of this.items) {
      if (it.state === LOST && !carrying) {
        for (let k = 0; k < sisters.length; k++) {
          const p = sisters[k] as Pos;
          if (Math.hypot(p.x - it.x, p.y - it.y) < s.pickRadius) {
            it.state = CARRIED;
            it.carrier = k;
            ev.picked(it);
            if (s.oneAtATime === true) carrying = true;
            break;
          }
        }
      } else if (it.state === CARRIED) {
        const c = carry[it.carrier] as Pos;
        it.x += (c.x - it.x) * Math.min(1, dt * 8);
        it.y += (c.y - it.y) * Math.min(1, dt * 8);
        const p = sisters[it.carrier] as Pos;
        if (Math.hypot(p.x - s.x, p.y - s.y) < s.giveRadius) {
          it.state = FLYING;
          it.t = 0;
          it.homeX = it.x;
          it.homeY = it.y;
        }
      } else if (it.state === FLYING) {
        it.t += dt / FLY_TIME;
        const k = Math.min(1, it.t);
        const e = k * k * (3 - 2 * k);
        it.x = it.homeX + (s.x - it.homeX) * e;
        it.y = it.homeY + (s.y - 80 - it.homeY) * e - Math.sin(Math.PI * k) * 90;
        if (k >= 1) {
          it.state = RETURNED;
          it.carrier = -1;
          ev.returned(it, this.done);
        }
      }
    }
  }

  /** A catch or back to the dock: carried things drop back where they were found. */
  reset(): void {
    for (const it of this.items) {
      if (it.state === CARRIED || it.state === FLYING) {
        it.state = LOST;
        it.carrier = -1;
      }
      if (it.state === LOST) {
        it.homeX = it.x = it.foundX;
        it.homeY = it.y = it.foundY;
      }
    }
  }
}

// ------------------------------------------------------------------ reunions

export interface ReunionSpec {
  id: string;
  /** Where the babies wait, how many there are. */
  x: number;
  y: number;
  count: number;
  /** Where their mother is. */
  motherX: number;
  motherY: number;
  /** A sister this close makes the babies follow. */
  joinRadius: number;
  /** The lead this close to the mother brings them home. */
  homeRadius: number;
  /** The babies' top speed while following. */
  speed: number;
  /** Where the babies settle round their mother when home (offset from her). */
  homeDX: number;
  homeDY: number;
}

export const WAITING = 0;
export const FOLLOWING = 1;
export const GOING_HOME = 2;
export const HOME = 3;

export interface ReunionEvents {
  joined(): void;
  reunited(): void;
}

/** A baby left this far behind (a fast ride) catches up at once. */
const CATCH_UP = 1400;

export class ReunionState {
  phase: number;
  readonly babies: Mover[] = [];
  private t = 0;

  constructor(readonly spec: ReunionSpec, home: boolean) {
    this.phase = home ? HOME : WAITING;
    for (let i = 0; i < spec.count; i++) {
      const p = this.restSpot(i, 0);
      this.babies.push({ x: p.x, y: p.y, vx: 0, vy: 0 });
    }
  }

  /** Where baby i idles (at its waiting spot, or round its mother when home). */
  private restSpot(i: number, time: number): Pos {
    const s = this.spec;
    const a = (i / Math.max(1, s.count)) * Math.PI * 2 + time * 0.6;
    const r = s.count > 1 ? 34 : 0;
    const home = this.phase === HOME || this.phase === GOING_HOME;
    const cx = home ? s.motherX + s.homeDX : s.x;
    const cy = home ? s.motherY + s.homeDY : s.y;
    return { x: cx + Math.cos(a) * r * 1.4, y: cy + Math.sin(a) * r * 0.6 + Math.sin(time * 2 + i) * 6 };
  }

  update(dt: number, lead: Mover & { facing: number }, sisters: readonly Pos[], ev: ReunionEvents): void {
    this.t += dt;
    const s = this.spec;
    if (this.phase === WAITING) {
      for (const p of sisters) {
        if (Math.hypot(p.x - s.x, p.y - s.y) < s.joinRadius) {
          this.phase = FOLLOWING;
          ev.joined();
          break;
        }
      }
    } else if (this.phase === FOLLOWING && Math.hypot(lead.x - s.motherX, lead.y - s.motherY) < s.homeRadius) {
      this.phase = GOING_HOME;
      ev.reunited();
    }
    for (let i = 0; i < this.babies.length; i++) {
      const b = this.babies[i] as Mover;
      let tx: number;
      let ty: number;
      let max = s.speed;
      if (this.phase === FOLLOWING) {
        // A little swirl just behind the lead.
        const sp = Math.hypot(lead.vx, lead.vy);
        const ux = sp > 30 ? lead.vx / sp : lead.facing;
        const uy = sp > 30 ? lead.vy / sp : 0;
        const a = i * 2.4 + this.t * 0.8;
        const r = 40 + (i % 2) * 26;
        tx = lead.x - ux * 120 + Math.cos(a) * r;
        ty = lead.y - uy * 120 + 40 + Math.sin(a) * r * 0.6;
        if (Math.hypot(tx - b.x, ty - b.y) > CATCH_UP) {
          b.x = tx;
          b.y = ty;
        }
      } else {
        const p = this.restSpot(i, this.t);
        tx = p.x;
        ty = p.y;
        max = this.phase === GOING_HOME ? s.speed * 1.2 : 90;
      }
      const dx = tx - b.x;
      const dy = ty - b.y;
      const d = Math.hypot(dx, dy);
      const want = Math.min(max, d * 3);
      const wx = d > 1e-6 ? (dx / d) * want + (this.phase === FOLLOWING ? lead.vx * 0.5 : 0) : 0;
      const wy = d > 1e-6 ? (dy / d) * want + (this.phase === FOLLOWING ? lead.vy * 0.5 : 0) : 0;
      const k = 1 - Math.exp(-5 * dt);
      b.vx += (wx - b.vx) * k;
      b.vy += (wy - b.vy) * k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    if (this.phase === GOING_HOME) {
      let all = true;
      for (let i = 0; i < this.babies.length; i++) {
        const p = this.restSpot(i, this.t);
        const b = this.babies[i] as Mover;
        if (Math.hypot(p.x - b.x, p.y - b.y) > 60) all = false;
      }
      if (all) this.phase = HOME;
    }
  }

  /** A catch or back to the dock: following babies go back to their waiting spot. */
  reset(): void {
    if (this.phase !== FOLLOWING) return;
    this.phase = WAITING;
    for (let i = 0; i < this.babies.length; i++) {
      const p = this.restSpot(i, this.t);
      const b = this.babies[i] as Mover;
      b.x = p.x;
      b.y = p.y;
      b.vx = 0;
      b.vy = 0;
    }
  }
}

// ------------------------------------------------------------------ hide and seek

export interface SeekSpec {
  /** Where it waits to start a game (round 0), then hiding spots in order, harder each time. */
  spots: readonly Pos[];
  /** How well it is camouflaged at each spot (0 = its own colours, 1 = exactly the ground). */
  camo: readonly number[];
  /** A tap this close finds it. */
  tapRadius: number;
}

export const SEEK_WAIT = 0;
export const SEEK_HIDDEN = 1;
export const SEEK_FOUND = 2;
export const SEEK_JET = 3;
export const SEEK_PARTY = 4;

export interface SeekEvents {
  started(): void;
  found(round: number, last: boolean): void;
}

const FOUND_TIME = 1.3;
const JET_TIME = 1.4;
const PARTY_TIME = 3.5;

export class SeekState {
  phase = SEEK_WAIT;
  /** Index of the spot it is at (or heading to). */
  spot = 0;
  x: number;
  y: number;
  t = 0;
  private fromX = 0;
  private fromY = 0;

  constructor(readonly spec: SeekSpec) {
    const p = spec.spots[0] as Pos;
    this.x = p.x;
    this.y = p.y;
  }

  /** How camouflaged it is right now (0..1). */
  get camo(): number {
    if (this.phase === SEEK_HIDDEN) return this.spec.camo[this.spot] ?? 0;
    if (this.phase === SEEK_JET) return 0;
    return 0;
  }

  /** A tap at (x, y): returns true when it was on the octopus (and handled). */
  tap(x: number, y: number, ev: SeekEvents): boolean {
    if (Math.hypot(x - this.x, y - this.y) > this.spec.tapRadius) return false;
    if (this.phase === SEEK_WAIT) {
      ev.started();
      this.jetTo(1);
      return true;
    }
    if (this.phase === SEEK_HIDDEN) {
      const last = this.spot >= this.spec.spots.length - 1;
      ev.found(this.spot, last);
      this.phase = SEEK_FOUND;
      this.t = 0;
      return true;
    }
    return this.phase !== SEEK_JET;
  }

  private jetTo(spot: number): void {
    this.phase = SEEK_JET;
    this.t = 0;
    this.fromX = this.x;
    this.fromY = this.y;
    this.spot = spot;
  }

  update(dt: number): void {
    this.t += dt;
    if (this.phase === SEEK_FOUND && this.t > FOUND_TIME) {
      if (this.spot >= this.spec.spots.length - 1) {
        this.phase = SEEK_PARTY;
        this.t = 0;
      } else this.jetTo(this.spot + 1);
    } else if (this.phase === SEEK_JET) {
      const k = Math.min(1, this.t / JET_TIME);
      const e = k * k * (3 - 2 * k);
      const to = this.spec.spots[this.spot] as Pos;
      this.x = this.fromX + (to.x - this.fromX) * e;
      this.y = this.fromY + (to.y - this.fromY) * e - Math.sin(Math.PI * k) * 160;
      if (k >= 1) {
        this.phase = this.spot === 0 ? SEEK_WAIT : SEEK_HIDDEN;
        this.t = 0;
      }
    } else if (this.phase === SEEK_PARTY && this.t > PARTY_TIME) {
      // A happy dance, then back to the start for another game.
      this.jetTo(0);
    }
  }

  /** Back to the dock: the game starts over from the beginning. */
  reset(): void {
    const p = this.spec.spots[0] as Pos;
    this.phase = SEEK_WAIT;
    this.spot = 0;
    this.x = p.x;
    this.y = p.y;
    this.t = 0;
  }
}
