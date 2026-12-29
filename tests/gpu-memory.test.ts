/** The estimate adds up what a page asks the graphics card for. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUDGET_WINDOW, GpuMemory, MEMORY_BUDGET, memoryNote, textureBytes } from '../src/render/gpuMemory';
import { QUALITY } from '../src/render/quality';

const RGBA8 = 0x8058,
  RGBA16F = 0x881a,
  DEPTH24 = 0x81a6;

/** A card that only remembers what is bound. Its numbers are those of WebGL. */
function card() {
  const bound = new Map<number, object | null>();
  const gl = {
    ...{ ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893, UNIFORM_BUFFER: 0x8a11, RENDERBUFFER: 0x8d41 },
    ...{ ARRAY_BUFFER_BINDING: 0x8894, ELEMENT_ARRAY_BUFFER_BINDING: 0x8895, UNIFORM_BUFFER_BINDING: 0x8a28, RENDERBUFFER_BINDING: 0x8ca7 },
    ...{ TEXTURE_2D: 0x0de1, TEXTURE_3D: 0x806f, TEXTURE_2D_ARRAY: 0x8c1a, TEXTURE_CUBE_MAP: 0x8513 },
    ...{ TEXTURE_CUBE_MAP_POSITIVE_X: 0x8515, TEXTURE_CUBE_MAP_NEGATIVE_Z: 0x851a },
    ...{ TEXTURE_BINDING_2D: 0x8069, TEXTURE_BINDING_3D: 0x806a, TEXTURE_BINDING_2D_ARRAY: 0x8c1d, TEXTURE_BINDING_CUBE_MAP: 0x8514 },
    drawingBufferWidth: 100,
    drawingBufferHeight: 50,
    getContextAttributes: () => ({ depth: false, stencil: false }),
    isContextLost: () => false,
    getParameter: (what: number) => bound.get(what) ?? null,
    bufferData: vi.fn(() => 'done'),
    texStorage2D() {},
    texImage2D() {},
    generateMipmap() {},
    renderbufferStorageMultisample() {},
    framebufferTexture2D() {},
    deleteTexture() {},
    deleteBuffer() {},
    deleteRenderbuffer() {},
  };
  const memory = new GpuMemory(gl as unknown as WebGL2RenderingContext);
  const bind = (what: number, thing: object = {}) => (bound.set(what, thing), thing);
  /** Without the picture on the screen. */
  const sums = () => {
    const { textures, targets, geometry } = memory.report();
    return { textures, targets: Math.max(0, targets - 100 * 50 * 8), geometry };
  };
  return { gl: gl as unknown as WebGL2RenderingContext, bind, memory, sums };
}

/** Lets a test say when the browser collects what nobody deleted. */
function collector() {
  const watched = new Map<object, () => void>();
  vi.stubGlobal(
    'FinalizationRegistry',
    class {
      constructor(private readonly gone: (held: unknown) => void) {}
      register(what: object, held: unknown) {
        watched.set(what, () => this.gone(held));
      }
      unregister(what: object) {
        return watched.delete(what);
      }
    },
  );
  return (what: object) => {
    watched.get(what)?.();
    watched.delete(what);
  };
}

afterEach(() => void vi.unstubAllGlobals());

describe('GPU memory', () => {
  it('counts a buffer by its data or its size, once however often it is filled, until it is deleted', () => {
    const { gl, bind, sums } = card();
    const points = bind(gl.ARRAY_BUFFER_BINDING);
    expect(gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(30), 0)).toBe('done');
    expect(sums().geometry).toBe(120);
    gl.bufferData(gl.ARRAY_BUFFER, 200, 0);
    bind(gl.ELEMENT_ARRAY_BUFFER_BINDING);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(10), 0);
    expect(sums()).toEqual({ textures: 0, targets: 0, geometry: 220 });
    gl.deleteBuffer(points);
    gl.deleteBuffer(points);
    expect(sums().geometry).toBe(20);
  });

  it('knows formats, smaller copies and the six sides of a cube', () => {
    expect(textureBytes(RGBA8, 4, 4)).toBe(64);
    expect(textureBytes(RGBA8, 4, 2, 1, 3)).toBe(4 * (8 + 2 + 1));
    expect(textureBytes(RGBA16F, 8, 8, 6)).toBe(8 * 64 * 6);
    const { gl, bind, sums } = card();
    bind(gl.TEXTURE_BINDING_2D);
    gl.texStorage2D(gl.TEXTURE_2D, 3, RGBA8, 4, 4);
    // Asked for at once, so that filling them adds nothing.
    gl.generateMipmap(gl.TEXTURE_2D);
    expect(sums().textures).toBe(4 * (16 + 4 + 1));
    bind(gl.TEXTURE_BINDING_CUBE_MAP);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, RGBA8, 2, 2);
    expect(sums().textures).toBe(84 + 96);
  });

  it('adds up a texture that is given picture by picture', () => {
    const { gl, bind, sums } = card();
    bind(gl.TEXTURE_BINDING_2D);
    gl.texImage2D(gl.TEXTURE_2D, 0, RGBA8, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texImage2D(gl.TEXTURE_2D, 0, RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { width: 6, height: 2 } as ImageBitmap);
    expect(sums().textures).toBe(48);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.generateMipmap(gl.TEXTURE_2D);
    expect(sums().textures).toBe(64);
  });

  it('counts what is drawn into as a target, with all its samples', () => {
    const { gl, bind, memory, sums } = card();
    const map = bind(gl.TEXTURE_BINDING_2D);
    gl.texStorage2D(gl.TEXTURE_2D, 1, RGBA16F, 10, 10);
    expect(sums()).toMatchObject({ textures: 800, targets: 0 });
    for (let i = 0; i < 2; i++) gl.framebufferTexture2D(0, 0, gl.TEXTURE_2D, map, 0);
    expect(sums()).toMatchObject({ textures: 0, targets: 800 });
    const depth = bind(gl.RENDERBUFFER_BINDING);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, DEPTH24, 10, 10);
    expect(sums().targets).toBe(800 + 1600);
    const { textures, targets, geometry, total, pixels } = memory.report();
    // The picture on the screen is there twice.
    expect(targets).toBe(2400 + 100 * 50 * 8);
    expect(pixels).toBe(100 * 50);
    expect(total).toBe(textures + targets + geometry);
    gl.deleteRenderbuffer(depth as WebGLRenderbuffer);
    gl.deleteTexture(map);
    expect(sums()).toEqual({ textures: 0, targets: 0, geometry: 0 });
  });

  it('starts at nothing when the context is lost, and does not take away twice what went with it', () => {
    const { gl, bind, memory, sums } = card();
    const old = bind(gl.ARRAY_BUFFER_BINDING);
    gl.bufferData(gl.ARRAY_BUFFER, 500, 0);
    memory.onContextLost();
    expect(sums().geometry).toBe(0);
    bind(gl.ARRAY_BUFFER_BINDING);
    gl.bufferData(gl.ARRAY_BUFFER, 100, 0);
    gl.deleteBuffer(old);
    expect(sums().geometry).toBe(100);
  });

  it('forgets what the browser collects, but takes nothing from a new context for what the old one held', () => {
    const collect = collector();
    const { gl, bind, memory, sums } = card();
    const fill = (bytes: number) => {
      const buffer = bind(gl.ARRAY_BUFFER_BINDING);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, 0);
      return buffer;
    };
    const [first, second, deleted] = [fill(500), fill(300), fill(70)];
    gl.deleteBuffer(deleted);
    collect(deleted);
    collect(first);
    expect(sums().geometry).toBe(300);
    memory.onContextLost();
    const fresh = fill(900);
    collect(second);
    expect(sums().geometry).toBe(900);
    collect(fresh);
    expect(sums().geometry).toBe(0);
  });

  it('puts what is held next to the budget of the level, and says how much is too much', () => {
    const MB = 2 ** 20;
    const held = (total: number, targets = 0, pixels = 1280 * 720) => ({ total: total * MB, targets: targets * MB, pixels });
    expect(MEMORY_BUDGET).toEqual({ high: 450 * MB, medium: 280 * MB, low: 150 * MB });
    expect(memoryNote('low', held(150))).toBe('150 of 150 MB');
    expect(memoryNote('low', held(150 + 2 ** -20))).toBe('150 MB, 1 over budget');
    expect(memoryNote('high', held(500))).toBe('500 MB, 50 over budget');
    // Four times the window of the level: of 80 MB that are drawn into, 60 are only there because of it.
    expect(memoryNote('low', held(210, 80, 2560 * 1440))).toBe('210 of 210 MB');
    expect(memoryNote('low', held(211, 80, 2560 * 1440))).toBe('211 MB, 1 over budget');
    // Fewer pixels than the budget is meant for give nothing back.
    expect(memoryNote('high', held(450, 80, 10))).toBe('450 of 450 MB');
  });

  it('means the budget of each level for a window with as many pixels to its own as the level draws', () => {
    for (const level of ['high', 'medium', 'low'] as const) expect(BUDGET_WINDOW[level][2]).toBe(QUALITY[level].maxDpr);
  });
});
