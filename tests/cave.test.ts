import { describe, expect, it } from 'vitest';
import { CaveShape, CAVE_CELL } from '../src/core/cave.ts';
import { CAVE } from '../src/data/caves.ts';
import { SPECIES } from '../src/data/species/index.ts';
import { WORLD } from '../src/data/world.ts';
import { planGroups } from '../src/core/spawnPlan.ts';
import { createMeshOut, edgeLines, fillRock } from '../src/render/caveMesh.ts';
import { BODY_CIRCLES } from '../src/core/swimmerBody.ts';
import type { Body, CollisionResult } from '../src/core/seabed.ts';

const shape = new CaveShape(CAVE);
const ALL = [...CAVE.rooms.map((r) => r.id)];
const hit: CollisionResult = { hit: false, x: 0, y: 0, impact: 0 };

/** Swims a sister's body from point to point the way the game does, and returns how far she got. */
function swim(from: readonly [number, number], to: readonly [number, number], seconds: number): number {
  const b: Body = { x: from[0], y: from[1], vx: 0, vy: 0, angle: 0, facing: 1 };
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    const dx = to[0] - b.x;
    const dy = to[1] - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 60) return 0;
    b.vx += ((dx / d) * 330 - b.vx) * 0.1;
    b.vy += ((dy / d) * 330 - b.vy) * 0.1;
    if (Math.abs(b.vx) > 30) b.facing = Math.sign(b.vx);
    b.angle = Math.max(-1.1, Math.min(1.1, Math.atan2(b.vy, Math.abs(b.vx)))) * b.facing;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    shape.collide(b, BODY_CIRCLES, 1, hit);
  }
  return Math.hypot(to[0] - b.x, to[1] - b.y);
}

describe('the caves', () => {
  it('every room is open water and every passage is wide enough for a sister all the way', () => {
    for (const r of CAVE.rooms) expect(shape.distance(r.x, r.y), r.id).toBeGreaterThan(180);
    for (const p of CAVE.passages) {
      for (let i = 0; i < p.points.length - 1; i++) {
        const [ax, ay] = p.points[i] as readonly [number, number, number];
        const [bx, by] = p.points[i + 1] as readonly [number, number, number];
        for (let t = 0; t <= 1; t += 0.05) expect(shape.distance(ax + (bx - ax) * t, ay + (by - ay) * t)).toBeGreaterThan(140);
      }
    }
  });

  it('a sister swims along every passage both ways without getting stuck', () => {
    for (const p of CAVE.passages) {
      const pts = p.points.filter((q) => q[0] > CAVE.exit.x - 200);
      for (const dir of [pts, [...pts].reverse()]) {
        for (let i = 0; i < dir.length - 1; i++) {
          const a = dir[i] as readonly [number, number, number];
          const b = dir[i + 1] as readonly [number, number, number];
          expect(swim([a[0], a[1]], [b[0], b[1]], 6), `${Math.round(a[0])},${Math.round(a[1])}`).toBe(0);
        }
      }
    }
  });

  it('swimming into a wall slides along it and never ends up in the rock', () => {
    for (let k = 0; k < 60; k++) {
      const r = CAVE.rooms[k % CAVE.rooms.length] as (typeof CAVE.rooms)[number];
      const a = k * 2.399;
      const b: Body = { x: r.x, y: r.y, vx: 0, vy: 0, angle: 0, facing: 1 };
      for (let i = 0; i < 700; i++) {
        b.vx = Math.cos(a) * 330;
        b.vy = Math.sin(a) * 330;
        b.facing = b.vx > 0 ? 1 : -1;
        b.angle = Math.max(-1.1, Math.min(1.1, Math.atan2(b.vy, Math.abs(b.vx)))) * b.facing;
        const px = b.x;
        const py = b.y;
        b.x += b.vx / 60;
        b.y += b.vy / 60;
        shape.collide(b, BODY_CIRCLES, 1, hit);
        // No throwing about: a frame never moves her much further than she swims.
        expect(Math.hypot(b.x - px, b.y - py)).toBeLessThan(40);
      }
      expect(shape.distance(b.x, b.y), `${r.id} ${k}`).toBeGreaterThan(8);
    }
  });

  it('a closed door is solid and an open one is not', () => {
    const d = { ...CAVE.door, on: true };
    const s = new CaveShape(CAVE);
    s.blocks.push(d);
    expect(s.distance(d.x, d.y)).toBeLessThan(0);
    // It closes the passage from wall to wall.
    for (let y = d.y - 500; y < d.y + 500; y += 10) if (s.rockAt(d.x, y) > 0) expect(s.distance(d.x, y)).toBeLessThan(0);
    d.on = false;
    expect(s.distance(d.x, d.y)).toBeGreaterThan(140);
  });

  it('floors and roofs are where the rock begins', () => {
    for (const r of CAVE.rooms) {
      const f = shape.floorAt(r.x, r.y);
      const c = shape.ceilingAt(r.x, r.y);
      expect(Math.abs(shape.rockAt(r.x, f))).toBeLessThan(12);
      expect(Math.abs(shape.rockAt(r.x, c))).toBeLessThan(12);
      expect(f - c).toBeGreaterThan(400);
    }
  });

  it('creatures of the caves start in open water, and more than one kind lives there', () => {
    const kinds = SPECIES.filter((s) => s.habitat.caves);
    expect(kinds.length).toBeGreaterThan(2);
    for (const s of kinds) {
      const groups = planGroups(s, WORLD, () => 0).filter((g) => g.x >= CAVE.x0);
      expect(groups.length, s.id).toBe(s.habitat.caves?.groups);
      for (const g of groups) for (const h of g.homes) expect(shape.distance(h.x, h.y), `${s.id} ${Math.round(h.x)},${Math.round(h.y)}`).toBeGreaterThan(20);
    }
  });

  it('the gates lead from water to water: in at the reef, out in front of the same mouth', () => {
    const { entrance, exit } = WORLD.cave;
    expect(shape.distance(entrance.toX, entrance.toY)).toBeGreaterThan(200);
    expect(shape.distance(entrance.toX - 230, entrance.toY + 50)).toBeGreaterThan(120);
    // Coming in she is well clear of the line that leads out again.
    expect(entrance.toX - (exit.swimX as number)).toBeGreaterThan(600);
    expect(Math.hypot(exit.toX - entrance.x, exit.toY - entrance.y)).toBeLessThan(200);
    expect(shape.distance((exit.swimX as number) - 60, exit.y)).toBeGreaterThan(150);
  });

  it('the way to the key and from it to the door never needs the door', () => {
    // Flood the water with the door closed: every room but the vault is reached from the gate.
    const s = new CaveShape(CAVE);
    s.blocks.push({ ...CAVE.door, on: true });
    const step = 48;
    const seen = new Set<string>();
    const todo: [number, number][] = [[Math.round(CAVE.entrance.toX / step), Math.round(CAVE.entrance.toY / step)]];
    while (todo.length > 0) {
      const [i, j] = todo.pop() as [number, number];
      const k = `${i},${j}`;
      if (seen.has(k) || !s.contains(i * step, j * step) || s.distance(i * step, j * step) < 40) continue;
      seen.add(k);
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    const reached = ALL.filter((id) => {
      const r = CAVE.rooms.find((q) => q.id === id) as (typeof CAVE.rooms)[number];
      return seen.has(`${Math.round(r.x / step)},${Math.round(r.y / step)}`);
    });
    expect(reached).toEqual(ALL.filter((id) => id !== 'vault'));
    expect(seen.has(`${Math.round(CAVE.key.x / step)},${Math.round(CAVE.key.y / step)}`)).toBe(true);
  });

  it('the drawn rock covers exactly the rock', () => {
    const f = { cols: 9, rows: 9, x0: 0, y0: 0, v: new Float32Array(81) };
    // A round hole of water, radius 70, in the middle.
    for (let i = 0; i < 81; i++) f.v[i] = 70 - Math.hypot((i % 9) * CAVE_CELL - 96, Math.floor(i / 9) * CAVE_CELL - 96);
    const m = createMeshOut();
    fillRock(f, 0, 8, 0, 8, m);
    let area = 0;
    for (let i = 0; i < m.tri.length; i += 3) {
      const [a, b, c] = [m.tri[i] as number, m.tri[i + 1] as number, m.tri[i + 2] as number];
      const X = m.xs;
      const Y = m.ys;
      area += Math.abs(((X[b] as number) - (X[a] as number)) * ((Y[c] as number) - (Y[a] as number)) - ((X[c] as number) - (X[a] as number)) * ((Y[b] as number) - (Y[a] as number))) / 2;
    }
    // (Whole cells overlap by a hair, so the sum is a little more.)
    const share = area / (192 * 192 - Math.PI * 70 * 70);
    expect(share).toBeGreaterThan(0.99);
    expect(share).toBeLessThan(1.1);
    const lines = edgeLines(f);
    expect(lines.length).toBe(1);
    const l = lines[0] as (typeof lines)[number];
    expect(l.closed).toBe(true);
    // The normals point into the hole.
    for (let i = 0; i < l.xs.length; i++) expect((96 - (l.xs[i] as number)) * (l.nx[i] as number) + (96 - (l.ys[i] as number)) * (l.ny[i] as number)).toBeGreaterThan(40);
  });
});
