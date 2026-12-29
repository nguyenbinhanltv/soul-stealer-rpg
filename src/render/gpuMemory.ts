/**
 * How much memory of the graphics card the page asks for. Browsers do not tell, but every texture, target and buffer
 * is asked for with its size and its format, so the sum follows from that. A driver may round up, and what the browser
 * itself needs is not in it. The profile scripts read the budget from here under Node, so nothing but types is imported.
 */
import type { QualityLevel } from './contracts';

const MB = 2 ** 20;

/** What a level may take, in bytes, in a window of `BUDGET_WINDOW`. More than that is a warning and stops nobody. docs/web-perf-report.md. */
export const MEMORY_BUDGET: Readonly<Record<QualityLevel, number>> = { high: 450 * MB, medium: 280 * MB, low: 150 * MB };
/** Width and height of the window that a budget is meant for, and the largest pixel ratio that the level draws. */
export const BUDGET_WINDOW: Readonly<Record<QualityLevel, readonly [width: number, height: number, ratio: number]>> = {
  high: [1920, 1080, 2],
  medium: [1440, 900, 1.5],
  low: [1280, 720, 1],
};

/** Bytes. What is drawn into, the shadow maps among it, counts as a target and not as a texture. */
export interface MemoryReport {
  textures: number;
  targets: number;
  geometry: number;
  total: number;
  /** Not bytes: how many the picture on the screen has. */
  pixels: number;
}

export const megabytes = (bytes: number) => Math.round(bytes / MB);

/** What the level may take here. In a window larger than its own, what is drawn into may be larger as well, and nothing else. */
export function budgetFor(level: QualityLevel, { targets, pixels }: Pick<MemoryReport, 'targets' | 'pixels'>): number {
  const [width, height, ratio] = BUDGET_WINDOW[level];
  const own = width * height * ratio * ratio;
  return MEMORY_BUDGET[level] + (pixels > own ? targets * (1 - own / pixels) : 0);
}

/** What is held next to what the level may take, in words: the inspector and the profile scripts say the same. */
export function memoryNote(level: QualityLevel, held: Pick<MemoryReport, 'targets' | 'total' | 'pixels'>): string {
  const budget = budgetFor(level, held);
  const over = held.total - budget;
  return over > 0 ? `${megabytes(held.total)} MB, ${Math.max(1, megabytes(over))} over budget` : `${megabytes(held.total)} of ${megabytes(budget)} MB`;
}

type Kind = Exclude<keyof MemoryReport, 'total' | 'pixels'>;
type Sums = Record<Kind, number>;
/** `sums` is where it was counted, and `parts` are the faces and levels of a texture that was given picture by picture. */
type Held = { kind: Kind; bytes: number; readonly sums: Sums; parts?: Map<string, number> };
type Context = WebGL2RenderingContext;

/** Bytes of a pixel, by the number of the format in WebGL. All others take four, as most do. */
const PIXEL: Readonly<Record<number, number>> = {
  0x8229: 1, // R8
  0x822b: 2, // RG8
  0x822d: 2, // R16F
  0x81a5: 2, // DEPTH_COMPONENT16
  0x8d62: 2, // RGB565
  0x1909: 1, // LUMINANCE
  0x1906: 1, // ALPHA
  0x190a: 2, // LUMINANCE_ALPHA
  0x8230: 8, // RG32F
  0x881a: 8, // RGBA16F
  0x881b: 8, // RGB16F, which no card packs tighter
  0x8cad: 8, // DEPTH32F_STENCIL8
  0x8814: 16, // RGBA32F
  0x8815: 16, // RGB32F
};

/** A picture with all of its smaller copies down to one pixel, or with so many of them. */
export function textureBytes(format: number, width: number, height: number, layers = 1, levels = 1): number {
  let pixels = 0;
  for (let i = 0; i < levels; i++) pixels += Math.max(1, width >> i) * Math.max(1, height >> i);
  return pixels * layers * (PIXEL[format] ?? 4);
}

function count(held: Held, bytes: number): void {
  held.sums[held.kind] += bytes - held.bytes;
  held.bytes = bytes;
}

export class GpuMemory {
  private sums: Sums = { textures: 0, targets: 0, geometry: 0 };
  private held = new WeakMap<object, Held>();
  /** three lets go of nothing without saying so, but whatever else does is not to count for ever. */
  private readonly lost = new FinalizationRegistry<Held>((held) => count(held, 0));
  private readonly contexts = new Set<Context>();

  /** Takes a context, or the prototype of all that are still to come, before anything is asked of it. */
  constructor(target: Context) {
    const after = (name: keyof Context, look: (gl: Context, args: any[]) => void) => {
      const call = target[name] as unknown;
      // A test may stand in for the card with less than all of it.
      if (typeof call !== 'function') return;
      Object.defineProperty(target, name, {
        configurable: true,
        writable: true,
        value(this: Context, ...args: unknown[]) {
          const result = call.apply(this, args);
          look(this, args);
          return result;
        },
      });
    };
    const buffer = (gl: Context, point: number) =>
      gl.getParameter(point === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : point === gl.UNIFORM_BUFFER ? gl.UNIFORM_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING);
    after('bufferData', (gl, [point, data]) => this.hold(gl, buffer(gl, point), 'geometry', typeof data === 'number' ? data : (data?.byteLength ?? 0)));

    after('texStorage2D', (gl, [point, levels, format, width, height]) =>
      this.hold(gl, this.texture(gl, point), 'textures', textureBytes(format, width, height, point === gl.TEXTURE_CUBE_MAP ? 6 : 1, levels)));
    after('texStorage3D', (gl, [point, levels, format, width, height, depth]) =>
      this.hold(gl, this.texture(gl, point), 'textures', textureBytes(format, width, height, depth, levels)));
    after('texImage2D', (gl, [point, level, format, ...rest]) => {
      // Either width and height, or something that has them.
      const [width, height] = rest.length > 3 ? rest : [rest[2]?.width, rest[2]?.height];
      this.part(gl, point, level, textureBytes(format, width ?? 0, height ?? 0));
    });
    after('texImage3D', (gl, [point, level, format, width, height, depth]) => this.part(gl, point, level, textureBytes(format, width, height, depth)));
    after('compressedTexImage2D', (gl, [point, level, , , , , data]) => this.part(gl, point, level, data?.byteLength ?? 0));
    after('compressedTexImage3D', (gl, [point, level, , , , , , data]) => this.part(gl, point, level, data?.byteLength ?? 0));
    after('generateMipmap', (gl, [point]) => {
      const parts = this.held.get(this.texture(gl, point) ?? this)?.parts;
      // The copies of a picture take a third of its own size. Where the levels were asked for at once they already count.
      if (parts) for (const [key, bytes] of [...parts]) if (key.endsWith('/0')) this.part(gl, Number(key.split('/')[0]), 1, Math.round(bytes / 3));
    });

    after('renderbufferStorage', (gl, [, format, width, height]) =>
      this.hold(gl, gl.getParameter(gl.RENDERBUFFER_BINDING), 'targets', textureBytes(format, width, height)));
    after('renderbufferStorageMultisample', (gl, [, samples, format, width, height]) =>
      this.hold(gl, gl.getParameter(gl.RENDERBUFFER_BINDING), 'targets', Math.max(1, samples) * textureBytes(format, width, height)));
    after('framebufferTexture2D', (_, [, , , texture]) => this.drawnInto(texture));
    after('framebufferTextureLayer', (_, [, , texture]) => this.drawnInto(texture));

    for (const name of ['deleteTexture', 'deleteBuffer', 'deleteRenderbuffer'] as const) after(name, (_, [gone]) => gone && this.drop(gone));
  }

  report(): MemoryReport {
    const { textures, geometry } = this.sums;
    let { targets } = this.sums;
    let pixels = 0;
    // The picture on the screen: one that is shown, one that is drawn, and what else the context was made with.
    for (const gl of this.contexts) {
      if (gl.isContextLost()) continue;
      const { depth, stencil } = gl.getContextAttributes() ?? {};
      const shown = gl.drawingBufferWidth * gl.drawingBufferHeight;
      targets += shown * (depth || stencil ? 12 : 8);
      pixels += shown;
    }
    return { textures, targets, geometry, total: textures + targets + geometry, pixels };
  }

  /** With the context goes all that it held. The browser may collect it much later: that is taken off the old sums. */
  onContextLost(): void {
    this.held = new WeakMap();
    this.sums = { textures: 0, targets: 0, geometry: 0 };
  }

  private texture(gl: Context, point: number): object | null {
    const cube = point === gl.TEXTURE_CUBE_MAP || (point >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && point <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z);
    return gl.getParameter(
      cube ? gl.TEXTURE_BINDING_CUBE_MAP : point === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D : point === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_2D,
    );
  }

  private hold(gl: Context, what: object | null, kind: Kind, bytes: number): Held | undefined {
    if (!what) return;
    this.contexts.add(gl);
    let held = this.held.get(what);
    if (!held) {
      this.held.set(what, (held = { kind, bytes: 0, sums: this.sums }));
      this.lost.register(what, held, what);
    }
    count(held, bytes);
    return held;
  }

  private part(gl: Context, point: number, level: number, bytes: number): void {
    const what = this.texture(gl, point);
    if (!what) return;
    const parts = this.held.get(what)?.parts ?? new Map<string, number>();
    parts.set(point + '/' + level, bytes);
    this.hold(gl, what, 'textures', [...parts.values()].reduce((sum, n) => sum + n, 0))!.parts = parts;
  }

  private drawnInto(texture: object | null): void {
    const held = texture && this.held.get(texture);
    if (!held || held.kind === 'targets') return;
    const { bytes } = held;
    count(held, 0);
    held.kind = 'targets';
    count(held, bytes);
  }

  private drop(what: object): void {
    const held = this.held.get(what);
    if (!held) return;
    count(held, 0);
    this.held.delete(what);
    this.lost.unregister(what);
  }
}
