import { describe, expect, it } from 'vitest';
import { clam } from '../src/data/species/clam.ts';
import { clownfish } from '../src/data/species/clownfish.ts';
import { crab } from '../src/data/species/crab.ts';
import { giantClam } from '../src/data/species/giantClam.ts';
import { dolphin } from '../src/data/species/dolphin.ts';
import { octopus } from '../src/data/species/octopus.ts';
import { pufferfish } from '../src/data/species/pufferfish.ts';
import { seahorse } from '../src/data/species/seahorse.ts';
import { smallFish } from '../src/data/species/smallFish.ts';
import { starfish } from '../src/data/species/starfish.ts';
import { turtle } from '../src/data/species/turtle.ts';
import { getPlay } from '../src/entities/plays/registry.ts';
import { makeWorld, moveSwimmer, tap, type World } from './helpers/creatures.ts';

function lead(w: World) {
  const s = w.ctx.swimmers[0];
  if (!s) throw new Error('no lead');
  return s;
}
function follower(w: World) {
  const s = w.ctx.swimmers[1];
  if (!s) throw new Error('no follower');
  return s;
}
const first = (w: World) => w.creatures[0] as NonNullable<World['creatures'][number]>;

/** Swims the lead along a line at a speed, the follower 290 units behind. */
function swimLine(w: World, x0: number, y: number, speed: number, seconds: number): void {
  let x = x0;
  w.step(seconds, 1 / 60, () => {
    x += speed / 60;
    moveSwimmer(lead(w), x, y, speed, 0);
    moveSwimmer(follower(w), x - 290, y + 20, speed, 0);
  });
}

describe('followSchool', () => {
  it('members join a school round the leading sister when they swim calmly through, and it counts as played', () => {
    const w = makeWorld(smallFish, 14);
    w.step(1);
    swimLine(w, 1700, 600, 150, 6);
    expect(w.ctx.chain.count).toBeGreaterThanOrEqual(5);
    expect(w.played.length).toBe(1);
    // They swirl round a spot just behind the lead, spread out as a school, not in a line.
    const followers = () => Array.from(w.ctx.chain.ids.slice(0, w.ctx.chain.count)).map((i) => w.creatures[i] as NonNullable<World['creatures'][number]>);
    const near = (max: number) => {
      const l = lead(w);
      const mx = (l.hx + l.tx) / 2;
      const my = (l.hy + l.ty) / 2;
      return followers().every((c) => Math.hypot(c.x - mx, c.y - my) < max);
    };
    expect(near(320)).toBe(true);
    const ys = followers().map((c) => c.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(50);
    // ...and keeps up as she swims on, quickly.
    swimLine(w, lead(w).x, 600, 300, 4);
    expect(w.ctx.chain.count).toBeGreaterThanOrEqual(5);
    expect(near(380)).toBe(true);
  });

  it('followers swim on after a while, and do not join again straight away', () => {
    const w = makeWorld(smallFish, 14);
    w.step(1);
    swimLine(w, 1700, 600, 150, 5);
    const ids = Array.from(w.ctx.chain.ids.slice(0, w.ctx.chain.count));
    expect(ids.length).toBeGreaterThan(0);
    swimLine(w, lead(w).x, 600, 150, 16);
    const still = Array.from(w.ctx.chain.ids.slice(0, w.ctx.chain.count));
    expect(ids.some((i) => !still.includes(i))).toBe(true);
  });

  it('rushing through scatters them instead', () => {
    const w = makeWorld(smallFish, 14);
    w.step(1);
    swimLine(w, 1700, 600, 340, 2.5);
    expect(w.ctx.chain.count).toBe(0);
    expect(w.creatures.some((c) => c.mode === 2 || c.held)).toBe(true);
    expect(w.played.length).toBe(0);
  });

  it('a dash or the shark breaks the line and the fish go home', () => {
    const w = makeWorld(smallFish, 14);
    w.step(1);
    swimLine(w, 1700, 600, 150, 6);
    expect(w.ctx.chain.count).toBeGreaterThan(0);
    w.ctx.alarm = 1;
    swimLine(w, lead(w).x, 600, 150, 0.2);
    expect(w.ctx.chain.count).toBe(0);
    w.ctx.alarm = 0;
    w.step(8);
    expect(w.creatures.every((c) => c.mode === 0 && !c.held)).toBe(true);
  });
});

describe('tapTrick', () => {
  it('a tapped crab waves, scuttles away from the sisters, digs in and comes back up', () => {
    const w = makeWorld(crab, 1, 2000, 0, 900);
    moveSwimmer(lead(w), 1800, 800, 0, 0);
    w.step(0.5);
    const c = first(w);
    const x0 = c.x;
    expect(tap(w, 0)).toBe(true);
    expect(w.played.length).toBe(1);
    let maxAct = 0;
    let buried = false;
    w.step(1.2, 1 / 60, () => {
      maxAct = Math.max(maxAct, c.act);
    });
    w.step(1.5, 1 / 60, () => {
      if (c.behind && c.lift > 20) buried = true;
    });
    expect(maxAct).toBeGreaterThan(0.8);
    expect(c.x - x0).toBeGreaterThan(100);
    expect(buried).toBe(true);
    w.step(2);
    expect(c.mode).toBe(0);
    expect(c.behind).toBe(false);
    expect(c.lift).toBe(0);
  });

  it('a tapped starfish spins once and hops', () => {
    const w = makeWorld(starfish, 1, 2000, 0, 900);
    tap(w, 0);
    let maxHop = 0;
    w.step(0.6, 1 / 60, () => {
      maxHop = Math.max(maxHop, -first(w).lift);
    });
    expect(Math.abs(first(w).spin)).toBeGreaterThan(1);
    expect(maxHop).toBeGreaterThan(30);
    w.step(1);
    expect(first(w).spin).toBe(0);
  });
});

describe('waitOpen', () => {
  it('opens after the sister waits still beside it, and shuts when she rushes past', () => {
    const w = makeWorld(clam, 1, 2000, 0, 900);
    const c = first(w);
    moveSwimmer(lead(w), 2080, 820, 0, 0);
    w.step(0.8);
    expect(c.act).toBeLessThan(0.3);
    w.step(1.2);
    expect(w.played.length).toBe(1);
    w.step(0.5);
    expect(c.act).toBeGreaterThan(0.9);
    moveSwimmer(lead(w), 2080, 820, 400, 0);
    w.step(0.8);
    expect(c.act).toBeLessThan(0.2);
  });

  it('does not open for a sister swimming by', () => {
    const w = makeWorld(clam, 1, 2000, 0, 900);
    swimLine(w, 1800, 840, 120, 4);
    expect(w.played.length).toBe(0);
  });

  it('a giant clam breathes slowly open and shut while nobody waits; waiting opens it wide', () => {
    const w = makeWorld(giantClam, 1, 2000, 0, 900);
    const c = first(w);
    moveSwimmer(lead(w), 2900, 300, 0, 0);
    moveSwimmer(follower(w), 2950, 300, 0, 0);
    let lo = 1;
    let hi = 0;
    w.step(20, 1 / 30, () => {
      lo = Math.min(lo, c.act);
      hi = Math.max(hi, c.act);
    });
    // A slow breath: from nearly shut to a little way open, never wide open.
    expect(lo).toBeLessThan(0.08);
    expect(hi).toBeGreaterThan(0.3);
    expect(hi).toBeLessThan(0.5);
    expect(w.played.length).toBe(0);
    moveSwimmer(lead(w), 2080, c.y - 60, 0, 0);
    w.step(2.6);
    expect(w.played.length).toBe(1);
    expect(c.act).toBeGreaterThan(0.9);
  });
});

describe('peekFollow', () => {
  it('peeks from its home, comes out for a quiet sister, tags along and goes home', () => {
    const w = makeWorld(clownfish, 1, 2000, 860, 900);
    const c = first(w);
    expect(c.behind).toBe(true);
    let peeked = false;
    w.step(5, 1 / 60, () => {
      if (c.lift < -20) peeked = true;
    });
    expect(peeked).toBe(true);
    moveSwimmer(lead(w), 2150, 760, 0, 0);
    w.step(2.5);
    expect(w.played.length).toBe(1);
    expect(c.behind).toBe(false);
    w.step(3);
    expect(Math.hypot(c.x - lead(w).x, c.y - lead(w).y)).toBeLessThan(220);
    moveSwimmer(lead(w), 2900, 700, 0, 0);
    w.step(16);
    expect(c.mode).toBe(0);
    expect(Math.hypot(c.x - c.hx, c.y - c.hy)).toBeLessThan(30);
  });
});

describe('puffBall', () => {
  it('puffs up when tapped, both sisters can nudge it, and it deflates when left alone', () => {
    const w = makeWorld(pufferfish, 1, 2000, 600, 1200);
    const c = first(w);
    expect(tap(w, 0)).toBe(true);
    w.step(0.6);
    expect(c.size).toBeGreaterThan(1.6);
    expect(c.act).toBeGreaterThan(0.9);
    // The follower swims into it from the left: it rolls away to the right.
    const x0 = c.x;
    let x = c.x - 160;
    w.step(0.8, 1 / 60, () => {
      x += 250 / 60;
      moveSwimmer(follower(w), x, c.y, 250, 0);
    });
    expect(c.x - x0).toBeGreaterThan(40);
    moveSwimmer(follower(w), -1e5, -1e5, 0, 0);
    w.step(10);
    expect(c.mode).toBe(0);
    expect(c.size).toBeLessThan(1.05);
    expect(c.held).toBe(false);
  });

  it('bumping into it fast also puffs it up', () => {
    const w = makeWorld(pufferfish, 1, 2000, 600, 1200);
    const c = first(w);
    let x = c.x - 200;
    w.step(1, 1 / 60, () => {
      x += 250 / 60;
      moveSwimmer(lead(w), x, c.y, 250, 0);
    });
    expect(w.played.length).toBe(1);
  });
});

describe('ride', () => {
  it('starts only when a sister is close, carries both and ends on letting go', () => {
    const w = makeWorld(turtle, 1, 2000, 700, 1400);
    const c = first(w);
    moveSwimmer(lead(w), 2700, 700, 0, 0);
    expect(tap(w, 0)).toBe(false);
    expect(w.ctx.ride.active).toBe(false);
    moveSwimmer(lead(w), c.x - 220, c.y, 0, 0);
    expect(tap(w, 0)).toBe(true);
    expect(w.ctx.ride.active).toBe(true);
    expect(w.ctx.ride.creature).toBe(0);
    expect(c.pace).toBeGreaterThan(1);
    w.step(1);
    w.ctx.ride.letGo = true;
    w.step(0.1);
    expect(w.ctx.ride.active).toBe(false);
    expect(c.pace).toBe(1);
  });

  it('a dolphin ride leaps out of the water and ends by itself', () => {
    const w = makeWorld(dolphin, 1, 2000, 300, 1400);
    const c = first(w);
    moveSwimmer(lead(w), c.x - 200, c.y, 0, 0);
    expect(tap(w, 0)).toBe(true);
    let leapt = false;
    w.step(20, 1 / 60, () => {
      if (c.y < -60) leapt = true;
    });
    expect(leapt).toBe(true);
    expect(w.ctx.ride.active).toBe(false);
  });
});

describe('hideSeek', () => {
  it('is camouflaged with blinking eyes until tapped, then shows its colours and hides somewhere else', () => {
    const w = makeWorld(octopus, 1, 2000, 0, 900);
    const c = first(w);
    let blinked = false;
    w.step(4, 1 / 60, () => {
      if (c.blink > 0.5) blinked = true;
    });
    expect(c.camo).toBeGreaterThan(0.8);
    expect(blinked).toBe(true);
    expect(getPlay('hideSeek')?.meetOnPlay).toBe(true);
    const x0 = c.x;
    tap(w, 0);
    w.step(1);
    expect(c.camo).toBeLessThan(0.1);
    expect(w.played.length).toBe(1);
    w.step(7);
    expect(Math.abs(c.x - x0)).toBeGreaterThan(100);
    expect(c.mode).toBe(0);
    w.step(3);
    expect(c.camo).toBeGreaterThan(0.6);
    expect(Math.abs(c.y - w.ground.groundY(c.x))).toBeLessThan(12);
  });
});

describe('shyFollow', () => {
  it('follows a slow sister at a shy distance, darts home when she rushes, flips when tapped', () => {
    const w = makeWorld(seahorse, 1, 2000, 700, 1200);
    const c = first(w);
    let x = 2150;
    w.step(5, 1 / 60, () => {
      x += 60 / 60;
      moveSwimmer(lead(w), x, 700, 60, 0);
    });
    expect(c.mode).toBe(1);
    expect(c.x - c.hx).toBeGreaterThan(100);
    expect(w.played.length).toBe(1);
    const d = Math.hypot(c.x - lead(w).x, c.y - lead(w).y);
    expect(d).toBeGreaterThan(70);
    expect(d).toBeLessThan(260);
    moveSwimmer(lead(w), x, 700, 400, 0);
    w.step(0.2);
    expect(c.mode).toBe(2);
    moveSwimmer(lead(w), -1e5, -1e5, 0, 0);
    w.step(8);
    expect(c.mode).toBe(0);
    tap(w, 0);
    w.step(0.45);
    expect(Math.abs(c.spin)).toBeGreaterThan(2);
    w.step(1);
    expect(c.spin).toBe(0);
    expect(w.played.length).toBe(2);
  });
});

describe('every play', () => {
  it('resets cleanly from any state', () => {
    for (const sp of [smallFish, crab, starfish, clam, clownfish, pufferfish, turtle, seahorse, octopus, dolphin]) {
      const w = makeWorld(sp, 3);
      moveSwimmer(lead(w), first(w).x - 150, first(w).y, 60, 0);
      tap(w, 0);
      w.step(1.5);
      const play = getPlay(sp.play?.id ?? '');
      for (const c of w.creatures) play?.reset(c, w.pParams, w.ctx);
      for (const c of w.creatures) {
        expect(c.mode).toBe(0);
        expect(c.held).toBe(false);
      }
      expect(w.ctx.ride.active).toBe(false);
    }
  });
});

describe('clean', () => {
  it('cleaners come over to a sister who stops by their station, nibble her (she giggles), and go home when she swims off', async () => {
    const { cleanerShrimp } = await import('../src/data/species/cleanerShrimp.ts');
    const { cleanSpot } = await import('../src/entities/plays/clean.ts');
    const w = makeWorld(cleanerShrimp, 3, 2000, 1180, 1200);
    const s = lead(w);
    // Swimming by does nothing.
    moveSwimmer(s, 2100, 1050, 200, 0);
    w.step(1);
    expect(w.creatures.every((c) => !c.held)).toBe(true);
    // She stops: they come over to her and nibble her here and there.
    moveSwimmer(s, 2100, 1050, 0, 0);
    s.still = 2;
    w.step(3);
    expect(w.played.length).toBeGreaterThan(0);
    expect(w.fx.tickles.length).toBeGreaterThan(0);
    expect(w.fx.tickles.every((i) => i === 0)).toBe(true);
    for (const c of w.creatures) {
      expect(c.held).toBe(true);
      expect(Math.hypot(c.x - s.x, c.y - s.y)).toBeLessThan(120);
    }
    // A spot is on her outline, along her body.
    const p = cleanSpot(s, 0.5, 1);
    expect(Math.hypot(p.x - (s.hx + s.tx) / 2, p.y - (s.hy + s.ty) / 2)).toBeCloseTo(s.r * 1.7, 0);
    // She swims off: they go back home and rest there.
    moveSwimmer(s, 2700, 900, 400, 0);
    s.still = 0;
    w.step(4);
    for (const c of w.creatures) {
      expect(c.held).toBe(false);
      expect(Math.abs(c.x - c.hx)).toBeLessThan(45);
    }
  });
});
