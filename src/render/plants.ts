/**
 * What grows in each season. Every season has shapes of its own, put together from blades that are drawn here and from the
 * models that are there: young grass and bamboo shoots, ferns and reeds, straw and silver grass, twigs under snow. None of
 * them has a colour that means something in a fight. On its vertices each carries how far it gives way to the wind (uv.x)
 * and which of its leaves moves when (uv.y), as stylize() wants it.
 */
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils, Matrix4, Vector3 } from 'three';
import { flags } from '../flags';
import type { BiomeId } from '../game/types';
import { blossoms } from './blossoms';
import type { AssetLibrary, AssetName, QualityLevel, RenderContext } from './contracts';

/** What covers the ground, no higher than a knee, and what stands up to the chest. */
export type Growth = 'low' | 'tall';
/** Of all that grows on the ground, the share that each level shows. All of them show the same ones first. */
export const DENSITY: Record<QualityLevel, number> = { high: 1, medium: 0.75, low: 0.5 };

const TAU = Math.PI * 2;
const linear = (hex: number) => new Color(hex);

/** One leaf, stalk or twig: a strip that rises from its foot and leans over. */
interface Blade {
  /** Where its foot is, x and z. */
  foot?: readonly [number, number];
  /** Metres above the ground at which it begins. */
  from?: number;
  /** The way it leans, how far its tip gets, and how high it ends. */
  way: number;
  reach: number;
  high: number;
  /** 0 grows straight, 1 has its tip level, more lets it hang. */
  droops?: number;
  /** Metres across at its widest, and the share of its length at which that is. */
  wide: number;
  widest?: number;
  /** Cut in on both sides at every other step, as a frond is. */
  ragged?: boolean;
  colours: readonly [foot: Color, tip: Color];
  steps?: number;
  /** Metres the tip gives way, as a share of what the material allows. */
  gives?: number;
}

const at = new Vector3();
const facing = new Vector3();
const tint = new Color();

/** Puts blades, flowers and models together to one shape. */
class Sketch {
  private readonly places: number[] = [];
  private readonly normals: number[] = [];
  private readonly sways: number[] = [];
  private readonly colours: number[] = [];
  private readonly faces: number[] = [];
  /** `gives`: how readily all of it bends. */
  constructor(
    private seed: number,
    private readonly gives: number,
  ) {}
  /** Its own row of chance, so nothing else is dealt anew by it. */
  any(from = 0, to = 1): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
    return from + ((this.seed >>> 0) / 4294967296) * (to - from);
  }
  private corner(p: Vector3, normal: Vector3, colour: Color, gives: number, phase: number): number {
    p.toArray(this.places, this.places.length);
    normal.toArray(this.normals, this.normals.length);
    colour.toArray(this.colours, this.colours.length);
    this.sways.push(gives * this.gives, phase);
    return this.places.length / 3 - 1;
  }
  blade({ foot: [x, z] = [0, 0], from = 0, way, reach, high, droops = 0.4, wide, widest = 0.25, ragged, colours, steps = 2, gives = 1 }: Blade): this {
    const [sin, cos] = [Math.sin(way), Math.cos(way)];
    const phase = this.any();
    let left = -1;
    let right = -1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      at.set(x + sin * reach * t ** 1.5, from + high * t * (1 + droops * (1 - t)), z + cos * reach * t ** 1.5);
      // Lit as part of the tuft it grows in, from above more than from its own side.
      facing.set(sin * (0.3 + 0.5 * t), 0.9, cos * (0.3 + 0.5 * t)).normalize();
      tint.lerpColors(colours[0], colours[1], t);
      const bends = gives * t ** 1.6;
      if (i === steps) {
        const tip = this.corner(at, facing, tint, bends, phase);
        this.faces.push(left, right, tip);
        break;
      }
      const half = (wide / 2) * (t < widest ? 0.55 + 0.45 * (t / widest) : 1 - (t - widest) / (1 - widest));
      const cut = ragged && i % 2 ? 0.5 : 1;
      const [dx, dz] = [cos * half * cut, -sin * half * cut];
      const a = this.corner(at.set(at.x - dx, at.y, at.z - dz), facing, tint, bends, phase);
      const b = this.corner(at.set(at.x + 2 * dx, at.y, at.z + 2 * dz), facing, tint, bends, phase);
      if (i) this.faces.push(left, right, a, right, b, a);
      [left, right] = [a, b];
    }
    return this;
  }
  /** A flower that looks up, with `petals` of one face pair each. */
  flower(x: number, y: number, z: number, size: number, petals: number, colour: Color, heart: Color, gives: number): this {
    const phase = this.any();
    const turn = this.any(0, TAU);
    facing.set(0.1, 1, 0.25).normalize();
    const middle = this.corner(at.set(x, y, z), facing, heart, gives, phase);
    for (let i = 0; i < petals; i++) {
      const petal = (share: number, far: number, up: number) => {
        const a = turn + ((i + share) / petals) * TAU;
        return this.corner(at.set(x + Math.sin(a) * size * far, y + size * up, z + Math.cos(a) * size * far), facing, colour, gives, phase);
      };
      const [a, b, c] = [petal(0.08, 0.62, 0.12), petal(0.5, 1, 0.3), petal(0.92, 0.62, 0.12)];
      this.faces.push(middle, a, b, middle, b, c);
    }
    return this;
  }
  /** Snow or moss: a flat heap with a soft rim. */
  heap(x: number, y: number, z: number, wide: number, high: number, sides: number, top: Color, rim: Color): this {
    const middle = this.corner(at.set(x, y + high, z), facing.set(0, 1, 0), top, 0, 0);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      const far = wide * this.any(0.75, 1.1);
      this.corner(at.set(x + Math.sin(a) * far, y, z + Math.cos(a) * far), facing.set(Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6), rim, 0, 0);
      this.faces.push(middle, middle + 1 + i, middle + 1 + ((i + 1) % sides));
    }
    return this;
  }
  /**
   * A model that is there already, with as much give as its height, or its file, says. `dye` may move its corners, too.
   * `opens`: a flower that everybody looks into. Its file has the normals of the outside, and what is drawn with `softNormals`
   * turns none round for a face seen from behind, so they are made to look up here.
   */
  model(shape: BufferGeometry, place: Matrix4, dye: (colour: Color, corner: Vector3) => void, gives: number, opens = false): this {
    const [position, normal, color, uv] = ['position', 'normal', 'color', 'uv'].map((name) => shape.getAttribute(name));
    const first = this.places.length / 3;
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i);
      facing.fromBufferAttribute(normal, i).transformDirection(place);
      if (opens && facing.y < 0) facing.negate();
      tint.fromBufferAttribute(color, i);
      const bends = uv ? uv.getX(i) : Math.min(1, at.y * at.y);
      dye(tint, at);
      this.corner(at.applyMatrix4(place), facing, tint, gives * bends, uv ? uv.getY(i) : 0);
    }
    const { index } = shape;
    for (let i = 0; i < index!.count; i++) this.faces.push(first + index!.getX(i));
    return this;
  }
  done(): BufferGeometry {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.places, 3));
    shape.setAttribute('normal', new BufferAttribute(Int8Array.from(this.normals, (v) => Math.round(v * 127)), 3, true));
    shape.setAttribute('uv', new Float32BufferAttribute(this.sways, 2));
    shape.setAttribute('color', new BufferAttribute(Uint16Array.from(this.colours, (v) => Math.round(Math.min(1, v) * 65535)), 3, true));
    shape.setIndex(this.faces);
    return shape;
  }
}

const place = (x: number, z: number, scale: number, turn = 0) => new Matrix4().makeRotationY(turn).scale(new Vector3(scale, scale, scale)).setPosition(x, 0, z);
type Models = Pick<AssetLibrary, 'node'>;
const shapeOf = (models: Models, asset: AssetName, node: string) => (models.node(asset, node) as unknown as { geometry: BufferGeometry }).geometry;

/** A ring of blades about one foot. `each` says what the next one is like. */
function tuft(sketch: Sketch, count: number, each: (i: number, way: number) => Omit<Blade, 'way'>): Sketch {
  for (let i = 0; i < count; i++) {
    const way = ((i + sketch.any(-0.3, 0.3)) / count) * TAU;
    sketch.blade({ way, ...each(i, way) });
  }
  return sketch;
}
/** Feet a little apart, on the side that each blade leans to. */
const near = (way: number, far: number): readonly [number, number] => [Math.sin(way) * far, Math.cos(way) * far];

const SPRING = { foot: linear(0x24352c), blade: linear(0x7f9d62), young: linear(0xa9bd7d), white: linear(0xe9e4ea), lilac: linear(0xc3aecb), heart: linear(0xcdb878) };
const SUMMER = { foot: linear(0x14251a), frond: linear(0x3f6a35), light: linear(0x7f9a4c), deep: linear(0x2c4d33) };
/** Greyer than straw is: the low sun of autumn takes most of its green and blue away, and in the colour of straw it would look like embers. */
const AUTUMN = { foot: linear(0x2c2a20), straw: linear(0x959a74), pale: linear(0xb9bd9c), plume: linear(0xd3d6c6), brown: linear(0x5b5743) };
const WINTER = { bark: linear(0x2b2724), twig: linear(0x5b5149), straw: linear(0x8d8470), snow: linear(0xe6eef4), shade: linear(0xa9bccb) };

const LOW: Record<BiomeId, (s: Sketch) => Sketch> = {
  /** Young grass, with windflowers in it. */
  spring(s) {
    tuft(s, 12, (i, way) => ({ foot: near(way, 0.07), reach: s.any(0.12, 0.34), high: s.any(0.18, 0.4), wide: 0.062, colours: [SPRING.foot, i % 3 ? SPRING.blade : SPRING.young] }));
    for (const [x, z, y, colour] of [[0.2, 0.14, 0.3, SPRING.white], [-0.17, 0.1, 0.24, SPRING.lilac]] as const) {
      s.blade({ foot: [x * 0.5, z * 0.5], way: Math.atan2(x, z), reach: Math.hypot(x, z) * 0.5, high: y, droops: 0, wide: 0.018, colours: [SPRING.foot, SPRING.blade], steps: 1 });
      s.flower(x, y, z, 0.062, 5, colour, SPRING.heart, 0.8);
    }
    return s;
  },
  /** Fern: fronds that arch, cut in along their sides. */
  summer(s) {
    return tuft(s, 8, (i) => ({ reach: s.any(0.32, 0.52), high: s.any(0.13, 0.27), droops: 1.5, wide: 0.17, widest: 0.4, ragged: true, steps: 5, colours: [SUMMER.foot, i % 2 ? SUMMER.frond : SUMMER.light] }));
  },
  /** Dry grass that the wind has laid over, with a few seeds left. */
  autumn(s) {
    tuft(s, 14, (i, way) => {
      // All of it lies the way the wind has blown for weeks.
      const along = 0.5 + 0.5 * Math.cos(way - 1.03);
      return { foot: near(way, 0.07), reach: 0.12 + 0.3 * along * s.any(0.7, 1), high: s.any(0.16, 0.34), droops: 0.9, wide: 0.042, colours: [AUTUMN.foot, i % 3 ? AUTUMN.straw : AUTUMN.pale] };
    });
    for (const [x, z, y] of [[0.16, 0.06, 0.31], [0.04, 0.13, 0.26]]) {
      s.blade({ way: Math.atan2(x, z), reach: Math.hypot(x, z), high: y, droops: 0.2, wide: 0.014, colours: [AUTUMN.foot, AUTUMN.straw], steps: 1 });
      s.blade({ foot: [x * 0.8, z * 0.8], from: y * 0.82, way: 1.03, reach: 0.13, high: 0.05, droops: 1.6, wide: 0.05, widest: 0.4, colours: [AUTUMN.pale, AUTUMN.plume] });
    }
    return s;
  },
  /** Stubble that sticks out of the snow, some of it broken, with frost on its tips. */
  winter(s) {
    return tuft(s, 13, (i, way) => ({ foot: near(way, s.any(0.03, 0.16)), reach: s.any(0.06, 0.26), high: s.any(0.12, 0.36), droops: i % 4 ? 0.1 : 1.8, wide: 0.034, gives: 0.4, colours: [i % 2 ? WINTER.bark : WINTER.straw, i % 3 ? WINTER.snow : WINTER.straw] }));
  },
};

const TALL: Record<BiomeId, (s: Sketch, models: Models) => Sketch> = {
  /** Bamboo shoots, still in their sheaths, among the first long blades. */
  spring(s, models) {
    const shoot = shapeOf(models, 'grove', 'bamboo_shoot');
    const green = (c: Color, { y }: Vector3) => c.lerp(SPRING.blade, 0.25 + 0.3 * Math.min(1, y / 0.6));
    s.model(shoot, place(0, 0, 1.45), green, 0.12).model(shoot, place(0.24, 0.13, 0.95, 2.1), green, 0.12);
    return tuft(s, 8, (i, way) => ({ foot: near(way, 0.12), reach: s.any(0.18, 0.4), high: s.any(0.42, 0.72), droops: 0.5, wide: 0.05, colours: [SPRING.foot, i % 2 ? SPRING.blade : SPRING.young] }));
  },
  /** The reeds as they stand by the pond, at their greenest. */
  summer(s, models) {
    const green = (c: Color, { y }: Vector3) => c.lerp(y > 0.45 ? SUMMER.light : SUMMER.deep, 0.5);
    s.model(shapeOf(models, 'props', 'reeds'), place(0, 0, 1), green, 1);
    return tuft(s, 6, (_, way) => ({ foot: near(way, 0.1), reach: s.any(0.3, 0.5), high: s.any(0.3, 0.5), droops: 1.1, wide: 0.1, widest: 0.4, steps: 3, colours: [SUMMER.foot, SUMMER.frond] }));
  },
  /** Silver grass: long blades that hang over, and pale plumes above them that all point with the wind. */
  autumn(s) {
    tuft(s, 15, (i, way) => ({ foot: near(way, 0.08), reach: s.any(0.32, 0.58), high: s.any(0.42, 0.72), droops: 1.2, wide: 0.036, steps: 3, colours: [AUTUMN.foot, i % 3 ? AUTUMN.straw : AUTUMN.brown] }));
    for (let i = 0; i < 7; i++) {
      const way = s.any(0, TAU);
      const lean = s.any(0.12, 0.3);
      const high = s.any(0.85, 1.12);
      s.blade({ way, reach: lean, high, droops: 0.1, wide: 0.02, colours: [AUTUMN.brown, AUTUMN.straw], steps: 2 });
      const [x, z] = near(way, lean * 0.92);
      for (const [side, long] of [[-0.35, 0.2], [0.1, 0.27], [0.5, 0.18]])
        s.blade({ foot: [x, z], from: high * 0.9, way: 1.03 + side, reach: long, high: 0.09, droops: 2.4, wide: 0.06, widest: 0.45, colours: [AUTUMN.pale, AUTUMN.plume], gives: 1.2 });
    }
    return s;
  },
  /** A bare bush. Snow lies wherever a twig forks. */
  winter(s) {
    for (let i = 0; i < 6; i++) {
      const way = ((i + s.any(-0.3, 0.3)) / 6) * TAU;
      const [reach, high] = [s.any(0.2, 0.42), s.any(0.5, 0.9)];
      s.blade({ way, reach, high, droops: 0.25, wide: 0.034, widest: 0.05, colours: [WINTER.bark, WINTER.twig], gives: 0.35 });
      for (const [share, side] of [[0.5, 0.8], [0.72, -0.7]]) {
        const [x, z] = near(way, reach * share ** 1.5);
        const y = high * share * (1 + 0.25 * (1 - share));
        s.blade({ foot: [x, z], from: y, way: way + side, reach: 0.2, high: 0.2, droops: 0.2, wide: 0.02, widest: 0.05, colours: [WINTER.twig, WINTER.twig], steps: 1, gives: 0.35 });
        s.heap(x, y - 0.012, z, 0.055, 0.04, 4, WINTER.snow, WINTER.shade);
      }
    }
    return tuft(s, 7, (_, way) => ({ foot: near(way, 0.14), reach: s.any(0.08, 0.2), high: s.any(0.14, 0.3), droops: 0.1, wide: 0.03, steps: 1, gives: 0.3, colours: [WINTER.bark, WINTER.straw] }));
  },
};

/** A stalk out of the water that has broken over and lets its head hang. */
const broken = (s: Sketch, way: number, high: number, stalk: Color, head: Color) => {
  const [x, z] = near(way, 0.05);
  s.blade({ foot: [x, z], way, reach: 0.1, high, droops: 0.1, wide: 0.022, colours: [WINTER.bark, stalk], gives: 0.2 });
  const [a, b] = near(way, 0.15);
  s.blade({ foot: [a - x * 0.4, b - z * 0.4], from: high * 1.02, way: way + 0.3, reach: 0.17, high: -0.12, droops: -0.6, wide: 0.024, colours: [stalk, stalk], gives: 0.2 });
  return s.blade({ foot: near(way + 0.12, 0.27), from: high * 1.02 - 0.12, way: way + 0.4, reach: 0.05, high: -0.14, droops: 0, wide: 0.13, widest: 0.45, colours: [stalk, head], gives: 0.2 });
};
/** The flower as it comes from its file, or that much brighter. Its heart is the yellow of a warning there, and is paler here. */
const petals = (red = 1, green = red, blue = red) => (c: Color) => {
  if (c.b < 0.5 * c.g) c.lerp(SPRING.heart, 0.75);
  else c.setRGB(c.r * red, c.g * green, c.b * blue);
};
/** The same flower with nothing but a paler heart. */
export const calmer = (flower: BufferGeometry): BufferGeometry => repainted(flower, petals());
const PETALS = { pink: linear(0xe7b7c6), white: linear(0xf2e6ea) };

/** What a lotus sends up out of the water, by season. There are three kinds of each, for plants that stand side by side. */
const LOTUS: Record<BiomeId, (s: Sketch, models: Models, kind: number) => Sketch> = {
  /** A flower, or young leaves that are still rolled up. */
  spring(s, models, kind) {
    if (!kind) return s.model(shapeOf(models, 'props', 'lotus_flower'), place(0, 0, 1), petals(), 0, true);
    for (let i = 0; i < 1 + kind; i++)
      s.blade({ foot: near(i * 2.4, 0.12 * i), way: i * 2.1, reach: 0.05, high: s.any(0.2, 0.36), droops: 0.1, wide: 0.06, widest: 0.66, colours: [SPRING.foot, SPRING.young], steps: 3, gives: 0.25 });
    return s;
  },
  /** Flowers that have opened wide, and buds and a high leaf among them. */
  summer(s, models, kind) {
    // The light of summer is green and would take their pink away.
    if (kind < 2) return s.model(shapeOf(models, 'props', 'lotus_flower'), place(0, 0, kind ? 1.2 : 1.55), kind ? petals(1.8, 1.5, 1.8) : petals(1.6, 1, 1.5), 0, true);
    s.blade({ way: 0.4, reach: 0.08, high: 0.46, droops: 0, wide: 0.02, colours: [SUMMER.foot, SUMMER.frond], steps: 1, gives: 0.25 });
    for (const way of [0, 2.1, 4.2]) s.blade({ foot: near(0.4, 0.075), from: 0.43, way, reach: 0.02, high: 0.15, droops: 0, wide: 0.08, widest: 0.35, colours: [PETALS.pink, PETALS.white], gives: 0.2 });
    return s;
  },
  /** Seed heads, and leaves that have let go. */
  autumn(s, _, kind) {
    if (kind === 2) return broken(s, 1.4, 0.3, AUTUMN.brown, AUTUMN.straw);
    for (let i = 0; i <= kind; i++) {
      const [x, z] = near(i * 2.6 + 0.5, 0.13 * i);
      const high = s.any(0.32, 0.5);
      s.blade({ foot: [x, z], way: i * 2.6, reach: 0.06, high, droops: 0, wide: 0.022, colours: [AUTUMN.foot, AUTUMN.brown], steps: 1, gives: 0.25 });
      const [a, b] = near(i * 2.6, 0.06);
      s.heap(x + a, high + 0.015, z + b, 0.075, 0.018, 7, AUTUMN.straw, AUTUMN.brown).heap(x + a, high + 0.012, z + b, 0.07, -0.1, 7, AUTUMN.foot, AUTUMN.brown);
    }
    return s;
  },
  /** What the frost has left standing in the ice. */
  winter(s, _, kind) {
    broken(s, kind * 2.1, s.any(0.24, 0.42), WINTER.twig, WINTER.straw);
    return kind ? broken(s, kind * 2.1 + 2.4, s.any(0.16, 0.3), WINTER.twig, WINTER.bark) : s;
  },
};
/** How large its leaves on the water are, and what becomes of them. In winter there are none. */
const PADS: Partial<Record<BiomeId, { size: number; dye: (c: Color, corner: Vector3) => void }>> = {
  spring: { size: 0.95, dye: (c) => c.lerp(SPRING.blade, 0.12) },
  summer: { size: 1.22, dye: (c) => c.lerp(SUMMER.frond, 0.3) },
  autumn: {
    size: 0.9,
    // They dry from the rim inwards, and roll up there.
    dye(c, corner) {
      const rim = Math.hypot(corner.x, corner.z) / 0.4;
      c.lerp(rim > 0.6 ? AUTUMN.brown : AUTUMN.straw, Math.min(0.85, 0.35 + 0.5 * rim));
      corner.y += 0.09 * Math.max(0, rim - 0.55) ** 2 * (1.4 + Math.sin(3 * Math.atan2(corner.x, corner.z)));
    },
  },
};

const SEEDS: Record<BiomeId, number> = { spring: 11, summer: 23, autumn: 37, winter: 53 };

/** The shape of a plant in its season. Whoever asks owns it. */
export function plantOf(models: Models, season: BiomeId, growth: Growth): BufferGeometry {
  const sketch = growth === 'low' ? new Sketch(SEEDS[season], 0.42) : new Sketch(SEEDS[season] * 7, 1);
  return (growth === 'low' ? LOW[season](sketch) : TALL[season](sketch, models)).done();
}

/** One of the three kinds of lotus that there are in a season, without its leaves on the water; and those, where it has any. */
export const lotusOf = (models: Models, season: BiomeId, kind: number): BufferGeometry => LOTUS[season](new Sketch(SEEDS[season] * 3 + kind, 1), models, kind).done();
export function padsOf(models: Models, season: BiomeId): BufferGeometry | undefined {
  const pads = PADS[season];
  return pads && new Sketch(1, 0).model(shapeOf(models, 'props', 'lotus_pad'), place(0, 0, pads.size), pads.dye, 0).done();
}

/** Metres that the top of a tall plant gives way to a wind of strength 1. */
export const PLANT_WIND = 0.34;

/** A tuft of the model that is this high counts as a low plant at its own size, which then stands this much deeper in the bank, both in metres. */
const TUFT = { high: 0.3, sinks: 0.08 };
/** Where a model that holds a whole bank of grass has its tufts, and how large a low plant is that stands there instead. */
export function tuftsOf(grass: BufferGeometry): { at: Vector3; size: number }[] {
  const position = grass.getAttribute('position');
  const { index } = grass;
  const tufts: { at: Vector3; high: number }[] = [];
  const foot = new Vector3();
  for (let i = 0; i < index!.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index!.getX(i + k)).sort((a, b) => position.getY(a) - position.getY(b));
    foot.fromBufferAttribute(position, corners[0]);
    let tuft = tufts.find(({ at: { x, z } }) => Math.hypot(foot.x - x, foot.z - z) < 0.45);
    if (!tuft) tufts.push((tuft = { at: foot.clone(), high: 0 }));
    tuft.at.y = Math.min(tuft.at.y, foot.y);
    tuft.high = Math.max(tuft.high, position.getY(corners[2]) - tuft.at.y);
  }
  return tufts.map(({ at, high }) => ({ at: at.setY(at.y - TUFT.sinks), size: MathUtils.clamp(high / TUFT.high, 0.7, 1.5) }));
}

/** A shape in other colours, which shares all else with the first. */
function repainted(shape: BufferGeometry, dye: (c: Color) => void): BufferGeometry {
  const from = shape.getAttribute('color');
  // As many numbers as the file has for each of them. With fewer it would need a program of its own.
  const each = from.itemSize;
  const colours = new Uint16Array(from.count * each).fill(65535);
  for (let i = 0; i < from.count; i++) {
    dye(tint.fromBufferAttribute(from, i));
    colours.set([tint.r, tint.g, tint.b].map((v) => Math.round(v * 65535)), i * each);
  }
  const shared = new BufferGeometry().setIndex(shape.index);
  for (const [name, attribute] of Object.entries(shape.attributes)) shared.setAttribute(name, attribute);
  return shared.setAttribute('color', new BufferAttribute(colours, each, true));
}

/** From the shade within a crown to its edge against the sky. */
const OCHRE = [linear(0x2e2114), linear(0x71511f), linear(0xac8436), linear(0xdcc27a)];

/**
 * The leaves of autumn, by how light they were: ochre and gold. Red means danger on the ground, so nothing that falls or
 * grows there may have it.
 */
export const ochre = (shape: BufferGeometry): BufferGeometry =>
  repainted(shape, (c) => {
    const light = Math.min(0.999, Math.max(c.r, c.g, c.b) ** (1 / 2.2)) * (OCHRE.length - 1);
    const k = Math.floor(light);
    c.lerpColors(OCHRE[k], OCHRE[k + 1], light - k);
  });

/** A crown in the colours it has here, by the name of its model. */
export const crownOf = (shape: BufferGeometry, name: string): BufferGeometry =>
  name.includes('autumn') ? ochre(shape) : name.includes('spring') && flags.blossoms ? blossoms(shape) : shape;

/** A leaf that comes off its tree and is carried by the wind. */
export function leafOf({ assets, env }: Pick<RenderContext, 'assets' | 'env'>, node: string): BufferGeometry {
  const { geometry } = assets.parts('trees', node)[0];
  return env.air && node === 'leaf_autumn' ? ochre(geometry) : geometry;
}
