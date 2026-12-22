/**
 * Every feel-related number (CLAUDE.md: never inline them). Distances are world units
 * (90 per metre), times are seconds unless named `Ms`, angles are degrees unless named `Rad`.
 */
import type { CameraParams } from '../core/camera.ts';
import type { GestureParams } from '../core/gesture.ts';
import type { LampParams } from '../core/light.ts';
import type { GovernorParams } from '../core/qualityGovernor.ts';
import type { ScreenConfig } from '../core/screen.ts';
import type { SharkParams } from '../core/shark.ts';
import type { SteerParams } from '../core/steering.ts';
import type { ApartParams, FollowParams } from '../core/trail.ts';

export const SCREEN: ScreenConfig = {
  logicalHeight: 720,
  minLogicalWidth: 960,
  maxLogicalWidth: 1760,
  maxDpr: 2,
  maxLongSide: 1920,
};

/** The lead swimmer, steered by the finger. */
export const LEAD: SteerParams = {
  maxSpeed: 340,
  stopRadius: 110,
  fullSpeedDistance: 380,
  speedCurve: 0.85,
  accel: 900,
  responsiveness: 3.2,
  glideDrag: 1.5,
};

/** The follower, steered toward her spot on the lead's trail. */
export const FOLLOWER: SteerParams = {
  maxSpeed: 360,
  stopRadius: 6,
  fullSpeedDistance: 240,
  speedCurve: 1,
  accel: 950,
  responsiveness: 3.4,
  glideDrag: 1.5,
};

export const FOLLOW: FollowParams = {
  followDistance: 290,
  minDelay: 0.5,
  stillSpeed: 28,
  stillTime: 0.6,
  besideBack: 150,
  besideBelow: 70,
  blendRate: 1.6,
  catchUpDistance: 260,
  catchUpBoost: 1.5,
};

/**
 * Keeps the two sisters from overlapping when they pass each other (sharp U-turns): their
 * bodies are treated as ellipses and the follower is nudged up or down out of the way.
 */
export const APART: ApartParams = {
  halfLength: 205,
  halfHeight: 78,
  rate: 10,
  lookAhead: 0.25,
};

/** Riding a creature (the `ride` play). */
export const RIDE = {
  /** Seconds to move into the hold. */
  grabTime: 0.3,
  /** Fraction of the creature's speed kept when letting go. */
  releaseSpeed: 0.6,
  /** Holding a finger down this long lets go. */
  letGoHold: 0.35,
};

export const GESTURE: GestureParams = {
  tapMaxMs: 250,
  tapMaxMoveCss: 20,
};

/** Game loop timing (DECISIONS: frame time). */
export const FRAME = {
  /** Phaser's frame-rate target. */
  targetFps: 60,
  /**
   * Frames after the start, and after every return to the page, during which Phaser caps each
   * step at a 60th of a second (its `fps.panicMax`, 120 by default). On a phone drawing 15 frames
   * a second that cap would run the game at a quarter speed for eight seconds; 0 keeps game time
   * in step with real time from the first frame (long frames are still clamped below).
   */
  startupCapFrames: 0,
  /** Longest step the game takes (ms): slower frames slow the game down rather than jump. */
  maxStepMs: 66,
};

/** Tapping the follower swaps the roles; the hit radius is generous (DESIGN §5). */
export const SWAP = {
  hitRadius: 110,
  /** A tap this close to her middle (fraction of hitRadius) is on her body, which is drawn over
   *  every creature, so it always swaps, even with a crab or a fish right behind her. */
  onBody: 0.5,
  /** Speed of the new lead's dash, and how long it lasts. */
  dashSpeed: 520,
  dashTime: 0.45,
  /** The old lead slows to this fraction of her speed. */
  oldLeadSlow: 0.35,
  /** Shortest time between two swaps. */
  cooldown: 0.5,
};

export const CAMERA: CameraParams = {
  lookAheadTime: 0.55,
  maxLookAheadX: 250,
  maxLookAheadY: 120,
  lookAheadRate: 1.6,
  followRate: 3.2,
};

/** Camera framing per phase. */
export const FRAMING = {
  /** Camera zoom relative to the screen model at the dock (more of the scene visible). */
  dockZoom: 0.82,
  /** Fraction of the view height above the water line at the dock. */
  dockHorizon: 0.64,
  /** Highest the swimming camera's top edge may go (shows a strip of sky above the surface). */
  swimTop: -70,
  /** ...and while riding (a dolphin leaps high out of the water). */
  rideTop: -420,
  /**
   * Swimming right under the surface the camera may look up into the sky (the sun or the moon,
   * islands, the iceberg's peaks): within `surfaceBand` units of the surface the top goes to this.
   */
  surfaceTop: -300,
  surfaceBand: 220,
};

/** Where the seabed rises out of the water (a beach), the sisters stop at this depth of water. */
export const SHORE = {
  minDepth: 120,
  /** The front of a sister (her reaching hands) this far ahead of her middle, at scale 1. */
  reach: 150,
};

export const SURFACE = {
  /** The swimmer's centre may not rise above this y: her head then shows above the water. */
  minY: 24,
  /** Within this distance below `minY` the "head above water" pose blends in. */
  poseBand: 90,
  bobAmplitude: 3,
  bobRate: 2.4,
  shimmerSpeed: 18,
};

export const SEABED_CONTACT = {
  /** Impact speed above which a sand puff is kicked up. */
  puffSpeed: 60,
  /** Shortest time between two puffs from one swimmer. */
  puffInterval: 0.25,
};

/** Swim animation; rates are cycles per second. */
export const SWIM_ANIM = {
  kickRateIdle: 0.7,
  kickRateFast: 2.3,
  kickAmplitudeIdleDeg: 9,
  kickAmplitudeFastDeg: 15,
  strokeRateIdle: 0.35,
  strokeRateFast: 1.1,
  strokeAmplitudeDeg: 16,
  /** Largest body tilt toward the swim direction. */
  maxTiltDeg: 82,
  tiltRate: 5,
  /** Body angle when treading water (negative = head up). */
  treadAngleDeg: -38,
  /** Speed below which the swimmer treads water. */
  treadSpeed: 45,
  treadBlendRate: 3,
  bobAmplitude: 4,
  bobRate: 1.6,
  /** Seconds for a turn (flip). */
  turnTime: 0.24,
  /** Speed above which bubbles stream. */
  bubbleSpeed: 160,
  bubbleIntervalSlow: 1.6,
  bubbleIntervalFast: 0.28,
  blinkIntervalMin: 2.5,
  blinkIntervalMax: 5.5,
  blinkTime: 0.12,
};

export const EMOTE = {
  delightedTime: 1.6,
  startledTime: 1.2,
  /** Backward kick when startled. */
  startledRecoil: 220,
};

/** A sister giggling while cleaners nibble her: a quick little shake of the body. */
export const GIGGLE = {
  /** Seconds it lasts, and at least this long between two giggles. */
  time: 0.9,
  every: 1.3,
  /** Shake: radians and its speed (radians per second). */
  amp: 0.1,
  rate: 30,
};

/** The jump sequence (DESIGN §4): run-up, jump, splash, camera follows under the surface. */
export const JUMP = {
  turnTime: 0.22,
  runSpeed: 300,
  /** Delay before the second sister starts running. */
  secondDelay: 0.32,
  /** A cannonball: high and short, landing almost straight down. */
  airTime: 0.82,
  jumpHeight: 200,
  jumpDistance: 170,
  /** Speed carried into the water, and its direction (radians below horizontal). */
  entrySpeed: 380,
  entryAngle: 1.2,
  /** Seconds to uncurl from the ball in the water. */
  uncurlTime: 0.7,
  /** Total length; the swim phase starts after this. */
  totalTime: 3.0,
  splashDrops: 80,
};

/** The little fox who swims with the big sister (src/entities/fox/Fox.ts). Units and seconds. */
export const FOX = {
  /** Drawn size relative to its art. */
  scale: 0.86,
  /** How much of the depth tint it takes (like the sisters). */
  tintAmount: 0.55,
  /** On the dock: the body's centre above the deck, and how far it sits up (radians). */
  sitHeight: 30,
  sitAngle: 0.72,
  /** Its body as one round shape (keeping it out of rock), in units. */
  bodyRadius: 34,
  /** Its spot beside her in the water, in her frame: back along her heading, and out to her belly side. */
  behind: 60,
  below: 150,
  /** The same when she hangs still and upright (her legs below her): further back, less low. */
  idleBehind: 125,
  idleBelow: 80,
  /** How fast that frame follows a change of her heading (per second). */
  spotTurn: 2.5,
  /** Top paddling speed, and the extra speed per unit beyond `catchUp` from its spot. */
  maxSpeed: 380,
  catchUp: 260,
  /** Speed per unit of distance near its spot, how much of her speed it matches, and steering. */
  gain: 3,
  matchSpeed: 0.6,
  responsiveness: 4,
  /** Further than this behind, it catches up at once (after a fast ride). */
  teleport: 1400,
  /** Kept this far above the seabed (scaled). */
  floorGap: 34,
  /** In the cannonball: one forward roll (radians), and seconds to uncurl in the water. */
  airSpin: Math.PI * 2,
  uncurlTime: 0.5,
  /** On the dock it sits this far to the right of the big sister's spot; runs after her with this delay. */
  dockOffset: 56,
  runDelay: 0.16,
};

/** The mermaid magic of the sunken city's shell (world.charms, src/core/magic.ts). */
export const MERMAID = {
  /** Seconds the legs take to turn into a tail and back. */
  changeTime: 0.7,
  /** The shell works again once everyone is this many times its radius away. */
  away: 1.7,
  /** Tail beats per second, floating and at full speed, and how far the tail swings (radians). */
  beatIdle: 0.42,
  beatFast: 1.7,
  waveIdle: 0.16,
  waveSlow: 0.26,
  waveFast: 0.42,
  /** Glitter trailing off a moving tail: specks per second at full speed. */
  glitter: 7,
  /** Sparkles round each sister as she changes. */
  sparkles: 16,
};

/** The fish book is complete: a little party on the dock. */
export const CELEBRATION = {
  time: 4.5,
  burstInterval: 0.9,
  confetti: 26,
};

export const DOCK = {
  /** Seconds of idling on the dock before the sisters sit down on the edge. */
  sitAfter: 14,
  waveInterval: 4.5,
  dripInterval: 0.35,
};

export const HAIR = {
  stiffness: 7,
  turnLag: 0.7,
  accelLag: 0.0009,
  wave: 5,
};

/** World layers. */
export const LAYERS = {
  /**
   * Solid rocks (the ones the sisters bump into) get a dark outline so they read as "in the way",
   * unlike background rock formations (arches, caves), which are hazed toward the water colour.
   */
  solidOutline: 0x1a2748,
  solidOutlineWidth: 7,
  solidOutlineAlpha: 0.85,
  farParallax: 0.5,
  farParallaxY: 1,
  raysParallax: 0.85,
  foregroundParallaxY: 1.12,
  /** Light-ray reach below the surface. */
  rayLength: 980,
  rayCount: 9,
  raySpacing: 230,
  rayPulseRate: 0.25,
  moteCount: 70,
  kelpSwayDeg: 2.4,
  kelpSwayRate: 0.18,
  /** Swimmers push kelp and anemones aside within this distance. */
  plantPushRadius: 150,
  plantPushDeg: 14,
  plantPushRate: 2.2,
};

/** Light with depth (DESIGN §7). Depths in metres. */
export const LIGHT = {
  fullDaylightTo: 12,
  darkAt: 28,
  /** Headlamps switch on below `lampOn` and off above `lampOff` (stage 5). */
  lampOn: 28,
  lampOff: 24,
  /** How much of the depth tint the sisters take (they stay readable). */
  swimmerTintAmount: 0.55,
};

/** Headlamps switching (DESIGN §6): on below 28 m or in dark areas, off above 24 m. */
export const LAMP: LampParams = {
  onBelow: LIGHT.lampOn,
  offAbove: LIGHT.lampOff,
  /** Seconds of the click-on flicker. */
  flickerTime: 0.45,
  fadeOut: 0.3,
};

/** How the light pass looks (render layer 6). Colours are 0xRRGGBB, lengths in units. */
export const LIGHT_FX = {
  /** Headlamp beam length (scaled with the sister) and how wide it opens (1 ≈ 15° each side). */
  beamLength: 640,
  beamWidth: 1,
  /** Beam light in the light map: colour and strength. */
  beamColor: 0xfff2d2,
  beamPower: 1,
  /** The beam's soft cone in the water. */
  coneColor: 0xfff1b8,
  coneAlpha: 0.5,
  /** The bright lens of a lamp that is on. */
  lensColor: 0xfff3b0,
  lensRadius: 46,
  lensPower: 0.5,
  lensHalo: 0.75,
  /**
   * The sisters are drawn over the darkness with their own dimming: the colour they take in the
   * dark (a cool blue) and how much of it at full darkness (0 none, 1 all).
   */
  swimmerNight: 0x5a6e9a,
  swimmerDark: 0.55,
  /** In the abyss (world darkness.abyss) the sisters fade toward this, so only a faint shape shows. */
  swimmerAbyss: 0x141a2a,
  swimmerAbyssAmount: 0.72,
  /** Defaults for glowing creatures (species data may override). */
  creaturePower: 0.55,
  creatureHalo: 0.35,
  /** A glowing creature's body is lit over this share of its length (it shows its own colours). */
  selfLight: 0.78,
  /** Glow brightens by this much while a creature plays (a jellyfish bounce). */
  playBoost: 0.9,
  /** Seconds a bounced sister flies before steering takes over again. */
  bounceTime: 0.32,
};

/** Magic shells (world.charms): their breathing light and the glints rising from them (per second). */
export const CHARM_FX = {
  breath: 2.1,
  glints: 1.6,
  glowRadius: 190,
  glowPower: 0.6,
  glowHalo: 0.55,
};

/** Things to find (the wreck's chest): opening, closing and the treasure's glow. */
export const FIND = {
  openTime: 0.7,
  closeTime: 1.2,
  closeAfter: 5,
  glowRadius: 150,
  glowPower: 0.6,
  glowHalo: 0.45,
};

/** Hot springs (world.vents): the warm column that lifts the sisters, and how it looks. */
export const VENT = {
  /** Upward acceleration in the middle of a column (units/s²). */
  lift: 1500,
  /** Fastest the column carries a sister up (units/s). */
  rise: 560,
  /** Bubbles puffed from a chimney per second (on screen). */
  bubbles: 9,
  /** Warm light at the chimney's mouth. */
  glowColor: 0xff9a4a,
  glowRadius: 230,
  glowPower: 0.62,
  glowHalo: 0.5,
  /** Opacity of the shimmering warm column. */
  columnAlpha: 0.14,
};

/** Glowing plankton at night (DESIGN §7, night mode). */
export const PLANKTON = {
  /**
   * Only at night and only near the surface: swimming stirs up glowing plankton round the moving
   * hands and feet (none while floating still, none deeper down). Specks per second at full speed.
   */
  rate: 70,
  /** Below this speed nothing lights up (units/s). */
  minSpeed: 35,
  /** Full strength down to `band` units, fading out by `band + fade`. */
  band: 200,
  fade: 160,
  /** How far apart the specks start, in units. */
  spread: 26,
  /** One soft glow cloud per this many specks. */
  cloudEvery: 5,
};

/** Creatures and the fish book (DESIGN §8). */
export const CREATURES = {
  /** How fast an outside push on a creature fades (per second). */
  pushFade: 2.2,
  /** A species counts as met when a sister comes this close (at least; big ones need less). */
  meetRadius: 190,
  /** Smallest tap target radius (touch targets are at least 90 units across). */
  tapRadius: 52,
  /** Tap radius as a fraction of the body length, for big creatures. */
  tapRadiusPerLength: 0.55,
  /** A sister counts as still below this speed. */
  stillSpeed: 30,
  /** How much of the depth tint creatures take (they stay readable in deep water). */
  tintAmount: 0.7,
  /** Plays needed for the third star (friend). */
  friendPlays: 3,
  /** Seconds of the little wiggle after a tap that started no play. */
  tickleTime: 0.5,
};

/** Friend species come over to greet the sisters. */
export const GREET = {
  /** A sister passing within this distance of a friend member gets greeted. */
  radius: 480,
  /** Seconds between greetings by the same species. */
  cooldown: 35,
  /** Seconds to swim over, to wiggle, and at most to swim back. */
  approachTime: 2.6,
  wiggleTime: 1.4,
  returnTime: 5,
  /** Distance kept from the sister's face while greeting. */
  keep: 120,
  speed: 230,
};

/** How the tunnel looks (world.tunnels; the shape and colours are world data). */
/** The bells of the sunken city (world.bells, src/core/bell.ts). */
export const BELL = {
  stiffness: 7,
  damping: 0.45,
  push: 1.5,
  maxAngle: 0.55,
  ringAngle: 0.1,
  cooldown: 1.4,
  minSpeed: 90,
  clapperStiffness: 30,
  clapperDamping: 3,
  /** Height of the bell's middle under its hanging point (units at scale 1), for touching it. */
  middle: 60,
  /** Clapper's hanging point under the bell's (units at scale 1). */
  clapperY: 18,
};

export const TUNNEL_FX = {
  /** Cave rock drawn this far above the ceiling (fading into the seabed over `rockFade`), and below the floor. */
  rockAbove: 700,
  rockFade: 280,
  rockBelow: 760,
  /** ...thinning out over this much where the floor comes up to the ground at a mouth. */
  rockBelowFade: 300,
  /** A passage wider than this is a grotto: more crystals and glow worms. */
  grottoRadius: 230,
  /** Units between crystal clusters outside the grottos, and their light. */
  crystalEvery: [520, 980] as readonly [number, number],
  crystalRadius: 190,
  crystalPower: 0.55,
  crystalHalo: 0.32,
  crystalPulse: 1.3,
  /** Units between clusters of glow worms outside the grottos, and how fast they twinkle. */
  wormEvery: [420, 900] as readonly [number, number],
  wormTwinkle: 1.4,
};

/**
 * The pelican's dive for a fish (src/core/dive.ts): keys [seconds, ahead of the boat, below its
 * seat, pose, flying back]. The water's surface is about 10 units below its seat. It stays low
 * enough that a camera at the surface keeps it in view.
 */
export const PELICAN_DIVE = {
  keys: [
    [0, 0, 0, 'fly', false],
    [0.3, 60, -70, 'fly', false],
    [0.75, 170, -120, 'fly', false],
    [1.05, 250, -130, 'glide', false],
    [1.25, 300, -80, 'plunge', false],
    [1.45, 330, 20, 'plunge', false],
    [1.75, 350, 150, 'plunge', false],
    [2.1, 340, 120, 'fly', true],
    [2.4, 320, 0, 'fly', true],
    [2.9, 200, -110, 'fly', true],
    [3.4, 80, -80, 'fly', true],
    [3.75, 0, 0, 'fly', true],
  ] as const,
  /** Wing beats per second while flying. */
  flapRate: 8,
  /** The most it tilts while flying (radians); plunging it points along its path. */
  flyTilt: 0.45,
  /** Seconds it sits with the fish in its beak before gulping it down. */
  hold: 3,
};

/** Creatures peeking out of the sunken city's windows (PropDef `peek`, src/core/peek.ts). */
export const PEEK = {
  hidden: [2.5, 7] as readonly [number, number],
  shown: [2.5, 5] as readonly [number, number],
  rise: 0.7,
  duck: 0.22,
  stillTime: 1.2,
  /** How far below the sill it hides (units at scale 1). */
  hide: 48,
  /** A sister faster than `fast` within `near` makes it duck; one slower than `slow` within `curious` makes it peek. */
  near: 260,
  fast: 110,
  curious: 520,
  slow: 45,
  /** Its little sway while up (radians) and speed. */
  sway: 0.07,
  swayRate: 1.6,
};

/** Shoals of small fish over the reefs (WorldDef.shoals, src/core/shoal.ts). */
export const SHOAL = {
  /** A sister this close (units) to where they hover frightens them into their thicket. */
  scare: 250,
  /** Seconds with no sister near before they come out again. */
  calmAfter: 1.6,
  /** The last fish reacts this many seconds after the first. */
  stagger: 0.28,
  /** How quickly a fish closes on where it is going (per second), darting and drifting, and its top speeds (units/s). */
  dartRate: 9,
  driftRate: 2.2,
  dartSpeed: 760,
  driftSpeed: 120,
  /** How far from the heart of the thicket they tuck themselves, and how near their spot they fade out of sight. */
  hideSpread: 34,
  fade: 46,
  /** How fast each wanders round its place in the cloud (radians/s). */
  wander: 0.8,
};

/** The caves (world.cave): what glows, wakes and puffs up there. */
export const CAVE_FX = {
  /** Crystals and plants breathe with light; how visible their halo is next to their light. */
  pulse: 1.1,
  halo: 1.5,
  /** The headlamps come on where it is darker than this (0 bright .. 1 black). */
  lampDark: 0.5,
  /** Glow worms' twinkle (radians per second). */
  twinkle: 1.2,
  /** A plant wakes when a sister's body comes this close, and stays awake for this many seconds. */
  wakeRadius: 130,
  wakeTime: 7,
  /** Sizes of the singing crystals that ring highest and lowest. */
  chimeSmall: 0.55,
  chimeBig: 1.35,
  /** Seconds before the same heap of coins puffs up again, and how fast a sister must swim (units/s). */
  coinEvery: 0.9,
  coinSpeed: 70,
  /** What flies out of a chest as it opens: coins, gems and sparkles. */
  chestCoins: 15,
  chestGems: 6,
  chestSparkles: 16,
  /** Twinkles on the gold per second while it is in view, and over the open chests. */
  goldGlints: 7,
  chestGlints: 5,
  /** Every chest open at once: seconds of coins sinking from the roof, and coins per second. */
  rainTime: 6,
  rainRate: 22,
  keyGlow: 170,
  /** How far up the round door rolls. */
  doorRise: 640,
};

/** The key and the round door in the caves (src/core/caveDoor.ts). */
export const CAVE_DOOR = {
  keyRadius: 150,
  doorRadius: 470,
  flyTime: 0.9,
  turnTime: 0.7,
  openTime: 2.2,
  above: 150,
};

/** The glowing seeds and the dark cave they grow in (src/core/seedGarden.ts). */
export const SEEDS = {
  pickRadius: 125,
  bedRadius: 250,
  behind: 120,
  gap: 48,
  flyTime: 0.8,
  growTime: 1.7,
  /** A plant's light, and what all of them together add to the whole room. */
  lightRadius: 560,
  lightPower: 0.5,
  roomPower: 0.62,
  /** How brightly one carried seed shines (several share it), and an empty bed in the dark. */
  seedPower: 0.5,
  seedHalo: 0.55,
  bedGlow: 0.26,
};

/** The wall in bright light (src/render/ShadowWall.ts): how dark a shadow is, and its texture's texels per unit. */
export const SHADOW = {
  alpha: 0.8,
  texels: 0.5,
  /** At least this far under the lead the light seems to come from, so that her shadow does not fall below the floor. */
  rise: 70,
  /** Creatures this near the light's middle cast shadows too. */
  reach: 900,
};

/** Playing as the fox in its burrows (src/scenes/sea/FoxRun.ts). */
export const FOX_RUN = {
  steer: { maxSpeed: 310, stopRadius: 34, fullSpeedDistance: 210, speedCurve: 0.8, accel: 1100, responsiveness: 4.2, glideDrag: 2.4 } satisfies SteerParams,
  /** Its body as one round shape, and how near it must come to pick something up. */
  body: 42,
  helmet: 46,
  helmetX: 36,
  helmetY: -10,
  reach: 62,
  /** The camera comes closer. */
  zoom: 1.5,
  pearlEvery: 118,
  /** The stone rolls away when the lead is this near; a tap this near the mouth sends the fox in. */
  near: 470,
  tapRadius: 125,
  lightRadius: 380,
};

/** Going into the caves and out again: the screen goes dark quickly, and comes back a little slower. */
export const CAVE_GATE = {
  coverMs: 240,
  holdMs: 140,
  revealMs: 420,
};

/** Paint that keeps the light (src/core/phosphor.ts), and how its lines are drawn. */
export const PHOSPHOR = {
  soak: 5,
  fade: 24,
  /** Units between the points of a line, and half the width of the strip that carries line and halo. */
  step: 9,
  width: 13,
  paintAlpha: 0.3,
};

/** Singing crystals (a tunnel with `chime`): they ring when a sister touches one. */
export const CHIME = {
  /** A crystal's body is a circle of this radius (at scale 1) round the middle of the cluster; a sister's body must touch it. */
  body: 40,
  /** Seconds before the same crystal rings again. */
  cooldown: 0.9,
  /** Seconds its flash and wobble take to fade. */
  fade: 1.1,
  /** Wobble (radians), its speed, a little swell, and how much brighter its light gets. */
  wobble: 0.12,
  wobbleRate: 28,
  swell: 0.14,
  flash: 1.8,
  /** Crystal sizes from the smallest to the biggest (their notes go from high to low). */
  small: 0.55,
  big: 1.35,
  /** Singing crystals stand this much closer together than others. */
  spacing: 0.45,
};

/**
 * Hand signals under water (DESIGN §8, Hand signals): the buttons at the top centre. The lead signs
 * with her arms in whatever pose she is swimming in; her sister and nearby creatures answer.
 */
export const SIGNALS = {
  /** Seconds a sister signs (her arms only; she keeps swimming as she was). */
  time: 1.7,
  /** Seconds before another signal is taken (a second press while signing is ignored). */
  cooldown: 0.3,
  /** Creatures within this distance of the lead may answer, at most `max` of the nearest. */
  radius: 650,
  max: 12,
  /** Seconds between the first and the last of them starting to answer (the nearest first). */
  stagger: 0.45,
  /** How fast they turn toward where they swim (higher is snappier). */
  turnRate: 4,
  /** "Come here": they gather in a fan in front of her face for `comeTime` seconds. */
  comeTime: 7,
  comeSpeed: 230,
  /** Distance kept from her, plus part of their own length. */
  comeKeep: 120,
  /** Half the fan's angle in radians (0 = straight ahead). */
  comeFan: 1.1,
  /** "Go away": they dart off for `awayTime` seconds, then swim on as before. */
  awayTime: 2.6,
  awaySpeed: 280,
  /** "Shall we play?": a happy somersault, then they swirl around her with hearts. */
  playTime: 14,
  playSpeed: 280,
  playKeep: 130,
  /** Radians per second around her. */
  playOrbit: 0.9,
  /** Seconds between hearts from one creature (varied a little). */
  heartEvery: 2.2,
  /** Seconds of the somersault at the start. */
  flip: 0.7,
  /** They stop answering when she gets this far away. */
  leave: 1500,
  /** The sister's answer: a little after the lead starts signing. */
  follower: {
    delay: 0.45,
    /** "Come": she dashes to the lead's side. */
    comeSpeed: 520,
    comeTime: 0.5,
    /** "Go away": she backs off and waits a moment before following again. */
    awaySpeed: 380,
    awayTime: 0.45,
    awayStay: 2.4,
  },
  /** "Shall we play?" near the waiting hide-and-seek octopus starts its game. */
  octopusReach: 520,
};

/** Size of the shark relative to its art (the art is about 470 units long). */
export const SHARK_SCALE = 0.9;

/** The shark (DESIGN §9). Speeds are units per second, angles radians. */
export const SHARK: SharkParams = {
  firstDelay: 75,
  intervalMin: 45,
  intervalMax: 90,
  visitTime: 25,
  warningTime: 4,
  retryDelay: 3,
  patrolSpeed: 150,
  /** A little slower than the sisters' top speed: swimming away works. */
  chaseSpeed: LEAD.maxSpeed * 0.92,
  searchSpeed: 110,
  leaveSpeed: 260,
  /** Gentle: a big fish gathers speed slowly (no sudden bursts). */
  accel: 150,
  patrolTurnRate: 0.7,
  chaseTurnRate: 1.15,
  noticeTurnRate: 1.5,
  turnSlowdown: 0.3,
  turnAccel: 2.2,
  turnGain: 2.4,
  clearance: 200,
  visionRange: 620,
  visionHalfAngle: 0.55,
  chaseVisionRange: 950,
  chaseHalfAngle: 1.2,
  noticeTime: 1.1,
  giveUpTime: 2.5,
  /** Gives up after this many seconds of chasing in all, even if it still sees them. */
  maxChase: 6,
  lungeRange: 240,
  lungeHalfAngle: 0.4,
  lungeTime: 0.9,
  /** Only a little faster than the chase, reached smoothly. */
  lungeSpeed: LEAD.maxSpeed * 1.05,
  lungeAccel: 220,
  /** Contact: the mouth this close to a sister's body circle. */
  biteRadius: 16,
  halfLength: 235 * SHARK_SCALE,
  /** The mouth: near the tip of the nose, a little below the axis (see art/shark/body.svg). */
  mouth: 188 * SHARK_SCALE,
  mouthDown: 10 * SHARK_SCALE,
  halfHeight: 58 * SHARK_SCALE,
  /** Never below 26 m. */
  maxY: 26 * 90,
  seabedGap: 80,
  surfaceGap: 70,
  enterOffset: 200,
  exitMargin: 250,
  passLength: 950,
  maxPitch: 0.6,
  searchRadius: 260,
  guardScare: 1.1,
};

/**
 * A player who reacts to the warning can always get away (DESIGN §15): every point the shark
 * can reach must be close enough to cover to get there during the warning and the shark's
 * notice beat, at three quarters of top speed. The content check enforces it for the world.
 */
export const SHARK_COVER_REACH = (SHARK.warningTime + SHARK.noticeTime) * LEAD.maxSpeed * 0.75;

/** How the game shows the shark and how the sisters react. */
export const SHARK_FX = {
  /** Shadow in the far layer during the warning: size and opacity. */
  shadowScale: 0.42,
  shadowAlpha: 0.32,
  /** Sisters look startled when the shark is this close and after them. */
  startleRadius: 520,
  /** How much of the depth tint the shark takes. */
  tintAmount: 0.85,
  /** Hidden sisters fade to this opacity. */
  hiddenAlpha: 0.72,
  /** Tail beats per unit of speed. */
  tailRate: 0.03,
  /** Catch: the caught sister vanishes into the bubbles over this long (the shark's gulp). */
  gulpTime: 0.22,
  /** Seconds until the bubble wipe starts, until the cut to the dock, and the wipe length. */
  wipeAt: 0.28,
  cutAt: 0.85,
  wipeTime: 1.4,
};

/** Spawner and sleeping (DESIGN §12). */
export const SPAWN = {
  /** A group wakes when its area comes this close to the view. */
  wakeMargin: 500,
  /** ...and sleeps again beyond this margin (hysteresis). */
  sleepMargin: 800,
  hashCellSize: 90,
  maxCreatures: 2300,
  maxAwake: 200,
};

export const QUALITY_GOVERNOR: GovernorParams = {
  tiers: 3,
  averageRate: 2,
  slowMs: 20,
  fastMs: 15.5,
  downAfter: 2.5,
  upAfter: 10,
  cooldown: 3,
  ignoreAboveMs: 250,
};

/**
 * Generated sound (DESIGN §11): quiet by default. Volumes are gains 0..1; notes are frequencies
 * in Hz plus semitone steps.
 */
export const AUDIO = {
  /** The caves' echo: how much of an effect echoes, how long after, and how much of that again. */
  echo: 0.34,
  echoTime: 0.23,
  echoAgain: 0.38,
  masterVolume: 0.5,
  musicVolume: 0.3,
  soundVolume: 0.7,
  seaLevel: 0.2,
  padLevel: 0.5,
  pulseLevel: 0.32,
  /** The lit water's pad (C major 9) and the deep pad (A minor add 9). */
  shallowBase: 261.63,
  shallowChord: [0, 4, 7, 11, 14],
  deepBase: 110,
  deepChord: [0, 7, 12, 14, 15],
  /** The shark's low pulse. */
  pulseBase: 55,
  /** Base of effects and the jellyfish notes (C5). */
  noteBase: 523.25,
  pentatonic: [0, 2, 4, 7, 9, 12],
  /** Seconds between the soft plinks in the ambient bed. */
  plinkEvery: [4, 9] as const,
  mix: { deepFrom: 14, deepTo: 30, duck: 0.55 },
};

/** First-run hints: when they show and go (seconds, units). */
export const HINTS = {
  steerTime: 1.4,
  swimMax: 14,
  tapDelay: 2.5,
  tapMax: 9,
  /** The swim hint's finger is this far ahead of the lead. */
  swimAhead: 360,
  /** A creature this close to the lead gets the tap hint. */
  tapReach: 560,
};

/** Debug overlay refresh rate (per second). */
export const DEBUG_OVERLAY_HZ = 4;

/** Sea currents (world.currents): how they catch, carry and let go of the sisters. */
export const CURRENT = {
  /** Turtles riding a stream: their speed (fraction of the stream's), their own pace once out of it (units/s), and how close behind another one may join it (units along it). */
  turtleSpeed: 0.8,
  turtleLeaveSpeed: 240,
  turtleGap: 1800,
  /** The lead is caught when her middle comes this close to the stream's middle (fraction of its radius). */
  catchAt: 0.75,
  /** How fast the stream brings her up to its speed (units/s²). */
  accel: 900,
  /** The follower and the fox ride this far behind the lead along the stream. */
  followerBack: 170,
  foxBack: 320,
  /** After letting go, the same stream cannot catch her again for this long (and not before she has left it). */
  cooldown: 1.5,
  /** Looks: band opacity, streak spacing (units along the stream) and streak speed (share of the stream's). */
  bandAlpha: 0.06,
  bandColor: 0xdaf6ff,
  streakSpacing: 110,
  streakSpeed: 0.9,
  streakAlpha: 0.55,
  /**
   * In dark water (night, the deep) the stream glows with plankton: glowing streaks drawn over the
   * darkness, and soft lights along it (every `glowEvery` units) that show the turtles riding it.
   */
  glowColor: 0x6fe9ff,
  glowStreakAlpha: 0.75,
  glowEvery: 360,
  glowPower: 0.3,
  glowHalo: 0.16,
};

/** Night mode (the day/night button): moonlit water, lamps on, glowing plankton at the surface. */
export const NIGHT = {
  /** Seconds the change from day to night (or back) takes. */
  fadeTime: 2.5,
  /** Darkness right under the surface at night (0..1), reaching full darkness at `deepAt` metres. */
  surfaceDark: 0.7,
  deepAt: 12,
  /** The moonlit water's colour in the light map (bluer than the deep's night colour). */
  water: 0x173f92,
  /** Above the water at night: everything is multiplied by this moonlit colour. */
  airColor: 0x5d6fa8,
  /** The night sky, top to horizon. */
  sky: [0x0a1238, 0x1a2a64, 0x34508e],
  /** Stars in the sky, and how much they twinkle. */
  stars: 46,
  twinkle: 0.35,
  /** Light rays at night (share of the daytime ones). */
  rays: 0.18,
  /** The dock lantern's light. */
  lanternColor: 0xffc46a,
  lanternRadius: 300,
  lanternPower: 0.85,
  /** Northern lights over the polar sea: strength, where they start and are full, and where they fade out again over the warm sea (x). */
  aurora: 0.55,
  auroraFrom: 44000,
  auroraFull: 47500,
  auroraFade: 56800,
  auroraUntil: 58800,
};

/** The developer menu: how long the pause button must be held to open it, and when the hold starts to show. */
export const DEV_MENU = {
  holdSeconds: 4,
  showAfter: 1,
};
