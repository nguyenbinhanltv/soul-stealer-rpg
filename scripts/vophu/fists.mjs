/** The three pairs of gauntlets: a sleeve from the knuckles down the arm, as wide and as deep as it was drawn. */
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';

const outline = JSON.parse(readFileSync(new URL('fists.json', import.meta.url), 'utf8'));
export const FISTS = Object.keys(outline);
/** Metres: where a sleeve begins past the wrist, how broad it is over the hand, and the middle of the forearm. */
const KNUCKLES = 0.714;
const BROAD = 0.107;
const AXIS = { y: 1.33, z: -0.042 };
const AROUND = 20;
/** 2 would be an ellipse. */
const SQUARE = 2.5;
const GAP = 0.0045;
const SHEET = { cell: [224, 336], size: [896, 1024] };

/**
 * One pair: places, normals, colours by place on the sheet, and how far each point follows the hand (1)
 * or the forearm (0). `skin` are the points of his own arms, as if both were the left one, with the same
 * share: a sleeve lies on them everywhere and bends as they do.
 */
export function fistsOf(set, skin) {
  const { front, left } = outline[set];
  const row = FISTS.indexOf(set);
  const last = front.rows.length - 1;
  const metre = BROAD / front.width;
  const long = front.height * metre;
  const middle = ([a, b]) => (a + b) / 2;
  // Both views are measured from the middle of their lower end, where the forearm is.
  const across = (i) => front.rows[i].map((x) => AXIS.z + (x - middle(front.rows[last])) * front.width * metre);
  const deep = (i) => left.rows[i].map((x) => AXIS.y - (x - middle(left.rows[last])) * left.width * metre * (front.height / left.height));
  const spot = (i, angle) => {
    const [z0, z1] = across(i);
    const [y1, y0] = deep(i);
    const bow = (v) => Math.sign(v) * Math.abs(v) ** (2 / SQUARE);
    const z = (z0 + z1) / 2 + ((z1 - z0) / 2) * bow(Math.cos(angle));
    const y = (y0 + y1) / 2 + ((y1 - y0) / 2) * bow(Math.sin(angle));
    return clear(new Vector3(KNUCKLES - (i / last) * long, y, z));
  };
  const about = (p) => Math.atan2(p.y - AXIS.y, p.z - AXIS.z);
  const far = (p) => Math.hypot(p.y - AXIS.y, p.z - AXIS.z);
  /** Pushed out until no skin near it is less than GAP below. */
  const clear = (p) => {
    const angle = about(p);
    let r = far(p);
    for (const { at } of skin) {
      if (Math.abs(at.x - p.x) > 0.014) continue;
      const off = Math.abs(Math.atan2(Math.sin(about(at) - angle), Math.cos(about(at) - angle)));
      if (off < 0.35) r = Math.max(r, far(at) * Math.cos(off) + GAP);
    }
    return p.set(p.x, AXIS.y + Math.sin(angle) * r, AXIS.z + Math.cos(angle) * r);
  };
  const share = (p) => {
    let sum = 0;
    let total = 0;
    for (const { at, hand } of skin) {
      const near = 1 / (1e-5 + at.distanceToSquared(p)) ** 2;
      sum += near * hand;
      total += near;
    }
    return Math.round((sum / total) * 50) / 50;
  };
  const out = { position: [], normal: [], uv: [], follow: [], index: [] };
  const [cw, ch] = SHEET.cell;
  const [sw, sh] = SHEET.size;
  // Four strips, one for each picture. 0 is the side of the thumb, a quarter turn the back of the hand.
  const strips = [['front', 1], ['right', 2], ['back', 3], ['left', 0]];
  for (const side of [1, -1]) {
    const add = (p, n, u, v) => {
      out.position.push(side * p.x, p.y, p.z);
      out.normal.push(side * n.x, n.y, n.z);
      out.uv.push(u, v);
      out.follow.push(share(p));
      return out.position.length / 3 - 1;
    };
    const face = (a, b, c) => out.index.push(...(side > 0 ? [a, b, c] : [a, c, b]));
    for (const [name, quarter] of strips) {
      const col = ['front', 'left', 'back', 'right'].indexOf(name);
      const n = AROUND / 4;
      const grid = Array.from({ length: last + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, k) => {
          const angle = (quarter + k / n - 0.5) * (Math.PI / 2);
          const p = spot(i, angle);
          const e = 0.02;
          const round = spot(i, angle + e).sub(spot(i, angle - e));
          const along = spot(Math.min(last, i + 1), angle).sub(spot(Math.max(0, i - 1), angle));
          const normal = round.cross(along).normalize();
          const [z0, z1] = across(i);
          const [y1, y0] = deep(i);
          // Where the point is in its picture: the outline of that line, from its left to its right.
          const place = { front: (p.z - z0) / (z1 - z0), back: (z1 - p.z) / (z1 - z0), left: (y1 - p.y) / (y1 - y0), right: (p.y - y0) / (y1 - y0) }[name];
          const [a, b] = outline[set][name].rows[i];
          const inset = 0.02 + 0.96 * Math.min(1, Math.max(0, place));
          return add(p, normal, (col * cw + 1 + (a + (b - a) * inset) * (cw - 2)) / sw, (row * ch + 1 + (0.008 + 0.984 * (i / last)) * (ch - 2)) / sh);
        }),
      );
      for (let i = 0; i < last; i++) for (let k = 0; k < n; k++) {
        face(grid[i][k], grid[i][k + 1], grid[i + 1][k]);
        face(grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]);
      }
    }
    // Both ends turn inwards, dark, so that one never looks through the wall.
    for (const [i, way] of [[0, -1], [last, 1]]) {
      const ring = Array.from({ length: AROUND }, (_, k) => {
        const p = spot(i, (k / AROUND) * Math.PI * 2);
        const heart = new Vector3(p.x, (deep(i)[0] + deep(i)[1]) / 2, (across(i)[0] + across(i)[1]) / 2);
        const inner = heart.clone().lerp(p, 0.8);
        inner.x += way * 0.012;
        const normal = new Vector3(-way, 0, 0);
        return [add(p, normal, 0.5, 1 - 5 / sh), add(inner, normal, 0.5, 1 - 5 / sh)];
      });
      ring.forEach(([a, b], k) => {
        const [c, d] = ring[(k + 1) % AROUND];
        if (way < 0) { face(a, b, c); face(c, b, d); } else { face(a, c, b); face(c, d, b); }
      });
    }
  }
  return out;
}
