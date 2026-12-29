// SPDX-License-Identifier: GPL-3.0-or-later
//
// What both shaders of the land must agree on: the light, how the shore strays from its smooth curve, and
// how a height is written into the fourth channel of the land's picture.
import { CUBIT, SUN_RISE, SUN_X, SUN_Y } from './form';

/** A thing one tile high rises this many tiles on the screen (docs/design/notes/pictures.md, decision 2). */
export const LIFT = 0.78;

/** How tall a crop stands on the fields, in tiles: grain to a man's shoulder, flax to the waist, stubble to the thigh. */
export const CROP_TALL = { grain: 0.27, flax: 0.19, stubble: 0.14 } as const;

const f = (v: number): string => v.toFixed(4);

/** Cosine and sine of the sun's height. */
const LEVEL = 1 / Math.hypot(1, SUN_RISE);

export const COMMON = `
const float LIFT = ${f(LIFT)};
const float CUBIT = ${f(CUBIT)};
// Towards the sun: east, south, up.
const vec3 SUN = vec3(${f(SUN_X * LEVEL)}, ${f(SUN_Y * LEVEL)}, ${f(SUN_RISE * LEVEL)});
const vec2 SUNWARD = vec2(${f(SUN_X)}, ${f(SUN_Y)});
const float SUN_RISE = ${f(SUN_RISE)};
// The share of the light on open level ground that comes from the sky: what is left in a shadow.
const vec3 SKYLIGHT = vec3(.29, .315, .355);

float unit(float lo, float hi, float v) { return clamp((v - lo) / (hi - lo), 0., 1.); }

// Colours are worked on in even steps of light, and stored as they are seen.
vec3 toLight(vec3 seen) { return seen * seen; }
vec3 toSeen(vec3 light) { return sqrt(max(light, 0.)); }

// Heights from -0.4 to 0.4 tiles in one channel, finest near the level of the ground.
float writeHeight(float z) { return .5 + .5 * sign(z) * sqrt(min(abs(z) / .4, 1.)); }
float readHeight(float v) { float s = v * 2. - 1.; return .4 * s * abs(s); }

// How far a point lies out in the river, given the form of the land there: the bank is scalloped, never a clean curve.
// On a flat shelf of sand the same scallops would tear the water's edge to pieces.
float shoreAt(vec4 form, vec4 middling, vec4 small) {
  float scallop = (middling.r - .5) * .42 + (small.a - .5) * .16;
  return form.a + scallop * (1. - .86 * clamp(-form.r, 0., 1.) * smoothstep(-.12, .10, form.a));
}
`;

/** Where a corner of a painted block goes, and which point of the map it shows. */
export const BLOCK_VERTEX = `#version 300 es
in vec2 aPosition;
in vec2 aWorld;
out vec2 vWorld;
uniform mat3 uProjectionMatrix;
void main() {
  vWorld = aWorld;
  gl_Position = vec4((uProjectionMatrix * vec3(aPosition, 1.)).xy, 0., 1.);
}
`;
