// SPDX-License-Identifier: GPL-3.0-or-later
//
// The shader that paints the dry land: every kind of ground, fields, roads, dikes, canals, cliffs and the
// river's bed, with light and shadow, but without water. Its result is kept (ring.ts), and the water's
// shader lays rivers and flood over it. The fourth channel of the result says how high the visible
// surface stands above or below the land around it, so that water fills furrows and ditches first and
// leaves clods, tufts and dikes dry.
import { Field, FLAX } from './cells';
import { CLOUD_SLOPE } from './cloud';
import { DAM } from './crossing';
import { groundConstants, SPAN } from './grounds';
import { STAIR, STAIRS } from './landings';
import { LINE_REACH } from './lines';
import { BLOCK_VERTEX, COMMON, CROP_TALL } from './shared-glsl';
import { BEDS, FILLED, LANES, SWAMP_REACH } from './swamp';

export const LAND_VERTEX = BLOCK_VERTEX;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
in vec2 vWorld;
out vec4 finalColor;
uniform sampler2DArray uGround;
uniform sampler2D uCloud;
uniform sampler2D uKinds;
uniform sampler2D uStone;
uniform sampler2D uRelief;
uniform sampler2D uSoil;
uniform sampler2D uTiles;
uniform sampler2D uLines;
uniform vec2 uMap;
uniform float uLod;
uniform float uBaked;  // how far the summer has opened the cracks, 0 to 1
uniform float uHoed;   // 1 before the plough: patches with wild ground between them, and no strips
uniform vec3 uRockTint;  // the stone of the place
uniform float uDrift;  // how much sand the west wind brings over the fields, 0 to 1
uniform vec4 uStairs[${STAIRS}];  // flights of steps down the bank: where one begins, and the way from there to its foot
${COMMON}
${groundConstants()}
`;

/** Reading the pictures of the ground and laying one kind over another. */
const LAYERS = `
vec3 col = vec3(0.);   // the ground so far, as light
float rel = .25;       // its relief as the pictures store it, 0 to 1
float hgt = 0.;        // its relief in tiles

vec4 look(vec2 kind, vec2 p) { return textureLod(uGround, vec3(p * ${(1 / SPAN).toFixed(4)}, kind.x), uLod); }

// The same ground from two places of its picture, changing over with the noise k, so that no repeat shows.
vec4 wide(vec2 kind, vec2 p, float k) {
  float t = smoothstep(.44, .56, k);
  if (t <= 0.) return look(kind, p);
  vec4 b = look(kind, p + vec2(1.37, 2.61));
  return t >= 1. ? b : mix(look(kind, p), b, t);
}

// Cracked earth. When the water has just gone the cracks are hairs, and before it comes again a hand fits in.
vec4 cracked(vec2 p, float k) {
  vec4 t = wide(DRY, p, k);
  t.rgb = mix(t.rgb, vec3(.545, .467, .376), (1. - uBaked) * .8 * (1. - smoothstep(.06, .20, t.a)));
  return t;
}

// Lays a kind of ground over what is there. At the border the higher of the two shows: tufts and stones
// of one stand in the hollows of the other. \`soft\` is half the width of the change, of a share of 1.
void lay(vec4 t, vec2 kind, float share, vec3 tint, float soft) {
  float play = (t.a - rel) * .9 * (1. - abs(2. * share - 1.));
  float a = smoothstep(.5 - soft, .5 + soft, share + play);
  col = mix(col, toLight(t.rgb) * tint, a);
  rel = mix(rel, t.a, a);
  hgt = mix(hgt, (t.a * 1.3333 - .3333) * kind.y, a);
}
void over(vec4 t, vec2 kind, float share, vec3 tint) { lay(t, kind, share, tint, .12); }

// The mud of an arm that has run dry: darkest where the last of the water stood.
vec3 bedTone(float full) { return mix(vec3(.84, .80, .77), vec3(.52, .49, .47), smoothstep(.0, .45, full)); }
`;

/** Dikes and canals: their cross-section, and what of them is seen from the camera's height. */
const EARTHWORKS = `
const float DIKE_TALL = .30;
const float CANAL_DEEP = .30;
// The gauge's steps: half of the breadth between the walls, the walls, and how far one step lies before the next.
const float WELL = ${STAIR.toFixed(3)};
const float WALL = .085;
const float TREAD = .066;
float heaped = 1.;  // how much of what was dug out of the ditch lies here
float dug = 0.;     // how much of the earth for the dike was taken here

vec4 linesAt(vec2 g) { return texture(uLines, g / uMap) * ${LINE_REACH.toFixed(3)}; }

// 1 where a road crosses a ditch on earth and stalks, 0 beside it.
float damAt(vec4 d) { return 1. - smoothstep(${DAM.crown.toFixed(2)}, ${DAM.foot.toFixed(2)}, d.x); }

// How high the ground stands by its distance from a dike and a canal; n makes the edges uneven.
float worksHeight(vec4 d, float n) {
  float up = clamp((.375 + n * .05 - d.z) / .25, 0., 1.);
  up = DIKE_TALL * mix(up, up * up * (3. - 2. * up), .6);
  float pit = dug * smoothstep(.40, .56, d.z) * (1. - smoothstep(.58, .78, d.z));
  float open_ = 1. - damAt(d);
  float cut = clamp((.285 + n * .06 - d.w) / .20, 0., 1.) * open_;
  float spoil = heaped * open_ * smoothstep(.26, .36, d.w) * (1. - smoothstep(.38, .56 + n * .07, d.w));
  return up - .04 * pit + .10 * spoil - CANAL_DEEP * cut * cut * (3. - 2. * cut);
}
float worksAt(vec2 g, float n) { return worksHeight(linesAt(g), n); }

struct Works { vec2 at; float z; float light; float shade; };

// The camera looks down from the south: walk along its line of sight, from the south and from above, until
// it meets the ground. Then the light there, and whether something stands between it and the sun. \`p\` is
// where the point would lie if the works were as straight as they are planned; \`at\` is meant so, too.
Works seeWorks(vec2 p, vec4 d, float n) {
  Works w;
  float hi = LIFT * (d.z < .7 ? DIKE_TALL : .11);
  float lo = -LIFT * (d.w < .62 ? CANAL_DEEP : .04 * dug) - .001;
  float t = hi;
  float before = hi + .03;
  float gap = -.03;
  for (int i = 0; i < 5; i++) {
    t = mix(hi, lo, float(i) * .25);
    float more = worksAt(p + vec2(0., t), n) * LIFT - t;
    if (more >= 0.) { t = mix(before, t, gap / (gap - more)); break; }
    before = t;
    gap = more;
  }
  w.at = p + vec2(0., t);
  w.z = t / LIFT;
  float toSun = worksAt(w.at + SUNWARD * .045, n);
  float fromSun = worksAt(w.at - SUNWARD * .045, n);
  float rise = (toSun - fromSun) / .09;
  w.light = (SUN.z - rise * .695) / sqrt(1. + rise * rise) / SUN.z;
  float above = -1.;
  for (int k = 1; k < 5; k++) {
    float away = float(k) * .085;
    above = max(above, worksAt(w.at + SUNWARD * away, n) - w.z - away * SUN_RISE);
  }
  w.shade = smoothstep(-.02, .03, above);
  return w;
}
`;

/** Fields: which plot a point belongs to, its banks, and the crop that stands on it. */
const FIELDS = `
// \`grown\`: how far a growing crop has come, or how much of the stubble is gone. \`tone\`: no plot is quite like the next.
struct Plot { int state; bool flax; float grown; float tone; float bank; };

ivec4 tileAt(vec2 g) {
  ivec2 c = ivec2(floor(g));
  if (any(lessThan(c, ivec2(0))) || any(greaterThanEqual(c, ivec2(uMap)))) return ivec4(0);
  return ivec4(texelFetch(uTiles, c, 0) * 255. + .5);
}

// Distance from the nearest edge of the plot, in tiles. No plough and no hoe goes into a corner: plots have round ones.
float bankAt(int sides, vec2 g) {
  vec2 s = fract(g);
  vec2 d = min(
    vec2((sides & 8) != 0 ? s.x : 2., (sides & 1) != 0 ? s.y : 2.),
    vec2((sides & 2) != 0 ? 1. - s.x : 2., (sides & 4) != 0 ? 1. - s.y : 2.));
  float round_ = mix(.36, .5, uHoed);
  vec2 c = max(round_ - d, 0.);
  return min(c.x, c.y) > 0. ? round_ - length(c) : min(min(d.x, d.y), 1.);
}

// The tile beside t that lies at g + stray, or t itself where a bank would have to be crossed.
ivec4 beside(vec2 g, vec2 stray, ivec4 t) {
  vec2 s = fract(g) + stray;
  int over_ = (s.x < 0. ? 8 : s.x >= 1. ? 2 : 0) | (s.y < 0. ? 1 : s.y >= 1. ? 4 : 0);
  if (over_ == 0 || (over_ & (t.g >> 4)) != 0) return t;
  ivec4 u = tileAt(g + stray);
  int back = ((over_ & 3) << 2) | (over_ >> 2);
  return (u.g & 15) == 0 || ((u.g >> 4) & back) != 0 ? t : u;
}

// What a state of a field has standing: 0 nothing but earth and straw, 1 grain, 2 flax.
int stands(int state) {
  int s = state > ${FLAX} ? state - ${FLAX} : state;
  return s < ${Field.Sown} || s == ${Field.Stubble} ? 0 : state > ${FLAX} ? 2 : 1;
}

// The tile whose crop stands at g. Nothing within a plot ends along the edges of tiles. What only grows better or worse,
// or dries sooner, changes over in broad tongues; but where men have reaped or sown there is one front, nearly straight.
ivec4 cropAt(vec2 g, vec2 stray, ivec4 t) {
  ivec4 u = beside(g, stray, t);
  return stands(u.g & 15) == stands(t.g & 15) ? u : beside(g, stray * .2, t);
}

Plot plotAt(vec2 g, vec2 stray) {
  ivec4 t = tileAt(g);
  Plot f;
  f.state = t.g & 15;
  f.flax = false;
  f.grown = f.tone = 0.;
  f.bank = 1.;
  if (f.state == 0) return f;
  f.bank = bankAt(t.g >> 4, g);
  f.tone = texelFetch(uSoil, ivec2(floor(g)), 0).b;
  t = cropAt(g, stray, t);
  f.state = t.g & 15;
  f.flax = f.state > ${FLAX};
  if (f.flax) f.state -= ${FLAX};
  f.grown = float(t.b) / 255.;
  return f;
}

// How tall what stands on a plot is, in tiles. corn.ts asks the same without the chip: change both together.
float cropTall(Plot f) {
  float full = f.flax ? ${CROP_TALL.flax.toFixed(2)} : ${CROP_TALL.grain.toFixed(2)};
  if (f.state == ${Field.Ripe}) return full;
  if (f.state == ${Field.Growing}) return full * smoothstep(.10, .72, f.grown);
  return f.state == ${Field.Stubble} && !f.flax ? ${CROP_TALL.stubble.toFixed(2)} * (1. - smoothstep(.15, .7, f.grown)) : 0.;
}

// How tall the crop is at g: the banks between the plots are bare.
float standing(vec2 g, vec2 stray, float half_) {
  Plot f = plotAt(g, stray);
  return f.bank < half_ ? 0. : cropTall(f);
}

// Bare fields crack in the sun: pale plates of mud.
const vec3 BAKED = vec3(1.12, 1.08, 1.02);

// \`n\` and \`m\` are unevenness of the size of a stride and of a house.
void layCrop(Plot f, vec2 g, float share, float n, float m, float moist) {
  vec2 a = MUD;
  vec2 b = MUD;
  float t = 0.;
  vec3 tint = vec3(1.);
  vec3 later = vec3(1.);
  float soft = .12;
  if (f.state < ${Field.Sown}) {
    // Bare ground dries from its high places on, whatever tile they lie in.
    a = DRY;
    b = MUD;
    t = smoothstep(.30, .62, moist);
    tint = BAKED;
    later = mix(vec3(1.02, .98, .94), vec3(.72, .70, .70), smoothstep(.45, .8, moist));
    soft = .38;
  }
  else if (f.state == ${Field.Sown}) { a = b = SOWN; }
  else if (f.state == ${Field.Stubble}) {
    // Grain leaves tall straw, which herds graze off and feet tread down in patches. Flax is pulled up with its roots
    // and leaves bare earth, which only has to dry.
    float s = f.grown * 1.25 + (n - .5) * .35 + (m - .5) * .75;
    a = f.flax ? TRODDEN : STUBBLE;
    b = DRY;
    t = f.flax ? smoothstep(.0, .55, s) : smoothstep(.34, .78, s) * .93;
    if (f.flax) tint = vec3(.40, .37, .35);
    later = BAKED;
    soft = .3;
  }
  else if (f.state == ${Field.Ripe}) { a = b = f.flax ? FLAX3 : GRAIN4; }
  else {
    // The seed lies evenly, so the green comes up everywhere at once: a haze of single blades that thickens. It is late
    // only on the highest ground and on the wettest. How good the soil is shows more and more as the crop grows.
    float late = (smoothstep(.64, .76, m) + smoothstep(.88, .98, moist)) * (1. - smoothstep(.10, .30, f.grown));
    float s = clamp(f.grown + (n - .5) * .22 * smoothstep(.10, .42, f.grown) - late * .05, 0., 1.);
    if (s < .16) soft = .36;
    if (f.flax) {
      // Blue for three weeks, long before it is ripe; then the seed heads swell over stems that are still green.
      if (s < .34) { a = SOWN; b = FLAX1; t = smoothstep(.0, .16, s); }
      else if (s < .68) { a = FLAX1; b = FLAX2; t = smoothstep(.36, .52, s); }
      else { a = FLAX2; b = FLAX3; t = smoothstep(.70, .82, s); later = mix(vec3(.78, 1.04, .84), vec3(1.), smoothstep(.84, 1., s)); }
    } else {
      if (s < .12) { a = SOWN; b = GRAIN1; t = smoothstep(-.04, .1, s); }
      else if (s < .5) { a = GRAIN1; b = GRAIN2; t = smoothstep(.2, .42, s); }
      else { a = GRAIN2; b = GRAIN3; t = smoothstep(.54, .74, s); }
      // The green turns towards straw before the harvest.
      tint = later = mix(vec3(1.), vec3(1.5, 1.18, .82), smoothstep(.86, 1., s) * .55);
    }
  }
  vec3 own = mix(vec3(.88, .895, .92), vec3(1.12, 1.085, 1.03), f.tone);
  // Every plot shows another piece of the picture of its ground, and none shows the same piece twice.
  vec2 q = g + floor(f.tone * 255.) * vec2(.37, .61);
  if (t < .98) over(a == DRY ? cracked(q, m) : wide(a, q, m), a, share, own * tint * (a == SOWN ? vec3(mix(1.08, .78, moist)) : vec3(1.)));
  if (t > .02) lay(b == DRY ? cracked(q, m) : wide(b, q, m), b, share * t, own * later, soft);
  // Some stalks were dropped where flax was pulled.
  if (f.flax && f.state == ${Field.Stubble}) over(look(STUBBLE, q * .83 + .3), STUBBLE, share * (.30 - .16 * t), vec3(.94, .90, .74));
  if (hgt > .03) hgt = .03 + (hgt - .03) * .4;
}
`;

/** Cords, stakes and first works of what is planned but not built yet. */
const PLANS = `
// Distance to the outline of a planned strip within its tile, by the sides it goes on across. Below 0 inside.
float stripAt(int joins, vec2 s) {
  vec2 c = abs(s - .5);
  float d = max(c.x, c.y) - .27;
  if ((joins & 1) != 0) d = min(d, max(c.x - .27, s.y - .5));
  if ((joins & 2) != 0) d = min(d, max(c.y - .27, .5 - s.x));
  if ((joins & 4) != 0) d = min(d, max(c.x - .27, .5 - s.y));
  if ((joins & 8) != 0) d = min(d, max(c.y - .27, s.x - .5));
  return d;
}

void layPlan(int plan, vec2 p, vec4 small, float moist) {
  int kind = plan & 3;
  int joins = (plan >> 2) & 15;
  float begun = float(plan >> 6) / 3.;
  vec2 s = fract(p);
  float d = stripAt(joins, s);
  // What has been done so far: the first cuts of a ditch, or the first basket-loads of a bank.
  vec2 c = (s - .5) + (small.ra - .5) * .3;
  float patch_ = 1. - smoothstep(.10 + begun * .16, .20 + begun * .2, length(c * vec2(1., 1.25)));
  if (patch_ > .02) {
    if (kind == 2) over(look(SOWN, p), SOWN, patch_ * .9, vec3(.62, .60, .58));
    else over(look(DRY, p * 1.3), DRY, patch_ * .85, vec3(.92, .84, .76));
  }
  // The strip is cleared of weeds, and a cord of palm fibre runs round it from stake to stake.
  col *= mix(vec3(1.), vec3(1.10, 1.07, 1.02), smoothstep(.02, -.03, d));
  float line = 1. - smoothstep(.012, .028, abs(d + (small.g - .5) * .03));
  col = mix(col, vec3(.72, .60, .40), line * .85);
  vec2 k = abs(s - .5) - .27;
  float stake = 1. - smoothstep(.026, .044, length(k));
  float thrown = 1. - smoothstep(.02, .045, length(vec2(k.x - clamp(k.x, 0., .09), k.y + clamp(k.x, 0., .09) * .65)));
  col *= 1. - .4 * thrown;
  col = mix(col, vec3(.30, .20, .12), stake);
}
`;

/** Sand that the west wind drives over the fields. */
const TONGUES = `
// How deep the blown sand lies at g, in tiles: long low tongues that creep east, steep only in front. \`supply\` is how
// near the desert is.
float tongueAt(vec2 g, float supply) {
  vec2 q = g * vec2(.036, .074) + .13;
  float back = textureLod(uCloud, q, 1.5).r;
  // What lies high is carried on farther: so the front of a tongue is steeper than its back.
  float lump = textureLod(uCloud, q - vec2(.026, -.004) * smoothstep(.36, .70, back), 1.5).r;
  return .13 * smoothstep(.0, .55, (supply - .30) * 1.5 + (lump - .5) * 1.8);
}
`;

/** Loose stones along a track. */
const STONES = `
const float STONES_A_TILE = 8.;
void layStones(vec2 p, vec2 off, float lane) {
  float soft = max(fwidth(p.x), .002);
  vec2 first = floor(p * STONES_A_TILE - .5);
  for (int i = 0; i < 4; i++) {
    vec2 c = first + vec2(float(i & 1), float(i >> 1));
    vec3 own = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453);
    vec2 at = (c + .22 + .56 * own.xy) / STONES_A_TILE;
    // Where they lie by the line of the way as it is planned: it does not cut a stone in two.
    float way = linesAt(at + off).x;
    float here = smoothstep(lane + .00, lane + .05, way) * (1. - smoothstep(lane + .13, lane + .19, way));
    // Here they lie close together, there is a gap.
    float close_ = smoothstep(.34, .62, textureLod(uCloud, at * .17 + .77, 0.).r);
    float size = (.012 + .024 * own.z * own.z) * here * step(own.x * .6 + own.y * .4, .22 + .62 * close_);
    if (size < .006) continue;
    vec2 q = (p - at) * vec2(1., 1.18);
    q += (own.yx - .5) * q.yx * .7;
    float body = 1. - smoothstep(size - soft * .8, size + soft * .8, length(q));
    float thrown = 1. - smoothstep(size * .7, size * 1.15 + soft, length(q + SUNWARD * size * 1.05));
    col *= mix(vec3(1.), SKYLIGHT * 1.7, thrown * (1. - body) * .8);
    float lit = clamp(.5 + dot(q, SUNWARD) / size * .55, 0., 1.);
    vec3 tone = mix(vec3(.37, .275, .180), vec3(.66, .53, .37), own.y) * uRockTint;
    col = mix(col, tone * mix(.40, 1.45, lit), body);
    hgt = max(hgt, size * .8 * body);
  }
}
`;

const MAIN = `
void main() {
  vec2 p = vWorld;
  // Unevenness at three sizes: whole stretches of land, borders, crumbs.
  vec4 big = texture(uCloud, p * .0192);
  vec4 mid = texture(uCloud, p * .0730 + .31);
  vec4 small = texture(uCloud, p * .3230 + .67);
  vec2 at = clamp(p, vec2(0.), uMap) / uMap;

  vec2 stray = (mid.ra - .5) * .9 + (small.ra - .5) * .35;
  vec2 loose = clamp(p + stray, vec2(0.), uMap) / uMap;
  vec4 kinds = texture(uKinds, loose);
  vec4 stone = texture(uStone, loose);
  vec4 form = texture(uRelief, at);
  vec4 soil = texture(uSoil, loose);
  float shore = shoreAt(form, mid, small);

  // Moisture strays as the floor does over which the flood spreads (water-glsl.ts), so that the wet ground ends beside
  // the water's edge and not across it; and what lies a little higher dries first.
  float moist = texture(uSoil, clamp(p + (mid.ar - .5) * .7, vec2(0.), uMap) / uMap).r;
  moist = clamp(moist - (mid.r - .5) * .22 - (small.r - .5) * .12, 0., 1.);
  float inside = (kinds.r - .5) * ${(2 * SWAMP_REACH).toFixed(2)};  // tiles from the edge of a swamp
  float marsh = smoothstep(-.13, .13, inside + (small.a - .5) * .30);
  // An arm of the river falls dry from the river on; at the foot of the desert the water stays all year.
  float full = clamp(soil.a + (mid.r - .5) * .40, 0., 1.);
  float fresh = smoothstep(.16, .62, full);
  float crest = smoothstep(.30, .78, kinds.g + (small.r - .5) * .35 + (mid.a - .5) * .75);
  // Where the water ends, the desert begins as if cut with a knife; only from close by one sees its gravel thin out.
  float sand = smoothstep(.33, .67, kinds.b + kinds.a + (small.r - .5) * .34);
  float rock = smoothstep(.60, .75, kinds.a + (small.a - .5) * .22);
  vec2 slope = form.gb;

  // ---- the black land
  if (sand < .995) {
    float parched = 1. - smoothstep(.22, .66, moist);
    float silty = smoothstep(.74, .90, moist);
    if (parched > .02) {
      // Dusty crust, and stretches where the drying silt has split into plates.
      float split = smoothstep(-.13, .13, (mid.a - .5) + (big.r - .5) * .9 + (small.r - .5) * .35 + .03);
      vec4 t = split > .98 ? vec4(0.) : wide(ROCK, p, small.a);
      col = toLight(t.rgb) * vec3(.45, .435, .455);
      rel = t.a;
      hgt = (t.a * 1.3333 - .3333) * ROCK.y;
      if (split > .02) lay(cracked(p, small.r), DRY, split, vec3(1.), .25);
    }
    if (parched < .98) lay(wide(MUD, p, mid.a), MUD, 1. - parched, mix(vec3(1.28, 1.24, 1.18), vec3(.92), silty), .42);
    // The bank of the river is paler and sandier than the basin behind it.
    if (crest > .02) lay(wide(ROCK, p, small.a), ROCK, crest, vec3(.50, .455, .405) * mix(1.12, .74, moist), mix(.42, .14, smoothstep(-9., -5., shore)));
    // Weeds and grass: everywhere a few, most where the ground has kept its water, none on fresh silt.
    float green = smoothstep(.20, .52, moist) * (1. - smoothstep(.84, .97, moist));
    float weeds = clamp(.18 + green * .60 + (mid.a - .5) * 1.15 + (small.r - .5) * .9 + crest * .06, 0., 1.);
    weeds *= 1. - marsh;
    if (weeds > .3) {
      vec3 tint = mix(vec3(1.36, 1.14, .92), vec3(.92, 1.12, .80), green);
      over(wide(GRASS, p, small.a), GRASS, weeds, tint);
    }
    if (marsh > .02) {
      float open_ = smoothstep(${LANES[0]}, ${LANES[1]}, mid.a + (small.r - .5) * .5) * smoothstep(-.10, .25, inside);
      float closed = smoothstep(${BEDS[0]}, ${BEDS[1]}, big.r + (mid.r - .5) * .4) * smoothstep(.05, .25, inside) * (1. - open_);
      // Its bed is mud that splits as it dries.
      if (fresh < .98) lay(cracked(p, small.r), DRY, marsh * (1. - fresh), bedTone(full), .3);
      // The reeds turn to straw, and what the beasts have trodden down leaves gaps between them.
      float stands_ = mix(smoothstep(.44, .60, mid.r * .55 + small.a * .45 + .03), 1., fresh);
      over(wide(REEDS, p, small.r), REEDS, marsh * (1. - open_ * .8) * stands_, mix(vec3(2.15, 1.46, 1.42), vec3(1.04, 1., .94), fresh));
      // Under the closed beds it is dark.
      col *= 1. - closed * mix(.16, .24, fresh);
      // These are the low sedges: the flood bends them down and covers them whole. What stands out of it has a picture.
      hgt = min(hgt, .05);
      // Still water between the reeds: dark, with a little of the sky in it, and soft wet mud round it. None before a door.
      float filled = 1. - smoothstep(${FILLED[0]}, ${FILLED[1]}, linesAt(p).y);
      float hollow = marsh * open_ * (1. - filled) + (.3 - rel) * .45 + (small.g - .5) * .25;
      float sunk = (1. - full) * .8;
      col *= 1. - .45 * smoothstep(.34 + sunk, .52 + sunk, hollow);
      float pool = smoothstep(.50 + sunk, .66 + sunk, hollow);
      col = mix(col, mix(vec3(.022, .026, .019), vec3(.150, .172, .170), clamp(.22 + (mid.r - .5) * 1.2, 0., 1.)), pool * .92);
      // The pools lie lowest, and the flood is in them before it is round them.
      hgt = mix(hgt, -.07, pool);
    }
    // Large stretches differ in tone: old soil and new, a field's worth of weeds, last year's works.
    col *= 1. + (big.r - .5) * .72 + (big.a - .5) * vec3(.34, .22, .06) + (mid.r - .5) * .30;
    // On wet silt the last water stands in the hollows: as brown as the flood that left it, with a soft light in it, and
    // dark wet mud all round.
    float low = (big.r - .5) * 1.3 + (mid.r - .5) * 1.1 + (small.a - .5) * .35 - (rel - .25) * .8;
    float wetted = silty * (1. - weeds);
    float film = wetted * smoothstep(.27, .35, low);
    col *= 1. - .16 * silty * smoothstep(-.12, .10, low) - .30 * wetted * smoothstep(.08, .27, low);
    vec3 last = mix(vec3(.090, .064, .040), vec3(.235, .218, .190), clamp(.34 + (mid.a - .5) * 1.1 + (small.r - .5) * .5, 0., 1.));
    col = mix(col, last, film * .86);
  }

  // ---- fields
  // The edges of the plots follow the lie of the land: long slow bends, and the crooked line of whoever dug them.
  vec2 plotted = p + clamp((big.ar - .5) * .95 + (mid.ar - .5) * .24 + (small.ar - .5) * .08, -.46, .46);
  vec2 wander = clamp((mid.ar - .5) * 1.5 + (small.ra - .5) * .9, -.95, .95);
  Plot plot = plotAt(plotted, wander);
  Plot front = plotAt(plotted + vec2(0., .20), wander);
  // The tops of tall crops lean up the screen over the bank or the path behind them, which is broad beside hoed patches.
  float reach = cropTall(front) * LIFT;
  bool leaning = reach > .02 && (front.state != plot.state || plot.bank < mix(.09, .27, uHoed));
  if (plot.state != 0 || leaning) {
    float broad = clamp(.5 + (small.r - .5) * 1.3 + (mid.a - .5) * 1.5, 0., 1.);
    float half_ = mix(.014 + .046 * broad, .06 + .17 * broad, uHoed);
    float inside = smoothstep(half_ - .012, half_ + .034, plot.bank);
    float own = plot.bank < half_ ? 0. : cropTall(plot);
    bool hidden = false;
    if (plot.state != 0) {
      // Between the plots a low ridge that serves as the path: bare where most feet go, overgrown elsewhere, green as
      // long as the ground keeps its water and the colour of straw when it has given it up.
      if (inside < .99) {
        float fresh = smoothstep(.20, .55, moist);
        over(wide(TRODDEN, p, mid.r), TRODDEN, .95, mix(vec3(.70, .655, .60), vec3(.50, .465, .43), fresh));
        float grassy = clamp((small.a - .5) * 1.7 + (mid.r - .5) * 1.5 + mix(.42, .70, fresh) + uHoed * .3, 0., 1.);
        over(wide(GRASS, p, small.r), GRASS, grassy, mix(vec3(1.62, 1.40, 1.12), vec3(1.06, 1.10, .80), fresh));
      }
      layCrop(plot, p, inside, small.a, mid.r, moist);
    }
    if (leaning) {
      vec2 g = plotted + vec2(0., reach);
      Plot behind = plotAt(g, wander);
      if (cropTall(behind) > .02) {
        float tops = smoothstep(half_ - .012, half_ + .034, behind.bank);
        layCrop(behind, p, tops, small.a, mid.r, moist);
        hidden = tops > .5;
      }
    }
    if (!hidden) {
      // Where tall straw ends towards the south one looks at its side: a wall of stalks, darkest at the foot.
      float high = own * LIFT;
      if (high > .03 && standing(plotted + vec2(0., high), wander, half_) < own * .6) {
        float near_ = 0.;
        float far_ = high;
        for (int k = 0; k < 3; k++) {
          float t = (near_ + far_) * .5;
          if (standing(plotted + vec2(0., t), wander, half_) < own * .6) far_ = t; else near_ = t;
        }
        float stalks = texture(uCloud, vec2(p.x * 2.9, p.y * .35)).r - .5;
        col *= mix(.40, .92, clamp((near_ + far_) * .5 / high + stalks * .5, 0., 1.)) * (1. + stalks * .7);
      }
      // What stands taller towards the sun throws its shadow over it, to the right and up the screen.
      float above = 0.;
      for (int k = 1; k < 4; k++) {
        float away = float(k) * .08;
        above = max(above, standing(plotted + SUNWARD * away, wander, half_) - own - away * SUN_RISE);
      }
      col *= mix(vec3(1.), SKYLIGHT * 1.35, smoothstep(.0, .05, above) * .8);
    }
    if (!hidden) {
      Plot sunny = plotAt(plotted + SUNWARD * .03, vec2(0.));
      float ridge = smoothstep(.0, .05, plot.state == 0 ? 0. : plot.bank) - smoothstep(.0, .05, sunny.state == 0 ? 0. : sunny.bank);
      col *= 1. - clamp(ridge, -.5, .6) * .4;
    }
  }

  // At the desert's edge its sand thins out over the dark earth within a few steps.
  float strewn = smoothstep(.02, .40, kinds.b + kinds.a + (small.r - .5) * .34 + (mid.a - .5) * .22) * (1. - sand) * (1. - marsh);
  if (strewn > .02 && shore < -1.) lay(wide(SAND, p, small.a), SAND, strewn * .60, vec3(.95, .91, .85), .5);

  // Sand blown over the edge of the desert lies in tongues on weeds and furrows, so thin that they stand out of it.
  float blown = stone.a + (small.r - .5) * .16 + (mid.a - .5) * .22;
  float veil = smoothstep(.0, .22, blown - mix(.60, .36, uDrift)) * smoothstep(-2., -4., shore) * (1. - sand);
  if (veil > .02) lay(wide(SAND, p, small.a), SAND, veil * .8, vec3(.97, .94, .89), .46);
  // From about 2350 BC on it came in earnest, and began to bury the fields at the western edge.
  if (uDrift > .5 && stone.a > .03 && sand < .98 && shore < -2.) {
    float supply = mix(stone.a, .75, sand);
    float deep = tongueAt(p, supply);
    float gone = smoothstep(.001, .055, deep + (small.r - .5) * .016) * (1. - marsh);
    if (gone > .01) {
      lay(wide(SAND, p, small.a), SAND, gone, vec3(.90, .865, .81), .36);
      vec2 rise = vec2(tongueAt(p + vec2(.07, 0.), supply) - deep, tongueAt(p + vec2(0., .07), supply) - deep) / .07;
      slope = mix(slope, rise * 1.25, gone * (1. - sand));
      hgt = mix(hgt, deep, gone);
    }
    // The front throws a narrow shadow on what lies before it.
    float before = tongueAt(p + SUNWARD * .085, supply);
    col *= mix(vec3(1.), SKYLIGHT * 1.7, smoothstep(.01, .05, before - deep - .085 * SUN_RISE * .55) * (1. - sand));
  }

  // ---- the desert: over the fields too, whose last furrows run out under it
  if (sand > .005) {
    float drift = stone.a + (small.r - .5) * .20 + (big.a - .5) * .5;
    vec4 t;
    float loose_ = smoothstep(.46, .76, drift);
    vec4 s = vec4(0.);
    if (loose_ < 1.) { t = wide(GRAVEL, p, mid.a); lay(t, GRAVEL, sand, vec3(1.), .24); }
    if (loose_ > 0.) { s = wide(SAND, p, small.a); lay(s, SAND, min(sand, loose_), vec3(1.02, 1., .97), .40); }
    // Broken stone lies in cones at the foot of the cliffs.
    float steep = length(form.gb);
    float scree = smoothstep(.05, .30, kinds.a + (small.r - .5) * .22 + (mid.a - .5) * .2) * (1. - rock);
    if (scree > .02) lay(look(GRAVEL, p * .77), GRAVEL, scree * .92, vec3(1.10, 1.08, 1.04) * mix(vec3(1.), uRockTint, .7), .4);
    if (rock > .005) {
      // The flat tops have grown dark in the sun of ages; the faces, from which stone still falls, are paler.
      over(wide(ROCK, p, mid.r), ROCK, rock, uRockTint * mix(.92, 1.10, smoothstep(.12, .45, steep)));
      // Beds of the old sea floor, one above the other: ledges and little cliffs where the land climbs. They
      // are broken off block by block, and here and there one has crumbled to a slope.
      vec4 crumb = texture(uCloud, p * 1.37 + .19);
      vec4 grit = texture(uCloud, p * 3.90 + .43);
      float beds = (form.r + (mid.a - .5) * 3.5 + (small.r - .5) * 1.4 + (crumb.r - .5) * 1.1 + (grit.r - .5) * .55) * .42;
      float part = fract(beds);
      float cliff = smoothstep(.16, .42, steep + (mid.r - .5) * .2) * rock;
      float face = smoothstep(.46, .66, part) * (1. - smoothstep(.93, 1., part));
      face *= smoothstep(.34, .56, small.a + (crumb.a - .5) * .5);
      slope = mix(slope, slope * mix(.45, 2.8, face), cliff);
      slope += ((crumb.gb - .5) * .16 + (grit.gb - .5) * .07) * ${CLOUD_SLOPE.toFixed(1)} * cliff;
      slope += (small.gb - .5) * ${CLOUD_SLOPE.toFixed(1)} * .35 * cliff;
      vec3 bed = mix(vec3(1.10, 1.06, 1.), vec3(.88, .80, .70), step(.5, fract(floor(beds) * .5)));
      col *= mix(vec3(1.), bed, cliff * .8);
    }
    // Rain and wind have cut flutes and ribs into the faces: they run down them, whatever way a face looks.
    float fluted = smoothstep(.12, .5, steep) * max(rock, scree * .7);
    if (fluted > .02) {
      float ribs = 0.;
      for (int k = -2; k <= 2; k++) ribs += texture(uCloud, p * .92 + form.gb / steep * float(k) * .22).r;
      col *= 1. + (ribs * .2 - .5) * 1.9 * fluted;
    }
    col *= mix(vec3(1.), 1. + (big.r - .5) * vec3(.20, .22, .26) + (mid.a - .5) * .16, sand);
    slope += (mid.gb - .5) * ${CLOUD_SLOPE.toFixed(1)} * .035 * sand;
  }

  // ---- stone that can be quarried
  float lime = smoothstep(.34, .52, stone.r + (small.a - .5) * .25);
  if (lime > .005) lay(wide(LIMESTONE, p, small.r), LIMESTONE, lime, mix(vec3(1.), uRockTint, .75) * 1.03, .35);
  float granite = smoothstep(.34, .52, stone.g + (small.a - .5) * .25);
  if (granite > .005) over(look(GRANITE, p), GRANITE, granite, vec3(1.));

  // ---- planned works, and the hole where a dike has given way
  ivec4 here = tileAt(p);
  if (here.a != 0) layPlan(here.a, p, small, moist);
  if ((here.r & 64) != 0) {
    vec2 c = fract(p) - .5 + (small.ra - .5) * .4;
    float scour = 1. - smoothstep(.20, .42, length(c));
    over(look(MUD, p), MUD, scour, vec3(.62, .58, .56));
    over(look(SOWN, p * 1.4), SOWN, scour * smoothstep(.5, .7, small.a), vec3(.8, .74, .70));
    hgt -= .06 * scour;
  }

  // ---- roads, yards, dikes, canals
  vec4 d = linesAt(at * uMap);
  float n = (small.r - .5) * 1.6 + (mid.a - .5) * .8;
  vec3 worksLight = vec3(1.);
  // Ditches are dug and banks are heaped by hand: no edge of theirs runs straight.
  vec2 bent = p + (mid.ra - .5) * .24 + (small.ra - .5) * .10;
  // A path is trodden, not laid. It swings to and fro within its tiles, but over a ditch it lies where the ditch is filled.
  vec2 swing = clamp((big.ar - .5) * .60 + (mid.ar - .5) * .20, -.17, .17);
  vec2 trodden = mix(bent, p + swing, smoothstep(.42, .78, d.w));
  float r = linesAt(trodden).x + n * .05;
  // Room for two loaded donkeys to pass; before there were donkeys, for one behind the other.
  float lane = mix(.18, .115, uHoed);
  float path = 1. - smoothstep(lane - .07, lane + .08, r);
  float yard = 1. - smoothstep(.0, .46, d.y + n * .26 + (mid.r - .5) * .35);
  // Beside it, here and there, where one has stepped aside or a beast has stood.
  float beside_ = (1. - smoothstep(lane, .50, r)) * smoothstep(.46, .66, small.a * .6 + mid.a * .4) * .62;
  float worn = clamp(path + max(yard * (1. - path * .3), beside_ * (1. - path)), 0., 1.);
  if (worn > .06) {
    // Through a marsh it lies on mud and brushwood, a little above the water. Where the arm has run dry, they are dry too.
    float shoulder = marsh * (1. - smoothstep(lane + .06, lane + .24, r)) * (1. - sand);
    if (shoulder > .02) {
      if (fresh < .98) lay(cracked(p, small.r), DRY, shoulder * (1. - fresh), bedTone(full) * 1.08, .4);
      if (fresh > .02) lay(look(MUD, p * 1.2), MUD, shoulder * fresh, vec3(.86, .80, .74), .3);
      hgt = max(hgt, .05 * shoulder);
    }
    vec3 tint = vec3(.86, .84, .80) * mix(1.04, .80, moist);
    // In the desert the dark pebbles are swept aside, and stone dust lies on the ways and round the works.
    tint = mix(tint, mix(vec3(1.13, 1.14, 1.10), vec3(1.28, 1.27, 1.20), path), sand);
    // The middle, where most feet go, is beaten to pale dust.
    tint *= 1. + mix(.22, .08, sand) * (1. - smoothstep(.1, .9, r / lane));
    lay(wide(TRODDEN, p, mid.r), TRODDEN, worn, tint, mix(.16, .42, sand));
  }
  // What was picked off a way through the desert lies along both its sides: single stones, here and there a few together.
  if (sand > .3 && yard < .5 && r > lane - .04 && r < lane + .30) layStones(p, trodden - p, lane);
  if (d.z < .80 || d.w < .74) {
    // What was dug out was thrown where there was room for it, and is not the same on both sides.
    heaped = smoothstep(.30, .66, mid.r + (small.a - .5) * .45);
    dug = smoothstep(.50, .62, mid.a + (small.r - .5) * .2) * (1. - sand) * (plot.state == 0 ? 1. : 0.);
    Works w = seeWorks(bent, linesAt(bent), n);
    vec4 l = linesAt(w.at);
    float dam = damAt(l);
    // The earth of a dike comes from beside it, and in that hollow the water stands longest.
    float pit = dug * smoothstep(.38, .54, l.z) * (1. - smoothstep(.56, .80, l.z + n * .05));
    if (pit > .02) {
      lay(cracked(p * 1.15, small.r), DRY, pit * .9, vec3(.80, .77, .74), .42);
      lay(look(MUD, p * 1.1), MUD, pit * smoothstep(.35, .7, moist), vec3(.78, .75, .73), .42);
    }
    float bank = 1. - smoothstep(.34, .40, l.z + n * .05);
    if (bank > .01) {
      over(wide(TRODDEN, p, small.a), TRODDEN, bank, mix(vec3(.72, .665, .60), vec3(.98, .94, .86), sand));
      over(look(GRASS, p), GRASS, bank * (1. - sand) * clamp(smoothstep(.12, .28, l.z) * .75 + (mid.a - .5) * .9, 0., 1.), vec3(1.25, 1.12, .9));
      // The top is the way from village to village when the fields lie under water.
      over(look(TRODDEN, p), TRODDEN, (1. - smoothstep(.05, .12, l.z + n * .025)) * .95, vec3(1.06, 1.02, .95));
    }
    // Lumps of old mud, overgrown on the side away from the water.
    float spoil = heaped * (1. - dam) * smoothstep(.24, .30, l.w) * (1. - smoothstep(.44, .56, l.w + n * .07));
    if (spoil > .01) {
      over(look(ROCK, p * 1.45), ROCK, spoil * .95, vec3(.60, .53, .46) * mix(1.05, 1.25, sand));
      float grown = smoothstep(.31, .42, l.w + (small.r - .5) * .16) * smoothstep(.40, .60, mid.a + (small.a - .5) * .5);
      over(look(GRASS, p * 1.15), GRASS, spoil * grown * (1. - sand) * .9, vec3(1.25, 1.14, .88));
    }
    float cut = (1. - smoothstep(.24, .30, l.w + n * .05)) * (1. - dam);
    if (cut > .01) {
      float bed_ = 1. - smoothstep(.09, .15, l.w + n * .03);
      over(look(MUD, p), MUD, cut, mix(vec3(1.25, 1.18, 1.08), vec3(.70, .67, .64), bed_));
      // The bed dries from its sides: small plates of mud, and a dark damp thread where the last water ran.
      float plates = cut * bed_ * smoothstep(.015, .075, l.w + (small.a - .5) * .13 + (mid.r - .5) * .08);
      if (plates > .02) over(look(DRY, p * 1.15), DRY, plates, vec3(.68, .62, .56));
      float foot = cut * smoothstep(.06, .12, l.w) * (1. - smoothstep(.16, .22, l.w));
      over(look(REEDS, p * 1.3), REEDS, foot * smoothstep(.44, .60, mid.r + (small.r - .5) * .6), vec3(1.05, 1.02, .84));
    }
    // Where a road comes across, bundles of stalks lie at the sides of the earth that was thrown in.
    float stalks = (1. - smoothstep(.24, .34, l.w)) * dam * smoothstep(lane - .03, lane + .05, l.x);
    if (stalks > .01) {
      over(look(ROCK, p * 1.45), ROCK, stalks, vec3(.55, .49, .43));
      over(look(REEDS, p.yx * vec2(1.1, 1.9)), REEDS, stalks * .8, vec3(1.45, 1.22, .86));
    }
    worksLight = mix(vec3(w.light), vec3(0.), w.shade);
    // The side away from the sun looks at sunlit ground, and that ground lights it.
    worksLight = SKYLIGHT + (1. - SKYLIGHT) * worksLight + vec3(.125, .098, .066) * w.shade;
    hgt = w.z + hgt * .5;
  }

  // ---- the bank of the river and its bed
  if (shore > -.34) {
    // On the outer side of a bend the river cuts, and its bank stands steep and dark. On the inner it lays down pale sand.
    float gentle = stone.a;
    float shelf = smoothstep(.12, .58, gentle);
    float edge = shore + (small.r - .5) * .10;
    float face = smoothstep(-.16, -.05, edge);
    vec2 up = normalize(form.gb + vec2(1e-5));
    // The falling water has left little steps in the mud, one for every halt; where the bank has crumbled and
    // slid they are gone, and what fell lies below in clods.
    vec4 crumb = texture(uCloud, p * 1.37 + .19);
    float slid = smoothstep(.40, .60, mid.a + (crumb.r - .5) * .9);
    float steps = fract(edge * 9. + (mid.r - .5) * 3. + (small.g - .5) * 1.3);
    float halt = smoothstep(.0, .35, steps) * (1. - smoothstep(.75, 1., steps));
    vec2 laid = vec2(0.);  // the shapes of the sand
    vec3 mudTint = mix(vec3(1.22, 1.10, .96), vec3(.74, .70, .66), smoothstep(-.02, .30, edge)) * (1. + .5 * shelf);
    if (face > .01) {
      over(look(MUD, p * vec2(1.3)), MUD, face, mudTint * (.88 + .20 * mix(halt, .55, slid)));
      float clods = slid * smoothstep(-.10, .0, edge) * (1. - smoothstep(.12, .24, edge)) * (1. - shelf);
      if (clods > .02) over(look(SOWN, p * 1.15), SOWN, clods * .9, vec3(1.02, .90, .78) * mix(1.12, .80, smoothstep(-.05, .2, edge)));
      float bar = smoothstep(mix(.35, -.03, shelf), mix(1.9, .13, shelf), shore + (mid.r - .5) * mix(2.2, .12, shelf) + (small.a - .5) * .10 * shelf);
      if (bar > .01) {
        // Fine and whitish grey where it lies bare; what never comes out of the water is darker.
        float bare = shelf * (1. - smoothstep(.30, .75, shore));
        // Every halt of the falling river has thrown up a long low ridge: it runs with the water's edge, dry and pale on
        // top and damp in between. Noise drawn out along the stream wears it down in places.
        vec4 streak = vec4(0.);
        if (bare > .01) for (int i = -2; i <= 2; i++) streak += texture(uCloud, (p + vec2(-up.y, up.x) * float(i) * .47) * .23 + .07) * .2;
        float wave = shore * 4.4 + (mid.r - .5) * 1.5 + (small.a - .5) * .28;
        float strong = smoothstep(.36, .60, streak.a + (mid.a - .5) * .3);
        float ridge = clamp(.5 + .5 * cos(6.2832 * wave) * mix(.35, 1., strong) + (streak.r - .5) * 1.3, 0., 1.);
        vec3 pale = mix(vec3(.47, .485, .52), vec3(.74, .79, .88), ridge);
        lay(wide(SAND, p, mid.a), SAND, bar, mix(vec3(.60, .59, .55), pale, bare), .5);
        // In the hollows under the bank the water stood longest. It has left a skin of silt, which dries and splits.
        float skin = bare * smoothstep(.03, .09, .5 - streak.r + (small.r - .5) * .1) * (1. - smoothstep(.15, .23, shore));
        if (skin > .02) lay(cracked(p, small.r), DRY, skin * .85, vec3(1.22, 1.20, 1.16), .3);
        // On its brow lies a line of chaff and dead stalks, wherever wind and feet have left it.
        float line = 1. - smoothstep(.03, .085, abs(fract(wave + .62 + (crumb.a - .5) * .10) - .5));
        line *= smoothstep(.50, .60, crumb.r * .55 + mid.a * .45) * (1. - smoothstep(.34, .42, shore));
        col *= mix(vec3(1.), vec3(.66, .58, .47), line * bare);
        // In an old channel between two ridges a pool has stayed behind.
        float channel = smoothstep(.56, .68, big.a * .7 + mid.a * .3) * (1. - ridge) * bare * smoothstep(.06, .13, shore) * (1. - smoothstep(.34, .42, shore));
        channel += (small.r - .5) * .16;
        col *= 1. - .30 * smoothstep(.46, .70, channel);
        float puddle = smoothstep(.71, .77, channel);
        col = mix(col, mix(vec3(.085, .066, .046), vec3(.225, .215, .190), clamp(.38 + (mid.r - .5) * 1.4, 0., 1.)), puddle * .85);
        laid = ((streak.gb - .5) * .9 + up * sin(6.2832 * wave) * .30 * mix(.35, 1., strong)) * bare * (1. - puddle);
      }
      float steep = face * (1. - smoothstep(.26, .46, edge));
      vec2 cut_ = up * .86 + (crumb.gb - .5) * mix(.5, 1.5, slid);
      laid += up * .06 + (crumb.gb - .5) * .16;
      vec2 bankSlope = mix(cut_, laid, shelf);
      // Where they go down for water and to the boats, feet have worn a way into the bank: smooth hard earth, dark where
      // jars and wet legs have dripped on it, and on the sand only a trail. It is cut into the slope, so its edges stand up.
      if (r < lane + .22) {
        float way = 1. - smoothstep(lane - .08, lane + .10, r + (crumb.a - .5) * .16 + (small.g - .5) * .10);
        way *= 1. - smoothstep(.36, .52, shore);
        vec2 q = p + swing;
        vec2 rises = vec2(linesAt(q + vec2(.07, 0.)).x - linesAt(q - vec2(.07, 0.)).x, linesAt(q + vec2(0., .07)).x - linesAt(q - vec2(0., .07)).x);
        float rim = smoothstep(lane - .03, lane + .03, r) * (1. - smoothstep(lane + .06, lane + .16, r)) * (1. - .8 * shelf);
        bankSlope = mix(bankSlope, up * mix(.34, .05, shelf) + (crumb.gb - .5) * .3, way) + rises / max(length(rises), .02) * .75 * rim;
        vec3 damp = vec3(.86, .84, .80) * mix(1.04, .80, moist) * (1. + .22 * (1. - smoothstep(.1, .9, r / lane)));
        damp = mix(damp, vec3(.46, .43, .40), smoothstep(-.06, .22, edge + (mid.a - .5) * .16 + (crumb.r - .5) * .08));
        lay(wide(TRODDEN, p, mid.r), TRODDEN, way * mix(1., .62, shelf), mix(damp, vec3(.80, .78, .74), shelf * .7), .4);
      }
      slope = mix(slope * (1. - face), bankSlope, steep);
      hgt = mix(hgt, hgt * .5 * shelf, face);
    }
    // A lit lip where the bank breaks off.
    col *= 1. + .16 * smoothstep(-.30, -.16, edge) * (1. - smoothstep(-.14, -.06, edge)) * (1. - shelf) * (1. - path);
  }

  // ---- the gauge of the river: steps of stone between two walls, down to the lowest water
  for (int i = 0; i < ${STAIRS}; i++) {
    float long_ = length(uStairs[i].zw);
    if (long_ < .1) continue;
    vec2 ahead = uStairs[i].zw / long_;
    vec2 q = p - uStairs[i].xy;
    float u = dot(q, ahead);
    float v = dot(q, vec2(-ahead.y, ahead.x));
    vec4 grit = texture(uCloud, q * 1.9 + .4);
    float uneven = (small.r - .5) * .03;
    float off = abs(v) + uneven * .5 + (grit.r - .5) * .02;
    if (u < -.04 || u > long_ || off > .42) continue;
    float end = 1. - smoothstep(long_ - .012, long_ + .006, u + uneven);
    // The flight falls faster than the tops of its walls, so it sinks between them.
    float deep = mix(.03, .125, smoothstep(.0, .8, u / long_));
    float inner = (1. - smoothstep(WELL - .008, WELL + .008, off)) * step(0., u) * end;
    float wall = smoothstep(WELL - .008, WELL + .008, off) * (1. - smoothstep(WELL + WALL - .012, WELL + WALL + .012, off)) * smoothstep(-.04, -.02, u) * end;
    // The wall towards the sun throws a shadow on the steps, broader the deeper they lie.
    float sunside = dot(SUNWARD, vec2(-ahead.y, ahead.x));
    float shut = smoothstep(.0, .014, abs(sunside) * deep / SUN_RISE * 1.5 - (WELL - v * sign(sunside)) + (grit.r - .5) * .012);
    float thrown = smoothstep(WELL + WALL, WELL + WALL + .02, off) * (1. - smoothstep(.0, .03, off - WELL - WALL - abs(sunside) * .07)) * step(v * sunside, 0.) * end;
    col *= 1. - .42 * thrown;
    if (inner + wall < .01) continue;
    // Stone, and no two pieces of it alike; below it is brown with the mud of the last flood.
    float muddy = smoothstep(-.06, .32, shore + (mid.r - .5) * .22);
    vec3 stoneTint = mix(vec3(1.06, .91, .70), vec3(.50, .40, .28), muddy);
    float n_ = u / TREAD;
    float far = clamp(1.6 - 2. * fwidth(n_), 0., 1.);
    float riser = (1. - smoothstep(.12, .24, fract(n_ + uneven * 6. + (grit.a - .5) * .12))) * far;
    float run = u * 3.6 + step(0., v) * .37 + .3 * sin(u * 7. + step(0., v) * 2.);
    float joint = 1. - smoothstep(.010, .045, min(fract(run), 1. - fract(run)) + (grit.g - .5) * .03);
    vec2 own = fract(sin(vec2(floor(n_), floor(run) + 7. * step(0., v)) * 12.9898) * 43758.5453);
    vec3 stepTone = stoneTint * (.90 + .16 * own.x * far) * mix(1., mix(.52, .80, step(0., dot(SUN.xy, ahead))), riser * (.6 + .4 * own.y));
    // Feet have worn them hollow in the middle, and silt lies at their sides.
    stepTone *= 1. + .10 * (1. - smoothstep(.0, .06, abs(v))) - .22 * smoothstep(.06, WELL, off + (grit.b - .5) * .06);
    // Each lies a little deeper than the one before, and less of the sky lights it.
    stepTone *= mix(1.06, .44, u / long_);
    // Seen from the south, the wall on the north side shows its face, higher and higher, with the lines that were cut for
    // the height of the water.
    float shown = step(v * ahead.x, 0.) * abs(ahead.x) * smoothstep(-.006, .006, off - WELL + deep * LIFT);
    float mark = (1. - smoothstep(.004, .011, abs(off - WELL + .042))) * smoothstep(.50, .56, fract(u * 5.3)) * (1. - smoothstep(.90, .96, fract(u * 5.3)));
    // It is darkest at its foot, where the steps meet it.
    float foot = smoothstep(.0, .05, off - WELL + deep * LIFT);
    stepTone = mix(stepTone * mix(1., .72, step(v * ahead.x, 0.) * abs(ahead.x) * (1. - smoothstep(.0, .03, WELL - deep * LIFT - off))), stoneTint * mix(.90, .62, u / long_) * mix(.55, 1., foot) * (1. - .5 * joint) * (1. - .42 * mark), shown);
    vec3 wallTone = stoneTint * (1.02 + .14 * (own.y - .5)) * (1. - .45 * joint);
    float stoned = clamp(inner + wall, 0., 1.);
    over(look(LIMESTONE, q * 1.9 + own.y), LIMESTONE, stoned, mix(wallTone, stepTone * mix(vec3(1.), SKYLIGHT * 1.25, shut * (1. - shown)), inner));
    slope *= 1. - stoned;
    hgt = mix(hgt, mix(.05, -deep * .6, inner), stoned);
    worksLight = mix(worksLight, vec3(1.), stoned);
  }

  // ---- light
  float away = dot(slope, SUN.xy);
  float lit = (SUN.z - away * 1.15) / sqrt(1. + dot(slope, slope) * 1.3) / SUN.z;
  lit = clamp(lit, 0., 1.5) * (1. - stone.b * .92);
  // The sky is brightest round the sun, and sunlit ground throws a warm light back: a shadow has its shapes too.
  float turned = max(away, 0.);
  vec3 dim = SKYLIGHT * (.45 + .55 / (1. + turned * 1.6) + clamp(-away * .3, 0., .3));
  dim += vec3(.115, .088, .058) * turned / (1. + turned);
  col *= (dim + (1. - SKYLIGHT) * lit) * worksLight;
  finalColor = vec4(toSeen(col), writeHeight(hgt));
}
`;

export const LAND_FRAGMENT = HEAD + LAYERS + EARTHWORKS + FIELDS + PLANS + TONGUES + STONES + MAIN;
