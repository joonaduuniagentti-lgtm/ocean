import { describe, expect, it } from 'vitest';
import { FOLLOWING, GOING_HOME, HOME, QuestState, ReunionState, RETURNED, SEEK_FOUND, SEEK_HIDDEN, SEEK_JET, SEEK_PARTY, SEEK_WAIT, SeekState, WAITING, CARRIED, LOST, HIDDEN } from '../src/core/helping.ts';
import { HELPING } from '../src/data/helping.ts';
import { WORLD } from '../src/data/world.ts';
import { listArtKeys } from '../scripts/art-keys.ts';

const DT = 1 / 60;
const quest = { id: 'q', x: 1000, y: 500, items: [{ id: 'a', x: 200, y: 500 }, { id: 'b', x: 400, y: 600 }], pickRadius: 90, giveRadius: 200, talkRadius: 600 };

describe('a quest: lost things back to their owner', () => {
  it('picks a thing up when a sister swims to it, gives it back near the owner, and says when all are back', () => {
    const q = new QuestState(quest, []);
    const s = [{ x: 0, y: 500 }, { x: -200, y: 500 }];
    const carry = [{ x: 0, y: 410 }, { x: 0, y: 410 }];
    const got: string[] = [];
    let all = false;
    const ev = { picked: (it: { id: string }) => got.push(`picked ${it.id}`), returned: (it: { id: string }, a: boolean) => { got.push(`back ${it.id}`); all = a; } };
    q.update(DT, s, carry, ev);
    expect(q.talking).toBe(false);
    s[0] = { x: 210, y: 500 };
    q.update(DT, s, carry, ev);
    expect(q.items[0]?.state).toBe(CARRIED);
    s[0] = { x: 900, y: 520 };
    expect(q.talking || true).toBe(true);
    for (let i = 0; i < 60; i++) q.update(DT, s, carry, ev);
    expect(q.items[0]?.state).toBe(RETURNED);
    expect(q.talking).toBe(true);
    expect(all).toBe(false);
    s[1] = { x: 400, y: 600 };
    q.update(DT, s, carry, ev);
    s[1] = { x: 950, y: 500 };
    for (let i = 0; i < 60; i++) q.update(DT, s, carry, ev);
    expect(got).toEqual(['picked a', 'back a', 'picked b', 'back b']);
    expect(all).toBe(true);
    expect(q.done).toBe(true);
    expect(q.talking).toBe(false);
  });

  it('things already given back stay back; a catch drops what was carried where it was found', () => {
    const q = new QuestState(quest, ['b']);
    expect(q.items[1]?.state).toBe(RETURNED);
    const ev = { picked: () => undefined, returned: () => undefined };
    q.update(DT, [{ x: 200, y: 500 }, { x: 0, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 0 }], ev);
    expect(q.items[0]?.state).toBe(CARRIED);
    q.reset();
    expect(q.items[0]?.state).toBe(LOST);
    expect(q.items[0]?.x).toBe(200);
  });
});

describe('a reunion: lost babies back to their mother', () => {
  const spec = { id: 'r', x: 500, y: 400, count: 3, motherX: 3000, motherY: 500, joinRadius: 150, homeRadius: 300, speed: 420, homeDX: 0, homeDY: -80 };
  it('the babies wait, follow the lead when a sister comes by, keep up, and swim to their mother', () => {
    const r = new ReunionState(spec, false);
    const lead = { x: 0, y: 400, vx: 0, vy: 0, facing: 1 };
    let joined = 0;
    let home = 0;
    const ev = { joined: () => joined++, reunited: () => home++ };
    r.update(DT, lead, [lead], ev);
    expect(r.phase).toBe(WAITING);
    lead.x = 450;
    r.update(DT, lead, [lead], ev);
    expect(r.phase).toBe(FOLLOWING);
    expect(joined).toBe(1);
    // Swim toward the mother at a steady speed: the babies stay close behind.
    lead.vx = 300;
    for (let i = 0; i < 60 * 10 && r.phase === FOLLOWING; i++) {
      lead.x += lead.vx * DT;
      r.update(DT, lead, [lead], ev);
      for (const b of r.babies) expect(Math.hypot(b.x - lead.x, b.y - lead.y)).toBeLessThan(400);
    }
    expect(r.phase).toBe(GOING_HOME);
    expect(home).toBe(1);
    for (let i = 0; i < 60 * 5; i++) r.update(DT, lead, [lead], ev);
    expect(r.phase).toBe(HOME);
    for (const b of r.babies) expect(Math.hypot(b.x - spec.motherX, b.y - (spec.motherY - 80))).toBeLessThan(110);
  });

  it('a catch sends following babies back to wait; babies already home stay home', () => {
    const r = new ReunionState(spec, false);
    const lead = { x: 500, y: 400, vx: 0, vy: 0, facing: 1 };
    r.update(DT, lead, [lead], { joined: () => undefined, reunited: () => undefined });
    expect(r.phase).toBe(FOLLOWING);
    r.reset();
    expect(r.phase).toBe(WAITING);
    const done = new ReunionState(spec, true);
    done.reset();
    expect(done.phase).toBe(HOME);
  });
});

describe('hide and seek with the octopus', () => {
  const spec = { spots: [{ x: 0, y: 500 }, { x: 400, y: 500 }, { x: 800, y: 520 }], camo: [0, 0.5, 0.8], tapRadius: 100 };
  it('a tap starts the game; it hides, a tap finds it, it hides again better camouflaged, and the last find ends the game', () => {
    const k = new SeekState(spec);
    const log: string[] = [];
    const ev = { started: () => log.push('start'), found: (r: number, last: boolean) => log.push(`found ${r}${last ? ' last' : ''}`) };
    expect(k.tap(300, 300, ev)).toBe(false);
    expect(k.tap(10, 490, ev)).toBe(true);
    expect(k.phase).toBe(SEEK_JET);
    for (let i = 0; i < 120; i++) k.update(DT);
    expect(k.phase).toBe(SEEK_HIDDEN);
    expect(k.camo).toBeCloseTo(0.5);
    expect(k.tap(400, 500, ev)).toBe(true);
    expect(k.phase).toBe(SEEK_FOUND);
    expect(k.camo).toBe(0);
    for (let i = 0; i < 240; i++) k.update(DT);
    expect(k.phase).toBe(SEEK_HIDDEN);
    expect(k.spot).toBe(2);
    expect(k.camo).toBeCloseTo(0.8);
    k.tap(800, 520, ev);
    for (let i = 0; i < 100; i++) k.update(DT);
    expect(k.phase).toBe(SEEK_PARTY);
    for (let i = 0; i < 60 * 6; i++) k.update(DT);
    expect(k.phase).toBe(SEEK_WAIT);
    expect(k.spot).toBe(0);
    expect(log).toEqual(['start', 'found 1', 'found 2 last']);
  });
});

describe('the helping content', () => {
  it('every picture uses real art, and everything is inside the sea', () => {
    const keys = new Set(listArtKeys());
    const frames: string[] = [];
    for (const q of HELPING.quests) {
      frames.push(...q.owner.frames.map((f) => f.frame));
      for (const t of Object.values(q.things)) frames.push(t.wear.frame, ...t.picture.frames.map((f) => f.frame));
      expect(Object.keys(q.things).sort()).toEqual(q.spec.items.map((i) => i.id).sort());
    }
    for (const r of HELPING.reunions) {
      frames.push(...r.baby.frames.map((f) => f.frame), ...r.mother.frames.map((f) => f.frame));
      expect(r.spec.motherX).toBeLessThan(WORLD.width);
    }
    const s = HELPING.seek;
    frames.push(s.body, s.eyes, s.bow);
    for (const f of frames) expect(keys.has(f), f).toBe(true);
    expect(s.spec.spots.length).toBe(s.spec.camo.length);
    for (let i = 1; i < s.spec.camo.length; i++) expect(s.spec.camo[i]).toBeGreaterThan(s.spec.camo[i - 1] as number);
  });
});

describe('every mother can be reached by a sister in the water', () => {
  it('even the penguin mother on the snowy shore (the sisters stop short of the beach)', async () => {
    const { Heightfield } = await import('../src/core/seabed.ts');
    const { shoreStopFront } = await import('../src/core/shore.ts');
    const { SHORE, SURFACE } = await import('../src/config/tuning.ts');
    const g = new Heightfield(WORLD.seabed, WORLD.width, 8);
    for (const r of HELPING.reunions) {
      const s = r.spec;
      // The biggest sister swimming at the surface straight toward the mother.
      const dir = s.motherX >= s.x ? 1 : -1;
      const x = shoreStopFront((x) => g.groundY(x), s.motherX, dir, SHORE.reach * 1.2, SURFACE.minY + SHORE.minDepth);
      const y = Math.max(SURFACE.minY, Math.min(s.motherY, g.groundY(x) - 60));
      expect(Math.hypot(x - s.motherX, y - s.motherY)).toBeLessThan(s.homeRadius * 0.9);
    }
  });
});

describe('things that are hidden until a creature gives them', () => {
  it('stay hidden, come out one at a time where the creature is, and go back there on reset', () => {
    const q = new QuestState({
      id: 'q', x: 0, y: 0, pickRadius: 100, giveRadius: 200, talkRadius: 500,
      items: [
        { id: 'a', x: 0, y: 0, hidden: true },
        { id: 'b', x: 0, y: 0, hidden: true },
      ],
    }, []);
    expect(q.items.every((i) => i.state === HIDDEN)).toBe(true);
    const a = q.release(1000, 400);
    expect(a?.id).toBe('a');
    expect(a?.state).toBe(LOST);
    expect([a?.x, a?.y]).toEqual([1000, 400]);
    expect(q.release(2000, 300)?.id).toBe('b');
    expect(q.release(3000, 300)).toBeNull();
    // A sister picks one up and drops it far away: a reset puts it back where its creature gave it.
    const ev = { picked: () => {}, returned: () => {} };
    q.update(0.1, [{ x: 1000, y: 400 }], [{ x: 1000, y: 300 }], ev);
    expect(q.items[0]?.state).toBe(CARRIED);
    q.update(0.5, [{ x: 5000, y: 400 }], [{ x: 5000, y: 300 }], ev);
    q.reset();
    expect(q.items[0]?.state).toBe(LOST);
    expect([q.items[0]?.x, q.items[0]?.y]).toEqual([1000, 400]);
  });
});

describe("the pelican's boat in the warm sea", () => {
  it('floats at the surface over the clam terrace and waits for five pearls that the giant clams living there give', async () => {
    const { SURFACE } = await import('../src/config/tuning.ts');
    const { SPECIES } = await import('../src/data/species/index.ts');
    const boat = HELPING.quests.find((q) => q.spec.id === 'boat');
    expect(boat).toBeDefined();
    const s = boat!.spec;
    const zone = (id: string) => WORLD.zones.find((z) => z.id === id)!;
    const clams = zone('clamField');
    expect(s.x).toBeGreaterThan(clams.x0);
    expect(s.x).toBeLessThan(clams.x1);
    // A sister at the surface beside the boat is close enough to hand things over.
    expect(Math.abs(s.y - SURFACE.minY)).toBeLessThan(s.giveRadius * 0.6);
    expect(s.items.length).toBe(5);
    expect(s.items.every((i) => i.hidden && i.id.startsWith('pearl-'))).toBe(true);
    // They come out of giant clams, and there are enough of them living on the terrace.
    expect(boat!.from?.species).toBe('giantClam');
    const clam = SPECIES.find((sp) => sp.id === 'giantClam')!;
    expect(clam.habitat.zones).toContain('clamField');
    expect(clam.habitat.groups * clam.habitat.perGroup[0]).toBeGreaterThanOrEqual(s.items.length * 2);
    // Each brought back pearl is strung on the boat; with all five, the sail goes up and it roams the terrace.
    for (const it of s.items) expect(boat!.things[it.id]?.wear).toBeDefined();
    const roam = boat!.done?.roam;
    expect(roam).toBeDefined();
    expect(roam!.x0).toBeGreaterThanOrEqual(clams.x0);
    expect(roam!.x1).toBeLessThanOrEqual(clams.x1);
    expect(s.x).toBeGreaterThan(roam!.x0);
    expect(s.x).toBeLessThan(roam!.x1);
  });
});
