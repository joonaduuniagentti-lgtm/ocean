/**
 * Helping in the sea, in the scene (see src/core/helping.ts and src/data/helping.ts): draws the
 * turtle granny and the pelican's boat with their speech bubbles and lost things, the lost babies
 * and their mothers, and the hide-and-seek octopus; feeds them the sisters' positions. Once the
 * boat has all its pearls it raises a sail and sails to and fro, and the pelican dives for fish. Nothing is saved: every start of the
 * game everything is lost again, to be helped again. The rules live in the pure state classes;
 * this file only draws and connects.
 */
import type Phaser from 'phaser';
import {
  FOLLOWING, GOING_HOME, HIDDEN, HOME, LOST, QuestState, ReunionState, RETURNED, SEEK_FOUND, SEEK_HIDDEN, SEEK_JET, SEEK_PARTY, SEEK_WAIT, SeekState, WAITING,
  type Pos, type QuestItem,
} from '../core/helping.ts';
import { hex, mixRgb, mulRgb } from '../core/color.ts';
import type { Atmosphere } from '../core/atmosphere.ts';
import { HELPING, type Picture, type QuestDef, type ReunionDef } from '../data/helping.ts';
import { artScale, makeImage, setArtScale } from '../render/art.ts';
import { divePose, type DivePose } from '../core/dive.ts';
import { PELICAN_DIVE } from '../config/tuning.ts';
import type { View } from '../render/View.ts';

export interface HelperFx {
  hearts(x: number, y: number, n: number): void;
  sparkle(x: number, y: number, n: number): void;
  bubbles(x: number, y: number, n: number): void;
  cue(name: 'play' | 'friend' | 'found' | 'tap' | 'splash'): void;
  /** A splash at the surface at x. */
  splash(x: number): void;
  delight(): void;
  /** The colour of the ground at x (what the octopus blends into). */
  groundColor(x: number): number;
}

/** A sister as the helpers see her. */
export interface HelperSister extends Pos {
  vx: number;
  vy: number;
  facing: number;
  scale: number;
}

function picture(scene: Phaser.Scene, p: Picture): Phaser.GameObjects.Container {
  const c = scene.make.container({ x: 0, y: 0 }, false);
  for (const f of p.frames) {
    const img = makeImage(scene, f.frame, f.x, f.y, f.scale);
    if (f.flip) img.setFlipX(true);
    c.add(img);
  }
  c.setScale(p.scale);
  return c;
}

/** Shows another frame in an image (same pivot), keeping its size in authored units. */
function swapFrame(img: Phaser.GameObjects.Image, frame: string, scale: number): void {
  if (img.frame.name === frame) return;
  img.setFrame(frame);
  setArtScale(img, scale);
}

function tintAll(c: Phaser.GameObjects.Container, tint: number): void {
  for (const o of c.list) (o as Phaser.GameObjects.Image).setTint(tint);
}

interface QuestView {
  def: QuestDef;
  state: QuestState;
  owner: Phaser.GameObjects.Container;
  wear: Map<string, Phaser.GameObjects.Image>;
  bubble: Phaser.GameObjects.Container;
  icons: Map<string, Phaser.GameObjects.Container>;
  items: Map<string, Phaser.GameObjects.Container>;
  pop: number;
  bounce: number;
  glint: number;
  /** Where the owner is now (it roams once the quest is done) and which way it goes (-1 left, as its pictures face). */
  x: number;
  y: number;
  dir: number;
  /** The frames shown once done, rising up (0..1). */
  done: Phaser.GameObjects.Image[];
  raise: number;
  /** The diving frame: its picture, its home offset, the dive's progress (-1 between dives) and the wait before the next. */
  diver: Phaser.GameObjects.Image | null;
  diveHome: { x: number; y: number; frame: string; scale: number; flip: boolean };
  /** The fish it brings back in its beak, and whether it was under the water last frame. */
  fish: Phaser.GameObjects.Image | null;
  wasUnder: boolean;
  /** Turned round toward the boat. */
  diveBack: boolean;
  dive: number;
  nextDive: number;
  /** Seconds left holding its catch. */
  holding: number;
  /** Creatures that already gave up their thing (by place), so each gives one. */
  gave: Set<number>;
}

interface ReunionView {
  def: ReunionDef;
  state: ReunionState;
  babies: Phaser.GameObjects.Container[];
  mother: Phaser.GameObjects.Container;
  bubble: Phaser.GameObjects.Container;
  pop: number;
}

export class Helpers {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  readonly quests: QuestView[] = [];
  readonly reunions: ReunionView[] = [];
  readonly seek: SeekState;
  private readonly octo: Phaser.GameObjects.Container;
  private readonly octoBody: Phaser.GameObjects.Image;
  private readonly octoEyes: Phaser.GameObjects.Image;
  private readonly octoBow: Phaser.GameObjects.Image;
  private giggle = 0;
  private readonly carry: Pos[] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  private time = 0;
  /** Scratch for the pelican's dive. */
  private readonly pose: DivePose = { ahead: 0, down: 0, pose: 'fly', back: false, vAhead: 0, vDown: 0, done: false };

  constructor(
    scene: Phaser.Scene,
    private readonly atm: Atmosphere,
    private readonly fx: HelperFx,
  ) {
    for (const def of HELPING.quests) {
      const state = new QuestState(def.spec, []);
      const owner = picture(scene, def.owner);
      const wear = new Map<string, Phaser.GameObjects.Image>();
      for (const [id, t] of Object.entries(def.things)) {
        const img = makeImage(scene, t.wear.frame, t.wear.x, t.wear.y, t.wear.scale);
        owner.add(img);
        wear.set(id, img);
      }
      const done: Phaser.GameObjects.Image[] = [];
      for (const f of def.done?.show ?? []) {
        const img = makeImage(scene, f.frame, f.x, f.y, f.scale).setVisible(false);
        if (f.flip) img.setFlipX(true);
        owner.addAt(img, 0);
        done.push(img);
      }
      const diveFrame = def.done?.dive ? (def.owner.frames[def.done.dive.frame] as Picture['frames'][number]) : null;
      const diver = diveFrame ? (owner.list[done.length + (def.done?.dive?.frame ?? 0)] as Phaser.GameObjects.Image) : null;
      // The fish it catches, drawn over it (hidden until it brings one back).
      const fish = def.done?.dive ? makeImage(scene, def.done.dive.fish).setVisible(false) : null;
      if (fish) owner.add(fish);
      const bubble = scene.make.container({ x: 0, y: 0 }, false);
      bubble.add(makeImage(scene, 'npc/bubble'));
      const icons = new Map<string, Phaser.GameObjects.Container>();
      const items = new Map<string, Phaser.GameObjects.Container>();
      for (const [id, t] of Object.entries(def.things)) {
        const icon = picture(scene, t.picture);
        bubble.add(icon);
        icons.set(id, icon);
        const item = picture(scene, t.picture);
        items.set(id, item);
        this.objects.push(item);
      }
      this.objects.push(owner, bubble);
      this.quests.push({
        def, state, owner, wear, bubble, icons, items, pop: 0, bounce: 0, glint: Math.random() * 3,
        x: def.spec.x, y: def.spec.y, dir: -1, done, raise: 0, diver,
        diveHome: { x: diveFrame?.x ?? 0, y: diveFrame?.y ?? 0, frame: diveFrame?.frame ?? '', scale: diveFrame?.scale ?? 1, flip: diveFrame?.flip === true },
        fish, wasUnder: false, diveBack: false,
        dive: -1, nextDive: 4, holding: 0, gave: new Set<number>(),
      });
    }
    for (const def of HELPING.reunions) {
      const state = new ReunionState(def.spec, false);
      const mother = picture(scene, def.mother);
      const babies = state.babies.map(() => picture(scene, def.baby));
      const bubble = scene.make.container({ x: 0, y: 0 }, false);
      bubble.add(makeImage(scene, 'npc/bubble').setScale(artScale('npc/bubble') * 0.62));
      // A picture of their mother, fitted into the bubble.
      const face = picture(scene, def.mother);
      face.setScale(1);
      const box = face.getBounds();
      face.setScale(Math.min(140 / Math.max(1, box.width), 52 / Math.max(1, box.height)));
      face.setPosition(0, -62);
      bubble.add(face);
      this.objects.push(mother, ...babies, bubble);
      this.reunions.push({ def, state, babies, mother, bubble, pop: 0 });
    }
    const s = HELPING.seek;
    this.seek = new SeekState(s.spec);
    this.octo = scene.make.container({ x: 0, y: 0 }, false);
    this.octoBody = makeImage(scene, s.body);
    this.octoEyes = makeImage(scene, s.eyes, s.eyesX, s.eyesY);
    this.octoBow = makeImage(scene, s.bow, s.bowX, s.bowY);
    this.octo.add([this.octoBody, this.octoEyes, this.octoBow]);
    this.octo.setScale(s.scale);
    this.objects.push(this.octo);
    // The bubble icons, laid out once; their visibility changes.
    for (const q of this.quests) this.layoutBubble(q);
  }

  /** Places the pictures of the things still missing side by side in the speech bubble. */
  private layoutBubble(q: QuestView): void {
    const missing = q.state.items.filter((i) => i.state !== RETURNED);
    const step = 82;
    // A wider bubble for more than three things (its art is 300 units wide).
    const unit = artScale('npc/bubble');
    (q.bubble.list[0] as Phaser.GameObjects.Image).setScale(unit * Math.max(1, (missing.length * step + 60) / 300), unit);
    missing.forEach((it, k) => {
      const icon = q.icons.get(it.id) as Phaser.GameObjects.Container;
      icon.setPosition((k - (missing.length - 1) / 2) * step, -98);
    });
    for (const it of q.state.items) (q.icons.get(it.id) as Phaser.GameObjects.Container).setVisible(it.state !== RETURNED);
  }

  /**
   * A creature of `species` played its trick at (x, y) (a giant clam opened up): a quest whose
   * things come out of it releases the next one there, once per creature. True when it did.
   */
  release(species: string, x: number, y: number): boolean {
    for (const q of this.quests) {
      const from = q.def.from;
      if (!from || from.species !== species) continue;
      const key = Math.round(x / 40) * 100000 + Math.round(y / 40);
      if (q.gave.has(key)) continue;
      const it = q.state.release(x, y - from.lift);
      if (!it) continue;
      q.gave.add(key);
      this.fx.sparkle(it.x, it.y, 12);
      this.fx.bubbles(x, y - 20, 8);
      this.fx.cue('friend');
      return true;
    }
    return false;
  }

  /** A tap at a world point: returns true when a helper took it (the hide-and-seek octopus). */
  tap(x: number, y: number): boolean {
    return this.seek.tap(x, y - 40 * HELPING.seek.scale, {
      started: () => {
        this.fx.cue('play');
        this.fx.bubbles(this.seek.x, this.seek.y - 40, 8);
      },
      found: (_round, last) => {
        this.fx.hearts(this.seek.x, this.seek.y - 70, last ? 8 : 4);
        this.fx.bubbles(this.seek.x, this.seek.y - 40, 10);
        this.fx.cue(last ? 'found' : 'friend');
        this.fx.delight();
      },
    });
  }

  /**
   * "Shall we play?" signed at (x, y): the waiting hide-and-seek octopus within `reach` starts its
   * game, as if tapped. Returns true when it did.
   */
  invite(x: number, y: number, reach: number): boolean {
    const o = this.seek;
    if (o.phase !== SEEK_WAIT || Math.hypot(o.x - x, o.y - y) > reach) return false;
    return this.tap(o.x, o.y + 40 * HELPING.seek.scale);
  }

  /** Steps everything (while swimming). `sisters` is [lead, follower]. */
  update(dt: number, view: View, sisters: readonly HelperSister[]): void {
    this.time += dt;
    for (let i = 0; i < 2; i++) {
      const s = sisters[i] as HelperSister;
      const c = this.carry[i] as Pos;
      // A carried thing floats just above her head.
      c.x = s.x + s.facing * 40 * s.scale;
      c.y = s.y - 90 * s.scale + Math.sin(this.time * 3 + i) * 5;
    }
    for (const q of this.quests) this.updateQuest(q, dt, view, sisters);
    for (const r of this.reunions) this.updateReunion(r, dt, view, sisters);
    this.seek.update(dt);
    this.updateSeek(dt, view, sisters);
  }

  /** Draws without stepping the rules (on the dock, the helpers still look alive). */
  idle(dt: number, view: View): void {
    this.time += dt;
    for (const q of this.quests) this.drawQuest(q, dt, view);
    for (const r of this.reunions) this.drawReunion(r, dt, view);
    this.drawSeek(dt, view, null);
  }

  private updateQuest(q: QuestView, dt: number, view: View, sisters: readonly HelperSister[]): void {
    q.state.update(dt, sisters, this.carry, {
      picked: (it: QuestItem) => {
        this.fx.sparkle(it.x, it.y, 10);
        this.fx.hearts(it.x, it.y - 20, 2);
        this.fx.cue('play');
        this.fx.delight();
      },
      returned: (it: QuestItem, all: boolean) => {
        q.bounce = 1;
        this.fx.hearts(q.def.spec.x + 100, q.def.spec.y - 120, all ? 12 : 5);
        this.fx.cue(all ? 'found' : 'friend');
        this.fx.delight();
        this.layoutBubble(q);
      },
    });
    this.drawQuest(q, dt, view);
  }

  private drawQuest(q: QuestView, dt: number, view: View): void {
    if (q.state.done) this.afterDone(q, dt, view);
    const near = q.x > view.left - 900 && q.x < view.left + view.width + 900;
    const bob = Math.sin(this.time * 1.4) * 3;
    q.bounce = Math.max(0, q.bounce - dt * 1.6);
    const sq = 1 + Math.sin(q.bounce * Math.PI * 3) * 0.06 * q.bounce;
    q.owner.setVisible(near).setPosition(q.x, q.y + bob);
    // Its pictures face left (the way it first sails); facing right is a mirror image.
    q.owner.setScale(q.def.owner.scale * sq * -q.dir, q.def.owner.scale / sq);
    if (near) tintAll(q.owner, this.atm.tint(q.x, Math.max(0, q.y - 60)));
    for (const it of q.state.items) (q.wear.get(it.id) as Phaser.GameObjects.Image).setVisible(it.state === RETURNED);
    // The speech bubble pops in and out.
    q.pop = Math.max(0, Math.min(1, q.pop + (q.state.talking ? dt * 4 : -dt * 4)));
    const pk = q.pop < 1 ? q.pop * q.pop * (3 - 2 * q.pop) : 1;
    q.bubble.setVisible(pk > 0.01).setPosition(q.x + (q.def.bubbleX ?? 150), q.y + q.def.bubbleY + bob + Math.sin(this.time * 2) * 4).setScale(pk);
    for (const it of q.state.items) {
      const img = q.items.get(it.id) as Phaser.GameObjects.Container;
      const show = it.state !== RETURNED && it.state !== HIDDEN;
      const onScreen = it.x > view.left - 200 && it.x < view.left + view.width + 200;
      img.setVisible(show && onScreen);
      if (!show || !onScreen) continue;
      const lostBob = it.state === LOST ? Math.sin(this.time * 2 + it.homeX) * 5 : 0;
      img.setPosition(it.x, it.y + lostBob).setRotation(it.state === LOST ? Math.sin(this.time * 1.3) * 0.12 : 0);
      tintAll(img, it.state === LOST ? this.atm.tint(it.x, Math.max(0, it.y)) : 0xffffff);
      if (it.state === LOST) {
        // A glint now and then so the thing can be spotted.
        q.glint -= dt;
        if (q.glint <= 0) {
          q.glint = 2.2 + Math.random() * 1.5;
          this.fx.sparkle(it.x, it.y - 10, 4);
        }
      }
    }
  }

  /** Once everything is back: the done frames rise, the owner roams, and now and then it dives for a fish. */
  private afterDone(q: QuestView, dt: number, view: View): void {
    const d = q.def.done;
    if (!d) return;
    const unit = (f: string): number => artScale(f);
    q.raise = Math.min(1, q.raise + dt / 1.6);
    const e = 1 - (1 - q.raise) ** 3;
    d.show.forEach((f, i) => {
      const img = q.done[i] as Phaser.GameObjects.Image;
      img.setVisible(q.raise > 0.02).setScale(unit(f.frame) * f.scale, unit(f.frame) * f.scale * Math.max(0.02, e));
    });
    if (d.roam && q.raise >= 1) {
      // To and fro over the terrace, turning round at each end.
      q.x += q.dir * d.roam.speed * dt;
      if (q.x > d.roam.x1) q.dir = -1;
      if (q.x < d.roam.x0) q.dir = 1;
    }
    const dive = d.dive;
    const img = q.diver;
    if (!dive || !img || q.raise < 1) return;
    const home = q.diveHome;
    if (q.holding > 0) {
      q.holding -= dt;
      if (q.holding <= 0) {
        // Gulp: the fish is gone.
        swapFrame(img, home.frame, home.scale);
        q.bounce = 1;
      }
    }
    if (q.dive < 0) {
      q.nextDive -= dt;
      if (q.nextDive > 0 || q.holding > 0) return;
      q.dive = 0;
      q.wasUnder = false;
      q.diveBack = false;
      swapFrame(img, home.frame, home.scale);
    }
    q.dive += dt;
    const p = divePose(q.dive, PELICAN_DIVE.keys, this.pose);
    // Ahead is the way it faces in the boat (its pictures face left there, local -x).
    const lx = home.x - p.ahead;
    const ly = home.y + p.down;
    const fish = q.fish as Phaser.GameObjects.Image;
    if (p.done) {
      img.setPosition(home.x, home.y).setRotation(0).setFlipX(home.flip);
      swapFrame(img, dive.sitFish, home.scale);
      fish.setVisible(false);
      q.holding = PELICAN_DIVE.hold;
      q.dive = -1;
      q.nextDive = dive.every[0] + Math.random() * (dive.every[1] - dive.every[0]);
      q.bounce = 1;
      return;
    }
    // Facing the way it goes (it turns round under the water, never belly up): ahead on the way
    // out, back toward the boat on the way home.
    if (p.vAhead < -20) q.diveBack = true;
    else if (p.vAhead > 20) q.diveBack = false;
    const flip = q.diveBack ? !home.flip : home.flip;
    const dx = -p.vAhead;
    const dy = p.vDown;
    // Pointing along its path (a left-facing picture points along -x).
    let rot = home.flip !== flip ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx);
    if (p.pose !== 'plunge') rot = Math.max(-PELICAN_DIVE.flyTilt, Math.min(PELICAN_DIVE.flyTilt, rot));
    const frame = p.pose === 'plunge' ? dive.plunge : p.pose === 'glide' ? dive.fly[0] : dive.fly[Math.floor(q.dive * PELICAN_DIVE.flapRate * 2) % 2] as string;
    swapFrame(img, frame, home.scale);
    img.setFlipX(flip).setPosition(lx, ly).setRotation(rot);
    // On the way back it carries the fish in its beak.
    const carry = p.back && p.pose !== 'plunge';
    fish.setVisible(carry);
    if (carry) {
      const bx = (flip ? -1 : 1) * dive.flyBeak[0] * home.scale;
      const by = dive.flyBeak[1] * home.scale;
      fish.setPosition(lx + bx * Math.cos(rot) - by * Math.sin(rot), ly + bx * Math.sin(rot) + by * Math.cos(rot)).setRotation(rot).setFlipX(flip);
    }
    // A splash where it goes into the water and where it comes out; bubbles while it is under.
    const wx = q.x - q.dir * lx;
    const wy = q.y + ly;
    const under = wy > 0;
    const seen = wx > view.left - 100 && wx < view.left + view.width + 100;
    if (under !== q.wasUnder && seen) {
      this.fx.splash(wx);
      this.fx.cue('splash');
    }
    if (under && seen && Math.floor(q.dive * 8) !== Math.floor((q.dive - dt) * 8)) this.fx.bubbles(wx, wy, 2);
    q.wasUnder = under;
  }

  private updateReunion(r: ReunionView, dt: number, view: View, sisters: readonly HelperSister[]): void {
    const lead = sisters[0] as HelperSister;
    r.state.update(dt, lead, sisters, {
      joined: () => {
        const b = r.state.babies[0] as Pos;
        this.fx.hearts(b.x, b.y - 30, 2);
        this.fx.cue('play');
        this.fx.delight();
      },
      reunited: () => {
        const s = r.def.spec;
        this.fx.hearts(s.motherX, s.motherY - 80, 12);
        this.fx.cue('found');
        this.fx.delight();
      },
    });
    this.drawReunion(r, dt, view);
  }

  private drawReunion(r: ReunionView, dt: number, view: View): void {
    const s = r.def.spec;
    const st = r.state;
    const m = 1000;
    const motherNear = s.motherX > view.left - m && s.motherX < view.left + view.width + m;
    const bob = Math.sin(this.time * 1.1 + s.x) * r.def.bob;
    r.mother.setVisible(motherNear).setPosition(s.motherX, s.motherY + bob);
    if (motherNear) tintAll(r.mother, s.motherY > 0 ? this.atm.tint(s.motherX, s.motherY) : 0xffffff);
    for (let i = 0; i < st.babies.length; i++) {
      const b = st.babies[i] as (typeof st.babies)[number];
      const c = r.babies[i] as Phaser.GameObjects.Container;
      const on = b.x > view.left - 400 && b.x < view.left + view.width + 400;
      c.setVisible(on);
      if (!on) continue;
      const face = Math.abs(b.vx) > 8 ? (b.vx >= 0 ? 1 : -1) : st.phase === HOME ? (s.homeDX <= 0 ? 1 : -1) : 1;
      // In the water a baby wiggles as it swims; out on the shore it stands still.
      const wobble = b.y > 0 ? Math.sin(this.time * 6 + i) * 0.08 : 0;
      c.setPosition(b.x, b.y).setScale(r.def.baby.scale * face, r.def.baby.scale).setRotation(wobble);
      tintAll(c, b.y > 0 ? this.atm.tint(b.x, b.y) : 0xffffff);
    }
    // Waiting babies show a picture of their mother when a sister comes near.
    const waiting = st.phase === WAITING && Math.abs(s.x - (view.left + view.width / 2)) < 900;
    r.pop = Math.max(0, Math.min(1, r.pop + (waiting ? dt * 3 : -dt * 4)));
    const b0 = st.babies[0] as Pos;
    r.bubble.setVisible(r.pop > 0.01).setPosition(b0.x + 30, b0.y - 50 + Math.sin(this.time * 2) * 4).setScale(r.pop);
  }

  private updateSeek(dt: number, view: View, sisters: readonly HelperSister[]): void {
    this.drawSeek(dt, view, sisters);
  }

  private drawSeek(dt: number, view: View, sisters: readonly HelperSister[] | null): void {
    const k = this.seek;
    const def = HELPING.seek;
    const on = k.x > view.left - 400 && k.x < view.left + view.width + 400;
    this.octo.setVisible(on);
    if (!on) return;
    const t = this.time;
    let near = false;
    if (sisters) for (const s of sisters) if (Math.hypot(s.x - k.x, s.y - k.y) < 520) near = true;
    const own = hex(def.color);
    const cover = this.fx.groundColor(k.x);
    const camo = k.camo;
    const light = this.atm.tint(k.x, Math.max(0, k.y - 40));
    this.octoBody.setTint(mulRgb(mixRgb(own, cover, camo), light));
    this.octoBow.setTint(mulRgb(mixRgb(0xffffff, cover, camo * 0.55), light)).setAlpha(1);
    // Hidden: it peeks now and then (more often when a sister is close) and giggles bubbles.
    let eyes = 1;
    if (k.phase === SEEK_HIDDEN) {
      const peek = Math.sin(t * (near ? 1.6 : 0.7)) > (near ? -0.2 : 0.5);
      eyes = peek ? 1 : 0.15;
      if (near) {
        this.giggle -= dt;
        if (this.giggle <= 0) {
          this.giggle = 2.6;
          this.fx.bubbles(k.x + 10, k.y - 60, 3);
        }
      }
    }
    this.octoEyes.setAlpha(eyes);
    let bob = 0;
    let rot = 0;
    let sc = def.scale;
    if (k.phase === SEEK_WAIT) {
      // Waiting to play: it bounces and wiggles, "come play!".
      bob = -Math.abs(Math.sin(t * 3)) * 14;
      rot = Math.sin(t * 3) * 0.12;
    } else if (k.phase === SEEK_FOUND || k.phase === SEEK_PARTY) {
      bob = -Math.abs(Math.sin(t * 7)) * 22;
      rot = Math.sin(t * 7) * 0.2;
      sc *= 1 + Math.abs(Math.sin(t * 7)) * 0.08;
    } else if (k.phase === SEEK_JET) {
      rot = Math.sin(t * 12) * 0.25;
      if (Math.random() < dt * 20) this.fx.bubbles(k.x, k.y - 30, 1);
    } else {
      sc *= 1 - 0.04 * Math.sin(t * 1.5);
    }
    this.octo.setPosition(k.x, k.y + bob).setRotation(rot).setScale(sc);
  }

  /** A catch or back to the dock: carried things drop, following babies go back, the game restarts. */
  reset(): void {
    for (const q of this.quests) q.state.reset();
    for (const r of this.reunions) r.state.reset();
    this.seek.reset();
  }

  /** Whether any baby follows the sisters right now (for tests). */
  get following(): number {
    let n = 0;
    for (const r of this.reunions) if (r.state.phase === FOLLOWING) n++;
    return n;
  }

  /** A quest's things where they are now (tests). */
  questItems(id: string): readonly QuestItem[] {
    return this.quests.find((q) => q.def.spec.id === id)?.state.items ?? [];
  }

  /** Where a quest's owner is and what it does once done (tests): its sail's rise (0..1) and dive (-1 between dives). */
  questOwner(id: string): { x: number; y: number; dir: number; raise: number; dive: number } | null {
    const q = this.quests.find((v) => v.def.spec.id === id);
    return q ? { x: q.x, y: q.y, dir: q.dir, raise: q.raise, dive: q.dive } : null;
  }

  /** Everything done, for tests and the debug view. */

  get progress(): { returned: number; reunions: number; seekPhase: number } {
    let returned = 0;
    for (const q of this.quests) for (const it of q.state.items) if (it.state === RETURNED) returned++;
    let home = 0;
    for (const r of this.reunions) if (r.state.phase === HOME || r.state.phase === GOING_HOME) home++;
    return { returned, reunions: home, seekPhase: this.seek.phase };
  }
}
