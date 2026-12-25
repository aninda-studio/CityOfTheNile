// SPDX-License-Identifier: GPL-3.0-or-later
//
// All shadows on the ground as one layer. The shadow pictures are drawn at their full strength into a
// picture of half the screen's size; that is then laid over the land once, at about half strength and in
// one warm dark brown. So two shadows that overlap are no darker than one, as in the sun. The shadows of the
// living come in a picture of their own (src/render/live/) and are laid down together with these, the darker
// of the two at each point: kept apart, so that a body can look at its feet whether it walks in the shade
// of a wall or a tree and never takes its own shadow for one.
import {
  Container,
  Geometry,
  Mesh,
  RenderTexture,
  Shader,
  Texture,
  type TextureShader,
  type WebGLRenderer,
} from 'pixi.js';
import { DRAWING_FALL, SHADOW_COLOUR, SHADOW_STRENGTH } from './light';
import { SpritePool } from './pool';

/** Shadows are soft: half the screen's pixels are enough for them. */
const SHARE = 0.5;

const VERTEX = `#version 300 es
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vAt;
void main() {
  vAt = aPosition;
  vec3 place = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0);
  gl_Position = vec4(place.xy, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vAt;
uniform sampler2D uShadows;
uniform sampler2D uLiving;
uniform vec4 uShade;
uniform vec2 uHave;
out vec4 colour;
void main() {
  float fixed_ = texture(uShadows, vAt).a * uHave.x;
  float living = texture(uLiving, vAt).a * uHave.y;
  float strength = max(fixed_, living) * uShade.a;
  colour = vec4(uShade.rgb * strength, strength);
}`;

/** How Pixi has to shear a flat drawing to lay it on the ground: it takes the slant as an angle, and the height along it. */
export function slant(scale: number): { scaleY: number; skewX: number } {
  const { right, down } = DRAWING_FALL;
  return { scaleY: scale * Math.hypot(right, down), skewX: Math.atan2(right, down) };
}

export class Shadows {
  /** What the shadows are put into, in device pixels of the screen. */
  readonly pool = new SpritePool();
  /** What lies in the scene: the finished layer. */
  readonly node = new Container();

  private readonly target: RenderTexture;
  /** Which of the two pictures there are in this frame: 1 or 0 each. */
  private readonly have = new Float32Array(2);
  private readonly mesh: Mesh<Geometry, Shader>;

  constructor(private readonly renderer: WebGLRenderer) {
    this.target = RenderTexture.create({ width: 1, height: 1, antialias: false, scaleMode: 'linear' });
    this.target.source.autoGarbageCollect = false;
    const shader = Shader.from({
      gl: { vertex: VERTEX, fragment: FRAGMENT },
      resources: {
        uShadows: this.target.source,
        uShadowsSampler: this.target.source.style,
        uLiving: Texture.EMPTY.source,
        uLivingSampler: Texture.EMPTY.source.style,
        shade: {
          uShade: { value: new Float32Array([...SHADOW_COLOUR, SHADOW_STRENGTH]), type: 'vec4<f32>' },
          uHave: { value: this.have, type: 'vec2<f32>' },
        },
      },
    });
    const geometry = new Geometry({
      attributes: { aPosition: [0, 0, 1, 0, 1, 1, 0, 1] },
      indexBuffer: [0, 1, 2, 0, 2, 3],
    });
    this.mesh = new Mesh<Geometry, Shader>({ geometry, shader: shader as TextureShader });
    this.node.addChild(this.mesh);
    this.pool.node.scale.set(SHARE);
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.ceil(width * SHARE));
    const h = Math.max(1, Math.ceil(height * SHARE));
    this.target.resize(w, h);
    this.mesh.scale.set(w / SHARE, h / SHARE);
  }

  /** The shadows of all that stands, for whoever wants to know what lies in the shade; null when there are none. */
  get standing(): { texture: Texture; share: number } | null {
    return this.pool.count > 0 ? { texture: this.target, share: SHARE } : null;
  }

  /** Lays the shadows of the living down with the others in this frame. */
  withLiving(texture: Texture | null): void {
    this.have[0] = this.pool.count > 0 ? 1 : 0;
    this.have[1] = texture ? 1 : 0;
    const source = (texture ?? Texture.EMPTY).source;
    const { resources } = this.mesh.shader as Shader;
    if (resources.uLiving !== source) {
      resources.uLiving = source;
      resources.uLivingSampler = source.style;
    }
    this.node.visible = this.have[0] + this.have[1] > 0;
  }

  /** Draws the shadows that are in the pool; call before the scene itself is drawn. */
  render(): void {
    if (this.pool.count === 0) return;
    this.renderer.render({
      container: this.pool.node,
      target: this.target,
      clear: true,
      clearColor: NOTHING,
    });
  }

  /**
   * The shadow of a flat drawing: its outline laid on the ground from the point it stands on, (x, y).
   * `ox`, `oy` is that point in the drawing, in its pixels.
   */
  ofDrawing(texture: Texture, x: number, y: number, scale: number, ox: number, oy: number): void {
    const sprite = this.pool.put(texture, x, y, scale);
    sprite.pivot.set(ox, oy);
    const { scaleY, skewX } = slant(scale);
    sprite.scale.set(scale, scaleY);
    sprite.skew.set(skewX, 0);
  }

  destroy(): void {
    this.pool.destroy();
    const { shader, geometry } = this.mesh;
    this.node.destroy({ children: true });
    shader?.destroy();
    geometry.destroy();
    this.target.destroy(true);
  }
}

const NOTHING: [number, number, number, number] = [0, 0, 0, 0];
