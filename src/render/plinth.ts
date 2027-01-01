/**
 * What the great bell stands on. Its file has a plain round of stone there, which looks unfinished next to the laid stones around it.
 * Here it is a ring of blocks with joints between them, and a lotus carved into the middle. It is as wide and as high as the plain one,
 * and its posts stand where they stood.
 */
import { BufferAttribute, BufferGeometry, Color, MathUtils, Mesh, type Material, type Object3D } from 'three';

const TAU = Math.PI * 2;
/** Metres: the plain one has its top here, and nothing of the posts is as low as its foot. */
const TOP = 0.1,
  FOOT = -0.3;
const BLOCKS = { count: 12, outer: 1.235, inner: 0.82, bevel: 0.035, joint: 0.016, uneven: 0.012, arc: 3 };
const LOTUS = { petals: 12, outer: 0.79, inner: 0.34, wide: 0.165, rise: 0.045 };
/** Light of each part, as a share of the plain stone's. */
const TONE = { bed: 0.3, block: 1.12, side: 0.8, petal: 1.25, edge: 0.7, behind: 0.85, ground: 0.34, heart: 0.95 };

/** What moss makes of the light of a stone. */
const MOSS = [0.86, 1.08, 0.42];

type Point = readonly [x: number, y: number, z: number];

class Chisel {
  readonly at: number[] = [];
  readonly tones: number[] = [];
  /** How much moss is on each corner. */
  readonly moss: number[] = [];
  /** Each corner belongs to one face, so that every edge is as sharp as it was cut. */
  face(points: readonly Point[], tone: number | readonly number[], moss: readonly number[] = []) {
    for (let i = 2; i < points.length; i++)
      for (const k of [0, i - 1, i]) {
        this.at.push(...points[k]);
        this.tones.push(typeof tone === 'number' ? tone : tone[k]);
        this.moss.push(moss[k] ?? 0);
      }
  }
}
const around = (r: number, a: number, y: number): Point => [r * Math.sin(a), y, r * Math.cos(a)];

function carve(): Chisel {
  const c = new Chisel(),
    /** Which block is higher or lighter. Nothing else depends on it. */
    uneven = (i: number, k: number) => MathUtils.euclideanModulo(Math.sin(i * 12.99 + k * 78.23) * 43758.55, 1),
    { count, outer, inner, bevel, joint, arc } = BLOCKS,
    step = TAU / count;
  // What one sees in the joints.
  c.face(Array.from({ length: 24 }, (_, i) => around(outer - 0.05, (TAU * i) / 24, TOP - 0.055)), TONE.bed);
  for (let i = 0; i < count; i++) {
    const y = TOP + (uneven(i, 0) - 0.5) * 2 * BLOCKS.uneven,
      tone = TONE.block * (0.86 + uneven(i, 1) * 0.24),
      from = i * step,
      // Joints are as wide at the inner end of a block as at the outer one.
      edge = (r: number, k: number, set: number) => from + MathUtils.lerp((joint + set) / r, step - (joint + set) / r, k / arc),
      row = (r: number, set: number, h: number) => Array.from({ length: arc + 1 }, (_, k) => around(r, edge(r, k, set), h));
    const top = [...row(outer - bevel, bevel, y), ...row(inner + bevel, bevel, y).reverse()],
      rim = [...row(outer, 0, y - bevel), ...row(inner, 0, y - bevel).reverse()];
    const grown = Math.max(0, uneven(i, 2) - 0.35);
    c.face(top, tone, top.map((_, k) => (k <= arc ? grown * 0.9 : 0)));
    for (let k = 0; k < top.length; k++) {
      const n = (k + 1) % top.length;
      c.face([rim[k], rim[n], top[n], top[k]], [tone * 0.62, tone * 0.62, tone * 1.1, tone * 1.1], [1, 1, 0.9, 0.9].map((v) => v * (k < arc ? grown : 0)));
    }
    const foot = row(outer + 0.02, 0, FOOT);
    for (let k = 0; k < arc; k++) c.face([foot[k], foot[k + 1], rim[k + 1], rim[k]], tone * TONE.side, [0.5, 0.5, 1, 1].map((v) => v * grown));
  }
  const { petals, wide, rise } = LOTUS,
    ground = TOP - 0.03;
  c.face(Array.from({ length: 24 }, (_, i) => around(LOTUS.outer + 0.01, (TAU * i) / 24, ground)), TONE.ground);
  /** A petal with a ridge along its middle, from its root to its tip. */
  const petal = (a: number, out: number, width: number, height: number, tone: number) => {
    const along = [LOTUS.inner, 0.5, 0.64, out - 0.05, out],
      half = [0.07, width * 0.86, width, width * 0.5, 0].map((w) => w / 2),
      ridge = along.map((r, k) => around(r, a, ground + height * [0.9, 1, 0.9, 0.6, 0.2][k])),
      side = (s: number) => along.map((r, k): Point => {
        const [x, , z] = around(r, a, 0);
        return [x + s * half[k] * Math.cos(a), ground + 0.004, z - s * half[k] * Math.sin(a)];
      });
    for (const s of [1, -1]) {
      const low = side(s);
      for (let k = 1; k < along.length; k++) {
        const turn = [low[k - 1], low[k], ridge[k], ridge[k - 1]],
          // Under the bell less light gets in.
          deep = [0.72, 0.86, 1, 1, 1],
          tones = [tone * TONE.edge * deep[k - 1], tone * TONE.edge * deep[k], tone * deep[k], tone * deep[k - 1]];
        c.face(s < 0 ? turn : turn.reverse(), s < 0 ? tones : tones.reverse());
      }
    }
  };
  for (let i = 0; i < petals; i++) petal(((i + 0.5) * TAU) / petals, LOTUS.outer, wide * 1.1, rise * 0.55, TONE.behind);
  for (let i = 0; i < petals; i++) petal((i * TAU) / petals, LOTUS.outer - 0.03, wide, rise, TONE.petal);
  const heart = Array.from({ length: 16 }, (_, i) => around(LOTUS.inner + 0.05, (TAU * i) / 16, TOP + 0.01));
  c.face(heart, TONE.heart * 0.75);
  return c;
}

/** The stone of the rack, as its file has it, without its round and with this one in its place. */
export function plinth(shape: BufferGeometry): BufferGeometry {
  const at = shape.getAttribute('position'),
    normal = shape.getAttribute('normal'),
    colour = shape.getAttribute('color'),
    index = shape.index!,
    /** Corners in one place belong to one stone. */
    places = new Map<string, number>(),
    part = Array.from({ length: at.count }, (_, i) => {
      const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(4)).join();
      return places.get(key) ?? (places.set(key, i), i);
    }),
    root = (i: number): number => (part[i] === i ? i : (part[i] = root(part[i])));
  for (let i = 0; i < index.count; i += 3) for (const k of [1, 2]) part[root(index.getX(i + k))] = root(index.getX(i));
  const low = new Map<number, number>();
  for (let i = 0; i < at.count; i++) low.set(root(i), Math.min(low.get(root(i)) ?? Infinity, at.getY(i)));
  const plain = (i: number) => low.get(root(i))! < 0;

  // As light as the top of the plain one is in the mean.
  const stone = new Color(0, 0, 0),
    c = new Color();
  let tops = 0;
  for (let i = 0; i < at.count; i++)
    if (plain(i) && normal.getY(i) > 0.9) {
      stone.add(c.fromBufferAttribute(colour, i));
      tops++;
    }
  stone.multiplyScalar(1 / Math.max(1, tops));

  const where: number[] = [],
    facing: number[] = [],
    light: number[] = [];
  for (let i = 0; i < index.count; i++) {
    const k = index.getX(i);
    if (plain(k)) continue;
    where.push(at.getX(k), at.getY(k), at.getZ(k));
    facing.push(normal.getX(k), normal.getY(k), normal.getZ(k));
    light.push(colour.getX(k), colour.getY(k), colour.getZ(k), 1);
  }
  const cut = carve(),
    first = where.length;
  for (const v of cut.at) where.push(v);
  cut.tones.forEach((tone, i) => light.push(...stone.toArray().map((v, k) => Math.min(1, v * tone * MathUtils.lerp(1, MOSS[k], cut.moss[i]))), 1));
  for (let i = first; i < where.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = where.slice(i, i + 9),
      u = [bx - ax, by - ay, bz - az],
      v = [cx - ax, cy - ay, cz - az],
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      long = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) facing.push(n[0] / long, n[1] / long, n[2] / long);
  }
  /** Of the same kind as it was, so that it can still be drawn along with others. */
  const like = (old: typeof at, values: number[], size: number) => {
    const array = new (old.array.constructor as Float32ArrayConstructor)(values.length),
      made = new BufferAttribute(array, size, old.normalized);
    for (let i = 0; i < made.count; i++) for (let k = 0; k < size; k++) made.setComponent(i, k, values[i * size + k]);
    return made;
  };
  const count = where.length / 3,
    laid = new BufferGeometry();
  laid.setAttribute('position', like(at, where, 3)).setAttribute('normal', like(normal, facing, 3)).setAttribute('color', like(colour, light, 4));
  return laid.setIndex(new BufferAttribute(new Uint16Array(count).map((_, i) => i), 1));
}

/** Puts it under the bell in a model that has just been loaded. */
export function layPlinth(model: Object3D) {
  model.getObjectByName('bell_rack')?.traverse((o) => {
    if (o instanceof Mesh && (o.material as Material).name === 'M_Stone') o.geometry = plinth(o.geometry);
  });
}
