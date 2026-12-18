/**
 * Runs the shark during a dive (DESIGN §9): feeds the pure state machine (src/core/shark.ts)
 * with the sisters, hide zones, guards and calm mode, and shows the result: the shark itself,
 * its shadow and the edge indicator during the warning, small fish darting into cover, the
 * sisters hiding (faded, worried, peeking at it) or startled, and the tension audio hook.
 */
import type { Atmosphere } from '../core/atmosphere.ts';
import { mixRgb, scaleRgb } from '../core/color.ts';
import { clamp, clamp01, damp } from '../core/math.ts';
import { createShark, resetShark, sharkPresent, stepShark, type SharkInput, type SharkPhase, type SharkState, type SharkTarget, type SharkWorld } from '../core/shark.ts';
import type { Heightfield } from '../core/seabed.ts';
import { hideZoneAt } from '../core/world/hide.ts';
import type { WorldDef } from '../core/world/types.ts';
import { UNITS_PER_METRE } from '../core/world/expand.ts';
import { SHARK, SHARK_FX } from '../config/tuning.ts';
import type { Swimmer } from '../entities/swimmer/Swimmer.ts';
import type { SharkView } from '../entities/shark/SharkView.ts';
import type { View } from '../render/View.ts';
import type { AudioHooks } from './audio.ts';
import type { CreatureSystem } from './CreatureSystem.ts';

/** How the overlay shows the edge indicator. */
export interface SharkAlert {
  setSharkAlert(on: boolean, side: number, yFraction: number): void;
}

/** Most body circles of a sister used for the bite. */
const BODY_POINTS = 8;

const TENSION: Record<SharkPhase, number> = {
  away: 0, warning: 0.45, patrol: 0.55, notice: 0.8, chase: 1, lunge: 1, search: 0.65, leave: 0.25, caught: 1,
};

export class SharkDirector {
  readonly state: SharkState = createShark(SHARK);
  readonly view: SharkView;
  /** The two sisters as the shark sees them, with their bodies as circles for the bite. */
  readonly targets: SharkTarget[] = [
    { x: 0, y: 0, visible: false, pts: new Float64Array(BODY_POINTS * 3), npts: 0 },
    { x: 0, y: 0, visible: false, pts: new Float64Array(BODY_POINTS * 3), npts: 0 },
  ];
  private readonly pt = { x: 0, y: 0 };
  /** Both sisters are in hide zones. */
  bothHidden = false;
  /** Each sister in a hide zone this frame (lead, follower). */
  private readonly hidden = [false, false];
  private readonly sw: (Swimmer | null)[] = [null, null];
  /** Index of the sister caught this frame, or -1. */
  caught = -1;
  private readonly input: SharkInput;
  private readonly sworld: SharkWorld;
  private alarm = 0;
  private reported = false;
  private alertSide = 0;
  private alertY = -1;
  private alertOn = false;
  /** Colour as drawn under the light pass (the shadow is behind it). */
  lift: (color: number, y: number) => number = (c) => c;

  constructor(
    private readonly world: WorldDef,
    ground: Heightfield,
    private readonly atm: Atmosphere,
    view: SharkView,
    private readonly alert: SharkAlert,
    private readonly audio: AudioHooks,
    private readonly random: () => number = Math.random,
  ) {
    this.view = view;
    const p = world.sharkPatrol;
    this.sworld = {
      x0: p.x0,
      x1: p.x1,
      top: p.top * UNITS_PER_METRE,
      bottom: p.bottom * UNITS_PER_METRE,
      groundY: (x) => ground.groundY(x),
    };
    this.input = {
      dt: 0,
      calm: false,
      targets: this.targets,
      view: { left: 0, top: 0, width: 1280, height: 720 },
      guardX: new Float64Array(8),
      guardY: new Float64Array(8),
      guardR: new Float64Array(8),
      guardCount: 0,
      canVisit: false,
    };
  }

  /** A new dive (or a catch): no shark for a while, nothing showing. */
  resetDive(): void {
    resetShark(this.state, SHARK);
    this.view.hide();
    this.view.setShadow(false, 0, 0, 1, 0, 0);
    this.setAlert(false, 0, 0.5);
    this.alarm = 0;
    this.reported = false;
    this.caught = -1;
    this.bothHidden = false;
    this.hidden[0] = false;
    this.hidden[1] = false;
    this.audio.setTension(0);
  }

  /** Whether the shark may be at a point: inside its patrol area and in a zone that allows it. */
  allowed(x: number, y: number): boolean {
    const p = this.world.sharkPatrol;
    const d = y / UNITS_PER_METRE;
    if (x < p.x0 || x > p.x1 || d < p.top || d > p.bottom) return false;
    for (const z of this.world.zones) if (!z.shark && x >= z.x0 && x <= z.x1 && d >= z.top && d <= z.bottom) return false;
    return true;
  }

  get present(): boolean {
    return sharkPresent(this.state);
  }

  get phase(): SharkPhase {
    return this.state.phase;
  }

  /** Is the shark around (warning to leaving), so hiding matters. */
  get around(): boolean {
    return this.state.phase !== 'away';
  }

  update(dt: number, view: View, lead: Swimmer, follower: Swimmer, creatures: CreatureSystem, calm: boolean): void {
    const zones = this.world.hideZones;
    const leadHidden = hideZoneAt(zones, lead.x, lead.y) >= 0;
    const folHidden = hideZoneAt(zones, follower.x, follower.y) >= 0;
    this.bothHidden = leadHidden && folHidden;
    this.hidden[0] = leadHidden;
    this.hidden[1] = folHidden;
    const sw = this.sw;
    sw[0] = lead;
    sw[1] = follower;
    let canVisit = true;
    for (let i = 0; i < 2; i++) {
      const s = sw[i] as Swimmer;
      const t = this.targets[i] as SharkTarget;
      t.x = s.x;
      t.y = s.y;
      // Her body circles in the world, for the contact test.
      const pts = t.pts as Float64Array;
      const n = Math.min(BODY_POINTS, s.circles.length);
      for (let k = 0; k < n; k++) {
        const c = s.circles[k] as { ox: number; oy: number; r: number };
        s.localToWorld(c.ox, c.oy, this.pt);
        pts[k * 3] = this.pt.x;
        pts[k * 3 + 1] = this.pt.y;
        pts[k * 3 + 2] = c.r * s.scale;
      }
      t.npts = n;
      const ok = this.allowed(s.x, s.y);
      if (!ok) canVisit = false;
      // The shark only ever hunts the sister the player steers (the lead, target 0): the one
      // trailing behind can always get away. Hiding the lead is enough.
      t.visible = i === 0 && ok && !leadHidden && !creatures.guarded(s.x, s.y);
    }
    const inp = this.input;
    inp.dt = dt;
    inp.calm = calm;
    inp.canVisit = canVisit;
    inp.view.left = view.left;
    inp.view.top = view.top;
    inp.view.width = view.width;
    inp.view.height = view.height;
    inp.guardCount = creatures.guardPoints(inp.guardX, inp.guardY, inp.guardR);
    const before = this.state.phase;
    stepShark(this.state, inp, SHARK, this.sworld, this.random);
    const s = this.state;
    if (before === 'away' && s.phase === 'warning') this.audio.cue('sharkWarning');

    // Catch.
    this.caught = -1;
    if (s.phase === 'caught' && !this.reported) {
      this.reported = true;
      this.caught = s.caught;
      this.audio.cue('caught');
    }

    // Small fish dart into cover while the shark is around.
    const wantAlarm = s.phase === 'away' || s.phase === 'leave' ? 0 : 1;
    this.alarm = damp(this.alarm, wantAlarm, 3, dt);
    creatures.alarm = this.alarm > 0.05 ? this.alarm : 0;
    this.audio.setTension(TENSION[s.phase]);

    // The shark, or its shadow and the edge indicator during the warning.
    if (this.present) {
      const tint = mixRgb(0xffffff, this.atm.tint(s.x, Math.max(0, s.y)), SHARK_FX.tintAmount);
      const tgt = this.targets[Math.max(0, s.target)] as SharkTarget;
      this.view.update(s, dt, tint, tgt.x, tgt.y, view.time);
    } else {
      this.view.hide();
    }
    if (s.phase === 'warning') {
      const u = clamp01(s.t / SHARK.warningTime);
      // It circles round in the distance toward the side it will come from.
      const from = s.side < 0 ? view.width + 260 : -260;
      const to = s.side < 0 ? -260 : view.width + 260;
      const x = from + (to - from) * u;
      const wy = Math.max(0, view.top + view.height * 0.3);
      const water = this.atm.waterColor(view.left + view.width / 2, wy);
      this.view.setShadow(true, x, view.height * 0.3, s.side < 0 ? -1 : 1, SHARK_FX.shadowAlpha * Math.sin(Math.PI * u), this.lift(scaleRgb(water, 0.55), wy));
    } else {
      this.view.setShadow(false, 0, 0, 1, 0, 0);
    }
    const offScreen = s.x < view.left || s.x > view.left + view.width;
    const showAlert = s.phase === 'warning' || (this.present && offScreen && s.phase !== 'leave' && s.phase !== 'caught');
    const side = s.phase === 'warning' ? s.side : s.x < view.left ? -1 : 1;
    this.setAlert(showAlert, side, clamp((s.y - view.top) / view.height, 0.2, 0.8));
  }

  /** How a sister feels about the shark: 0 none, 1 hiding (worried, peeking), 2 scared (startled). */
  moodFor(s: Swimmer): number {
    if (!this.around) return 0;
    const i = this.sw.indexOf(s);
    if (i >= 0 && this.hidden[i]) return 1;
    const st = this.state;
    if (this.present && (st.phase === 'notice' || st.phase === 'chase' || st.phase === 'lunge' || st.phase === 'caught')) {
      if (Math.hypot(st.x - s.x, st.y - s.y) < SHARK_FX.startleRadius) return 2;
    }
    return 0;
  }

  private setAlert(on: boolean, side: number, y: number): void {
    if (on === this.alertOn && side === this.alertSide && Math.abs(y - this.alertY) < 0.01) return;
    this.alertOn = on;
    this.alertSide = side;
    this.alertY = y;
    this.alert.setSharkAlert(on, side, y);
  }
}
