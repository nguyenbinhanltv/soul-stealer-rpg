/** The dark in the corners lies over what is solid and under all that is see-through. */
import { DepthTexture, Mesh, PerspectiveCamera, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { LAYER_REFLECT } from '../src/render/contracts';
import { Occlusion } from '../src/render/occlusion';

function renderer() {
  const notes = new WeakMap<object, Record<string, unknown>>();
  let frames = 0;
  const gl = {
    READ_FRAMEBUFFER: 1, DRAW_FRAMEBUFFER: 2, COLOR_ATTACHMENT0: 3, DEPTH_ATTACHMENT: 4, TEXTURE_2D: 5, COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256, NEAREST: 6,
    createFramebuffer: vi.fn(() => ({ no: ++frames })),
    deleteFramebuffer: vi.fn((_frame: object) => {}),
    framebufferTexture2D: vi.fn(),
    blitFramebuffer: vi.fn(),
  };
  const properties = {
    get(what: object) {
      if (!notes.has(what)) notes.set(what, {});
      return notes.get(what)!;
    },
    remove: (what: object) => notes.delete(what),
  };
  const targets: unknown[] = [];
  const fake = {
    getContext: () => gl,
    properties,
    state: { bindFramebuffer: vi.fn() },
    initTexture: (texture: object) => (properties.get(texture).__webglTexture ??= {}),
    setRenderTarget: (target: unknown) => void targets.push(target),
    render: vi.fn(),
  };
  return { gl, properties, targets, fake: fake as unknown as WebGLRenderer };
}
const veilOf = (scene: Scene) => scene.children.find((o): o is Mesh<never, ShaderMaterial> => o.name === 'occlusion');

describe('the dark in the corners', () => {
  it('is drawn after what is solid, before all that is see-through, and never for the mirror', () => {
    const occlusion = new Occlusion(renderer().fake), scene = new Scene();
    occlusion.over(scene, new WebGLRenderTarget(64, 32, { samples: 2 }));
    const veil = veilOf(scene)!;
    expect(veil.material.transparent).toBe(true);
    expect(veil.material.depthWrite).toBe(false);
    expect(veil.renderOrder).toBeLessThan(-100);
    expect(veil.layers.isEnabled(LAYER_REFLECT)).toBe(false);
    occlusion.over(scene, new WebGLRenderTarget(64, 32, { samples: 2 }));
    expect(scene.children).toHaveLength(1);
    occlusion.dispose();
    expect(scene.children).toEqual([]);
  });

  it('takes the picture so far, works at half of its size and goes on where it was', () => {
    const { fake, gl, targets, properties } = renderer(),
      occlusion = new Occlusion(fake), scene = new Scene(), camera = new PerspectiveCamera(30, 2, 0.1, 90),
      target = new WebGLRenderTarget(65, 33, { samples: 2 });
    properties.get(target).__webglMultisampledFramebuffer = {};
    properties.get(target.texture).__webglTexture = {};
    occlusion.setSize(65, 33);
    occlusion.over(scene, target);
    const look = () => veilOf(scene)!.onBeforeRender(fake, scene, camera, ...([] as unknown as [never, never, never]));
    look();
    look();
    expect(gl.blitFramebuffer).toHaveBeenCalledTimes(2);
    expect(gl.blitFramebuffer.mock.calls[0]).toEqual([0, 0, 65, 33, 0, 0, 65, 33, 16640, 6]);
    expect(gl.createFramebuffer).toHaveBeenCalledTimes(1);
    const halves = occlusion.passes.map(([, half]) => half);
    expect(halves.map(({ width, height }) => [width, height])).toEqual([[33, 17], [33, 17]]);
    expect(targets.slice(0, 3)).toEqual([...halves, target]);
    // On a fine screen half of it would be more than anybody sees.
    occlusion.setSize(3840, 2160);
    expect(halves.map(({ width, height }) => [width, height])).toEqual([[960, 540], [960, 540]]);
  });

  it('lets go of the framebuffer of the old size with every new one, or its textures would stay on the card', () => {
    const { fake, gl, properties } = renderer(),
      occlusion = new Occlusion(fake), scene = new Scene(), target = new WebGLRenderTarget(64, 32, { samples: 2 });
    properties.get(target).__webglMultisampledFramebuffer = {};
    properties.get(target.texture).__webglTexture = {};
    const depth = occlusion.passes[0][0].uniforms.tDepth.value as DepthTexture;
    // As the renderer does it.
    depth.addEventListener('dispose', () => void properties.remove(depth));
    occlusion.over(scene, target);
    for (const width of [64, 80, 96, 64]) {
      occlusion.setSize(width, 32);
      occlusion.setSize(width, 32);
      veilOf(scene)!.onBeforeRender(fake, scene, new PerspectiveCamera(), ...([] as unknown as [never, never, never]));
    }
    const made = gl.createFramebuffer.mock.results.map(({ value }) => value);
    expect(made).toHaveLength(4);
    expect(gl.deleteFramebuffer.mock.calls.map(([frame]) => frame)).toEqual(made.slice(0, 3));
    occlusion.dispose();
    expect(gl.deleteFramebuffer.mock.calls.map(([frame]) => frame)).toEqual(made);
  });

  it('leaves nothing on the card once it is given up', () => {
    const { fake, gl, properties } = renderer(),
      occlusion = new Occlusion(fake), scene = new Scene(), target = new WebGLRenderTarget(64, 32, { samples: 2 });
    properties.get(target).__webglMultisampledFramebuffer = {};
    occlusion.setSize(64, 32);
    occlusion.over(scene, target);
    veilOf(scene)!.onBeforeRender(fake, scene, new PerspectiveCamera(), ...([] as unknown as [never, never, never]));
    const gone = vi.fn(), [[gather], [soften]] = occlusion.passes;
    for (const [, half] of occlusion.passes) half.addEventListener('dispose', gone);
    (gather.uniforms.tDepth.value as DepthTexture).addEventListener('dispose', gone);
    const shaders = vi.fn();
    for (const material of [gather, soften]) material.addEventListener('dispose', shaders);
    occlusion.rest();
    expect(gone).toHaveBeenCalledTimes(3);
    expect(gl.deleteFramebuffer).toHaveBeenCalledTimes(1);
    expect(veilOf(scene)!.visible).toBe(false);
    // Its shaders stay, for when it comes back.
    expect(shaders).not.toHaveBeenCalled();
  });
});
