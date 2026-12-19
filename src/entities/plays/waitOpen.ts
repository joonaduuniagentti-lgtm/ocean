/**
 * `waitOpen`: wait still beside the creature and it slowly gets curious (a little wobble and a
 * peek), then opens up and shows its treasure (a clam and its pearl). Swimming off fast close
 * by makes it shut again. A giant clam also breathes while nobody waits: it opens a little way
 * and closes again, slowly.
 */
import { damp } from '../../core/math.ts';
import type { SwimmerInfo } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const WAIT = 1;
const OPEN = 2;
const CLOSE = 3;

export const waitOpen: PlayDef = {
  id: 'waitOpen',
  doc: 'opens up and shows its treasure when a sister waits still beside it',
  trigger: 'wait still next to it',
  params: {
    radius: { min: 30, max: 600, default: 170, doc: 'how close the sister must wait' },
    stillSpeed: { min: 0, max: 200, default: 45, doc: 'counts as still below this speed' },
    waitTime: { min: 0.2, max: 10, default: 1.4, doc: 'seconds of waiting before it opens' },
    openTime: { min: 0.5, max: 30, default: 4, doc: 'seconds it stays open' },
    fastSpeed: { min: 50, max: 1000, default: 260, doc: 'a sister faster than this close by makes it shut' },
    cooldown: { min: 0, max: 30, default: 2, doc: 'seconds before it can open again' },
    sparkleY: { min: -200, max: 200, default: -14, doc: 'height of the treasure above its pivot, for the sparkle' },
    breathe: { min: 0, max: 0.8, default: 0, doc: 'while nobody waits it slowly opens this far and closes again (0 = stays shut)' },
    breatheRate: { min: 0.02, max: 1, default: 0.12, doc: 'slow breaths per second' },
  },

  update(c, p, dt, ctx) {
    const r = p.radius as number;
    let waiting = false;
    let rushing = false;
    for (let i = 0; i < ctx.swimmers.length; i++) {
      const s = ctx.swimmers[i] as SwimmerInfo;
      const d = Math.hypot(s.x - c.x, s.y - c.y);
      if (d > r) continue;
      if (s.speed < (p.stillSpeed as number)) waiting = true;
      if (s.speed > (p.fastSpeed as number)) rushing = true;
    }
    const wait = p.waitTime as number;
    switch (c.mode) {
      case IDLE: {
        // Shut, or breathing: slowly opening a little way and closing again.
        const b = p.breathe as number;
        const rest = b > 0 ? b * (0.5 - 0.5 * Math.cos(ctx.time * (p.breatheRate as number) * Math.PI * 2 + c.x * 0.013)) : 0;
        c.act = damp(c.act, rest, b > 0 ? 2 : 6, dt);
        c.spin = 0;
        if (c.t2 > 0) c.t2 -= dt;
        else if (waiting) {
          c.mode = WAIT;
          c.t = 0;
        }
        break;
      }
      case WAIT: {
        if (!waiting) {
          c.mode = IDLE;
          break;
        }
        c.t += dt;
        const k = Math.min(1, c.t / wait);
        // Getting curious: a wobble and a little peek.
        c.spin = Math.sin(ctx.time * 18) * 0.05 * k;
        c.act = Math.max(c.act - dt, 0.15 * k * (0.6 + 0.4 * Math.sin(ctx.time * 6)));
        if (c.t >= wait) {
          c.mode = OPEN;
          c.t = 0;
          c.spin = 0;
          ctx.played(c);
          ctx.fx.sparkle(c.x, c.y + (p.sparkleY as number) * c.scale, 8);
        }
        break;
      }
      case OPEN:
        c.act = damp(c.act, 1, 9, dt);
        c.t += dt;
        c.px += dt;
        if (c.px > 0.9) {
          c.px = 0;
          ctx.fx.sparkle(c.x, c.y + (p.sparkleY as number) * c.scale, 2);
        }
        if (c.t >= (p.openTime as number) || rushing) {
          c.mode = CLOSE;
          c.t = 0;
        }
        break;
      default:
        c.act = damp(c.act, 0, 8, dt);
        if (c.act < 0.02) {
          c.act = 0;
          c.mode = IDLE;
          c.t2 = p.cooldown as number;
        }
    }
  },

  reset(c) {
    c.mode = IDLE;
    c.act = 0;
    c.spin = 0;
    c.t = 0;
    c.t2 = 0;
  },
};
