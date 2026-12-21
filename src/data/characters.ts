/**
 * The two playable sisters (VISUAL_GUIDE "Characters"). Colours and sizes are data so they are
 * easy to change; the rig art in `art/rig/` is drawn as masks that these colours fill.
 */
import type { StringKey } from './strings.fi.ts';

export type CharacterId = 'big' | 'little';

export interface CharacterLook {
  id: CharacterId;
  defaultName: StringKey;
  /** Size relative to `big`. */
  scale: number;
  skin: string;
  /** Far-side limbs. */
  skinShade: string;
  hair: { base: string; highlight: string; shade: string };
  /** 'long' = loose hair (trailing strand), 'pigtails' = two low pigtails with ties. */
  hairStyle: 'long' | 'pigtails';
  ties: string;
  suit: { base: string; accent: string };
  /** The mermaid tail while the magic lasts. */
  tail: { base: string; accent: string };
  /** 'dots' = polka dots, 'frill' = frilled skirt edge. */
  suitStyle: 'dots' | 'frill';
  /** Per-character abilities (none yet; the slot exists so they can differ later). */
  abilities: Readonly<Record<string, number>>;
}

export const SHARED_LOOK = {
  cheek: '#FF9C9C',
  eye: '#3A2A2A',
  mouth: '#C4574B',
  lampBand: '#2E3D5C',
  lampBody: '#FFC83D',
  lampLens: '#FFF7CF',
} as const;

export const CHARACTERS: Readonly<Record<CharacterId, CharacterLook>> = {
  big: {
    id: 'big',
    defaultName: 'bigDefaultName',
    scale: 1,
    skin: '#FFD9C2',
    skinShade: '#F2BC9F',
    hair: { base: '#A87B4F', highlight: '#C9A070', shade: '#8A6038' },
    hairStyle: 'long',
    ties: '#FF8FB1',
    suit: { base: '#3F86DD', accent: '#FFFFFF' },
    tail: { base: '#16A9B8', accent: '#B9FFF0' },
    suitStyle: 'dots',
    abilities: {},
  },
  little: {
    id: 'little',
    defaultName: 'littleDefaultName',
    scale: 0.8,
    skin: '#FFD9C2',
    skinShade: '#F2BC9F',
    hair: { base: '#F5DC88', highlight: '#FFF3C4', shade: '#DDBB55' },
    hairStyle: 'pigtails',
    ties: '#FFB3CC',
    suit: { base: '#FF8DB8', accent: '#FFFFFF' },
    tail: { base: '#A766E0', accent: '#FFD3F2' },
    suitStyle: 'frill',
    abilities: {},
  },
};

/** The sister who leads when a dive starts. */
export const FIRST_LEAD: CharacterId = 'big';
