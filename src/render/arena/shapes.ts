/** What the stage of the arena has that no model brings. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model } from '../worldModel';
import { tau } from '../shore/ground';

/** Metres from the middle, how near stone is (0 to 1) and how deep it is there, as the shader of the water reads it. */
const around = (r: number, swept: boolean): [number, number, number][] => [
  // Less than none: the wind has swept the ice bare there, so that the pale border lies against the dark.
  [r - 2, swept ? -1.1 : 0.9, 0.1],
  [r + 1, swept ? -1.1 : 0.9, 0.1],
  [r + 3, swept ? 0.1 : 0.3, 0.4],
  [r + 7, 0, 0.75],
  [60, 0, 0.75],
  [400, 0, 0.75],
];

/** A sheet of ice with a hole where the floor lies. It reaches further than anybody can see. `swept`: no snow lies along the floor. */
export function frozen(radius: number, swept = false, sides = 72) {
  const rings = around(radius, swept),
    at: number[] = [],
    data: number[] = [],
    index: number[] = [];
  rings.forEach(([r, shore, depth], k) => {
    for (let i = 0; i <= sides; i++) {
      const a = (tau * i) / sides,
        next = k * (sides + 1) + i,
        last = next - sides - 1;
      at.push(r * Math.sin(a), 0, r * Math.cos(a));
      data.push(shore, depth);
      if (k && i < sides) index.push(last, next, next + 1, last, next + 1, last + 1);
    }
  });
  const sheet = new T.BufferGeometry();
  sheet.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  sheet.setAttribute('normal', new T.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  sheet.setAttribute('uv', new T.Float32BufferAttribute(data, 2));
  sheet.setIndex(index);
  return sheet;
}

/** A flat ring under the joints of the outer stones, as dark as the depth of a joint. */
export function bed(radius: number) {
  const ring = new T.RingGeometry(radius * 0.7, radius + 0.16, 96, 1).rotateX(-Math.PI / 2),
    dark = new Float32Array(ring.getAttribute('position').count * 3).fill(0.21);
  return ring.setAttribute('color', new T.BufferAttribute(dark, 3));
}

const timber = 0x33262a,
  dark = 0x1d1a22,
  bronze = 0x8d6c3e;
const HEM = new T.Color(0xb9b2a2),
  DYE = [new T.Color(0x32465f), new T.Color(0x1d2938)],
  /** The same cloth where a lamp is to be seen on it, and what is painted on it. */
  LIT = [new T.Color(0x45607f), new T.Color(0x263b55)],
  CHALK = new T.Color(0xb9b2a2);

/** One ring drawn with a broad brush, which grows thin and never closes, and three strokes under it. In metres around the middle of the sign. */
function sign(): T.BufferGeometry {
  const at: number[] = [],
    index: number[] = [],
    steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      a = -0.5 + t * tau * 0.93,
      wide = 0.052 * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.78)));
    for (const r of [0.235 - wide, 0.235 + wide * 0.7]) at.push(r * Math.sin(a), r * Math.cos(a), 0);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  for (const [k, half] of [0.2, 0.155, 0.11].entries()) {
    const first = at.length / 3,
      y = -0.44 - k * 0.135;
    at.push(-half, y + 0.024, 0, half, y + 0.036, 0, -half * 0.94, y - 0.026, 0, half * 0.9, y - 0.014, 0);
    index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  shape.setIndex(index);
  return shape;
}

/** A long narrow cloth on a pole. `painted`: with the sign of the arena on it. */
export function banner(painted = false) {
  const tall = 4.4,
    [wide, long] = [0.72, 2.9],
    m = new Model();
  m.rod(timber, [0, -0.3, 0], [0, tall, 0], 0.06, 0.045);
  m.turned(0x6d7078, [[0.34, -0.1], [0.3, 0.12], [0.1, 0.2]]);
  m.rod(dark, [-0.1, tall - 0.28, 0.06], [wide + 0.12, tall - 0.28, 0.06], 0.03);
  m.turned(bronze, [[0.05, tall], [0.09, tall + 0.08], [0.02, tall + 0.24]]);
  const cloth = new T.PlaneGeometry(wide, long, 4, 15),
    at = cloth.getAttribute('position'),
    uv = cloth.getAttribute('uv'),
    colors = new Float32Array(at.count * 3),
    tint = new T.Color(),
    dye = painted ? LIT : DYE;
  /** How far the wind moves a place, and where in its sway it is. */
  const sways = (down: number, side: number): [number, number] => [down ** 1.4, down * 0.35 + side * 0.06];
  for (let i = 0; i < at.count; i++) {
    const down = T.MathUtils.clamp(0.5 - at.getY(i) / long, 0, 1),
      side = at.getX(i) / wide;
    tint.copy(dye[0]).lerp(dye[1], down);
    if (down > 0.86 && down < 0.94) tint.copy(HEM);
    tint.toArray(colors, i * 3);
    uv.setXY(i, ...sways(down, side));
  }
  cloth.setAttribute('color', new T.BufferAttribute(colors, 3));
  let whole: T.BufferGeometry = cloth;
  if (painted) {
    const ink = sign().translate(0, 0.62, 0.014),
      spots = ink.getAttribute('position'),
      moves: number[] = [],
      shade: number[] = [];
    for (let i = 0; i < spots.count; i++) {
      moves.push(...sways(0.5 - spots.getY(i) / long, spots.getX(i) / wide));
      CHALK.toArray(shade, i * 3);
    }
    ink.setAttribute('uv', new T.Float32BufferAttribute(moves, 2));
    ink.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
    ink.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: spots.count }, () => [0, 0, 1]).flat(), 3));
    whole = mergeGeometries([cloth, ink])!;
    cloth.dispose();
    ink.dispose();
  }
  whole.translate(wide / 2 + 0.05, tall - 0.3 - long / 2, 0.06);
  return { pole: m.build(), cloth: whole };
}
