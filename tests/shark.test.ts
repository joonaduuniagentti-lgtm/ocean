import { describe, expect, it } from 'vitest';
import { createShark, resetShark, sharkSees, stepShark, type SharkInput, type SharkState, type SharkTarget, type SharkWorld } from '../src/core/shark.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { SHARK } from '../src/config/tuning.ts';

const p = SHARK;
const DT = 1 / 30;

function setup(targets: SharkTarget[] = [{ x: 3000, y: 600, visible: true }, { x: 2750, y: 640, visible: true }]) {
  const world: SharkWorld = { x0: 700, x1: 7000, top: 0, bottom: 26 * 90, groundY: () => 3000 };
  const input: SharkInput = {
    dt: DT,
    calm: false,
    targets,
    view: { left: 2400, top: 260, width: 1280, height: 720 },
    guardX: new Float64Array(4),
    guardY: new Float64Array(4),
    guardR: new Float64Array(4),
    guardCount: 0,
    canVisit: true,
  };
  const s = createShark(p);
  return { s, input, world, rng: mulberry32(9) };
}

type Rig = ReturnType<typeof setup>;

function run(r: Rig, seconds: number, each?: (s: SharkState, t: number) => void): void {
  for (let t = 0; t < seconds; t += DT) {
    // The view follows the lead.
    const lead = r.input.targets[0] as SharkTarget;
    r.input.view.left = lead.x - 640;
    r.input.view.top = lead.y - 360;
    stepShark(r.s, r.input, p, r.world, r.rng);
    each?.(r.s, t);
  }
}

/** Puts the shark into a phase at a spot, as if it got there by itself. */
function place(r: Rig, phase: SharkState['phase'], x: number, y: number, heading: number, speed = p.patrolSpeed): void {
  r.s.phase = phase;
  r.s.t = 0;
  r.s.x = x;
  r.s.y = y;
  r.s.heading = heading;
  r.s.speed = speed;
  r.s.visitT = 0;
  r.s.passDir = Math.cos(heading) >= 0 ? 1 : -1;
  r.s.passX = x + r.s.passDir * 3000;
  r.s.entryY = y;
}

describe('shark visits', () => {
  it('never comes in the first 75 s of a dive, then warns before it appears', () => {
    const r = setup();
    const phases: string[] = [];
    run(r, 74.5, (s) => phases.push(s.phase));
    expect(new Set(phases)).toEqual(new Set(['away']));
    // The warning lasts about four seconds and the shark is off screen meanwhile.
    let warned = 0;
    run(r, 8, (s) => {
      if (s.phase === 'warning') {
        warned += DT;
        expect(s.x < r.input.view.left || s.x > r.input.view.left + r.input.view.width).toBe(true);
      }
    });
    expect(warned).toBeGreaterThan(p.warningTime - 0.6);
    expect(warned).toBeLessThan(p.warningTime + 0.2);
  });

  it('waits while the sisters are out of reach, and never comes in calm mode', () => {
    const r = setup();
    r.input.canVisit = false;
    run(r, 120);
    expect(r.s.phase).toBe('away');
    const c = setup();
    c.input.calm = true;
    run(c, 400, (s) => expect(s.phase).toBe('away'));
  });

  it('leaves after a visit with nobody in sight and comes back after 45-90 s', () => {
    const r = setup([{ x: 3000, y: 600, visible: false }]);
    resetShark(r.s, p);
    r.s.nextVisit = 0;
    let left = -1;
    let back = -1;
    run(r, 200, (s, t) => {
      if (left < 0 && s.phase === 'away' && t > 1) left = t;
      if (left > 0 && back < 0 && s.phase === 'warning') back = t;
    });
    expect(left).toBeGreaterThan(p.warningTime + p.visitTime - 1);
    expect(back - left).toBeGreaterThanOrEqual(p.intervalMin - 0.1);
    expect(back - left).toBeLessThanOrEqual(p.intervalMax + 0.1);
  });

  it('turning calm mode on sends a visiting shark away', () => {
    const r = setup();
    place(r, 'chase', 2600, 600, 0, p.chaseSpeed);
    r.input.calm = true;
    run(r, 0.1);
    expect(r.s.phase).toBe('leave');
  });
});

describe('shark vision', () => {
  it('sees ahead in its cone, not behind it, and not hidden sisters', () => {
    const { s } = setup();
    s.x = 2000;
    s.y = 600;
    s.heading = 0;
    expect(sharkSees(s, { x: 2500, y: 620, visible: true }, p.visionRange, p.visionHalfAngle, p)).toBe(true);
    expect(sharkSees(s, { x: 1700, y: 600, visible: true }, p.visionRange, p.visionHalfAngle, p)).toBe(false);
    expect(sharkSees(s, { x: 2500, y: 620, visible: false }, p.visionRange, p.visionHalfAngle, p)).toBe(false);
    expect(sharkSees(s, { x: 2300, y: 1200, visible: true }, p.visionRange, p.visionHalfAngle, p)).toBe(false);
  });

  it('a patrolling shark notices a sister in front, pauses, then chases', () => {
    const r = setup([{ x: 3000, y: 600, visible: true }]);
    place(r, 'patrol', 2500, 600, 0);
    const seen: string[] = [];
    run(r, 2.5, (s) => seen.push(s.phase));
    expect(seen[0]).toBe('notice');
    const noticeFrames = seen.filter((x) => x === 'notice').length;
    expect(noticeFrames * DT).toBeGreaterThan(p.noticeTime - 0.1);
    expect(seen).toContain('chase');
  });

  it('passing behind a patrolling shark is safe', () => {
    const r = setup([{ x: 2300, y: 600, visible: true }]);
    place(r, 'patrol', 2600, 600, 0);
    run(r, 3, (s) => expect(s.phase).toBe('patrol'));
  });
});

describe('shark chase', () => {
  it('catches a sister who flees in a straight line', () => {
    const t: SharkTarget = { x: 2900, y: 600, visible: true };
    const r = setup([t]);
    place(r, 'chase', 2500, 600, 0, p.chaseSpeed * 0.8);
    let caught = false;
    run(r, 12, (s) => {
      if (s.phase !== 'caught') t.x += 340 * DT;
      else caught = true;
    });
    expect(caught).toBe(true);
    expect(r.s.caught).toBe(0);
  });

  it('turns clumsily: dodging sideways when it comes close works far better than a straight dash', () => {
    const catchTime = (dodge: boolean): number => {
      const t: SharkTarget = { x: 3300, y: 900, visible: true };
      const r = setup([t]);
      place(r, 'chase', 2600, 900, 0, p.chaseSpeed);
      let dodgeT = 0;
      let dir = 1;
      let caughtAt = Number.POSITIVE_INFINITY;
      run(r, 20, (s, time) => {
        if (s.phase === 'caught') {
          caughtAt = Math.min(caughtAt, time);
          return;
        }
        const mx = s.x + Math.cos(s.heading) * p.mouth;
        const my = s.y + Math.sin(s.heading) * p.mouth;
        if (dodge && dodgeT <= 0 && Math.hypot(t.x - mx, t.y - my) < 380) {
          // Swerve across its path, to the side it is not turning to.
          dodgeT = 0.9;
          dir = Math.sin(Math.atan2(t.y - s.y, t.x - s.x) - s.heading) >= 0 ? 1 : -1;
          dir = -dir;
        }
        if (dodgeT > 0) {
          dodgeT -= DT;
          const a = s.heading + dir * 1.9;
          t.x += Math.cos(a) * 340 * DT;
          t.y += Math.sin(a) * 340 * DT;
        } else {
          const a = Math.atan2(t.y - s.y, t.x - s.x);
          t.x += Math.cos(a) * 340 * DT;
          t.y += Math.sin(a) * 340 * DT;
        }
        t.y = Math.max(200, Math.min(2000, t.y));
      });
      return caughtAt;
    };
    const straight = catchTime(false);
    const dodging = catchTime(true);
    expect(straight).toBeLessThan(12);
    expect(dodging).toBeGreaterThan(Math.min(20, straight * 2));
  });

  it('loses hidden sisters, sniffs around and leaves after about five seconds', () => {
    const t: SharkTarget = { x: 3000, y: 600, visible: true };
    const r = setup([t]);
    place(r, 'chase', 2500, 600, 0, p.chaseSpeed * 0.6);
    run(r, 0.3);
    t.visible = false;
    const phases: string[] = [];
    let leftAt = -1;
    run(r, 12, (s, time) => {
      phases.push(s.phase);
      if (leftAt < 0 && s.phase === 'leave') leftAt = time;
    });
    expect(phases).toContain('search');
    expect(leftAt).toBeGreaterThan(p.giveUpTime - 0.5);
    expect(leftAt).toBeLessThan(p.giveUpTime + 1);
    expect(phases[phases.length - 1]).toBe('away');
  });

  it('never goes below 26 m, even after a sister in the deep', () => {
    const t: SharkTarget = { x: 3000, y: 3200, visible: true };
    const r = setup([t]);
    place(r, 'chase', 2600, 2000, 0.8, p.chaseSpeed);
    run(r, 10, (s) => expect(s.y + p.halfHeight).toBeLessThanOrEqual(p.maxY + 0.01));
  });

  it('keeps away from a guard (dolphin) and leaves', () => {
    const r = setup([{ x: 3000, y: 300, visible: true }]);
    place(r, 'chase', 2700, 320, 0, p.chaseSpeed);
    r.input.guardX[0] = 2900;
    r.input.guardY[0] = 300;
    r.input.guardR[0] = 500;
    r.input.guardCount = 1;
    run(r, 0.1);
    expect(r.s.phase).toBe('leave');
    run(r, 4);
    expect(Math.cos(r.s.heading)).toBeLessThan(-0.5);
    expect(r.s.x).toBeLessThan(2900);
  });

  it('allocates nothing per step', () => {
    const r = setup();
    place(r, 'patrol', 2500, 600, 0);
    const before = process.memoryUsage().heapUsed;
    run(r, 60);
    // Generous bound: no per-step objects.
    expect(process.memoryUsage().heapUsed - before).toBeLessThan(2_000_000);
  });
});
