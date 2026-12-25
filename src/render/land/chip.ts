// SPDX-License-Identifier: GPL-3.0-or-later
//
// The few dealings with the graphics chip that PixiJS has no words for: textures made from plain arrays,
// handing over a part of one, and a stack of pictures that are filled one by one.
import { BufferImageSource, TextureSource, type WebGLRenderer } from 'pixi.js';

/** A texture with four bytes a point, made from an array that goes on being used. */
export function byteTexture(
  data: Uint8Array,
  width: number,
  height: number,
  soft: boolean,
): BufferImageSource {
  return new BufferImageSource({
    resource: data,
    width,
    height,
    format: 'rgba8unorm',
    alphaMode: 'no-premultiply-alpha',
    scaleMode: soft ? 'linear' : 'nearest',
    addressMode: 'clamp-to-edge',
    autoGenerateMipmaps: false,
    autoGarbageCollect: false,
  });
}

/** A texture with four half-precision numbers a point. */
export function halfTexture(data: Uint16Array, width: number, height: number): BufferImageSource {
  return new BufferImageSource({
    resource: data,
    width,
    height,
    format: 'rgba16float',
    alphaMode: 'no-premultiply-alpha',
    scaleMode: 'linear',
    addressMode: 'clamp-to-edge',
    autoGenerateMipmaps: false,
    autoGarbageCollect: false,
  });
}

/** Hands a block of a byte texture's array to the chip again. */
export function uploadBlock(
  renderer: WebGLRenderer,
  source: BufferImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const { gl } = renderer;
  // The first use hands over the whole array anyway.
  renderer.texture.bindSource(source, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, source.pixelWidth);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
  gl.texSubImage2D(
    gl.TEXTURE_2D,
    0,
    x,
    y,
    width,
    height,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    source.resource as Uint8Array,
  );
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
}

/** A stack of square pictures of one size, read by the shaders with smaller copies of each. */
export class PictureStack {
  readonly source: TextureSource;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly side: number,
    private readonly layers: number,
  ) {
    this.source = new TextureSource({
      width: side,
      height: side,
      viewDimension: '2d-array',
      arrayLayerCount: layers,
      mipLevelCount: Math.log2(side) + 1,
      format: 'rgba8unorm',
      alphaMode: 'no-premultiply-alpha',
      scaleMode: 'linear',
      mipmapFilter: 'linear',
      addressMode: 'repeat',
      autoGenerateMipmaps: false,
      autoGarbageCollect: false,
    });
  }

  /** Puts one picture into the stack. Call `finish` once afterwards. */
  put(layer: number, pixels: Uint8Array): void {
    const { gl } = this.renderer;
    this.renderer.texture.bindSource(this.source, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      0,
      0,
      layer,
      this.side,
      this.side,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );
  }

  /** Makes the smaller copies of all pictures anew. */
  finish(): void {
    const { gl } = this.renderer;
    this.renderer.texture.bindSource(this.source, 0);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }

  get count(): number {
    return this.layers;
  }

  destroy(): void {
    this.source.destroy();
  }
}
