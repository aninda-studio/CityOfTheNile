// SPDX-License-Identifier: GPL-3.0-or-later
//
// Buildings and trees that stand in flood water. From the photograph and the sheet that says how far south each
// of its points stands, the height of every point over the ground is known; what lies under the water is rubbed
// out here, together with all that hardly rises over it: jars, mats, rows of drying bricks. Nobody leaves such
// things in the flood, and half under water they would seem to swim. The shadows go under with them. The result
// is kept, once for each look and depth; where the water does not cover the whole place alike (under.ts), once for
// each building and stage of the river, and what stands on the dry part stays. In the scene the dry picture fades
// over the wet one while the water comes or goes; after that the water climbs the walls in small steps, with the
// river. Why it is done so: docs/design/notes/pictures.md, "What stands in the flood". Reeds turn to straw here too,
// in the water or out of it.
import {
  Container,
  Geometry,
  Mesh,
  Rectangle,
  RenderTexture,
  Shader,
  Sprite,
  Texture,
  type TextureShader,
  UniformGroup,
  type WebGLRenderer,
} from 'pixi.js';
import { byteTexture } from '../land/chip';
import type { Box, Cell } from '../pictures';
import { LIFT, SHADOW_RIGHT, SHADOW_UP } from './light';
import { BYTES_PER_PIXEL } from './textures';
import { DEEP_STEP, DEEPEST, FILM, MOST_POINTS, type Shore } from './under';

/** Bytes kept before wet pictures that are no longer shown are dropped. */
const BUDGET = 40 * 1024 * 1024;
/** What does not rise this far over the water, in tiles (nearly half a metre), is not shown at all. */
const STANDS = 0.1;
/** The deepest that is shown, in tiles. */
const MOST_DEEP = DEEPEST * DEEP_STEP;
/** Wet pictures made in one frame when others can stand in for a moment; the rest wait for the next. */
const MOST_A_FRAME = 3;

export interface WetPicture {
  texture: Texture;
  /** Where its top left corner lies, in picture pixels from the footprint's corner. */
  x: number;
  y: number;
  /** What is left of the shadow, and where it lies, in the pixels of the small sheets from the footprint's corner. */
  shade: { texture: Texture; x: number; y: number } | null;
  bytes: number;
  used: number;
}

/** What a wet picture is made of. */
export interface Dry {
  body: Texture;
  bodyBox: Box;
  /** The sheet with the small pictures of the shadows and, of a damaged look, of the strip at its foot; their places on it. */
  low: Texture | null;
  strip: Cell | undefined;
  shade: Cell | undefined;
  /** The sheet that tells how far south each point stands; without it only the strip is taken away. */
  front: Texture | null;
  frontCell: Cell | undefined;
  /** Picture pixels a tile, pixels of the small sheets a tile, and how many tiles deep the footprint is. */
  ppt: number;
  small: number;
  h: number;
  /** How much of what is green has turned to straw, 0 to 1. */
  straw?: number;
}

const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vAt;
uniform vec2 uSize;
uniform mat3 uProjectionMatrix;
void main() {
  vAt = aPosition * uSize;
  gl_Position = vec4((uProjectionMatrix * vec3(vAt, 1.)).xy, 0., 1.);
}`;

/** What both pictures read: how far south each point of the photograph stands, and so how high. */
const HEIGHTS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vAt;
uniform sampler2D uPicture;
uniform sampler2D uFront;
uniform vec2 uSize;     // of the picture, in its own pixels
uniform vec4 uCell;     // the front sheet's part: where it begins on the sheet, and from the footprint's corner
uniform vec2 uCellSize; // none where there is no sheet
uniform vec3 uMeasure;  // sheet pixels a tile, tiles that the sheet's numbers span, depth of the water
uniform sampler2D uGround; // its depth point by point, where it does not cover the whole footprint alike
uniform vec3 uParts;    // these points from west to east and north to south (none where it does), and to a tile
out vec4 colour;

float read(ivec2 i) {
  if (any(lessThan(i, ivec2(0))) || any(greaterThanEqual(i, ivec2(uCellSize)))) return 0.;
  return texelFetch(uFront, ivec2(uCell.xy) + i, 0).r;
}
// How far south of the footprint's north edge the thing stands that is seen here, in tiles; -9 where nothing is.
float southAt(vec2 at) {
  ivec2 i = ivec2(floor(at * uMeasure.x - uCell.zw));
  float v = read(i);
  if (v == 0.) v = max(max(read(i + ivec2(1, 0)), read(i - ivec2(1, 0))), max(read(i + ivec2(0, 1)), read(i - ivec2(0, 1))));
  return v > 0. ? v * uMeasure.y - 1. : -9.;
}
// The same between the points of the sheet, as long as one thing is seen at all four of them.
float southBetween(vec2 at) {
  vec2 p = at * uMeasure.x - uCell.zw - .5;
  ivec2 i = ivec2(floor(p));
  vec2 f = p - vec2(i);
  vec4 v = vec4(read(i), read(i + ivec2(1, 0)), read(i + ivec2(0, 1)), read(i + ivec2(1, 1))) * uMeasure.y - 1.;
  float least = min(min(v.x, v.y), min(v.z, v.w));
  float most = max(max(v.x, v.y), max(v.z, v.w));
  if (least <= -1. || most - least > .08) return southAt(at);
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}
float highAt(vec2 at, float south) { return (south - at.y) / ${LIFT.toFixed(2)}; }
// How deep the water stands at a point of the footprint, in tiles; 0 where it is dry.
float deepAt(vec2 place) {
  if (uParts.x == 0.) return uMeasure.z;
  vec2 at = clamp(place * uParts.z, vec2(.5), uParts.xy - .5) / ${MOST_POINTS.toFixed(1)};
  float deep = textureLod(uGround, at, 0.).r * ${MOST_DEEP.toFixed(2)};
  return deep < ${FILM.toFixed(2)} ? 0. : deep;
}
`;

/** Of a photograph that which stands out of the water. */
const BODY = `${HEIGHTS}
uniform vec4 uCorner;   // of the picture, from the footprint's corner, its pixels a tile, and how much of it is straw

// Dead leaves have the light and shade of the green ones and another colour; brown heads and dry stems stay as they are.
vec3 withered(vec4 c) {
  float light = dot(c.rgb, vec3(.30, .59, .11));
  float green = smoothstep(-.12, -.02, (c.g - c.r) / max(light, .02));
  return mix(c.rgb, min(light * vec3(2.15, 1.87, 1.15), vec3(c.a)), green * uCorner.w);
}

void main() {
  vec4 c = texture(uPicture, vAt / uSize);
  if (c.a == 0.) discard;
  c.rgb = withered(c);
  vec2 at = (vAt + uCorner.xy) / uCorner.z;
  float south = southBetween(at);
  float deep = deepAt(vec2(at.x, south < -1.5 ? at.y : south));
  if (deep == 0.) {
    colour = c;
    return;
  }
  float high = highAt(at, south);
  if (high < deep - .02) discard;
  // Up the same thing, as long as it goes on: a wall, a post, the side of a heap.
  float top = high;
  float last = high;
  float here = south;
  vec2 q = at;
  for (int k = 0; k < 10 && top < deep + ${STANDS.toFixed(2)}; k++) {
    q.y -= .05 * ${LIFT.toFixed(2)};
    float next = southAt(q);
    float up = highAt(q, next);
    if (abs(next - here) > .12 || up < last - .03) break;
    here = next;
    last = up;
    top = max(top, up);
  }
  float keep = smoothstep(deep - .012, deep + .012, high) * step(deep + ${STANDS.toFixed(2)}, top);
  // Mud brick and clay are dark where the water has soaked them.
  colour = vec4(c.rgb * mix(.70, 1., smoothstep(.0, .07, high - deep)), c.a) * keep;
}`;

/**
 * The same for a shadow. It is as much shorter as the water is deep. And from each of its points the way is gone
 * back towards the sun, to see whether it is something above the water that stands in the light. Where the water covers
 * only a part of the ground a shadow on the dry part stays, and one on the water needs somebody to throw it.
 */
const SHADE = `${HEIGHTS}
uniform vec4 uPart;     // where the shadow begins on its sheet, and from the footprint's corner

void main() {
  vec2 sheet = vec2(textureSize(uPicture, 0));
  vec2 from = (vAt + uPart.zw) / uMeasure.x;
  bool inPart = uParts.x > 0.;
  float deep = inPart ? 0. : uMeasure.z;
  float cut = inPart ? 0. : deep + ${(STANDS / 2).toFixed(2)};
  vec2 fall = vec2(${SHADOW_RIGHT}, -${SHADOW_UP});
  vec4 c = vec4(1.);
  for (int k = 0; k <= 6; k++) {
    vec2 q = vAt + fall * cut * uMeasure.x * float(k) / 6.;
    vec2 inside = step(vec2(.5), q) * step(q, uSize - .5);
    c = min(c, texture(uPicture, (uPart.xy + clamp(q, vec2(.5), uSize - .5)) / sheet) * inside.x * inside.y);
  }
  if (c.a == 0.) discard;
  float held = uCellSize.x > 0. && !(inPart && deepAt(from) == 0.) ? 0. : 1.;
  for (int k = 0; k < 28 && held == 0.; k++) {
    float n = float(k);
    float z = .04 + .05 * n + .003 * n * n;
    vec2 place = from - fall * z;
    vec2 seen = vec2(place.x, place.y - ${LIFT.toFixed(2)} * (z + deep));
    float south = southAt(seen);
    float under = deepAt(vec2(seen.x, south));
    float stands = under > 0. ? under + ${STANDS.toFixed(2)} : 0.;
    // Something is seen there that stands out of the water, and the way of the light leads through it or behind it.
    if (highAt(seen, south) > stands && place.y < south + .05 && place.y > south - 1.2) held = 1.;
  }
  colour = c * held;
}`;

/** One square with a shader of its own, and the numbers it is given. */
interface Pass {
  mesh: Mesh<Geometry, Shader>;
  shader: Shader;
  numbers: Record<string, Float32Array>;
  group: UniformGroup;
}

function makePass(fragment: string, name: string, own: Readonly<Record<string, 3 | 4>>): Pass {
  const numbers: Record<string, Float32Array> = {};
  const uniforms: Record<string, { value: Float32Array; type: `vec${2 | 3 | 4}<f32>` }> = {};
  for (const [key, length] of Object.entries({
    uSize: 2,
    uCell: 4,
    uCellSize: 2,
    uMeasure: 3,
    uParts: 3,
    ...own,
  } as const)) {
    const value = new Float32Array(length);
    numbers[key] = value;
    uniforms[key] = { value, type: `vec${length}<f32>` };
  }
  const group = new UniformGroup(uniforms);
  const shader = Shader.from({
    gl: { vertex: VERTEX, fragment, name },
    resources: {
      numbers: group,
      uPicture: Texture.EMPTY.source,
      uPictureSampler: Texture.EMPTY.source.style,
      uFront: Texture.EMPTY.source,
      uFrontSampler: Texture.EMPTY.source.style,
      uGround: Texture.EMPTY.source,
      uGroundSampler: Texture.EMPTY.source.style,
    },
  });
  const geometry = new Geometry({
    attributes: { aPosition: [0, 0, 1, 0, 1, 1, 0, 1] },
    indexBuffer: [0, 1, 2, 0, 2, 3],
  });
  const mesh = new Mesh<Geometry, Shader>({ geometry, shader: shader as TextureShader });
  mesh.blendMode = 'none';
  return { mesh, shader, numbers, group };
}

/** Who makes a wet picture; `deep` is in tiles, and `shore` counts instead of it where the water covers only a part. */
export interface Maker {
  make(d: Dry, deep: number, shore: Shore | null): Omit<WetPicture, 'used'>;
  destroy(): void;
}

/** Keeps the wet pictures that are shown, and has new ones made as the water rises and falls. */
export class WetPictures {
  /** Whether a picture of another depth stood in for one in this frame that is still to be made. */
  behind = false;
  /** How many pictures were made in this frame. */
  private made = 0;
  private readonly kept = new Map<string, WetPicture>();
  /** Of each look the picture that was asked for last, whatever its depth. */
  private readonly latest = new Map<string, WetPicture>();
  private bytes = 0;
  private frame = 0;

  constructor(private readonly maker: Maker) {}

  beginFrame(): void {
    this.frame++;
    this.made = 0;
    this.behind = false;
  }

  /**
   * The picture without what is under water that stands `deep` steps high, 0 where it is dry, or as a shore says, point by
   * point; `key` names the look, and with a shore the building too; `dry` is only called to make it. When many are to be
   * made at once, the picture of another depth may stand in for a moment.
   */
  get(key: string, deep: number | Shore, dry: () => Dry): WetPicture {
    const shore = typeof deep === 'number' ? null : deep;
    const name = `${key} ${shore ? shore.name : deep}`;
    const other = this.latest.get(key);
    let picture = this.kept.get(name);
    if (!picture && other && this.made >= MOST_A_FRAME) {
      this.behind = true;
      picture = other;
    }
    if (!picture) {
      picture = {
        ...this.maker.make(dry(), typeof deep === 'number' ? deep * DEEP_STEP : 0, shore),
        used: 0,
      };
      this.made++;
      this.kept.set(name, picture);
      this.bytes += picture.bytes;
    }
    picture.used = this.frame;
    this.latest.set(key, picture);
    return picture;
  }

  endFrame(): void {
    if (this.bytes <= BUDGET) return;
    const old = [...this.kept].filter(([, p]) => p.used < this.frame);
    old.sort(([, a], [, b]) => a.used - b.used);
    for (const [name, p] of old) {
      if (this.bytes <= BUDGET) break;
      this.drop(name, p);
    }
  }

  destroy(): void {
    for (const [name, p] of this.kept) this.drop(name, p);
    this.maker.destroy();
  }

  private drop(name: string, p: WetPicture): void {
    p.texture.destroy(true);
    p.shade?.texture.destroy(true);
    this.bytes -= p.bytes;
    this.kept.delete(name);
    for (const [key, latest] of this.latest) if (latest === p) this.latest.delete(key);
  }
}

/** Makes them on the graphics chip. */
export class WetMaker implements Maker {
  private readonly stage = new Container();
  private readonly body = new Sprite();
  private readonly strip = new Sprite();
  private readonly bodyStage = new Container();
  private readonly shadeStage = new Container();
  private readonly bodyPass = makePass(BODY, 'drowned body', { uCorner: 4 });
  private readonly shadePass = makePass(SHADE, 'drowned shade', { uPart: 4 });
  /** The depths of the shore that is being used, one point each. */
  private readonly ground = new Uint8Array(MOST_POINTS * MOST_POINTS * 4);
  private readonly groundTexture = byteTexture(this.ground, MOST_POINTS, MOST_POINTS, true);

  constructor(private readonly renderer: WebGLRenderer) {
    this.strip.blendMode = 'erase';
    this.stage.addChild(this.body, this.strip);
    this.bodyStage.addChild(this.bodyPass.mesh);
    this.shadeStage.addChild(this.shadePass.mesh);
  }

  destroy(): void {
    for (const pass of [this.bodyPass, this.shadePass]) {
      pass.mesh.geometry.destroy();
      pass.shader.destroy();
    }
    for (const stage of [this.stage, this.bodyStage, this.shadeStage]) stage.destroy({ children: true });
    this.groundTexture.destroy();
  }

  make(d: Dry, deep: number, shore: Shore | null = null): Omit<WetPicture, 'used'> {
    const [x, y, width, height] = d.bodyBox;
    const texture = this.target(width, height, true);
    this.lay(shore);
    if (deep === 0 || (d.front && d.frontCell)) this.withoutDrowned(d, deep, texture);
    else this.withoutStrip(d, texture);
    texture.source.updateMipmaps();
    const shade = (deep > 0 || shore) && d.low && d.shade ? this.shadeOf(d, d.low, d.shade, deep) : null;
    const small = shade ? shade.texture.width * shade.texture.height * 4 : 0;
    const bytes = Math.round(width * height * BYTES_PER_PIXEL) + small;
    return { texture, x, y, shade, bytes };
  }

  /** Tells both shaders how the water lies under the footprint. */
  private lay(shore: Shore | null): void {
    if (shore) {
      const { w, deep } = shore;
      for (let k = 0; k < deep.length; k++) {
        const at = Math.floor(k / w) * MOST_POINTS + (k % w);
        this.ground[at * 4] = Math.round(((deep[k] as number) / MOST_DEEP) * 255);
      }
      this.groundTexture.update();
    }
    for (const { numbers } of [this.bodyPass, this.shadePass])
      numbers.uParts?.set(shore ? [shore.w, shore.h, shore.fine] : [0, 0, 0]);
  }

  private target(width: number, height: number, copies: boolean): RenderTexture {
    const texture = RenderTexture.create({
      width,
      height,
      autoGenerateMipmaps: copies,
      scaleMode: 'linear',
      antialias: false,
    });
    texture.source.autoGarbageCollect = false;
    return texture;
  }

  private withoutDrowned(d: Dry, deep: number, target: RenderTexture): void {
    const [x, y, width, height] = d.bodyBox;
    this.bodyPass.numbers.uCorner?.set([x, y, d.ppt, d.straw ?? 0]);
    this.paint(this.bodyPass, this.bodyStage, d.body, [width, height], d, d.front, d.frontCell, deep, target);
  }

  /** Runs one of the two shaders over a picture. */
  private paint(
    { shader, numbers, group }: Pass,
    container: Container,
    picture: Texture,
    size: readonly [number, number],
    d: Dry,
    front: Texture | null,
    cell: Cell | undefined,
    deep: number,
    target: RenderTexture,
  ): void {
    const known = front !== null && cell !== undefined;
    numbers.uSize?.set(size);
    numbers.uCell?.set(known ? [cell[0], cell[1], cell[2], cell[3]] : [0, 0, 0, 0]);
    numbers.uCellSize?.set(known ? [cell[4], cell[5]] : [0, 0]);
    numbers.uMeasure?.set([d.small, d.h + 2, deep]);
    group.update();
    this.read(shader, 'uPicture', picture);
    this.read(shader, 'uFront', front ?? Texture.EMPTY);
    shader.resources.uGround = this.groundTexture;
    shader.resources.uGroundSampler = this.groundTexture.style;
    this.renderer.render({ container, target, clear: true, clearColor: NOTHING });
    this.read(shader, 'uPicture', Texture.EMPTY);
    this.read(shader, 'uFront', Texture.EMPTY);
  }

  /** Where nothing is known of the heights: only the strip that the workshop has marked goes under. */
  private withoutStrip(d: Dry, target: RenderTexture): void {
    this.body.texture = d.body;
    this.strip.visible = d.low !== null && d.strip !== undefined;
    let strip = Texture.EMPTY;
    if (d.low && d.strip) {
      const [sx, sy, x, y, w, h] = d.strip;
      strip = new Texture({ source: d.low.source, frame: new Rectangle(sx, sy, w, h) });
      this.strip.texture = strip;
      const k = d.ppt / d.small;
      this.strip.position.set(x * k - d.bodyBox[0], y * k - d.bodyBox[1]);
      this.strip.scale.set(k);
    }
    this.renderer.render({ container: this.stage, target, clear: true, clearColor: NOTHING });
    for (const sprite of [this.body, this.strip]) sprite.texture = Texture.EMPTY;
    if (strip !== Texture.EMPTY) strip.destroy(false);
  }

  private shadeOf(d: Dry, low: Texture, cell: Cell, deep: number): WetPicture['shade'] {
    const [sx, sy, x, y, w, h] = cell;
    const texture = this.target(w, h, false);
    this.shadePass.numbers.uPart?.set([sx, sy, x, y]);
    this.paint(this.shadePass, this.shadeStage, low, [w, h], d, d.front, d.frontCell, deep, texture);
    // It lies on the water now, and the water stands higher on the screen than the ground.
    return { texture, x, y: y - deep * LIFT * d.small };
  }

  private read(shader: Shader, name: 'uPicture' | 'uFront', texture: Texture): void {
    shader.resources[name] = texture.source;
    shader.resources[`${name}Sampler`] = texture.source.style;
  }
}

const NOTHING: [number, number, number, number] = [0, 0, 0, 0];
