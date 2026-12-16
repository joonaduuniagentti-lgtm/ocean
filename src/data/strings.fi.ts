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
  book: 'Kalakirja',
  close: 'Sulje',
  starMet: 'Tavattu',
  starPlayed: 'Leikitty',
  starFriend: 'Ystävä',
  unknownSpecies: 'Kuka tämä on?',
  bookDone: 'Kalakirja on täynnä!',
  calmMode: 'Ei haita',
  sharkNear: 'Hai tulee',
  settings: 'Asetukset',
  sound: 'Äänet',
  music: 'Musiikki',
  names: 'Nimet',
  namesTitle: 'Keitä te olette?',
  nameOf: 'Nimi',
  done: 'Valmis',
  resetBook: 'Tyhjennä kalakirja',
  resetAsk: 'Tyhjennetäänkö kalakirja?',
  yes: 'Kyllä',
  no: 'Ei',
  hintSwim: 'Pidä sormea ruudulla, niin sisko ui sitä kohti',
  hintTap: 'Napauta eläintä',
  'species.smallFish.name': 'Pikkukalaparvi',
  'species.smallFish.hint': 'Uiskentelee valoisassa vedessä.',
  'species.crab.name': 'Rapu',
  'species.crab.hint': 'Kipittää matalikon hiekalla.',
  'species.starfish.name': 'Meritähti',
  'species.starfish.hint': 'Lepää matalikon hiekkapohjalla.',
  'species.clam.name': 'Simpukka',
  'species.clam.hint': 'Piileskelee matalikon ja riutan pohjalla.',
  'species.clownfish.name': 'Vuokkokala',
  'species.clownfish.hint': 'Asuu riutan merivuokoissa.',
  'species.pufferfish.name': 'Pallokala',
  'species.pufferfish.hint': 'Leijailee koralliriutalla.',
  'species.turtle.name': 'Kilpikonna',
  'species.turtle.hint': 'Uiskentelee riutalla ja levämetsässä.',
  'species.seahorse.name': 'Merihevonen',
  'species.seahorse.hint': 'Keinuu levämetsän varsien lomassa.',
  'species.octopus.name': 'Mustekala',
  'species.octopus.hint': 'Naamioituu levämetsän ja hylyn pohjalle.',
  'species.dolphin.name': 'Delfiini',
  'species.dolphin.hint': 'Hyppii aavalla merellä.',
  'species.jellyfish.name': 'Meduusa',
  'species.jellyfish.hint': 'Hohtaa syvänteen pimeydessä.',
  'species.lanternFish.name': 'Lyhtykalaparvi',
  'species.lanternFish.hint': 'Uiskentelee pimeässä syvänteessä.',
} as const;

export type StringKey = keyof typeof strings;

export function t(key: StringKey): string {
  return strings[key];
}

/** Text for a key that comes from data (species names and hints); the validator checks they exist. */
export function tData(key: string): string {
  return (strings as Readonly<Record<string, string>>)[key] ?? key;
}
