import { describe, expect, it } from 'vitest';
import { jellyfish } from '../src/data/species/jellyfish.ts';
import { lanternFish } from '../src/data/species/lanternFish.ts';
import { memberNote } from '../src/entities/plays/bounceGlow.ts';
import { makeWorld, moveSwimmer, tap } from './helpers/creatures.ts';

describe('bounceGlow (jellyfish)', () => {
  /** Swims the lead down onto the jellyfish from above-left, following any bounce. */
  const swimOnto = (w: ReturnType<typeof makeWorld>, j: NonNullable<ReturnType<typeof makeWorld>['creatures'][number]>) => {
    const lead = w.ctx.swimmers[0];
    if (!lead) throw new Error('no lead');
    let x = j.x - 160;
    let y = j.y - 120;
    let vx = 200;
    let vy = 150;
    let glow = 0;
    let pushed = false;
    w.step(2, 1 / 60, () => {
      glow = Math.max(glow, j.act);
      if (j.pushX !== 0 || j.pushY !== 0) pushed = true;
      // After a bounce she flies off with the new velocity, as the swim phase does.
      const b = w.fx.bounces[0];
      if (b) {
        vx = b.vx;
        vy = b.vy;
      }
      x += vx / 60;
      y += vy / 60;
      moveSwimmer(lead, x, y, vx, vy);
    });
    return { glow, pushed };
  };

  it('a sister swimming onto it is not bounced off: it drifts aside, glows, sings its note and counts', () => {
    const w = makeWorld(jellyfish, 1, 2000, 600);
    const j = w.creatures[0];
    if (!j) throw new Error('no jellyfish');
    w.step(0.5);
    const { glow, pushed } = swimOnto(w, j);
    expect(w.fx.bounces.length).toBe(0);
    expect(pushed).toBe(true);
    expect(w.fx.notes).toEqual([memberNote(j, w.pParams)]);
    expect(w.played).toEqual([0]);
    expect(glow).toBeGreaterThan(0.9);
    w.step(2);
    expect(j.act).toBe(0);
  });

  it('with a bounce speed set, a sister swimming onto it bounces off upward', () => {
    const play = jellyfish.play as NonNullable<typeof jellyfish.play>;
    const bouncy = { ...jellyfish, play: { ...play, params: { ...play.params, bounce: 560 } } };
    const w = makeWorld(bouncy, 1, 2000, 600);
    const j = w.creatures[0];
    if (!j) throw new Error('no jellyfish');
    w.step(0.5);
    swimOnto(w, j);
    expect(w.fx.bounces.length).toBe(1);
    expect(w.fx.bounces[0]?.vy).toBeLessThan(-200);
  });

  it('does not bounce a sister floating still when it drifts into her; a tap still makes it sing', () => {
    const w = makeWorld(jellyfish, 1, 2000, 600);
    const j = w.creatures[0];
    const lead = w.ctx.swimmers[0];
    if (!j || !lead) throw new Error('setup');
    moveSwimmer(lead, j.x, j.y - 40, 0, 0);
    w.step(1);
    expect(w.fx.bounces.length).toBe(0);
    expect(tap(w, 0)).toBe(true);
    expect(w.fx.notes.length).toBe(1);
  });

  it('members sing different notes from one pentatonic scale', () => {
    const w = makeWorld(jellyfish, 12, 2000, 600);
    const notes = new Set(w.creatures.map((c) => memberNote(c, w.pParams)));
    expect(notes.size).toBeGreaterThan(2);
    for (const n of notes) expect([0, 2, 4, 7, 9, 12]).toContain(n);
  });
});

describe('lightAttract (lantern fish)', () => {
  it('members gather in a headlamp beam, follow it as it turns, and count once', () => {
    const w = makeWorld(lanternFish, 12, 2000, 600);
    w.step(1);
    const lead = w.ctx.swimmers[0];
    if (!lead) throw new Error('no lead');
    moveSwimmer(lead, 1700, 600, 0, 0);
    lead.lamp = 1;
    lead.lampX = 1750;
    lead.lampY = 580;
    lead.lampDX = 1;
    lead.lampDY = 0;
    w.step(3);
    const gathered = w.creatures.filter((c) => c.mode === 1);
    expect(gathered.length).toBeGreaterThanOrEqual(5);
    expect(w.played.length).toBe(1);
    // They cluster around the spot in the beam.
    const spot = 1750 + 600 * 0.55;
    const mean = gathered.reduce((a, c) => a + c.x, 0) / gathered.length;
    expect(Math.abs(mean - spot)).toBeLessThan(120);
    // Point the lamp up: they follow it.
    lead.lampDX = 0;
    lead.lampDY = -1;
    w.step(3);
    const meanY = w.creatures.filter((c) => c.mode === 1).reduce((a, c, _i, l) => a + c.y / l.length, 0);
    expect(meanY).toBeLessThan(400);
    expect(w.played.length).toBe(1);
  });

  it('drift home when the lamp goes off', () => {
    const w = makeWorld(lanternFish, 10, 2000, 600);
    const lead = w.ctx.swimmers[0];
    if (!lead) throw new Error('no lead');
    lead.lamp = 1;
    lead.lampX = 1750;
    lead.lampY = 600;
    w.step(2);
    expect(w.creatures.some((c) => c.mode === 1)).toBe(true);
    lead.lamp = 0;
    w.step(0.5);
    expect(w.creatures.every((c) => c.mode === 0 && !c.held)).toBe(true);
    expect(w.groups[0]?.busy).toBe(0);
  });
});
