/** What the stage of the arena has that no model brings. */
import * as T from 'three';
import { Model } from '../worldModel';
import { tau } from '../shore/ground';

/** Metres from the middle, how near stone is (0 to 1) and how deep it is there, as the shader of the water reads it. */
const around = (r: number): [number, number, number][] => [
  [r - 2, 0.9, 0.1],
  [r + 1, 0.9, 0.1],
  [r + 3, 0.3, 0.4],
  [r + 7, 0, 0.75],
  [60, 0, 0.75],
  [400, 0, 0.75],
];

/** A sheet of ice with a hole where the floor lies. It reaches further than anybody can see. */
export function frozen(radius: number, sides = 72) {
  const rings = around(radius),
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
  DYE = [new T.Color(0x32465f), new T.Color(0x1d2938)];

/** A long narrow cloth on a pole. Nothing is written on it. */
export function banner() {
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
    tint = new T.Color();
  for (let i = 0; i < at.count; i++) {
    const down = T.MathUtils.clamp(0.5 - at.getY(i) / long, 0, 1),
      side = at.getX(i) / wide;
    tint.copy(DYE[0]).lerp(DYE[1], down);
    if (down > 0.86 && down < 0.94) tint.copy(HEM);
    tint.toArray(colors, i * 3);
    // How far the wind moves it, and where in its sway it is.
    uv.setXY(i, down ** 1.4, down * 0.35 + side * 0.06);
  }
  cloth.setAttribute('color', new T.BufferAttribute(colors, 3));
  cloth.translate(wide / 2 + 0.05, tall - 0.3 - long / 2, 0.06);
  return { pole: m.build(), cloth };
}
