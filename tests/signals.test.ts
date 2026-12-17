import { describe, expect, it } from 'vitest';
import { SIGNALS } from '../src/config/tuning.ts';
import { SIG_AWAY, SIG_COME, SIG_NONE, SIG_PLAY, SignalReactions, signTurn, type SignalKind } from '../src/entities/signals.ts';
import { blueFish } from '../src/data/species/blueFish.ts';
import { SPECIES } from '../src/data/species/index.ts';
import { getBehaviour } from '../src/entities/behaviours/registry.ts';
import { makeWorld, moveSwimmer, type World } from './helpers/creatures.ts';

/** A school of fish with the lead treading water just left of it, and signal reactions on top. */
function setup(n = 20): { w: World; sig: SignalReactions } {
  const w = makeWorld(blueFish, n, 2000, 600);
  moveSwimmer(w.ctx.swimmers[0]!, 1700, 600, 0, 0);
  w.step(0.5);
  return { w, sig: new SignalReactions(n) };
}

function begin(w: World, sig: SignalReactions, kind: SignalKind): number {
  const lead = w.ctx.swimmers[0]!;
  const ids: number[] = [];
  const ds: number[] = [];
  for (const c of w.creatures) {
    const d = Math.hypot(c.x - lead.x, c.y - lead.y);
    if (d < SIGNALS.radius) {
      ids.push(c.index);
      ds.push(d);
    }
  }
  return sig.start(kind, ids, ds, ids.length, w.creatures, lead, SIGNALS, w.ctx.random);
}

/** Steps the world with answering creatures driven by the signals (as the creature system does). */
function run(w: World, sig: SignalReactions, seconds: number): void {
  const behaviour = getBehaviour(blueFish.movement.id)!;
  const len = blueFish.art.length;
  const dt = 1 / 60;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    w.ctx.time += dt;
    w.ctx.hash.clear();
    for (const c of w.creatures) w.ctx.hash.insert(c.index, c.x, c.y);
    for (const c of w.creatures) {
      if (sig.active(c.index) && sig.step(c, w.ctx.swimmers[0]!, len * c.scale, SIGNALS, dt, w.ctx)) continue;
      behaviour.update(c, w.bParams, dt, w.ctx);
    }
  }
}

const answering = (sig: SignalReactions, w: World): number[] => w.creatures.filter((c) => sig.active(c.index)).map((c) => c.index);

describe('hand signals (DESIGN §8.6)', () => {
  it('the turn to face the viewer: side view squeezes away, front view opens, and back', () => {
    const out = { side: 0, front: 0 };
    const T = SIGNALS.time;
    const turn = SIGNALS.turn;
    for (let t = -0.1; t <= T + 0.1; t += 0.01) {
      signTurn(t, T, turn, out);
      expect(out.side).toBeGreaterThanOrEqual(0);
      expect(out.side).toBeLessThanOrEqual(1);
      expect(out.front).toBeGreaterThanOrEqual(0);
      expect(out.front).toBeLessThanOrEqual(1);
      // Never both at once.
      expect(Math.min(out.side, out.front)).toBe(0);
    }
    signTurn(T / 2, T, turn, out);
    expect(out).toEqual({ side: 0, front: 1 });
    signTurn(T + 1, T, turn, out);
    expect(out).toEqual({ side: 1, front: 0 });
  });

  it('only the nearest answer, at most SIGNALS.max, the nearest first', () => {
    const { w, sig } = setup(30);
    const lead = w.ctx.swimmers[0]!;
    // Spread them out along a line so the distances are clear.
    w.creatures.forEach((c, i) => {
      c.x = lead.x + 60 + i * 15;
      c.y = lead.y;
    });
    const n = begin(w, sig, SIG_COME);
    expect(n).toBe(SIGNALS.max);
    expect(answering(sig, w)).toEqual([...Array(SIGNALS.max).keys()]);
    // The nearest starts first.
    expect(sig.t[0]).toBeGreaterThan(sig.t[SIGNALS.max - 1] as number);
    expect(sig.count).toBe(SIGNALS.max);
  });

  it('"come": they gather close in front of her face, look at her, then go back to their school', () => {
    const { w, sig } = setup();
    const lead = w.ctx.swimmers[0]!;
    const before = w.creatures.map((c) => Math.hypot(c.x - lead.hx, c.y - lead.hy));
    const n = begin(w, sig, SIG_COME);
    expect(n).toBeGreaterThan(5);
    run(w, sig, 3.5);
    const ids = answering(sig, w);
    expect(ids.length).toBe(n);
    for (const i of ids) {
      const c = w.creatures[i]!;
      const d = Math.hypot(c.x - lead.hx, c.y - lead.hy);
      expect(d).toBeLessThan(SIGNALS.comeKeep + blueFish.art.length * 2 + 60);
      expect(d).toBeLessThan(before[i]!);
      // In front of her (she faces right).
      expect(c.x).toBeGreaterThan(lead.x);
      expect(c.facing).toBe(-1);
    }
    run(w, sig, SIGNALS.comeTime);
    expect(answering(sig, w)).toEqual([]);
    expect(sig.count).toBe(0);
  });

  it('"go away": they dart off, further from her than before', () => {
    const { w, sig } = setup();
    const lead = w.ctx.swimmers[0]!;
    begin(w, sig, SIG_AWAY);
    const ids = answering(sig, w);
    const before = ids.map((i) => Math.hypot(w.creatures[i]!.x - lead.x, w.creatures[i]!.y - lead.y));
    run(w, sig, 1.5);
    ids.forEach((i, k) => {
      const c = w.creatures[i]!;
      expect(Math.hypot(c.x - lead.x, c.y - lead.y)).toBeGreaterThan(before[k]! + 150);
    });
    run(w, sig, SIGNALS.awayTime);
    expect(sig.count).toBe(0);
  });

  it('"shall we play?": a somersault, then swirling round her with hearts', () => {
    const { w, sig } = setup();
    const lead = w.ctx.swimmers[0]!;
    const n = begin(w, sig, SIG_PLAY);
    run(w, sig, SIGNALS.flip * 0.5 + SIGNALS.stagger);
    expect(w.creatures.some((c) => Math.abs(c.spin) > 1)).toBe(true);
    run(w, sig, 4);
    // Done with the somersault, round her, and hearts rising.
    for (const i of answering(sig, w)) {
      const c = w.creatures[i]!;
      expect(c.spin).toBe(0);
      expect(Math.hypot(c.x - lead.x, c.y - lead.y)).toBeLessThan(SIGNALS.playKeep + blueFish.art.length + 120);
    }
    expect(w.fx.hearts).toBeGreaterThan(n);
    // She swims off a little: they come along.
    for (let k = 0; k < 60; k++) {
      moveSwimmer(lead, lead.x + 5, lead.y, 300, 0);
      run(w, sig, 1 / 60);
    }
    const mid = answering(sig, w).reduce((a, i) => a + w.creatures[i]!.x, 0) / Math.max(1, answering(sig, w).length);
    expect(Math.abs(mid - lead.x)).toBeLessThan(220);
  });

  it('they stop answering when the shark comes or she rides away', () => {
    const { w, sig } = setup();
    begin(w, sig, SIG_PLAY);
    run(w, sig, 1);
    expect(sig.count).toBeGreaterThan(0);
    w.ctx.alarm = 1;
    run(w, sig, 0.1);
    expect(sig.count).toBe(0);
    w.ctx.alarm = 0;
    begin(w, sig, SIG_COME);
    w.ctx.swimmers[0]!.riding = true;
    run(w, sig, 0.1);
    expect(sig.count).toBe(0);
    expect(w.creatures.every((c) => sig.kind[c.index] === SIG_NONE)).toBe(true);
  });

  it('a second signal re-targets those already answering without counting them twice', () => {
    const { w, sig } = setup();
    const a = begin(w, sig, SIG_COME);
    const b = begin(w, sig, SIG_PLAY);
    expect(sig.count).toBe(Math.max(a, b));
    expect(answering(sig, w).every((i) => sig.kind[i] === SIG_PLAY)).toBe(true);
  });

  it('every mobile open-water species answers unless it opts out; bottom dwellers do not swim over', () => {
    const answers = SPECIES.filter((s) => getBehaviour(s.movement.id)!.mobile && s.habitat.placement !== 'seabed' && s.signals !== false).map((s) => s.id);
    expect(answers.length).toBeGreaterThan(20);
    expect(answers).not.toContain('whale');
    for (const id of ['crab', 'clam', 'starfish', 'octopus']) expect(answers).not.toContain(id);
  });
});
