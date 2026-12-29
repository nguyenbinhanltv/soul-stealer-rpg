import * as T from 'three';

/** How finely a body is looked at: cells along its longest side. */
const CELLS = 26;
/** Share of that side up to which its own walls take light from it, and how much they take at the most. */
const REACH = 0.3,
  STRENGTH = 0.72;
/** Directions that share the sphere evenly. */
const WAYS = Array.from({ length: 40 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 40,
    around = Math.sqrt(1 - y * y),
    turn = i * 2.399963;
  return new T.Vector3(Math.cos(turn) * around, y, Math.sin(turn) * around);
});

/** Which cells of a box the faces of a body run through. */
class Solid {
  readonly cell: number;
  private readonly low: T.Vector3;
  private readonly size: readonly [number, number, number];
  private readonly full: Uint8Array;
  constructor(at: T.BufferAttribute | T.InterleavedBufferAttribute, index: T.BufferAttribute | null, box: T.Box3) {
    const span = box.getSize(new T.Vector3());
    this.cell = Math.max(span.x, span.y, span.z, 1e-3) / CELLS;
    this.low = box.min.clone().subScalar(this.cell);
    const cells = (length: number) => Math.ceil(length / this.cell) + 3;
    this.size = [cells(span.x), cells(span.y), cells(span.z)];
    this.full = new Uint8Array(this.size[0] * this.size[1] * this.size[2]);
    const [a, b, c, p] = Array.from({ length: 4 }, () => new T.Vector3());
    const count = index?.count ?? at.count;
    for (let i = 0; i < count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(at, index ? index.getX(i + k) : i + k));
      const steps = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (this.cell * 0.7)) || 1;
      for (let u = 0; u <= steps; u++)
        for (let v = 0; v <= steps - u; v++) {
          p.copy(a).multiplyScalar(1 - (u + v) / steps);
          p.addScaledVector(b, u / steps).addScaledVector(c, v / steps);
          this.full[this.at(p.x, p.y, p.z)] = 1;
        }
    }
  }
  private at(x: number, y: number, z: number) {
    const { low, cell, size } = this;
    const i = Math.floor((x - low.x) / cell),
      j = Math.floor((y - low.y) / cell),
      k = Math.floor((z - low.z) / cell);
    return i < 0 || j < 0 || k < 0 || i >= size[0] || j >= size[1] || k >= size[2] ? -1 : (k * size[1] + j) * size[0] + i;
  }
  has(x: number, y: number, z: number) {
    const i = this.at(x, y, z);
    return i >= 0 && this.full[i] === 1;
  }
}

/**
 * How much of the light from all around reaches each corner of a body, 0 to 1, when it stands on ground that lies at
 * `floor`. What takes it away is looked for in coarse cells, so a rock costs about a millisecond and not a second.
 */
export function openness(shape: T.BufferGeometry, floor: number): Float32Array {
  const at = shape.getAttribute('position'),
    normal = shape.getAttribute('normal'),
    box = new T.Box3().setFromBufferAttribute(at as T.BufferAttribute),
    solid = new Solid(at as T.BufferAttribute, shape.index, box),
    { cell } = solid,
    steps = Math.ceil(CELLS * REACH),
    open = new Float32Array(at.count),
    p = new T.Vector3(),
    n = new T.Vector3();
  for (let i = 0; i < at.count; i++) {
    n.fromBufferAttribute(normal, i).normalize();
    // Far enough off its own face not to meet it again.
    p.fromBufferAttribute(at, i).addScaledVector(n, cell * 1.8);
    let taken = 0,
      all = 0;
    for (const way of WAYS) {
      const facing = way.dot(n);
      if (facing < 0.15) continue;
      all += facing;
      for (let s = 0; s <= steps; s++) {
        const y = p.y + way.y * s * cell;
        if (y >= floor && !solid.has(p.x + way.x * s * cell, y, p.z + way.z * s * cell)) continue;
        taken += facing * (1 - s / (steps + 1));
        break;
      }
    }
    open[i] = 1 - (STRENGTH * taken) / all;
  }
  return open;
}

/** Puts that shade on the corners of a body, over the colours it has there or over what `own` says instead. */
export function shade<G extends T.BufferGeometry>(shape: G, floor: number, own?: (corner: number) => number): G {
  const open = openness(shape, floor),
    painted = own ? undefined : shape.getAttribute('color'),
    color = new Float32Array(open.length * 3);
  open.forEach((light, i) => {
    const grey = light * (own?.(i) ?? 1);
    for (let k = 0; k < 3; k++) color[i * 3 + k] = grey * (painted?.getComponent(i, k) ?? 1);
  });
  shape.setAttribute('color', new T.BufferAttribute(color, 3));
  return shape;
}

/** Where something stands: x, z, metres around it, and how much light it takes there. */
export type Rest = readonly [x: number, z: number, radius: number, strength: number];

/** Paints that share of the shade on the ground, which is one flat picture and has no corners of its own. */
export function settleShade(ground: CanvasRenderingContext2D, rests: readonly Rest[]) {
  const spot = document.createElement('canvas'),
    size = (spot.width = spot.height = 64);
  const g = spot.getContext('2d')!,
    soft = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  soft.addColorStop(0, '#0d1016ff');
  soft.addColorStop(0.45, '#0d1016c0');
  soft.addColorStop(1, '#0d101600');
  g.fillStyle = soft;
  g.fillRect(0, 0, size, size);
  for (const [x, z, r, strength] of rests) {
    ground.globalAlpha = strength;
    ground.drawImage(spot, x - r, z - r, 2 * r, 2 * r);
  }
  ground.globalAlpha = 1;
}
