/** What is drawn into is asked for no larger than it is read. */
import { HalfFloatType, LessEqualCompare, RedFormat, UnsignedInt101111Type, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { lightFormat, shadowTarget, withoutSpareDepth } from '../src/render/targets';

/** A renderer that knows these extensions, and so many samples of packed light. */
function renderer(extensions: string[], samples = 4) {
  const notes = new WeakMap<object, object>();
  return {
    extensions: { has: (name: string) => extensions.includes(name) },
    getContext: () => ({ getInternalformatParameter: () => Int32Array.of(samples) }),
    properties: {
      get(what: object) {
        if (!notes.has(what)) notes.set(what, {});
        return notes.get(what);
      },
    },
  } as unknown as WebGLRenderer;
}

describe('light beyond white', () => {
  const FLOAT = ['EXT_color_buffer_float'];
  it('is packed where there are many pixels', () => {
    expect(lightFormat(renderer(FLOAT), 1920, 1080, 4).type).toBe(HalfFloatType);
    expect(lightFormat(renderer(FLOAT), 2160, 1350, 2).type).toBe(UnsignedInt101111Type);
    expect(lightFormat(renderer(FLOAT), 3840, 2160, 2).type).toBe(UnsignedInt101111Type);
  });
  it('is not where the card cannot draw into it, or not with so many samples', () => {
    expect(lightFormat(renderer([]), 3840, 2160).type).toBe(HalfFloatType);
    expect(lightFormat(renderer(FLOAT, 0), 3840, 2160, 2).type).toBe(HalfFloatType);
    expect(lightFormat(renderer(FLOAT, 0), 3840, 2160).type).toBe(UnsignedInt101111Type);
  });
});

describe('spare depth', () => {
  const notesOf = (r: WebGLRenderer, target: WebGLRenderTarget) => r.properties.get(target) as { __webglDepthbuffer?: unknown };
  it('is not made for a target with samples of its own', () => {
    const [r, target] = [renderer([]), new WebGLRenderTarget(8, 8, { samples: 4 })];
    withoutSpareDepth(r, target);
    expect(notesOf(r, target).__webglDepthbuffer).toBeNull();
    expect(target.resolveDepthBuffer).toBe(false);
  });
  it('stays where it is the only one there is', () => {
    const [r, target] = [renderer([]), new WebGLRenderTarget(8, 8)];
    withoutSpareDepth(r, target);
    expect(notesOf(r, target).__webglDepthbuffer).toBeUndefined();
    const direct = new WebGLRenderTarget(8, 8, { samples: 4 }),
      headset = renderer(['WEBGL_multisampled_render_to_texture']);
    withoutSpareDepth(headset, direct);
    expect(notesOf(headset, direct).__webglDepthbuffer).toBeUndefined();
  });
});

it('gives a shadow map the depth that three compares, and next to no colour', () => {
  const { width, texture, depthTexture } = shadowTarget(1024);
  expect(width).toBe(1024);
  expect(texture.format).toBe(RedFormat);
  expect(depthTexture!.compareFunction).toBe(LessEqualCompare);
});
