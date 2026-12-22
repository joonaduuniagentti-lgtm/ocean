/**
 * The glowing seeds and the dark cave they grow in. A sister who touches a seed takes it along: the
 * seeds she carries trail behind her like beads of light. Near an empty bed in the dark cave the
 * next seed flies down into it and a plant of light grows, until every bed has one and the whole
 * cave shines. One bed takes only the golden seed. Pure state, stepped by the caves' scene part.
 */
import { clamp01, damp, smoothstep } from './math.ts';

export type SeedPhase = 'away' | 'waiting' | 'carried' | 'flying' | 'planted';

export interface Seed {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  golden: boolean;
  phase: SeedPhase;
  t: number;
  fromX: number;
  fromY: number;
  bed: number;
}

export interface Bed {
  x: number;
  y: number;
  golden: boolean;
  /** The seed in it (or on its way), or -1. */
  seed: number;
  /** How far its plant has grown, 0..1. */
  grown: number;
}

export interface SeedTuning {
  pickRadius: number;
  bedRadius: number;
  /** The first carried seed's distance behind her, and from one to the next. */
  behind: number;
  gap: number;
  flyTime: number;
  growTime: number;
}

export interface SeedEvents {
  taken(x: number, y: number, golden: boolean): void;
  planted(bed: number): void;
  /** Every bed has its plant: the whole cave shines. */
  done(): void;
}

interface Carrier {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
}

function near(who: readonly { x: number; y: number }[], x: number, y: number, r: number): boolean {
  for (const q of who) if (Math.hypot(q.x - x, q.y - y) < r) return true;
  return false;
}

export class SeedGarden {
  readonly seeds: Seed[];
  readonly beds: Bed[];
  private time = 0;
  private finished = false;

  /** `golden`: where the golden seed lies once somebody has found it (it is away until then). */
  constructor(seeds: readonly { x: number; y: number }[], beds: readonly { x: number; y: number; golden?: boolean }[], golden: { x: number; y: number }, private readonly tuning: SeedTuning) {
    const make = (x: number, y: number, gold: boolean): Seed => ({ homeX: x, homeY: y, x, y, golden: gold, phase: gold ? 'away' : 'waiting', t: 0, fromX: x, fromY: y, bed: -1 });
    this.seeds = [...seeds.map((s) => make(s.x, s.y, false)), make(golden.x, golden.y, true)];
    this.beds = beds.map((b) => ({ x: b.x, y: b.y, golden: b.golden === true, seed: -1, grown: 0 }));
  }

  /** How brightly the cave shines, 0..1. */
  get light(): number {
    let g = 0;
    for (const b of this.beds) g += b.grown;
    return g / Math.max(1, this.beds.length);
  }

  get carried(): number {
    let n = 0;
    for (const s of this.seeds) if (s.phase === 'carried') n++;
    return n;
  }

  /** The first carried seed that a bed takes, or -1. */
  private carriedFor(golden: boolean): number {
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i] as Seed;
      if (s.phase === 'carried' && s.golden === golden) return i;
    }
    return -1;
  }

  /** The golden seed has been found: it comes along at once. */
  giveGolden(x: number, y: number): void {
    for (const s of this.seeds) {
      if (!s.golden || s.phase !== 'away') continue;
      s.phase = 'carried';
      s.x = x;
      s.y = y;
    }
  }

  update(dt: number, lead: Carrier, sisters: readonly { x: number; y: number }[], ev: SeedEvents): void {
    const k = this.tuning;
    this.time += dt;
    // Beds call the seeds down.
    for (let i = 0; i < this.beds.length; i++) {
      const b = this.beds[i] as Bed;
      if (b.seed < 0 && near(sisters, b.x, b.y - 60, k.bedRadius)) {
        const j = this.carriedFor(b.golden);
        const s = this.seeds[j];
        if (s) {
          b.seed = j;
          s.phase = 'flying';
          s.bed = i;
          s.t = 0;
          s.fromX = s.x;
          s.fromY = s.y;
        }
      }
      const s = b.seed >= 0 ? this.seeds[b.seed] : undefined;
      if (s?.phase === 'planted') b.grown = clamp01(b.grown + dt / k.growTime);
    }
    const sp = Math.hypot(lead.vx, lead.vy);
    const ux = sp > 40 ? lead.vx / sp : lead.facing;
    const uy = sp > 40 ? lead.vy / sp : 0;
    let place = 0;
    for (const s of this.seeds) {
      s.t += dt;
      if (s.phase === 'waiting') {
        if (near(sisters, s.x, s.y, k.pickRadius)) {
          s.phase = 'carried';
          ev.taken(s.x, s.y, s.golden);
        }
      } else if (s.phase === 'carried') {
        const d = k.behind + k.gap * place++;
        const sway = Math.sin(this.time * 2.4 - place * 0.9) * 16;
        const tx = lead.x - ux * d - uy * sway;
        const ty = lead.y - uy * d + ux * sway - 26;
        const rate = 6.5 - Math.min(3.5, place * 0.6);
        s.x = damp(s.x, tx, rate, dt);
        s.y = damp(s.y, ty, rate, dt);
      } else if (s.phase === 'flying') {
        const b = this.beds[s.bed] as Bed;
        const u = smoothstep(0, 1, clamp01(s.t / k.flyTime));
        s.x = s.fromX + (b.x - s.fromX) * u;
        s.y = s.fromY + (b.y - 14 - s.fromY) * u - Math.sin(Math.PI * u) * 90;
        if (s.t >= k.flyTime) {
          s.phase = 'planted';
          ev.planted(s.bed);
        }
      }
    }
    if (!this.finished && this.light >= 1) {
      this.finished = true;
      ev.done();
    }
  }

  /** Back to the dock: seeds in hand lie where they were found again; what grows goes on growing. */
  drop(): void {
    for (const s of this.seeds) {
      if (s.phase === 'flying') {
        s.phase = 'planted';
        continue;
      }
      if (s.phase !== 'carried') continue;
      s.phase = 'waiting';
      s.x = s.homeX;
      s.y = s.homeY;
    }
  }
}
