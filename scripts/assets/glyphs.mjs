// Draws the signs of the nine flying blades for the HUD after their models: public/assets/blades.glb -> src/ui/parts/glyphs.ts.
//
//   node scripts/assets/glyphs.mjs
//
// Every blade is seen from the front. Its outline is one path, with the clefts left open; where steel meets bronze, or one
// loose piece lies before another, a second path draws a line. Run it again whenever the blades were forged anew.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASSET_DIR, ROOT, io } from './lib.mjs';

/** The box of a sign, the air above and below it, and pixels per unit while it is traced. */
const WIDE = 32;
const HIGH = 88;
const AIR = 2;
const FINE = 6;
/** Room at the sides for those that reach out of their box. */
const SIDE = 8;
/** In units: how much thicker everything is drawn, half the width of a line, how far lines stay from the outline, and how far a corner may move. */
const BOLD = 0.22;
const LINE = 0.34;
const INSIDE = 0.7;
const LOOSE = 0.13;
/** Specks of fewer square units are left out: of ink, and of holes and lines. */
const SPECK = { ink: 1.6, hole: 0.5, line: 0.8 };

const FAMILIES = ['slash', 'pierce', 'crush'];
/** Pieces that would make a sign too wide. */
const LEFT_OUT = { pierce_3: ['sword_2'] };
/** What is only painted on: the seven stars. */
const SPOTS = { pierce_1: Array.from({ length: 7 }, (_, i) => [0, 0.33 + 0.148 * i]) };
const SPOT = 0.75;

const W = (WIDE + 2 * SIDE) * FINE;
const H = HIGH * FINE;

/** The triangles of a blade as (x, y, z), what they are made of, and the piece they belong to. */
function trianglesOf(node) {
  const list = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const [at, piece] = [prim.getAttribute('POSITION'), prim.getAttribute('_PIECE')];
    const index = prim.getIndices().getArray();
    const made = prim.getMaterial().getName();
    for (let i = 0; i < index.length; i += 3) {
      list.push({ made, piece: piece ? Math.round(piece.getElement(index[i], [])[0]) : 0, corners: [0, 1, 2].map((k) => at.getElement(index[i + k], [])) });
    }
  }
  return list;
}

/** What is in front at every pixel: 0 nothing, 1 steel, iron or a grip, 2 bronze, 3 jade or light, 4 a cleft; and which piece. */
function look(triangles, family, left, out) {
  const near = new Float32Array(W * H).fill(-Infinity);
  const made = new Uint8Array(W * H);
  const piece = new Int16Array(W * H).fill(-1);
  const shown = triangles.filter((t) => !out.has(t.piece));
  let [low, high] = [Infinity, -Infinity];
  for (const { corners } of shown) for (const [, y] of corners) [low, high] = [Math.min(low, y), Math.max(high, y)];
  const scale = ((HIGH - 2 * AIR) * FINE) / (high - low);
  const place = ([x, y, z]) => [W / 2 + (x - left) * scale, H - AIR * FINE - (y - low) * scale, z];
  for (const t of shown) {
    const [a, b, c] = t.corners.map(place);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) continue;
    const kind = t.made === 'M_Storm' || (t.made === 'M_Jade' && family === 'crush') ? 4 : t.made === 'M_Bronze' ? 2 : t.made === 'M_Jade' ? 3 : 1;
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])))];
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])))];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const v = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / area;
        const w = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const z = a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]);
        const i = y * W + x;
        if (z <= near[i]) continue;
        near[i] = z;
        made[i] = kind;
        piece[i] = t.piece;
      }
    }
  }
  return { made, piece, place };
}

/** Everything within `radius` units of what is there. */
function grown(mask, radius) {
  const r = radius * FINE;
  const reach = Math.ceil(r);
  const out = Uint8Array.from(mask);
  const disc = [];
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (dx * dx + dy * dy <= r * r) disc.push([dx, dy]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      // Only those at its border reach anything that is not there yet.
      if (!mask[i] || (mask[i - 1] && mask[i + 1] && mask[i - W] && mask[i + W])) continue;
      for (const [dx, dy] of disc) {
        const [px, py] = [x + dx, y + dy];
        if (px >= 0 && px < W && py >= 0 && py < H) out[py * W + px] = 1;
      }
    }
  }
  return out;
}

const not = (mask) => mask.map((v) => (v ? 0 : 1));

/** Softens the steps between pixels, so that the lines round it come out smooth. */
function softened(mask) {
  let field = Float32Array.from(mask);
  for (const step of [1, W, 1, W]) {
    const next = new Float32Array(field.length);
    for (let i = 0; i < field.length; i++) next[i] = ((field[i - step] ?? 0) + 2 * field[i] + (field[i + step] ?? 0)) / 4;
    field = next;
  }
  return field;
}

/** The closed lines round everything that is there, in units of the sign. */
function traced(mask, speck, hole = speck) {
  const field = softened(mask);
  const value = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : field[y * W + x]);
  const next = new Map();
  const between = (p, q) => (0.5 - p) / (q - p);
  const key = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`;
  for (let y = -1; y < H; y++) {
    for (let x = -1; x < W; x++) {
      const [a, b, c, d] = [value(x, y), value(x + 1, y), value(x + 1, y + 1), value(x, y + 1)];
      const kind = (a > 0.5 ? 1 : 0) | (b > 0.5 ? 2 : 0) | (c > 0.5 ? 4 : 0) | (d > 0.5 ? 8 : 0);
      if (kind === 0 || kind === 15) continue;
      const top = [x + between(a, b), y];
      const right = [x + 1, y + between(b, c)];
      const bottom = [x + between(d, c), y + 1];
      const left = [x, y + between(a, d)];
      // What is there lies on the right of every stretch.
      const stretches = { 1: [[left, top]], 2: [[top, right]], 3: [[left, right]], 4: [[right, bottom]], 5: [[left, top], [right, bottom]], 6: [[top, bottom]], 7: [[left, bottom]], 8: [[bottom, left]], 9: [[bottom, top]], 10: [[top, right], [bottom, left]], 11: [[bottom, right]], 12: [[right, left]], 13: [[right, top]], 14: [[top, left]] }[kind];
      for (const [from, to] of stretches) next.set(key(from), { from, to });
    }
  }
  const loops = [];
  while (next.size) {
    const loop = [];
    let at = next.keys().next().value;
    while (next.has(at)) {
      const { from, to } = next.get(at);
      next.delete(at);
      loop.push([(from[0] + 0.5) / FINE - SIDE, (from[1] + 0.5) / FINE]);
      at = key(to);
    }
    const area = loop.reduce((sum, [x, y], i) => sum + x * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * y, 0) / 2;
    if (Math.abs(area) >= (area > 0 ? speck : hole)) loops.push(loop);
  }
  return loops;
}

/** Leaves out corners that change next to nothing (Douglas and Peucker). */
function simplified(line, loose) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line[line.length - 1]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [worst, where] = [0, 0];
  line.forEach((p, i) => {
    const off = long < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / long;
    if (off > worst) [worst, where] = [off, i];
  });
  if (worst <= loose) return [a, b];
  return [...simplified(line.slice(0, where + 1), loose).slice(0, -1), ...simplified(line.slice(where), loose)];
}

const number = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');

/** A path of straight stretches, each told from the last. */
function pathOf(loops) {
  let path = '';
  for (const loop of loops) {
    const half = Math.floor(loop.length / 2);
    const corners = [...simplified(loop.slice(0, half + 1), LOOSE).slice(0, -1), ...simplified([...loop.slice(half), loop[0]], LOOSE).slice(0, -1)].map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    corners.forEach(([x, y], i) => {
      if (i === 0) path += `M${number(x)} ${number(y)}`;
      else {
        const [dx, dy] = [number(x - corners[i - 1][0]), number(y - corners[i - 1][1])];
        if (dx !== '0' || dy !== '0') path += `${i === 1 ? 'l' : dx.startsWith('-') ? '' : ' '}${dx}${dy.startsWith('-') ? '' : ' '}${dy}`;
      }
    });
    path += 'z';
  }
  return path;
}

/** Names of the pieces in the order of their numbers; the blade itself is 0. */
const PIECES = { pierce_3: ['', 'drums', 'sword_0r', 'sword_0l', 'sword_1r', 'sword_1l', 'sword_2r', 'sword_2l'] };

function draw(node, name) {
  const [family] = name.split('_');
  const out = new Set((PIECES[name] ?? []).flatMap((piece, i) => (LEFT_OUT[name]?.some((start) => piece.startsWith(start)) ? [i] : [])));
  const triangles = trianglesOf(node);
  const { made, piece, place } = look(triangles, family, 0, out);
  const solid = made.map((v) => (v !== 0 && v !== 4 ? 1 : 0));
  const body = grown(solid, BOLD);
  const seams = new Uint8Array(W * H);
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const i = y * W + x;
      for (const j of [i + 1, i + W]) if (solid[i] && solid[j] && (made[i] !== made[j] || piece[i] !== piece[j])) seams[i] = 1;
    }
  }
  const lines = grown(seams, LINE);
  for (const [x, y] of SPOTS[name] ?? []) {
    const [px, py] = place([x, y, 0]);
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) if (Math.hypot(dx, dy) <= SPOT * FINE) lines[Math.round(py + dy) * W + Math.round(px + dx)] = 1;
  }
  const rim = grown(not(body), INSIDE);
  const detail = lines.map((v, i) => (v && !rim[i] ? 1 : 0));
  return { body: pathOf(traced(body, SPECK.ink, SPECK.hole)), detail: pathOf(traced(detail, SPECK.line)) };
}

const doc = await io.readBinary(new Uint8Array(readFileSync(join(ASSET_DIR, 'blades.glb'))));
const nodes = new Map(doc.getRoot().listNodes().map((node) => [node.getName(), node]));
let text = `/** Drawn by scripts/assets/glyphs.mjs after the models in blades.glb: the outline of every form of every family, ${WIDE} wide and ${HIGH} high with the point up, and the lines on it. */
import type { BladeArchetype } from '../../game/types';

export interface Glyph {
  body: string;
  detail: string;
}

export const GLYPHS: Record<BladeArchetype, readonly [Glyph, Glyph, Glyph]> = {
`;
for (const family of FAMILIES) {
  text += `  ${family}: [\n`;
  for (const form of [1, 2, 3]) {
    const name = `${family}_${form}`;
    const { body, detail } = draw(nodes.get(`blade_${name}`), name);
    console.log(name.padEnd(9), 'outline', String(body.length).padStart(5), 'lines', String(detail.length).padStart(5));
    text += `    {\n      body: '${body}',\n      detail: '${detail}',\n    },\n`;
  }
  text += '  ],\n';
}
text += '};\n';
writeFileSync(join(ROOT, 'src/ui/parts/glyphs.ts'), text);
console.log(`src/ui/parts/glyphs.ts ${(text.length / 1024).toFixed(1)} KB`);
