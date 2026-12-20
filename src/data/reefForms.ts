/**
 * The reef formations as the game needs them, measured from the drawings in `art/reef/` (see
 * docs/ADDING_CONTENT.md, "Reefs"). For each: `w`, the width of its rock; `top`, how high its coral
 * reaches; `outline`, the top of its solid rock as [dx from its middle, height above its foot]
 * points (walls are steep ramps; spans and overhangs are left out, the sisters swim in front of
 * them; empty for the arch and the cave hill, which are not solid); `shoals`, where a shoal of
 * small fish hovers and where it darts to hide, as [dx, height, hide dx, hide height].
 */
export interface ReefForm {
  w: number;
  top: number;
  outline: readonly (readonly [number, number])[];
  shoals: readonly (readonly [number, number, number, number])[];
}

export const REEF_FORMS = {
  'reef/bommie-a': {
    w: 950,
    top: 483,
    outline: [
      [-473, 0], [-469, 3], [-465, 39], [-461, 43], [-409, 64], [-385, 181], [-353, 193], [-305, 197],
      [-257, 208], [-201, 207], [-189, 267], [-149, 284], [-53, 287], [87, 268], [127, 253], [147, 166],
      [259, 157], [307, 162], [387, 141], [407, 52], [435, 49], [475, 34], [479, 0],
    ],
    shoals: [[-75, 413, -150, 240], [130, 274, 290, 208]],
  },
  'reef/bommie-b': {
    w: 890,
    top: 447,
    outline: [
      [-444, 0], [-440, 36], [-396, 55], [-344, 52], [-324, 153], [-288, 168], [-248, 173], [-204, 169],
      [-116, 183], [-72, 175], [-28, 176], [8, 162], [20, 232], [64, 248], [160, 241], [212, 243],
      [256, 237], [296, 221], [316, 131], [400, 135], [432, 121], [460, 0],
    ],
    shoals: [[120, 361, -140, 107]],
  },
  'reef/bommie-c': {
    w: 948,
    top: 518,
    outline: [
      [-478, 0], [-474, 24], [-438, 41], [-370, 47], [-314, 312], [-294, 317], [-202, 319], [-154, 318],
      [-118, 306], [-94, 185], [-90, 175], [-74, 168], [-70, 155], [-54, 45], [-42, 0], [206, 0],
      [250, 198], [346, 204], [362, 196], [366, 185], [386, 75], [390, 67], [426, 53], [438, 0],
    ],
    shoals: [[66, 391, -272, 359]],
  },
  'reef/pinnacle': {
    w: 430,
    top: 528,
    outline: [
      [-219, 0], [-215, 28], [-163, 48], [-127, 231], [-123, 237], [-83, 246], [-63, 356], [-35, 370],
      [29, 376], [65, 370], [77, 361], [121, 140], [141, 137], [169, 124], [197, 0],
    ],
    shoals: [[-92, 333, 0, 411]],
  },
  'reef/ledge': {
    w: 752,
    top: 286,
    outline: [
      [-384, 0], [-380, 2], [-376, 38], [-372, 41], [-328, 60], [-256, 65], [-252, 101], [-212, 119],
      [-168, 126], [-40, 122], [4, 132], [48, 135], [92, 126], [132, 111], [136, 86], [188, 89],
      [232, 108], [320, 101], [352, 86], [372, 0],
    ],
    shoals: [[186, 197, 24, 178]],
  },
  'reef/patch-a': {
    w: 352,
    top: 222,
    outline: [
      [-180, 0], [-176, 34], [-144, 50], [-116, 50], [-112, 77], [-68, 91], [-24, 96], [68, 95],
      [112, 77], [116, 49], [144, 45], [172, 30], [176, 0],
    ],
    shoals: [],
  },
  'reef/patch-b': {
    w: 318,
    top: 147,
    outline: [
      [-163, 0], [-159, 25], [-131, 39], [-99, 35], [-95, 64], [-51, 84], [37, 84], [81, 79],
      [117, 66], [129, 0],
    ],
    shoals: [],
  },
  'reef/patch-c': {
    w: 250,
    top: 204,
    outline: [
      [-133, 0], [-121, 55], [-73, 69], [23, 80], [75, 81], [119, 66], [131, 0],
    ],
    shoals: [],
  },
  'reef/arch': {
    w: 526,
    top: 412,
    outline: [],
    shoals: [[18, 376, 180, 258]],
  },
  'reef/cave': {
    w: 584,
    top: 406,
    outline: [],
    shoals: [[-30, 381, 136, 298]],
  },
} as const satisfies Record<string, ReefForm>;

export type ReefFormId = keyof typeof REEF_FORMS;
