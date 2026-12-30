/** Instanced geometry in one interleaved buffer: many effects, one draw call, one upload. */
import {
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type BufferGeometry,
  type Object3D,
  type ShaderMaterial,
} from 'three';
import { LAYER_REFLECT } from '../contracts';
import { whose } from './pool';

/** Attribute names and how many floats each takes per instance. */
export type Layout = Readonly<Record<string, number>>;

export interface BatchOptions {
  name: string;
  /** Vertex data every instance shares. The batch takes ownership of it. */
  shape: BufferGeometry;
  material: ShaderMaterial;
  layout: Layout;
  capacity: number;
  /** How many places at the end others leave to what is the player's own, a third if nothing is said. */
  kept?: number;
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

  constructor(scene: Object3D, { name, shape, material, layout, capacity, order, reflect }: BatchOptions) {
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(shape.index);
    for (const [key, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(key, attribute);
    this.stride = Object.values(layout).reduce((sum, size) => sum + size, 0);
    this.capacity = capacity;
    this.data = new Float32Array(capacity * this.stride);
    this.buffer = new InstancedInterleavedBuffer(layout.aSlot ? this.data.slice() : this.data, this.stride);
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
  private readonly upload = { start: 0, count: 0 };
  private count = 0;
  /** Up to here others may fill it. */
  private readonly open: number;

  constructor(scene: Object3D, options: BatchOptions) {
    super(scene, options);
    this.open = options.capacity - (options.kept ?? Math.ceil(options.capacity / 3));
  }

  /** Start of the next instance in `data`. Writes past the capacity fall outside the array and are dropped. */
  next(): number {
    return this.count < (whose.own ? this.capacity : this.open) ? this.count++ * this.stride : this.data.length;
  }

  flush(): void {
    if (this.count) {
      // Live data always starts at zero. An undrawn frame supersedes the last prefix.
      this.upload.count = this.count * this.stride;
      this.buffer.clearUpdateRanges();
      this.buffer.updateRanges.push(this.upload);
      this.buffer.needsUpdate = true;
    }
    this.show(this.count);
    this.count = 0;
  }
}

/**
 * Written once per instance and animated by the shader from its birth time.
 * For particles by the hundred. New ones overwrite the oldest, but nobody else's one that is his own.
 */
export class RingBatch extends InstancedDraw {
  private readonly expiry: Float64Array | null;
  private scanAt = 0;
  private compacted = false;
  private drawn = 0;
  constructor(scene: Object3D, options: BatchOptions) {
    super(scene, options);
    this.expiry = options.layout.aSlot ? new Float64Array(this.capacity) : null;
    this.his = new Float64Array(this.capacity);
  }
  private head = 0;
  private fresh = 0;
  private lastDeath = -1;
  /** When each of his own is over, and the time of the last picture. */
  private readonly his: Float64Array;
  private now = 0;
  /** Only this prefix can contain live particles before the ring wraps. */
  private written = 0;

  next(death: number): number {
    if (!whose.own && this.his[this.head] > this.now) return this.data.length;
    this.his[this.head] = whose.own ? death : 0;
    const at = this.head * this.stride;
    if (this.expiry) {
      this.expiry[this.head] = death;
      // aSlot is always last. Preserve procedural seeds when draw IDs move.
      this.data[at + this.stride - 1] = this.head;
    }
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
    this.now = now;
    const deaths = this.expiry;
    if (deaths) {
      if (now >= this.lastDeath || !this.written) {
        this.head = this.written = this.fresh = this.drawn = 0;
        this.compacted = false;
        this.scanAt = 0;
        this.show(0);
        return;
      }
      const output = this.buffer.array as Float32Array;
      if (this.written >= 64 && now >= this.scanAt) {
        this.scanAt = now + .12;
        let dead = 0;
        for (let i=0; i<this.written; i++) if (deaths[i] < now - .001) dead++;
        const compact = dead * 3 >= this.written;
        if (compact || this.compacted) this.fresh = this.written;
        this.compacted = compact;
      }
      if (this.fresh && !this.compacted) {
        // Dense bursts still upload only the part written since the last draw.
        const first = (this.head - this.fresh + this.capacity) % this.capacity;
        let left = this.fresh;
        for (let start = first; left; start = 0) {
          const n = Math.min(left, this.capacity - start);
          const from = start * this.stride, end = (start + n) * this.stride;
          for (let k = from; k < end; k++) output[k] = this.data[k];
          this.buffer.addUpdateRange(from, end - from);
          left -= n;
        }
        this.drawn = this.written;
        this.buffer.needsUpdate = true;
        this.fresh = 0;
      }
      if (this.fresh) {
        let out = 0;
        for (let i=0; i<this.written; i++) {
          if (this.compacted && deaths[i] < now - .001) continue;
          const start = i * this.stride;
          for (let j=0;j<this.stride;j++) output[out++] = this.data[start+j];
        }
        this.drawn = out / this.stride;
        this.buffer.addUpdateRange(0,out);
        this.buffer.needsUpdate = true;
        this.fresh = 0;
      }
      this.show(this.drawn);
      return;
    }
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
