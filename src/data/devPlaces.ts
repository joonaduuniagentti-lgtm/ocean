/**
 * The developer menu's places (a 4 second press on the pause button opens it): a tap moves both
 * sisters straight there. x in world units, depth in metres; labels are keys in strings.fi.ts.
 * In world order, a few from every area.
 */
import type { StringKey } from './strings.fi.ts';

export interface DevPlace {
  id: string;
  label: StringKey;
  x: number;
  depth: number;
}

export const DEV_PLACES: readonly DevPlace[] = [
  // The first sea.
  { id: 'dock', label: 'devDock', x: 930, depth: 1.8 },
  { id: 'seagrass', label: 'devSeagrass', x: 4600, depth: 5 },
  { id: 'reef', label: 'devReef', x: 7600, depth: 6 },
  { id: 'arches', label: 'devArches', x: 10000, depth: 13 },
  { id: 'kelp', label: 'devKelp', x: 12600, depth: 16 },
  { id: 'wreck', label: 'devWreck', x: 17600, depth: 23 },
  { id: 'trench', label: 'devTrench', x: 25600, depth: 30 },
  { id: 'tunnel', label: 'devTunnel', x: 26900, depth: 36 },
  { id: 'fans', label: 'devFans', x: 32600, depth: 17 },
  { id: 'farReef', label: 'devFarReef', x: 36500, depth: 7 },
  { id: 'lagoon', label: 'devLagoon', x: 41500, depth: 1.5 },
  // The polar sea.
  { id: 'polar', label: 'devPolar', x: 46000, depth: 3 },
  { id: 'abyss', label: 'devAbyss', x: 49800, depth: 40 },
  { id: 'abyssFloor', label: 'devAbyssFloor', x: 49800, depth: 99 },
  { id: 'snowTunnel', label: 'devSnowTunnel', x: 52700, depth: 24 },
  { id: 'snowShore', label: 'devSnowShore', x: 54600, depth: 2.5 },
  // The warm sea.
  { id: 'coralValley', label: 'devCoralValley', x: 61900, depth: 11 },
  { id: 'clams', label: 'devClams', x: 70000, depth: 5 },
  { id: 'boat', label: 'devBoat', x: 70300, depth: 1.5 },
  { id: 'city', label: 'devCity', x: 74800, depth: 8 },
  { id: 'palace', label: 'devPalace', x: 80300, depth: 4 },
  { id: 'eastBeach', label: 'devEastBeach', x: 84000, depth: 3 },
  // The caves.
  { id: 'seedCave', label: 'devSeedCave', x: 90150, depth: 38 },
  { id: 'caveGate', label: 'devCaveGate', x: 91000, depth: 24.5 },
  { id: 'shadowHall', label: 'devShadowHall', x: 91750, depth: 9.5 },
  { id: 'glowGarden', label: 'devGlowGarden', x: 91900, depth: 51.5 },
  { id: 'greatHall', label: 'devGreatHall', x: 94300, depth: 34 },
  { id: 'paintedCave', label: 'devPaintedCave', x: 97500, depth: 41 },
  { id: 'crystalHall', label: 'devCrystalHall', x: 97900, depth: 22 },
  { id: 'vault', label: 'devVault', x: 101400, depth: 45 },
];
