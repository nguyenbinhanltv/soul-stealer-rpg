/** Instanced geometry in one interleaved buffer: many effects, one draw call, one upload. */
import {
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type BufferGeometry,
  type Scene,
  type ShaderMaterial,
} from 'three';
import { LAYER_REFLECT } from '../contracts';

/** Attribute names and how many floats each takes per instance. */
export type Layout = Readonly<Record<string, number>>;

export interface BatchOptions {
  name: string;
  /** Vertex data every instance shares. The batch takes ownership of it. */
  shape: BufferGeometry;
  material: ShaderMaterial;
  layout: Layout;
  capacity: number;
  order: number;
  /** Also drawn in the pond. */
  reflect?: boolean;
}

/** What both kinds of batch have in common. */
class InstancedDraw {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** Raw instance values, `stride` floats each. */
  readonly data: Float32Array;
  readonly stride: number;
  readonly capacity: number;
  protected readonly buffer: InstancedInterleavedBuffer;
  private warm = false;

  constructor(scene: Scene, { name, shape, material, layout, capacity, order, reflect }: BatchOptions) {
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(shape.index);
    for (const [key, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(key, attribute);
    this.stride = Object.values(layout).reduce((sum, size) => sum + size, 0);
    this.capacity = capacity;
    this.data = new Float32Array(capacity * this.stride);
    this.buffer = new InstancedInterleavedBuffer(this.data, this.stride);
    this.buffer.setUsage(DynamicDrawUsage);
    let offset = 0;
    for (const [key, size] of Object.entries(layout)) {
      geometry.setAttribute(key, new InterleavedBufferAttribute(this.buffer, size, offset));
      offset += size;
    }
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = `vfx.${name}`;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
    if (reflect) this.mesh.layers.enable(LAYER_REFLECT);
    scene.add(this.mesh);
  }

  protected show(count: number): void {
    // One blank instance goes out with the very first frame, so the driver has
    // built the pipeline before the effect is needed.
    const drawn = count || (this.warm ? 0 : 1);
    this.warm = true;
    this.mesh.visible = drawn > 0;
    this.mesh.geometry.instanceCount = drawn;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Rewritten from scratch every frame. For the few dozen effects whose timing lives in TypeScript. */
export class LiveBatch extends InstancedDraw {
  private count = 0;

  /** Start of the next instance in `data`. Writes past the capacity fall outside the array and are dropped. */
  next(): number {
    return this.count < this.capacity ? this.count++ * this.stride : this.data.length;
  }

  flush(): void {
    if (this.count) {
      this.buffer.addUpdateRange(0, this.count * this.stride);
      this.buffer.needsUpdate = true;
    }
    this.show(this.count);
    this.count = 0;
  }
}

/**
 * Written once per instance and animated by the shader from its birth time.
 * For particles by the hundred. New ones overwrite the oldest.
 */
export class RingBatch extends InstancedDraw {
  private head = 0;
  private fresh = 0;
  private lastDeath = -1;
  /** Only this prefix can contain live particles before the ring wraps. */
  private written = 0;

  next(death: number): number {
    const at = this.head * this.stride;
    if (this.written < this.capacity) this.written++;
    this.head = (this.head + 1) % this.capacity;
    this.fresh = Math.min(this.capacity, this.fresh + 1);
    this.lastDeath = Math.max(this.lastDeath, death);
    return at;
  }

  /** Something has been changed in instances that were there already. */
  touch(): void {
    this.fresh = this.capacity;
  }

  flush(now: number): void {
    if (this.fresh) {
      const first = this.head - this.fresh;
      if (first >= 0) this.buffer.addUpdateRange(first * this.stride, this.fresh * this.stride);
      else {
        this.buffer.addUpdateRange((first + this.capacity) * this.stride, -first * this.stride);
        this.buffer.addUpdateRange(0, this.head * this.stride);
      }
      this.buffer.needsUpdate = true;
      this.fresh = 0;
    }
    // Never move live or delayed instances. Once all are gone the next
    // burst may start at zero instead of drawing thousands of blank slots.
    if (now >= this.lastDeath) this.head = this.written = 0;
    this.show(this.written);
  }
}
