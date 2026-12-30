// SPDX-License-Identifier: GPL-3.0-or-later
//
// The shader that shows the kept picture of the land and lays the water over it: the river, the flood on
// the fields, water in the canals. It runs for every picture on the screen, so it reads little. The depth
// of the water is worked out for every point from the level of the river, the smooth floor of the land and
// the fine relief kept with the land's picture; so the shore creeps, and furrows fill before their ridges.
import { K } from '../../core/constants';
import { RIPPLES, SPAN } from './grounds';
import { COMMON } from './shared-glsl';
import { SWAMP_REACH } from './swamp';

/** So many tiles beyond the edges of the map nothing is seen any more of land, river and ships. */
export const OUTSKIRTS = 1.25;

export const WATER_VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vScreen;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uScreen;
void main() {
  vScreen = aPosition * uScreen;
  mat3 m = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((m * vec3(aPosition, 1.)).xy, 0., 1.);
}
`;

export const WATER_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
in vec2 vScreen;
out vec4 finalColor;
uniform sampler2D uLand;
uniform sampler2D uCloud;
uniform sampler2D uRelief;
uniform sampler2D uKinds;
uniform sampler2D uFloor;
uniform sampler2DArray uGround;
uniform vec2 uMap;
uniform vec2 uCorner;   // of the screen, in device pixels of the whole map
uniform float uTile;    // device pixels a tile
uniform vec2 uRing;     // size of the land's picture, in device pixels
uniform float uLevel;   // of the river, in cubits
uniform float uSilt;    // 0 clear, 1 brown with silt
uniform float uAlgae;   // 0 none, 1 the green water before the flood
uniform float uTime;    // seconds; stands still with reduced motion
uniform float uLod;
uniform vec3 uBeyond;   // the colour beyond the edges of the map, as seen
${COMMON}

// The slopes of the waves, about -1 to 1, east and south.
vec2 waves(vec2 p) { return textureLod(uGround, vec3(p * ${(1 / SPAN).toFixed(4)}, ${RIPPLES}.), uLod).rg * 2. - 1.; }
// The same, with the whole pattern turned by an angle given as (cosine, sine).
vec2 waves(vec2 p, vec2 turn, float scale) {
  vec2 w = waves(vec2(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y) * scale);
  return vec2(w.x * turn.x - w.y * turn.y, w.x * turn.y + w.y * turn.x);
}
// Two patterns that cross each other, the one gone so many tiles down the river, the other not quite as far.
vec2 crossed(vec2 p, float gone) {
  return waves(p + vec2(.06, 1.) * gone, vec2(.951, .309), 1.71) * .72
    + waves(p + vec2(-.04, .65) * gone, vec2(.927, -.375), .93) * .62;
}

void main() {
  vec2 world = uCorner + vScreen;
  vec2 p = world / uTile;
  vec4 land = texture(uLand, world / uRing);
  float hgt = readHeight(land.a);
  vec4 mid = texture(uCloud, p * .0730 + .31);
  vec4 small = texture(uCloud, p * .3230 + .67);
  vec2 inMap = clamp(p, vec2(0.), uMap);
  vec4 form = texture(uRelief, inMap / uMap);
  float shore = shoreAt(form, mid, small);

  // The floor of the land slopes evenly from the middle of one tile to that of the next.
  vec4 floor_ = texture(uFloor, clamp(p + (mid.ar - .5) * .7, vec2(0.), uMap) / uMap);
  float sill = floor_.g > .01 ? floor_.r / floor_.g : 60.;
  // An arm of the river has a bed of its own, as wide as it is painted and with the same bends. So it fills first.
  if (floor_.a > .003) {
    vec2 loose = clamp(p + (mid.ra - .5) * .9 + (small.ra - .5) * .35, vec2(0.), uMap) / uMap;
    float inside = (textureLod(uKinds, loose, 0.).r - .5) * ${(2 * SWAMP_REACH).toFixed(2)};
    sill = mix(sill, floor_.b / floor_.a, smoothstep(-.35, .30, inside));
  }

  // From the lip of the bank down to the river's low water, and on to its bed.
  float bed = mix(sill, 2.5, smoothstep(-.12, .32, shore));
  bed = shore > .32 ? 2.5 - (shore - .32) * 1.5 : bed;
  float uneven = (mid.r - .5) * .9 + (small.r - .5) * .45;
  float level = uLevel - bed - uneven * (1. - smoothstep(-.2, .1, shore));
  // Clods, tufts and rims go under almost at once: the water softens and flattens them. Dikes stand.
  float up = max(hgt, 0.) / CUBIT;
  float tall = smoothstep(.9, 2.2, up);
  float depth = level - up * mix(.4, 1.85, tall) - min(hgt, 0.) / CUBIT;
  // A canal fills from its own bed upwards. In the picture it is not as deep as in truth, so its water climbs less
  // there, and comes to the lip when the flood does.
  float ditch = -9.;
  if (floor_.a > .02) {
    float full = min((uLevel - floor_.b / floor_.a) / ${K.canalBed.toFixed(1)}, 1.);
    ditch = (mix(-.31, -.035, full) - hgt) / CUBIT - 3. * (1. - smoothstep(.05, .2, floor_.a));
    depth = max(depth, ditch);
  }

  vec3 col = toLight(land.rgb);
  vec3 bare = col;
  // At a steep bank the water ends within a pixel, and both are seen in it.
  float falls = max(fwidth(depth), .0001);
  float covers = clamp(depth / falls + .5, 0., 1.);
  // The fields fall by half a cubit in a tile, the bank of the river by many.
  float flat_ = 1. - smoothstep(-2.6, -.6, shore);
  if (covers < 1.) {
    // Above the water the ground has drunk its fill: darkest at the edge, and paler as it climbs. On flat land that is a
    // strip a few steps wide, and beyond it the ground is as dry as it was.
    float over = max(level - up * 1.85 * tall, ditch);
    float drunk = mix(smoothstep(-1.5, -.1, over), smoothstep(-.46, -.04, over), flat_);
    bare *= mix(vec3(1.), mix(vec3(.56, .54, .53), vec3(.46, .435, .42), flat_), drunk);
    // The last film on the mud throws the sky back.
    float film = smoothstep(-.42, -.02, over) * smoothstep(.40, .62, small.a + (mid.a - .5) * .4) * (1. - tall);
    bare = mix(bare, mix(vec3(.25, .29, .32), vec3(.255, .235, .205), flat_), film * .22);
  }
  if (covers > 0.) {
    // How deep it is over the part of the pixel that lies under it.
    depth = max(depth, .5 * depth + .25 * falls);
    float river = smoothstep(.1, 1.4, shore);
    // Far from the river, in the back of the basin, the flood stands still: its silt sinks, the wind has little
    // hold on it, and it lies there pale and smooth.
    float still = smoothstep(2.5, 17., -shore + (mid.a - .5) * 3.);
    float silt = uSilt * (1. - .45 * still);
    // Wind leaves smooth water between ruffled patches, longer than wide, torn and frayed at their edges.
    vec2 torn = p + vec2(mid.r - .5, mid.a - .5) * vec2(3.4, 6.) + vec2(small.a - .5, small.r - .5) * vec2(.8, 1.5);
    vec4 lanes = texture(uCloud, torn * vec2(.045, .028) + vec2(.0, uTime * .0016));
    float ruffled = smoothstep(.27, .74, lanes.r);
    float wind = mix(.45, 1., river) * mix(.38, 1.25, ruffled) * (1. - .55 * still);
    // Waves that the stream bears along, and beside the banks and over the fields others that hardly move from the spot.
    // One pattern that went faster here and slower there would be pulled out of shape, a little more every second, and
    // after some minutes of play nothing would be left of it but streaks.
    vec2 wave = vec2(0.);
    if (river < 1.) wave += crossed(p + 2.3, uTime * .05) * sqrt(1. - river);
    if (river > 0.) wave += crossed(p, uTime * .34) * sqrt(river);
    wave *= wind * smoothstep(.0, 1.2, depth);

    // What the water itself looks like by daylight.
    vec3 clear = mix(vec3(.040, .064, .060), vec3(.070, .098, .046), uAlgae);
    vec3 brown = vec3(.250, .148, .066) * mix(1., .80, smoothstep(2., 9., depth));
    vec3 pale = mix(vec3(.105, .112, .088), vec3(.272, .200, .114), uSilt);
    vec3 body = mix(mix(clear, brown, uSilt), pale, still * max(uSilt, .35));
    body *= 1. + (lanes.a - .5) * mix(.5, .10, still) + (mid.a - .5) * mix(.25, .07, still);
    // Silty water throws light back like a wall: its waves have a sunny and a shaded side.
    body *= 1. - dot(wave, SUN.xy) * mix(.22, .34, silt);
    // Through the brown water of the flood a hand is lost before the wrist is wet.
    float thick = mix(.62, mix(4.6, 15., smoothstep(1., 4., -shore)), silt) + uAlgae * .9;
    vec3 through = exp(-depth * thick * mix(vec3(1.5, 1., 1.05), vec3(.85, 1.05, 1.35), silt));
    col = mix(body, col * vec3(.62, .60, .58), through);

    // The sky in it: more where a wave leans away from the eye.
    float lean = clamp(.5 - wave.y * .55, 0., 1.);
    vec3 sky = mix(vec3(.24, .31, .375), vec3(.55, .585, .585), lean);
    float shine = mix(.03, .30, lean * lean * lean) * smoothstep(.0, .35, depth);
    // Smooth water is a mirror, ruffled water is not.
    shine += mix(.06 * (1. - ruffled), .075 - .02 * ruffled, still) * smoothstep(.1, .8, depth);
    col = mix(col, sky, shine);
    // Now and then a wave throws the sun back.
    float glint = smoothstep(1.05, 1.55, dot(wave, vec2(.45, -.80)) + (small.a - .5) * .8);
    col += vec3(1., .93, .78) * glint * .32 * river;

    // Thin froth and chaff along the flood's edge, where the ground is flat: at a steep bank it would be a dotted line,
    // and in the hollows that the flood has left behind it would lie over everything.
    float froth = smoothstep(.02, .07, depth) * (1. - smoothstep(.10, .26, depth)) * smoothstep(.46, .62, small.r);
    froth *= (1. - smoothstep(.03, .09, falls)) * smoothstep(-.1, .02, level);
    col = mix(col, vec3(.52, .45, .34), froth * .34);
    // On still flat water the very edge is drawn as a thin bright line.
    float brink = smoothstep(.004, .022, depth) * (1. - smoothstep(.030, .075, depth)) * flat_ * (1. - tall);
    brink *= 1. - smoothstep(2., 4.5, depth / falls);
    col = mix(col, vec3(.40, .365, .305), brink * smoothstep(-.1, .02, level) * .5);
  }
  col = mix(bare, col, covers);

  // Beyond the edges the land goes on for a little and sinks into darkness.
  float beyond = length(max(abs(p - uMap * .5) - uMap * .5, 0.));
  float fade = smoothstep(.0, ${OUTSKIRTS.toFixed(2)}, beyond + (mid.r - .5) * .7 * step(.0001, beyond));
  // Air and dust between the eye and the ground take a little of all colours away.
  vec3 seen = toSeen(col);
  seen = mix(vec3(dot(seen, vec3(.30, .55, .15))), seen, .91);
  finalColor = vec4(mix(seen, uBeyond, fade), 1.);
}
`;
