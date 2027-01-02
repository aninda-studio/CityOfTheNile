// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living layer's own dealings with the graphics chip, in plain WebGL 2, for PixiJS knows neither
// skeletons nor depth: shaders, the files of bodies as buffers and textures, and pictures that are drawn
// with several samples to the point and then resolved into a texture that Pixi shows. Whoever calls these
// leaves the chip in a state unknown to Pixi and has to say so (`renderer.resetState()`).
import type { SetFile } from './files';
import { POINT_BYTES, POSE_WIDTH } from './files';
import { ROW_BYTES } from './pack';

type Gl = WebGL2RenderingContext;

/** The chip has not given what was asked for. */
export class ChipRefuses extends Error {}

/** `COMPLETION_STATUS_KHR`, of the extension by which a chip says that it has finished making a program. */
const FINISHED = 0x91b1;

/**
 * A linked pair of shaders with the places of its uniforms. The chip makes several at a time and beside its
 * other work, as long as nobody asks how they came out: ask `ready` now and then, and use it only after that.
 */
export class Program {
  private readonly program: WebGLProgram;
  private readonly shaders: readonly WebGLShader[];
  private checked = false;
  private readonly at = new Map<string, WebGLUniformLocation | null>();

  constructor(
    private readonly gl: Gl,
    vertex: string,
    fragment: string,
  ) {
    const program = gl.createProgram();
    const parts = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const;
    this.shaders = parts.map(([kind, text]) => {
      const shader = gl.createShader(kind);
      if (!shader || !program) throw new ChipRefuses('no room for a shader');
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.linkProgram(program);
    this.program = program;
  }

  /** Whether it can be used. Throws when the chip could not make it. */
  get ready(): boolean {
    const { gl, program, shaders } = this;
    if (this.checked) return true;
    // A chip that has been taken away tells nothing: the whole scene is opened again when it comes back.
    if (gl.isContextLost()) return false;
    const tells = gl.getExtension('KHR_parallel_shader_compile') !== null;
    if (tells && !gl.getProgramParameter(program, FINISHED)) return false;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const why = [...shaders.map((s) => gl.getShaderInfoLog(s)), gl.getProgramInfoLog(program)];
      throw new ChipRefuses(why.filter(Boolean).join('\n'));
    }
    for (const shader of shaders) gl.deleteShader(shader);
    this.checked = true;
    return true;
  }

  use(): void {
    this.gl.useProgram(this.program);
  }

  uniform(name: string): WebGLUniformLocation | null {
    let at = this.at.get(name);
    if (at === undefined) {
      at = this.gl.getUniformLocation(this.program, name);
      this.at.set(name, at);
    }
    return at;
  }

  destroy(): void {
    this.gl.deleteProgram(this.program);
  }
}

export interface TextureKind {
  internal: number;
  format: number;
  type: number;
  smooth: boolean;
  /** Goes on beyond its edges, with smaller copies. */
  repeats?: boolean;
}

export function makeTexture(
  gl: Gl,
  w: number,
  h: number,
  data: ArrayBufferView | null,
  k: TextureKind,
): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, k.internal, w, h, 0, k.format, k.type, data);
  const smooth = k.smooth ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, k.repeats ? gl.LINEAR_MIPMAP_LINEAR : smooth);
  const wrap = k.repeats ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (k.repeats) gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

/** The bodies of one file on the chip, with one vertex array that all of them share. */
export class SetOnChip {
  readonly poses: WebGLTexture;
  readonly palette: WebGLTexture;
  readonly reach: number;
  readonly turnsRight: boolean;
  private readonly array: WebGLVertexArrayObject;
  private readonly points: WebGLBuffer;
  private readonly indices: WebGLBuffer;

  constructor(
    private readonly gl: Gl,
    file: SetFile,
    private readonly rows: WebGLBuffer,
  ) {
    this.reach = file.entry.reach;
    this.turnsRight = file.turnsRight;
    this.poses = makeTexture(gl, POSE_WIDTH, file.poseRows, file.poses, {
      internal: gl.RGBA16F,
      format: gl.RGBA,
      type: gl.HALF_FLOAT,
      smooth: false,
    });
    this.palette = makeTexture(gl, 256, 1, file.palette, {
      internal: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      smooth: false,
    });
    this.array = gl.createVertexArray();
    gl.bindVertexArray(this.array);
    this.points = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.points);
    gl.bufferData(gl.ARRAY_BUFFER, file.points, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 4, gl.SHORT, true, POINT_BYTES, 0);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, POINT_BYTES, 8);
    gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, POINT_BYTES, 12);
    for (let i = 0; i < 8; i++) gl.enableVertexAttribArray(i);
    for (let i = 3; i < 8; i++) gl.vertexAttribDivisor(i, 1);
    this.indices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, file.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  use(): void {
    this.gl.bindVertexArray(this.array);
  }

  /** Draws `count` figures, whose numbers begin at the row `at`, each with the same triangles. */
  draw(part: { first: number; count: number }, at: number, count: number): void {
    const { gl } = this;
    const from = at * ROW_BYTES;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rows);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, ROW_BYTES, from + i * 16);
    gl.vertexAttribIPointer(7, 4, gl.UNSIGNED_INT, ROW_BYTES, from + 64);
    gl.drawElementsInstanced(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, part.first * 4, count);
  }

  destroy(): void {
    const { gl } = this;
    gl.deleteVertexArray(this.array);
    gl.deleteBuffer(this.points);
    gl.deleteBuffer(this.indices);
    gl.deleteTexture(this.poses);
    gl.deleteTexture(this.palette);
  }
}

/** A square that is drawn many times over: one corner stream, and `fields` groups of four numbers for each time. */
export class Quads {
  private readonly array: WebGLVertexArrayObject;
  private readonly corners: WebGLBuffer;
  private readonly rows: WebGLBuffer;

  constructor(
    private readonly gl: Gl,
    private readonly fields: number,
  ) {
    this.array = gl.createVertexArray();
    gl.bindVertexArray(this.array);
    this.corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    this.rows = gl.createBuffer();
    for (let i = 1; i <= fields; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
  }

  /** Draws the first `count` squares of `numbers`. */
  draw(numbers: Float32Array, count: number): void {
    const { gl, fields } = this;
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rows);
    gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STREAM_DRAW, 0, count * fields * 4);
    for (let i = 0; i < fields; i++) {
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, fields * 16, i * 16);
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  destroy(): void {
    const { gl } = this;
    gl.deleteVertexArray(this.array);
    gl.deleteBuffer(this.corners);
    gl.deleteBuffer(this.rows);
  }
}

/** A picture drawn with several samples to the point, and with a depth if asked for, that ends in a texture. */
export class Canvas {
  private readonly drawn: WebGLFramebuffer;
  /** Holds the texture itself; the same as `drawn` when there is one sample to the point. */
  private readonly resolved: WebGLFramebuffer;
  private readonly stores: WebGLRenderbuffer[] = [];

  constructor(
    private readonly gl: Gl,
    texture: WebGLTexture,
    private readonly w: number,
    private readonly h: number,
    readonly samples: number,
    depth: boolean,
  ) {
    this.resolved = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.resolved);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    this.drawn = this.resolved;
    if (samples > 0) {
      this.drawn = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawn);
      this.store(gl.COLOR_ATTACHMENT0, gl.RGBA8);
    }
    if (depth) this.store(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new ChipRefuses(`a picture with ${samples} samples cannot be drawn`);
  }

  begin(): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawn);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  /** Brings the picture into its texture. */
  end(): void {
    const { gl, w, h } = this;
    if (this.samples > 0) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.drawn);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.resolved);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    // The samples are of no more use: a chip that works in tiles need not write them out.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawn);
    const spent = this.samples > 0 ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.DEPTH_ATTACHMENT];
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, spent);
  }

  destroy(): void {
    const { gl } = this;
    gl.deleteFramebuffer(this.drawn);
    gl.deleteFramebuffer(this.resolved);
    for (const store of this.stores) gl.deleteRenderbuffer(store);
  }

  private store(place: number, kind: number): void {
    const { gl } = this;
    const store = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, store);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, kind, this.w, this.h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, store);
    this.stores.push(store);
  }
}

/** The most samples a point may have here, no more than `wanted`. */
export function samplesFor(gl: Gl, wanted: number): number {
  const most = Number(gl.getParameter(gl.MAX_SAMPLES)) || 0;
  return wanted <= most ? wanted : most >= 2 ? 2 : 0;
}
