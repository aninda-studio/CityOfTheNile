// SPDX-License-Identifier: GPL-3.0-or-later
//
// The shader that shows the kept picture of the land and lays the water over it: the river, the flood on
// the fields, water in the canals. It runs for every picture on the screen, so it reads little. The depth
// of the water is worked out for every point from the level of the river, the smooth floor of the land and
// the fine relief kept with the land's picture; so the shore creeps, and furrows fill before their ridges.
import { RIPPLES, SPAN } from './grounds';
import { COMMON } from './shared-glsl';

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

void main() {
  vec2 world = uCorner + vScreen;
  vec2 p = world / uTile;
  vec4 land = texture(uLand, world / uRing);
  float hgt = readHeight(land.a);
  vec4 mid = texture(uCloud, p * .0730 + .31);
  vec4 small = texture(uCloud, p * .3230 + .67);
  vec2 inMap = clamp(p, vec2(0.), uMap);
  vec4 form = texture(uRelief, inMap / uMap);
  float shore = shoreAt(form.a, mid, small);

  // The floor of the land: level round the middle of each tile, sloping between them.
  vec2 g = clamp(p + (mid.ar - .5) * .7, vec2(0.), uMap) - .5;
  vec2 i = floor(g);
  g -= i;
  g = g * g * (3. - 2. * g);
  vec4 floor_ = texture(uFloor, (i + g + .5) / uMap);
  float sill = floor_.g > .01 ? floor_.r / floor_.g : 60.;

  // From the lip of the bank down to the river's low water, and on to its bed.
  float bed = mix(sill, 2.5, smoothstep(-.12, .32, shore));
  bed = shore > .32 ? 2.5 - (shore - .32) * 1.5 : bed;
  float up = max(hgt, 0.) / CUBIT;
  up *= 1. + .85 * smoothstep(1.4, 2.2, up);
  float uneven = (mid.r - .5) * .9 + (small.r - .5) * .45;
  float depth = uLevel - bed - up - min(hgt, 0.) / CUBIT - uneven * (1. - smoothstep(-.2, .1, shore));
  // A canal is filled from its own bed upwards.
  if (floor_.a > .02 && hgt < -.03) depth = max(depth, uLevel - floor_.b / floor_.a - (hgt + .30) / CUBIT);

  vec3 col = toLight(land.rgb);
  // The ground just above the water is dark and wet.
  float damp = smoothstep(-.75, -.05, depth) * (1. - step(.0, depth));
  col *= mix(vec3(1.), vec3(.60, .58, .57), damp);

  if (depth > 0.) {
    float river = smoothstep(.1, 1.4, shore);
    // Wind leaves smooth water between ruffled patches, longer than wide, torn and frayed at their edges.
    vec2 torn = p + vec2(mid.r - .5, mid.a - .5) * vec2(3.4, 6.) + vec2(small.a - .5, small.r - .5) * vec2(.8, 1.5);
    vec4 lanes = texture(uCloud, torn * vec2(.045, .028) + vec2(.0, uTime * .0016));
    float ruffled = smoothstep(.27, .74, lanes.r);
    float wind = mix(.45, 1., river) * mix(.38, 1.25, ruffled);
    vec2 drift = vec2(.06, 1.) * uTime;
    vec2 wave = waves(p + drift * mix(.05, .34, river), vec2(.951, .309), 1.71) * .72
      + waves(p + drift * vec2(-1., 1.) * mix(.035, .22, river), vec2(.927, -.375), .93) * .62;
    wave *= wind * smoothstep(.0, 1.2, depth);

    // What the water itself looks like by daylight.
    vec3 clear = mix(vec3(.040, .064, .060), vec3(.070, .098, .046), uAlgae);
    vec3 brown = vec3(.250, .148, .066) * mix(1., .80, smoothstep(2., 9., depth));
    vec3 body = mix(clear, brown, uSilt);
    body *= 1. + (lanes.a - .5) * .5 + (mid.a - .5) * .25;
    // Silty water throws light back like a wall: its waves have a sunny and a shaded side.
    body *= 1. - dot(wave, SUN.xy) * mix(.22, .34, uSilt);
    float thick = mix(.62, 2.6, max(uSilt, uAlgae * .5));
    vec3 through = exp(-depth * thick * mix(vec3(1.5, 1., 1.05), vec3(.85, 1.05, 1.35), uSilt));
    col = mix(body, col * vec3(.62, .60, .58), through);

    // The sky in it: more where a wave leans away from the eye.
    float lean = clamp(.5 - wave.y * .55, 0., 1.);
    vec3 sky = mix(vec3(.24, .31, .375), vec3(.55, .585, .585), lean);
    float shine = mix(.03, .30, lean * lean * lean) * smoothstep(.0, .35, depth);
    // Smooth water is a mirror, ruffled water is not.
    shine += .06 * (1. - ruffled) * smoothstep(.1, .8, depth);
    col = mix(col, sky, shine);
    // Now and then a wave throws the sun back.
    float glint = smoothstep(1.05, 1.55, dot(wave, vec2(.45, -.80)) + (small.a - .5) * .8);
    col += vec3(1., .93, .78) * glint * .32 * river;

    // Thin froth and chaff along the edge, where the ground is flat; at a steep bank it would be a dotted line.
    float froth = smoothstep(.02, .07, depth) * (1. - smoothstep(.10, .26, depth)) * smoothstep(.46, .62, small.r);
    froth *= 1. - smoothstep(.03, .09, fwidth(depth));
    col = mix(col, vec3(.52, .45, .34), froth * .34);
  }

  // Beyond the edges the land goes on for a little and sinks into darkness.
  float beyond = length(max(abs(p - uMap * .5) - uMap * .5, 0.));
  float fade = smoothstep(.0, 1.25, beyond + (mid.r - .5) * .7 * step(.0001, beyond));
  // Air and dust between the eye and the ground take a little of all colours away.
  vec3 seen = toSeen(col);
  seen = mix(vec3(dot(seen, vec3(.30, .55, .15))), seen, .91);
  finalColor = vec4(mix(seen, uBeyond, fade), 1.);
}
`;
