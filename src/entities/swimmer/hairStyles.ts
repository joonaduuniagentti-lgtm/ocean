/**
 * Hair geometry for the side-view rig, in body-local units of a scale-1 swimmer (x toward the
 * head, y toward the belly). Kept free of rendering so the length rule is unit-tested.
 *
 * Landmarks of the side rig: the hips (where the legs join) are at x = -40, the seat at x = -52,
 * the shoulders at x ≈ 20 and the neck at (30, -8).
 */
import type { HairParams } from '../../core/hair.ts';
import { HAIR } from '../../config/tuning.ts';

/** The lower back: no drawn hair may reach further down the body than this. */
export const LOWER_BACK_X = -40;

/** Neck joint of the side rig (the head rotates around it). */
export const NECK_X = 30;
export const NECK_Y = -8;

export interface HairStyle {
  frame: string;
  /** Anchor in head-local coordinates (relative to the neck). */
  anchorX: number;
  anchorY: number;
  params: HairParams;
  /** Thickness multiplier of the drawn strip. */
  widthScale: number;
}

/** Loose long hair: a strand trailing along the back from behind the head. */
export const LONG_HAIR: HairStyle = {
  frame: 'rig/side/hair-long',
  anchorX: 22 - NECK_X,
  anchorY: -34 - NECK_Y,
  widthScale: 1,
  params: {
    rest: [
      [-20, 3],
      [-39, 6],
      [-56, 9],
    ],
    halfWidth: [10, 8, 6],
    stiffness: HAIR.stiffness,
    turnLag: HAIR.turnLag,
    accelLag: HAIR.accelLag,
    wave: HAIR.wave,
    limitX: LOWER_BACK_X,
  },
};

/** A low pigtail trailing from the tie behind the ear. */
export const PIGTAIL: HairStyle = {
  frame: 'rig/side/hair-pigtail',
  anchorX: 22 - NECK_X,
  anchorY: -2 - NECK_Y,
  widthScale: 1,
  params: {
    rest: [
      [-18, 1],
      [-36, 4],
      [-54, 8],
    ],
    halfWidth: [6, 5, 4],
    stiffness: HAIR.stiffness * 1.2,
    turnLag: HAIR.turnLag,
    accelLag: HAIR.accelLag,
    wave: HAIR.wave * 0.8,
    limitX: LOWER_BACK_X,
  },
};

/**
 * The standing (front view) rig's loose hair ends at the waist: its lowest point in standing
 * coordinates (feet at y = 0) must stay at or above this y.
 */
export const STANDING_WAIST_Y = -100;
/** Lowest point of the standing back hair art (`rig/front/hair-back-long`). */
export const STANDING_HAIR_BOTTOM_Y = -106;
