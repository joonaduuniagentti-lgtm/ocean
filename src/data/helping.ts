/**
 * Helping in the sea (see src/core/helping.ts): the turtle granny and her lost things, lost
 * babies and their mothers, and the hide-and-seek octopus. Content as data: places, art and
 * sizes live here; the engine has no idea what a granny or a whale calf is.
 */
import { Heightfield } from '../core/seabed.ts';
import type { Pos, QuestSpec, ReunionSpec, SeekSpec } from '../core/helping.ts';
import { BOAT } from './warmSea.ts';
import { WORLD } from './world.ts';

const SAND = new Heightfield(WORLD.seabed, WORLD.width, 8);
const ground = (x: number, lift = 0): number => Math.round(SAND.groundY(x) - lift);

/** A picture of something, drawn from atlas frames (pivot of the first frame at the spot). */
export interface Picture {
  /** Frames drawn on top of each other, each with an offset (art units) and scale. */
  frames: readonly { frame: string; x: number; y: number; scale: number; flip?: boolean }[];
  /** Overall size. */
  scale: number;
}

export interface QuestDef {
  spec: QuestSpec;
  /** The owner. */
  owner: Picture;
  /** Each thing: its picture (in the sea, carried and in the speech bubble), and where the owner wears it once it is back. */
  things: Readonly<Record<string, { picture: Picture; wear: { frame: string; x: number; y: number; scale: number } }>>;
  /** Where the speech bubble sits above the owner (and to its right: default 150). */
  bubbleY: number;
  bubbleX?: number;
  /** Hidden things come out of this species when it plays its trick, `lift` units above it (once per creature). */
  from?: { species: string; lift: number };
  /** Once everything is back: frames that appear (rising up), where the owner then roams, and a frame of it that now and then dives for a fish. */
  done?: {
    show: Picture['frames'];
    roam?: { x0: number; x1: number; speed: number };
    /**
     * Its frame `frame` flies off now and then (every few seconds) to dive for a fish: `fly` (wings
     * up and down), `plunge` (folded like an arrow), the `fish` it brings back (held at `flyBeak`
     * in the flying art, art units) and `sitFish` (sitting with it, before gulping it down).
     */
    dive?: {
      frame: number;
      every: readonly [number, number];
      fly: readonly [string, string];
      plunge: string;
      fish: string;
      flyBeak: readonly [number, number];
      sitFish: string;
    };
  };
}

export interface ReunionDef {
  spec: ReunionSpec;
  baby: Picture;
  mother: Picture;
  /** The mother's own idle bob (units) and whether she floats in the water (or stands on land). */
  bob: number;
}

export interface SeekDef {
  spec: SeekSpec;
  /** The octopus: body and eyes from its species art, its own colour and a bow so it stands out. */
  body: string;
  eyes: string;
  eyesX: number;
  eyesY: number;
  bow: string;
  bowX: number;
  bowY: number;
  color: string;
  scale: number;
}

// The turtle granny rests on the reef; her glasses are in the seagrass, her pearls in the cave of
// the rock arches and her sun hat in the kelp forest.
const GRANNY_X = 6500;
const granny: QuestDef = {
  spec: {
    id: 'granny',
    x: GRANNY_X,
    y: ground(GRANNY_X, 60),
    items: [
      { id: 'glasses', x: 4700, y: ground(4700, 24) },
      { id: 'necklace', x: 10560, y: ground(10560, 26) },
      { id: 'hat', x: 12950, y: ground(12950, 22) },
    ],
    pickRadius: 95,
    giveRadius: 230,
    talkRadius: 700,
  },
  owner: { frames: [{ frame: 'npc/granny', x: 0, y: 0, scale: 1 }], scale: 1 },
  things: {
    glasses: { picture: { frames: [{ frame: 'quest/glasses', x: 0, y: 0, scale: 1 }], scale: 1.6 }, wear: { frame: 'npc/granny-glasses', x: 141, y: -60, scale: 1 } },
    necklace: { picture: { frames: [{ frame: 'quest/necklace', x: 0, y: 0, scale: 1 }], scale: 1.4 }, wear: { frame: 'npc/granny-necklace', x: 104, y: -30, scale: 1 } },
    hat: { picture: { frames: [{ frame: 'quest/hat', x: 0, y: 0, scale: 1 }], scale: 1.3 }, wear: { frame: 'npc/granny-hat', x: 132, y: -80, scale: 0.9 } },
  },
  bubbleY: -170,
};

// The pelican captain in its rowing boat over the giant clam terrace collects pearls: when a giant
// clam opens up for a sister waiting beside it, a pearl comes out (one from each clam). Each pearl
// brought back is strung on a rope along the boat. With all five on it, the pelican raises a sail,
// the boat sails slowly to and fro over the terrace, and now and then the pelican dives for a fish.
const PEARLS = [1, 2, 3, 4, 5] as const;
/** Along the rope that hangs along the boat's side (see npc/boat-garland). */
const ropeY = (x: number): number => Math.round(-32 + 44 * (1 - (x / 136) ** 2) - 18);
const boat: QuestDef = {
  spec: {
    id: 'boat',
    x: BOAT.x,
    y: BOAT.y,
    items: PEARLS.map((n) => ({ id: `pearl-${n}`, x: BOAT.x, y: BOAT.y + 200, hidden: true })),
    // A sister carries one pearl at a time: five trips to the boat.
    oneAtATime: true,
    pickRadius: 110,
    giveRadius: 260,
    talkRadius: 760,
  },
  owner: {
    frames: [
      { frame: 'npc/pelican', x: -10, y: -22, scale: 1, flip: true },
      { frame: 'npc/boat', x: 0, y: 0, scale: 1, flip: true },
      { frame: 'npc/boat-garland', x: 0, y: 0, scale: 1 },
    ],
    scale: 1,
  },
  things: Object.fromEntries(
    PEARLS.map((n, i) => {
      const x = -96 + i * 48;
      return [`pearl-${n}`, { picture: { frames: [{ frame: 'quest/pearl', x: 0, y: 0, scale: 1 }], scale: 1.4 }, wear: { frame: 'quest/pearl', x, y: ropeY(x) + 6, scale: 0.85 } }];
    }),
  ),
  // Beside the boat on the side the sisters come from (the bubble would be off the top of the screen above it).
  bubbleY: -70,
  bubbleX: -390,
  from: { species: 'giantClam', lift: 80 },
  done: {
    show: [{ frame: 'npc/boat-sail', x: 30, y: -40, scale: 1 }],
    roam: { x0: 69200, x1: 72000, speed: 70 },
    dive: {
      frame: 0,
      every: [8, 13],
      fly: ['npc/pelican-fly-up', 'npc/pelican-fly-down'],
      plunge: 'npc/pelican-dive',
      fish: 'npc/catch-fish',
      flyBeak: [176, -70],
      sitFish: 'npc/pelican-fish',
    },
  },
};

const turtle = (scale: number, flip = false): Picture => ({
  frames: [
    { frame: 'creatures/turtle/flipper-far', x: 44, y: 18, scale: 1, flip },
    { frame: 'creatures/turtle/body', x: 0, y: 0, scale: 1, flip },
    { frame: 'creatures/turtle/flipper', x: 27, y: 27, scale: 1, flip },
  ],
  scale,
});
const whale = (scale: number): Picture => ({
  frames: [
    { frame: 'creatures/whale/tail', x: -238, y: 0, scale: 1 },
    { frame: 'creatures/whale/body', x: 0, y: 0, scale: 1 },
    { frame: 'creatures/whale/fin', x: 96, y: 44, scale: 1 },
  ],
  scale,
});

const dugong = (scale: number): Picture => ({
  frames: [
    { frame: 'creatures/dugong/tail', x: -134, y: 6, scale: 1 },
    { frame: 'creatures/dugong/body', x: 0, y: 0, scale: 1 },
    { frame: 'creatures/dugong/flipper', x: 34, y: 30, scale: 1 },
  ],
  scale,
});

const reunions: ReunionDef[] = [
  {
    // Three turtle hatchlings in the shallows; their mother waits in the seagrass meadow.
    spec: { id: 'hatchlings', x: 2300, y: 260, count: 3, motherX: 5400, motherY: ground(5400, 170), joinRadius: 190, homeRadius: 380, speed: 420, homeDX: -40, homeDY: -110 },
    baby: turtle(0.3),
    mother: turtle(1.05),
    bob: 8,
  },
  {
    // A whale calf lost over the sandy plain; its huge mother glides over the trench.
    spec: { id: 'whaleCalf', x: 15900, y: 560, count: 1, motherX: 21900, motherY: 1350, joinRadius: 260, homeRadius: 640, speed: 460, homeDX: 120, homeDY: 170 },
    baby: whale(0.42),
    mother: whale(1.55),
    bob: 14,
  },
  {
    // A sea cow's calf lost among the reefs of the coral valley; its mother grazes in the
    // seagrass meadow of the clam terrace.
    spec: { id: 'dugongCalf', x: 64930, y: 640, count: 1, motherX: 71560, motherY: ground(71560, 128), joinRadius: 230, homeRadius: 560, speed: 430, homeDX: -250, homeDY: 20 },
    baby: dugong(0.46),
    mother: dugong(1.18),
    bob: 9,
  },
  {
    // A penguin chick in the polar sea; its mother stands on the snowy shore at the end.
    spec: { id: 'penguinChick', x: 49400, y: 480, count: 1, motherX: 55480, motherY: ground(55480, 2), joinRadius: 200, homeRadius: 720, speed: 440, homeDX: -58, homeDY: -4 },
    baby: { frames: [{ frame: 'npc/penguin-chick', x: 0, y: 0, scale: 1 }], scale: 1.1 },
    mother: { frames: [{ frame: 'props/penguin-stand', x: 0, y: 0, scale: 1 }], scale: 1.35 },
    bob: 0,
  },
];

// The hide-and-seek octopus starts at the end of the reef and hides round the rock arches:
// behind a spire, under an arch, among the rocks, in the cave's mouth, by the second arch and at
// the edge of the kelp forest; each time better camouflaged.
const seekSpots: Pos[] = [9180, 9590, 9880, 10330, 10600, 11080, 11500].map((x, i) => ({ x, y: ground(x, i === 0 ? 0 : -6) }));
const seek: SeekDef = {
  spec: { spots: seekSpots, camo: [0, 0.4, 0.52, 0.62, 0.7, 0.78, 0.85], tapRadius: 120 },
  body: 'creatures/octopus/body',
  eyes: 'creatures/octopus/eyes',
  eyesX: 5,
  eyesY: -38,
  bow: 'npc/bow',
  bowX: 14,
  bowY: -84,
  color: '#C27AE6',
  scale: 0.95,
};

export const HELPING = {
  quests: [granny, boat] as readonly QuestDef[],
  reunions: reunions as readonly ReunionDef[],
  seek,
};
