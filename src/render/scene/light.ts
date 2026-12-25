// SPDX-License-Identifier: GPL-3.0-or-later
//
// The light of the photographs, for everything in the scene that is not a photograph itself: how far a
// height goes up the screen, where shadows fall, and the few colours that belong to the light. The numbers
// are the workshop's own (docs/design/notes/pictures.md, decisions 1 and 2; art/blender/nile/stage.py).

/** A thing one tile high rises this many tiles on the screen. */
export const LIFT = 0.78;

/** On level ground its shadow falls this many tiles to the right and up the screen: afternoon sun, 46 degrees high. */
export const SHADOW_RIGHT = 0.81;
export const SHADOW_UP = 0.53;

/** The colour of all shadows on the ground, a warm dark brown (0 to 1), and how strongly they are laid down. */
export const SHADOW_COLOUR: readonly [number, number, number] = [38 / 255, 24 / 255, 20 / 255];
export const SHADOW_STRENGTH = 0.5;

/** Two of the numbers that make a transform: what a step down in a picture adds to the right and downwards. */
export interface Fall {
  right: number;
  down: number;
}

/**
 * How the outline of a flat drawing has to be sheared to lie on the ground as its own shadow, seen from
 * its foot. The old drawings show heights at their full measure, so no lift is taken out.
 */
export const DRAWING_FALL: Fall = { right: -SHADOW_RIGHT, down: SHADOW_UP };
