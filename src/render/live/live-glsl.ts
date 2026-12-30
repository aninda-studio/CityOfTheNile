// SPDX-License-Identifier: GPL-3.0-or-later
//
// The shaders of the living layer: what stands (its depth alone), the traces on the ground, and the bodies,
// once laid on the ground as shadows and once as they are. All of them draw into pictures whose first row is
// the top of the screen, so a step down on the screen is a step up for the chip.
//
// The light is that of the photographs (art/blender/nile/stage.py): the same sun, the same sky, and the same
// way from light to colour, so that a cloth and a wall of one colour look alike side by side. The three numbers
// that are not in that file (what the ground and a dull skin throw back) were fitted to balls of seven colours
// rendered in Blender on the kit's stage: the two differ by at most 5 of 255 in the sun and 16 in the shade.
import { WAKE_ARMS, WAKE_EVERY } from '../../life/traces';
import { OUTSKIRTS } from '../land/water-glsl';
import { LIFT, SHADOW_RIGHT, SHADOW_UP } from '../scene/light';
import { SLACK, WALL } from './depth';
import { POSE_WIDTH } from './files';

const f = (v: number): string => v.toFixed(4);

/** Sine and cosine of the sun's height; it stands in the west-south-west, 33 degrees off the west (stage.py). */
const SUN_HEIGHT = (46 * Math.PI) / 180;
const SUN_AZIMUTH = (33 * Math.PI) / 180;
const LEVEL = Math.cos(SUN_HEIGHT);
/** Towards the sun: east, south, up. */
export const SUN: readonly [number, number, number] = [
  -LEVEL * Math.cos(SUN_AZIMUTH),
  LEVEL * Math.sin(SUN_AZIMUTH),
  Math.sin(SUN_HEIGHT),
];
/** The lamp's strength over pi, times its colour; and the sky's strength times its colour (stage.py). */
const LAMP = 3.9 / Math.PI;
const SUNLIGHT = [LAMP, LAMP * 0.915, LAMP * 0.78];
const SKY = [0.31 * 0.7, 0.31 * 0.82, 0.31];
/** What trodden earth in the sun throws back from below. */
const GROUND = [0.5, 0.35, 0.19];
/** What any dull surface throws back of all light, whatever its colour. */
const SHEEN = 0.008;

const vec = (v: readonly number[]): string => `vec${v.length}(${v.map(f).join(', ')})`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

/** How the map lies on the screen and in the depth; shared by all vertex shaders. */
const VIEW = `
uniform vec4 uView;    // left and top of the screen in device pixels of the map, pixels to the tile, 0
uniform vec4 uScreen;  // two over the size of the screen; the northernmost place that has a depth, one over their number
const float LIFT = ${f(LIFT)};

// A point of the screen in device pixels, and how far south what is seen there stands.
vec4 onScreen(vec2 at, float south) {
  float depth = clamp((south - uScreen.z) * uScreen.w, 0., 1.);
  return vec4(at * uScreen.xy - 1., 1. - 2. * depth, 1.);
}
vec2 seen(vec3 p) { return vec2(p.x, p.y - LIFT * p.z) * uView.z - uView.xy; }
`;

/** Land and river go on for a little beyond the edge of the map and sink into darkness; shared by all fragment shaders of the living. */
const EDGE = `
uniform vec4 uEdge;    // the edges of the map: west, north, east, south, in tiles
// How much is seen of what is over a place: as much as of the river there. So a ship that comes in comes out of the
// dark as a whole, with the water that bears her, and no edge saws her in two.
float onMap(vec2 at) {
  return 1. - smoothstep(0., ${f(OUTSKIRTS)}, length(max(max(uEdge.xy - at, at - uEdge.zw), 0.)));
}
`;

// ---------------------------------------------------------------- what stands

export const DEPTH_VERTEX = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iBox;     // left, top, width, height on the screen
layout(location = 2) in vec4 iSheet;   // the same on the sheet
layout(location = 3) in vec4 iStands;  // top of the footprint on the screen, on the map; its depth; the kind of surface
layout(location = 4) in vec4 iFront;   // the front sheet at the picture's corner, and its steps for a pixel
layout(location = 5) in vec4 iPart;    // the part of the front sheet that may be read
${VIEW}
out vec2 vSheet;
out vec2 vFront;
out float vDown;
flat out vec4 vStands;
flat out vec4 vPart;
void main() {
  vec2 at = iBox.xy + aCorner * iBox.zw;
  vSheet = mix(iSheet.xy, iSheet.zw, aCorner);
  vFront = iFront.xy + aCorner * iBox.zw * iFront.zw;
  vDown = (at.y - iStands.x) / uView.z;
  vStands = iStands;
  vPart = iPart;
  gl_Position = onScreen(at, 0.);
}`;

export const DEPTH_FRAGMENT = `${HEAD}
in vec2 vSheet;
in vec2 vFront;
in float vDown;
flat in vec4 vStands;
flat in vec4 vPart;
uniform vec4 uScreen;
uniform sampler2D uPicture;
uniform sampler2D uFront;
uniform float uLeast;   // what covers less than this of a point is not there
out vec4 colour;

// The sheet's own value at a point, and where it has none the largest beside it: its edge is coarser than the picture's.
float onSheet(vec2 at) {
  vec2 point = 1. / vec2(textureSize(uFront, 0));
  if (any(lessThan(at, vPart.xy - point)) || any(greaterThan(at, vPart.zw + point))) return 0.;
  vec2 lo = vPart.xy + point * .5;
  vec2 hi = vPart.zw - point * .5;
  float v = texture(uFront, clamp(at, lo, hi)).r;
  if (v > 0.) return v;
  for (int k = 0; k < 8; k++) {
    vec2 off = vec2(k < 3 ? -1 : k < 5 ? 0 : 1, k == 0 || k == 3 || k == 5 ? -1 : k == 1 || k == 6 ? 0 : 1);
    v = max(v, texture(uFront, clamp(at + off * point, lo, hi)).r);
  }
  return v;
}

void main() {
  float cover = texture(uPicture, vSheet).a;
  // The edge is as sharp as the screen allows; with samples the chip keeps a part of each point.
  cover = clamp((cover - .5) / max(fwidth(cover), .001) + .5, 0., 1.);
  if (cover < uLeast) discard;
  float h = vStands.z;
  float south = min(h, vDown + ${f(LIFT * WALL)});
  float slack = ${f(SLACK)};
  if (vStands.w == 1.) {
    float v = onSheet(vFront);
    if (v > 0.) {
      south = v * (h + 2.) - 1.;
      slack = max(slack, (h + 2.) / 255.);
    }
  } else if (vStands.w == 2.) {
    south = 0.;
  }
  gl_FragDepth = 1. - clamp((vStands.y + south - slack - uScreen.z) * uScreen.w, 0., 1.);
  colour = vec4(0., 0., 0., cover);
}`;

// ---------------------------------------------------------------- traces and marks on the ground

/** The kinds of marks, as numbers for the chip. */
export const TRACE = { ring: 0, wake: 1, splash: 2, dust: 3, print: 4, mark: 5 } as const;

/** What both shaders know of a wake. It is made of pieces that lie across the way of the boat and run into one another. */
const WAKES = `
const float WAKE = ${f(TRACE.wake)};
const float PIECE = ${f(WAKE_EVERY)};     // tiles between two of them, and half of what each covers
const float ARMS = ${f(WAKE_ARMS)};      // how fast its arms run out to the sides, for each tile that she goes on
`;

export const TRACE_VERTEX = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iAt;    // place, height, half the side of the square in tiles; of a wake half the breadth of the boat, her length
layout(location = 2) in vec4 iHow;   // kind, heading, age, strength
layout(location = 3) in vec4 iMore;  // of a wake: seconds, tiles a second, how far the water reaches to the left and the right
${VIEW}${WAKES}
out vec2 vAt;
out vec2 vWorld;
out vec2 vOver;
flat out vec4 vHow;
flat out vec4 vMore;
flat out float vSize;
flat out float vBroad;
void main() {
  vec2 way = aCorner * 2. - 1.;
  bool isWake = iHow.x == WAKE;
  vec2 off = way * iAt.w;
  float c = cos(iHow.y);
  float s = sin(iHow.y);
  vAt = vec2(off.x * c + off.y * s, off.y * c - off.x * s);
  if (isWake) {
    // No square but a strip, as broad as the wake is by now, or the river.
    float broad = (iMore.x * iMore.y + PIECE) * ARMS + .25 + iAt.z;
    vAt = vec2(way.x * PIECE, way.y < 0. ? -min(broad, iMore.z) : min(broad, iMore.w));
    off = vec2(vAt.x * c - vAt.y * s, vAt.x * s + vAt.y * c);
  }
  vWorld = off;
  vHow = iHow;
  vMore = iMore;
  vSize = iAt.w;
  vBroad = iAt.z;
  vec2 at = iAt.xy + off;
  vOver = at;
  gl_Position = onScreen(seen(vec3(at, isWake ? 0. : iAt.z)), at.y + .02);
}`;

export const TRACE_FRAGMENT = `${HEAD}
in vec2 vAt;      // tiles from the middle, x along the heading
in vec2 vWorld;   // the same, x east and y south
in vec2 vOver;    // the place on the map
flat in vec4 vHow;
flat in vec4 vMore;
flat in float vSize;
flat in float vBroad;
uniform sampler2D uCloud;
uniform sampler2D uShade;    // the shadows of all that stands
uniform sampler2D uLiving;   // and those of the living
uniform vec4 uShadeAt;       // the size of each for a pixel of the screen; 0 if there are none
${EDGE}${WAKES}
out vec4 colour;

const vec3 SKYLIT = vec3(.86, .88, .84);   // the sky on the far side of a ripple
const vec3 DEEP = vec3(.20, .16, .10);     // the brown water on the near side
const vec3 EARTH = vec3(.80, .69, .52);
const vec2 LIGHT = vec2(${f(SUN[0] / LEVEL)}, ${f(SUN[1] / LEVEL)});   // the way to the sun, over the ground
// Whoever looks from the south sees more than the sun on the slopes of long waves: those that lean away to the north
// mirror the bright sky over the horizon. The two together light both arms of a wake alike.
const vec2 SHINE = LIGHT + vec2(0., -.6);

// How much of the sun falls on the water here.
float sunny() {
  float shade = uShadeAt.x > 0. ? texture(uShade, gl_FragCoord.xy * uShadeAt.xy).a : 0.;
  return 1. - (uShadeAt.z > 0. ? max(shade, texture(uLiving, gl_FragCoord.xy * uShadeAt.zw).a) : shade);
}
float hill(float d, float w) { return exp(-(d * d) / (w * w)); }
vec4 over(vec4 above, vec4 below) { return above + below * (1. - above.a); }
vec4 paint(vec3 c, float a) { a = clamp(a, 0., 1.); return vec4(c * a, a); }

// How steep a wave is, from the middle outwards: it falls on the far side of its crest and rises on the near one.
float steep(float d, float w) { return -2. * d / w * hill(d, w); }

// Rings on the water. Of each wave the slope towards the light shines and the other is dark, so that in the west the
// light lies on the outside of a ring and in the east on its inside. The wind's own waves break it in places.
vec4 rings(float r, float age, float point, vec2 out_, float strength) {
  float w = max(.055 + .06 * age, point);
  vec4 chop = texture(uCloud, vOver * .62);
  r += (chop.r - .5) * (.05 + .09 * age);
  float slope = steep(r - (.1 + .9 * age), w) + .55 * steep(r - (.05 + .68 * age), w * 1.1);
  float torn = smoothstep(.3, .62, chop.a);
  float facing = -slope * dot(out_, LIGHT) * torn;
  // A ring no wider than a few points has no two sides: it is a glint.
  float glint = smoothstep(.12, .35, point) * hill(r - (.1 + .9 * age), w) * .45;
  return over(paint(SKYLIT, (max(facing, 0.) + glint) * strength), paint(DEEP, max(-facing, 0.) * strength * .8));
}

// The waves behind a point that goes through still water, as Kelvin worked them out. Within 19.5 degrees of its way
// two sorts cross each other, some that run after it and some that run away to the side, and they are highest where
// the wedge ends. \`to\`: tiles back from the point and out to one side; \`pace\`: its speed; \`k\`: how close they stand, by
// that; \`fine\`: tiles to a point of the screen; \`torn\`: how far the eddies have shifted the water, in tiles. Gives how
// far the water leans back and out.
vec2 kelvin(vec2 to, float pace, float k, float fine, float torn) {
  if (to.x <= 0.) return vec2(0.);
  to.y = max(to.y, 0.);
  float u = to.x / max(to.y, .002);
  float root = sqrt(max(u * u - 8., 0.));
  float beyond = to.y - to.x * ARMS;
  vec2 t = -vec2(u + root, u - root) * .25;
  vec2 q = sqrt(1. + t * t);
  vec2 lean = sin(k * (q * (to.x + to.y * t) + torn));
  lean *= .4 + .6 * lean * lean;   // steep crests, and broad troughs between them
  // Waves that stand closer than the points of the screen are not drawn, nor those shorter than a hand's breadth or two.
  vec2 close_ = k * q * q;
  lean *= (1. - smoothstep(.16, .36, close_ * fine)) * (1. - smoothstep(70., 130., close_));
  // The river is never still: its eddies wear waves down, the shorter the sooner.
  lean *= exp(-.0025 * close_ * to.x / pace);
  float arm = hill(beyond, beyond > 0. ? .03 + .03 * to.x : .05 + .12 * to.x);
  float within = beyond > 0. ? hill(beyond, .04) : 1.;
  lean *= vec2(arm, within * .3) * smoothstep(0., .25, to.x) / sqrt(sqrt(1. + to.x));
  return lean.x * vec2(1., t.x) / q.x + lean.y * vec2(1., t.y) / q.y;
}

// The wake of a boat: waves from her bow, lower ones from her stern, and the water that she has stirred up.
vec4 wake() {
  float pace = vMore.y;
  float went = vMore.x * pace;
  float fine = length(fwidth(vWorld)) * .16;
  float k = ${f(9.81 / 4.6)} / (pace * pace);
  float back = went - vAt.x;
  float out_ = abs(vAt.y);
  vec4 chop = texture(uCloud, vOver * .62);
  float torn = (chop.r - .5) * .2;
  // They begin where her sides push the water away and let it come together again: at the shoulders behind her bow, and
  // at the quarters before her stern.
  vec2 lean = kelvin(vec2(back - vSize * .14, out_ - vBroad * .75), pace, k, fine, torn) +
    kelvin(vec2(back - vSize * .9, out_ - vBroad * .55), pace, k, fine, torn) * .6;
  if (vAt.y < 0.) lean.y = -lean.y;
  vec2 stern = vec2(back - vSize * .95, vAt.y);
  // Behind the stern a smooth strip with some foam in it; along its sides, where the water runs past it, it curls.
  float after = max(stern.x, 0.);
  float starts = smoothstep(-.04, .08, stern.x);
  float strip = starts * hill(stern.y, vBroad * .9 + .05 * after) * exp(-after * 1.1);
  float foam = smoothstep(.45, .8, texture(uCloud, stern * vec2(.55, 1.1) + vSize).a) * strip;
  vec4 curls = texture(uCloud, vec2(stern.x * .5, stern.y) * 1.3 + vSize);
  float rim = abs(stern.y) - vBroad - .04 * after - (curls.r - .5) * .22 * min(1., after * 3.);
  lean += steep(rim, .035 + .02 * after) * vec2(curls.a - .5, stern.y < 0. ? -1. : 1.) * smoothstep(.3, .62, curls.a) *
    starts * exp(-after * .7) * 1.1;
  float c = cos(vHow.y);
  float s = sin(vHow.y);
  vec2 shine = vec2(-dot(SHINE, vec2(c, s)), dot(SHINE, vec2(-s, c)));
  // Long waves run on through the ripples of the wind, short ones are broken by them.
  lean *= mix(mix(.45, .15, smoothstep(24., 44., k)), 1., smoothstep(.22, .5, chop.a));
  // Of a wave that leans neither to the light nor away from it both flanks glitter a little.
  float facing = dot(lean, shine);
  float bright = max(facing, 0.) + abs(dot(lean, vec2(-shine.y, shine.x))) * .4;
  // Each piece runs into the next; it grows in behind her bow, and in the end it has faded away.
  float fade = max(0., 1. - abs(vAt.x) / PIECE) * min(1., went / PIECE) * pow(1. - vHow.z, 1.3);
  // It runs out on the bank.
  fade *= smoothstep(0., .12, vAt.y < 0. ? vMore.z + vAt.y : vMore.w - vAt.y) * vHow.w;
  return over(paint(SKYLIT, (bright * 1.6 + foam * .7) * fade * mix(.3, 1., sunny())),
              paint(DEEP, (max(-facing, 0.) * 1.3 + strip * .24) * fade));
}

void main() {
  int kind = int(vHow.x + .5);
  float age = vHow.z;
  float strength = vHow.w;
  // The square is a little larger than the mark at its largest.
  float reach = vSize / 1.25;
  float r = length(vWorld) / reach;
  float point = length(fwidth(vWorld)) / reach;
  vec2 out_ = vWorld / max(length(vWorld), .0001);
  float fade = (1. - age) * (1. - age);
  if (kind == ${TRACE.ring}) {
    colour = rings(r, age, point, out_, strength * fade * .8);
  } else if (kind == ${TRACE.wake}) {
    colour = wake();
  } else if (kind == ${TRACE.splash}) {
    // Water torn up where the body goes in, and spray that flies apart and falls back bit by bit, over a ring.
    vec2 from = (vOver - vWorld).yx * .37 + vHow.y;
    float ragged = texture(uCloud, vWorld / reach * .11 + from).r - .5;
    float wide = .24 + .6 * sqrt(age);
    vec2 thrown = (vWorld / reach + vec2(0., age * (1. - age) * .5)) / wide;
    float grain = texture(uCloud, thrown * .17 + from).a * .45 + texture(uCloud, thrown * .83 - from).a * .55;
    float gone = mix(.5, .74, age);
    float spray = smoothstep(gone, gone + .1, grain) * (1. - smoothstep(.5, 1., length(thrown) + ragged * 1.2));
    spray *= 1. - smoothstep(.3, .8, age);
    float torn = (1. - smoothstep(.1, .34, r + ragged * .5 - .1 * age)) * (1. - smoothstep(.05, .55, age));
    colour = over(paint(vec3(.90, .91, .88), max(spray, torn * smoothstep(.3, .62, grain + .1)) * strength * .75),
                  rings(r, age, point, out_, strength * fade * .7));
  } else if (kind == ${TRACE.dust}) {
    float grain = texture(uCloud, vWorld * .55 + vHow.y).r * 1.1 + texture(uCloud, vWorld * 1.7 - vHow.y).a * .5;
    float wide = .35 + .65 * sqrt(age);
    float body = smoothstep(1., .1, r / wide) * smoothstep(.35, 1.15, grain + .35);
    colour = paint(EARTH * (.92 + .1 * grain), body * strength * (1. - age) * .5);
  } else if (kind == ${TRACE.print}) {
    vec2 p = vAt / reach;
    colour = paint(vec3(.16, .11, .07), hill(length(p * vec2(1., 1.9)), .55) * strength * (1. - age) * .4);
  } else {
    // Whom the player has tapped: a thread of light on the ground, broken like a ring drawn in dust with a stick.
    float w = max(.05, point * 1.2);
    float at = .8;
    float worn = .72 + .5 * texture(uCloud, out_ * .21).r;
    float line = hill(r - at, w) * worn;
    colour = over(paint(vec3(1., .95, .80), line * strength), paint(vec3(.12, .08, .05), hill(r - at, w * 2.4) * strength * .42));
  }
  colour *= onMap(vOver);
  if (colour.a < .004) discard;
}`;

// ---------------------------------------------------------------- the bodies

const FIGURE = `
layout(location = 0) in vec4 aPlace;    // shares of uReach; how far the wind moves it
layout(location = 1) in vec4 aNormal;   // and the shade in the folds
layout(location = 2) in uvec4 aBones;   // first, second, weight of the first, part
layout(location = 3) in vec4 iAt;       // place of the feet, size
layout(location = 4) in vec4 iTurn;     // heading, pitch, roll; 1 in the water, below 0 the height up to which corn hides it
layout(location = 5) in vec4 iNow;      // two rows of the poses, the way between them; how much of the act before is left
layout(location = 6) in vec4 iWas;      // the same for the act before; its own number from 0 to 1
layout(location = 7) in uvec4 iColours; // four colours; with them pied, length, how near the ground, whether mirrored
uniform sampler2D uPoses;
uniform float uReach;
uniform vec4 uWind;                     // where to, how strong, the clock in seconds
${VIEW}

vec4 texel(int i) { return texelFetch(uPoses, ivec2(i & ${POSE_WIDTH - 1}, i / ${POSE_WIDTH}), 0); }

// One bone's shift and turning at a moment between two rows. Turnings q and -q are the same: the nearer is taken.
void between(vec3 moment, int bone, out vec3 shift, out vec4 turning) {
  int a = int(moment.x) + bone * 2;
  int b = int(moment.y) + bone * 2;
  shift = mix(texel(a).xyz, texel(b).xyz, moment.z);
  vec4 qa = texel(a + 1);
  vec4 qb = texel(b + 1);
  turning = mix(qa, dot(qa, qb) < 0. ? -qb : qb, moment.z);
}
void pose(int bone, out vec3 shift, out vec4 turning) {
  between(iNow.xyz, bone, shift, turning);
  if (iNow.w > .001) {
    vec3 s;
    vec4 q;
    between(iWas.xyz, bone, s, q);
    float left = iNow.w * iNow.w * (3. - 2. * iNow.w);
    shift = mix(shift, s, left);
    turning = mix(normalize(turning), dot(turning, q) < 0. ? -normalize(q) : normalize(q), left);
  }
  turning = normalize(turning);
}
vec3 turn(vec4 q, vec3 p) { return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }

// Nose up, right side down, then the heading. x is ahead, y to the right, z up.
vec3 stand(vec3 p) {
  float c = cos(iTurn.z);
  float s = sin(iTurn.z);
  p = vec3(p.x, p.y * c + p.z * s, p.z * c - p.y * s);
  c = cos(iTurn.y);
  s = sin(iTurn.y);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  c = cos(iTurn.x);
  s = sin(iTurn.x);
  return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
}

// Whether it is the mirror image of its model: left and right change places, and its triangles turn the other way.
bool mirrored() { return (iColours.w >> 24) > 127u; }

// The point of this vertex on the map, and its normal.
void place(out vec3 at, out vec3 normal) {
  vec3 rest = aPlace.xyz * uReach;
  vec3 shift;
  vec4 turning;
  pose(int(aBones.x), shift, turning);
  at = turn(turning, rest) + shift;
  normal = turn(turning, aNormal.xyz);
  float first = float(aBones.z) / 255.;
  if (first < .998) {
    pose(int(aBones.y), shift, turning);
    at = mix(turn(turning, rest) + shift, at, first);
    normal = mix(turn(turning, aNormal.xyz), normal, first);
  }
  if (mirrored()) {
    at.y = -at.y;
    normal.y = -normal.y;
  }
  at = stand(at * iAt.w) + iAt.xyz;
  normal = stand(normal);
  float loose = max(aPlace.w, 0.);
  if (loose > 0.) {
    // One gust goes over the whole map with the wind; on its way it shakes each hem in its own time.
    float t = uWind.w;
    float gust = .7 + .3 * sin(t * 1.7 - dot(at.xy, uWind.xy) * .9);
    float shake = sin(t * 9. + iWas.w * 50. + dot(rest, vec3(31., 23., 41.))) * .28;
    float along = uWind.z * loose * iAt.w * .035 * (gust + shake);
    at.xy += uWind.xy * along;
    at.z += abs(along) * .22;
  }
}
`;

export const SHADOW_VERTEX = `${HEAD}${FIGURE}
out vec2 vOver;
void main() {
  vec3 at;
  vec3 normal;
  place(at, normal);
  // Below the water there is nothing to throw a shadow: it falls on the surface. In a field it falls on the corn.
  float corn = max(-iTurn.w, 0.);
  float z = max(at.z - corn, 0.);
  vOver = at.xy + z * vec2(${f(SHADOW_RIGHT)}, ${f(-SHADOW_UP)}) - vec2(0., corn * ${f(LIFT)});
  gl_Position = onScreen(vOver * uView.z - uView.xy, 0.);
}`;

export const SHADOW_FRAGMENT = `${HEAD}
in vec2 vOver;    // the place on the map
${EDGE}
out vec4 colour;
void main() {
  colour = vec4(onMap(vOver));
  if (colour.a == 0.) discard;
}`;

export const BODY_VERTEX = `${HEAD}${FIGURE}
uniform sampler2D uPalette;
uniform sampler2D uShade;    // the shadows of all that stands
uniform vec3 uShadeAt;       // its size for a pixel of the screen; 0 if there are none
uniform float uCoats;        // 1 where the first colour is a coat of hair or feathers
uniform float uLinen;        // 1 where what the wind fills is a sail
out vec3 vNormal;
out vec3 vRest;
out vec3 vColour;
out vec4 vMore;              // shade in the folds, height above the water, how much is under the sun; how much light goes through
flat out vec3 vSecond;
flat out vec4 vCoat;         // pied threshold, its number, size of the patches, whether it is in the water or in the corn
out vec3 vPart;              // whether it is the coat; how much it is a belly; whether it is mirrored
out vec2 vOver;              // the place on the map

vec3 toLight(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 colourOf(uint c) { return toLight(vec3(c & 255u, (c >> 8) & 255u, (c >> 16) & 255u) / 255.); }
float byteOf(uint c) { return float(c >> 24) / 255.; }

// How much of the sun is taken from a point of the ground, softly: a body is not cut in two by the edge of a shadow.
float shadeAt(vec2 ground) {
  if (uShadeAt.z == 0.) return 0.;
  vec2 at = ((ground - vec2(${f(SHADOW_RIGHT)}, ${f(-SHADOW_UP)}) * .05) * uView.z - uView.xy) * uShadeAt.xy;
  vec2 r = uShadeAt.xy * uView.z * .045;
  float sum = textureLod(uShade, at, 0.).a * 2.;
  sum += textureLod(uShade, at + r, 0.).a + textureLod(uShade, at - r, 0.).a;
  sum += textureLod(uShade, at + vec2(r.x, -r.y), 0.).a + textureLod(uShade, at + vec2(-r.x, r.y), 0.).a;
  return sum / 6.;
}

void main() {
  vec3 at;
  place(at, vNormal);
  vRest = aPlace.xyz * uReach;
  uint part = aBones.w;
  vColour = part < 4u ? colourOf(iColours[part]) : toLight(texelFetch(uPalette, ivec2(int(part), 0), 0).rgb);
  vSecond = colourOf(iColours.y);
  vPart = vec3(part == 0u ? uCoats : 0., smoothstep(.2, -.85, aNormal.z), mirrored() ? 1. : 0.);
  // The noise of the coat lies about a half with a spread of 0.17: the threshold leaves the share that is asked for.
  float pied = byteOf(iColours.x);
  float threshold = pied <= 0. ? 9. : .5 - .17 * (pow(pied, .135) - pow(1. - min(pied, .999), .135)) / .1975;
  vCoat = vec4(threshold, iWas.w, .28 / (byteOf(iColours.y) * 2.), iTurn.w);
  vMore = vec4(max(aNormal.w, 0.), at.z, 1. - shadeAt(at.xy) * byteOf(iColours.z), uLinen * smoothstep(.02, .2, aPlace.w));
  vOver = at.xy;
  gl_Position = onScreen(seen(at), at.y);
}`;

export const BODY_FRAGMENT = `${HEAD}
in vec3 vNormal;
in vec3 vRest;
in vec3 vColour;
in vec4 vMore;
flat in vec3 vSecond;
flat in vec4 vCoat;
in vec3 vPart;
in vec2 vOver;
uniform sampler2D uCloud;
uniform bool uOutside;
uniform float uCoats;
${EDGE}
out vec4 colour;

const vec3 SUN = ${vec(SUN)};
const vec3 SUNLIGHT = ${vec(SUNLIGHT)};
const vec3 SKY = ${vec(SKY)};
const vec3 GROUND = ${vec(GROUND)};
const vec3 EYE = normalize(vec3(0., LIFT_, 1.));
const vec3 WATER = vec3(.115, .082, .046);

// From light to colour as Blender does it for the photographs ("Khronos PBR Neutral"), then for the screen.
vec3 toSeen(vec3 c) {
  float least = min(c.r, min(c.g, c.b));
  c -= least < .08 ? least - 6.25 * least * least : .04;
  float peak = max(c.r, max(c.g, c.b));
  const float start = .76;
  if (peak > start) {
    const float d = 1. - start;
    float now = 1. - d * d / (peak + d - start);
    c *= now / peak;
    c = mix(c, vec3(now), 1. - 1. / (.15 * (peak - now) + 1.));
  }
  c = max(c, 0.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}

// The light that a thin round shaft gives back over its whole breadth: how much of the sun it catches, and how far it
// looks up to the sky. "along" is any direction in which its surface turns away. (The means over half a circle.)
vec2 shaft(vec3 n, vec3 along) {
  vec3 axis = normalize(cross(n, along) + 1e-5);
  vec3 sun = SUN - axis * dot(axis, SUN);
  vec3 front = normalize(EYE - axis * dot(axis, EYE) + 1e-5);
  float strong = max(length(sun), 1e-4);
  float c = clamp(dot(sun, front) / strong, -1., 1.);
  return vec2(strong * .25 * ((3.1416 - acos(c)) * c + sqrt(1. - c * c)), .5 + .39 * front.z);
}

// Patches with ragged edges, laid over the resting body: both flanks differ, and no two beasts are alike.
float patched(vec3 p) {
  if (vCoat.x > 5.) return 0.;
  p *= vCoat.z;
  float own = vCoat.y;
  vec2 a = vec2(p.x + p.y * .7, p.z + p.y * 1.3);
  vec2 b = vec2(p.x * .8 - p.z * .6, p.y * 1.7 + p.z * .5);
  float n = texture(uCloud, a * .9 + own * vec2(7.31, 3.97)).r;
  n = (n - .5) * .8 + (texture(uCloud, b * .9 - own * vec2(2.73, 9.41)).a - .5) * .6 + .5;
  float soft = max(fwidth(n), .012);
  return smoothstep(vCoat.x - soft, vCoat.x + soft, n);
}

void main() {
  float there = onMap(vOver);
  if (there == 0.) discard;
  vec3 n = normalize(vNormal);
  // A cloth, an ear or a sail seen from behind. The normal is asked too: a stray triangle must not turn dark.
  bool behind = (gl_FrontFacing == uOutside) == (vPart.z > .5);
  if (behind && dot(n, EYE) < 0.) n = -n;
  // A pole or an oar is two or three points thick. One of them would show its lit side and the next its dark one, by
  // turns, like a twisted cord. Where the surface turns so fast every point gets the light of the whole breadth.
  vec3 right = dFdx(vNormal);
  vec3 below = dFdy(vNormal);
  vec3 along = dot(right, right) > dot(below, below) ? right : below;
  float thin = smoothstep(.3, .7, length(along));
  vec2 whole = shaft(n, along);
  float facing = dot(n, SUN);
  float open = clamp(vMore.x, 0., 1.);
  float high = vMore.y;
  float sunny = vMore.z;

  vec3 base = vColour;
  if (vPart.x > .5) {
    base = mix(base, vSecond, patched(vRest));
    base = mix(base, base * 1.3 + .035, vPart.y * .6);
  }
  // Hair lies unevenly, cloth creases, skin is not paint. On a pale coat the same shades would look like the folds of a quilt.
  vec2 fine = vec2(vRest.x + vRest.y * .6, vRest.z + vRest.y * .8);
  float grain = texture(uCloud, fine * 2.1 + vCoat.y).a + texture(uCloud, fine * 6.3 - vCoat.y).r - 1.;
  float rough = mix(.42, .14, smoothstep(.12, .5, dot(base, vec3(.3, .6, .1))));
  base *= 1. + grain * mix(.16, rough, uCoats * vPart.x);
  float wet = vCoat.w > .5 ? smoothstep(.035, .0, high) : 0.;
  base *= 1. - .38 * wet;

  float up = mix(.5 + .5 * n.z, whole.y, thin);
  // In the shade of a wall the earth beside it still lies in the sun and lights the body from all sides.
  vec3 around = mix(GROUND * mix(.6, 1., sunny), SKY * mix(1.4, 1., sunny), up) * open;
  vec3 light = SUNLIGHT * mix(max(facing, 0.), whole.x, thin) * sunny * mix(.45, 1., open);
  // Through linen comes a good part of the sun that falls on its other side.
  light += SUNLIGHT * max(-facing, 0.) * sunny * vMore.w * .3;
  vec3 seen = (base + ${f(SHEEN)}) * (light + around);
  // A little of the sun is thrown back at the eye by hair, oiled skin and wet hide.
  float gloss = pow(max(dot(n, normalize(SUN + EYE)), 0.), 22.) * sunny * open * (1. - thin);
  seen += SUNLIGHT * gloss * (.018 + .12 * wet);

  float alpha = there;
  if (vCoat.w > .5 && high < 0.) {
    // The river is brown: a hand's breadth down nothing is seen any more.
    alpha *= .72 * exp(high / .028);
    if (alpha < .02) discard;
    seen = mix(WATER, seen, exp(high / .02));
  }
  if (vCoat.w < 0.) {
    // The stalks before it hide its legs, no two of one height, and between them it is dim.
    float stalk = texture(uCloud, vec2(vOver.x * 2.9, vOver.y * .35)).r - .5;
    float ear = texture(uCloud, vec2(vOver.x * 7.1, vOver.y * .61) + .37).a;
    float edge = -vCoat.w * (.9 + stalk * 1.6 + .8 * smoothstep(.62, .78, ear));
    alpha *= smoothstep(edge - .014, edge + .004, high);
    if (alpha < .02) discard;
    seen *= mix(.62, 1., smoothstep(edge, edge + .05, high));
  }
  colour = vec4(toSeen(seen) * alpha, alpha);
}`.replace('LIFT_', f(LIFT));
