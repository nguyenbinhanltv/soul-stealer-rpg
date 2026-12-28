/** The three brushes of an array master: turned shapes along the line on which a fist holds a hilt, painted by vertex. */
import { Vector3 } from 'three';
import { GRIP, JOINTS } from '../ronin/skeleton.mjs';
import { SLANT } from '../ronin/stance.mjs';

const AROUND = 10;
const hex = (code) => [1, 3, 5].map((i) => (parseInt(code.slice(i, i + 2), 16) / 255) ** 2.2);
const INK = '#141518';

/** Rings from the end of the shaft to the tip: metres from the fist, radius, colour. The same place twice is an edge. */
const shaft = (from, to, radius, color) => [[from, radius, color], [to, radius, color]];
/** Hair that swells, then runs to a point. It is wet with ink from `wet` on. */
function hair(from, length, radius, dry, wet = 0.5) {
  const swell = [[0, 0.62], [0.1, 0.84], [0.24, 1], [0.4, 0.95], [0.55, 0.76], [0.7, 0.5], [0.85, 0.24], [1, 0.015]];
  return swell.map(([t, r]) => [from + t * length, r * radius, t < wet ? dry : INK]);
}
const band = (at, width, radius, color) => [[at, radius * 0.8, color], [at, radius, color], [at + width, radius, color], [at + width, radius * 0.8, color]];
const joint = (at) => [[at - 0.012, 0.0165, '#b79d5c'], [at - 0.004, 0.0205, '#8a7238'], [at + 0.004, 0.0205, '#8a7238'], [at + 0.012, 0.0165, '#c4ac6c']];

const BRUSHES = {
  // Bamboo from the hedge, bound with green cord.
  reed: [
    [-0.46, 0, '#7d6733'], [-0.46, 0.015, '#7d6733'], [-0.45, 0.0175, '#c4ac6c'],
    ...joint(-0.3), ...joint(-0.1), ...joint(0.12), [0.3, 0.017, '#c4ac6c'],
    ...band(0.3, 0.05, 0.0235, '#2f5546'), ...hair(0.35, 0.27, 0.042, '#d9d2bf'),
  ],
  // Black lacquer with bronze, and the sun where the hair begins: it lies heavy in the hand.
  sun: [
    [-0.47, 0, '#a8742c'], [-0.47, 0.02, '#a8742c'], [-0.45, 0.029, '#c08a3a'], [-0.42, 0.029, '#c08a3a'], [-0.4, 0.02, '#a8742c'],
    ...shaft(-0.4, -0.16, 0.0195, '#1d1a1c'), ...band(-0.16, 0.022, 0.026, '#c08a3a'),
    ...shaft(-0.138, 0.13, 0.0195, '#1d1a1c'), ...band(0.13, 0.022, 0.026, '#c08a3a'),
    ...shaft(0.152, 0.27, 0.0205, '#1d1a1c'), [0.275, 0.05, '#c98f38'], [0.285, 0.061, '#e0ad55'], [0.3, 0.061, '#e0ad55'], [0.31, 0.046, '#c98f38'],
    ...band(0.312, 0.04, 0.036, '#8f3b22'), ...hair(0.352, 0.29, 0.058, '#8d6a47', 0.55),
  ],
  // Pale and slim, with a long thin tip: made for quick writing.
  mist: [
    [-0.5, 0, '#7f9fae'], [-0.5, 0.008, '#7f9fae'], [-0.47, 0.02, '#a9c4cf'], [-0.44, 0.008, '#7f9fae'],
    ...shaft(-0.43, 0.26, 0.0135, '#dfe6e4'), ...band(0.0, 0.012, 0.018, '#8fb0be'), ...band(0.2, 0.012, 0.018, '#8fb0be'),
    ...band(0.27, 0.06, 0.0215, '#a9c4cf'), ...hair(0.33, 0.35, 0.032, '#eceae2', 0.45),
  ],
};
export const BRUSH_NAMES = Object.keys(BRUSHES);
/** How far the tip is from the fist. */
export const TIP = 0.62;
/** Where the fist holds it at rest, and the way it points there. */
export const HELD = JOINTS.rightHand.clone().add(GRIP);
export const AHEAD = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), (-SLANT * Math.PI) / 180);

export function brushOf(name) {
  const rings = [...BRUSHES[name]].sort((a, b) => a[0] - b[0]);
  const out = { position: [], normal: [], color: [], index: [] };
  const side = new Vector3(0, 1, 0).cross(AHEAD).normalize();
  const up = new Vector3(0, 1, 0);
  const p = new Vector3();
  const n = new Vector3();
  const add = ([along, radius, color], slope, k) => {
    const a = (k / AROUND) * Math.PI * 2;
    n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
    p.copy(HELD).addScaledVector(AHEAD, along).addScaledVector(n, radius);
    out.position.push(p.x, p.y, p.z);
    n.addScaledVector(AHEAD, slope).normalize();
    out.normal.push(n.x, n.y, n.z);
    out.color.push(...hex(color));
    return out.position.length / 3 - 1;
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const [a, b] = [rings[i], rings[i + 1]];
    const run = b[0] - a[0];
    if (run < 1e-6 && Math.abs(b[1] - a[1]) < 1e-6) continue;
    const slope = run < 1e-6 ? Math.sign(a[1] - b[1]) * 50 : (a[1] - b[1]) / run;
    const [low, high] = [a, b].map((ring) => Array.from({ length: AROUND + 1 }, (_, k) => add(ring, slope, k)));
    for (let k = 0; k < AROUND; k++) {
      if (a[1] > 1e-6) out.index.push(low[k], low[k + 1], high[k]);
      if (b[1] > 1e-6) out.index.push(low[k + 1], high[k + 1], high[k]);
    }
  }
  return out;
}
