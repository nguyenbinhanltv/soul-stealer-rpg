/** What is drawn into takes more memory than all pictures together. Here nothing of it is asked for that nobody reads. */
import {
  DepthFormat,
  DepthTexture,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  RedFormat,
  RGBAFormat,
  RGBFormat,
  UnsignedInt101111Type,
  UnsignedIntType,
  WebGLRenderTarget,
  type RenderTargetOptions,
  type WebGLRenderer,
} from 'three';

/** From this many pixels on light is packed into half the room. So many lie close enough together that nobody sees its coarser steps. */
const MANY = 2_500_000;

/** How light is kept that goes beyond white: with three channels in four bytes where there is much of it, and else with four in eight. */
export function lightFormat(renderer: WebGLRenderer, width: number, height: number, samples = 0): Pick<RenderTargetOptions, 'format' | 'type'> {
  const plain = { format: RGBAFormat, type: HalfFloatType } as const;
  if (width * height < MANY || !renderer.extensions.has('EXT_color_buffer_float')) return plain;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const most = (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) as Int32Array | null)?.[0] ?? 0;
  return samples > most ? plain : { format: RGBFormat, type: UnsignedInt101111Type };
}

/**
 * A target with several samples has a depth for all of them, and three gives the finished picture one more, which nobody reads.
 * An empty place in the notes of three keeps that from being made. They go with every change of size, so this comes before every use.
 */
export function withoutSpareDepth(renderer: WebGLRenderer, target: WebGLRenderTarget): void {
  if (!target.samples || target.depthTexture || renderer.extensions.has('WEBGL_multisampled_render_to_texture')) return;
  target.resolveDepthBuffer = false;
  const notes = renderer.properties.get(target) as { __webglDepthbuffer?: WebGLRenderbuffer | null };
  if (notes.__webglDepthbuffer === undefined) notes.__webglDepthbuffer = null;
}

/** A target of which only the depth counts. A card wants a colour with it, so it gets the smallest that there is. */
export function depthTarget(size: number): WebGLRenderTarget {
  return new WebGLRenderTarget(size, size, { format: RedFormat, generateMipmaps: false, depthTexture: new DepthTexture(size, size, UnsignedIntType) });
}

/** The same shadow map as three would make for `PCFShadowMap`. */
export function shadowTarget(size: number): WebGLRenderTarget {
  const target = depthTarget(size);
  const depth = target.depthTexture!;
  depth.name = 'shadowMap';
  depth.format = DepthFormat;
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = depth.magFilter = LinearFilter;
  return target;
}
