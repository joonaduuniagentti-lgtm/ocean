/** All player-facing text (Finnish). Code refers to these by key. */
export const strings = {
  title: 'Ocean',
  jump: 'Hyppää!',
  loading: 'Ladataan',
  pause: 'Tauko',
  resume: 'Jatka',
  toDock: 'Laiturille',
  swap: 'Vaihda edellä uivaa siskoa',
  rotate: 'Käännä puhelin vaakatasoon',
  skip: 'Ohita',
  noWebgl: 'Tämä selain ei pysty näyttämään peliä. Kokeile toista selainta.',
  bigDefaultName: 'Isosisko',
  littleDefaultName: 'Pikkusisko',
  'species.smallFish.name': 'Pikkukalaparvi',
  'species.smallFish.hint': 'Uiskentelee valoisassa vedessä.',
} as const;

export type StringKey = keyof typeof strings;

export function t(key: StringKey): string {
  return strings[key];
}
