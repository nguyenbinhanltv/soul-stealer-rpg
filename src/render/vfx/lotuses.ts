/**
 * Three lotuses that open on the pond, each with the sign of its gift alight above it, and the moment one is taken.
 * A black one may stand at his back. It holds an oath, and whoever has sworn smoulders.
 */
import { CanvasTexture, Color, DoubleSide, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, PlaneGeometry, ShaderMaterial, Vector3, type IUniform } from 'three';
import { EMBLEMS, type GiftId } from '../../emblems';
import { twinOf, wakenedBy } from '../../game/bonds';
import { CALLINGS } from '../../game/callings';
import { CALLING_ORDER, OATH_ORDER, OFFER } from '../../game/config';
import type { BlessingId, GameEvent, OathId, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { BLESSING_COLORS } from '../palette';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { LiveBatch } from './batch';
import { petalShape } from './growths';
import type { Kit } from './kit';
import { clamp01, easeOut, hash, lerp, rand, smooth } from './math';
import { BRUSH_GLSL, COLORS, effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

// --- Petals -----------------------------------------------------------------------------

const PETAL_VERTEX = /* glsl */ `
attribute vec4 aRoot;  // position, heading
attribute vec4 aBody;  // lean away from upright, height, girth (below zero: a black petal), how far it has come apart
attribute vec4 aLook;  // rgb, own light
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vLook;
varying vec3 vState;   // share of its height, place across it, how far it has come apart
varying float vBlack;
void main() {
  float open = clamp(aBody.x / 1.2, 0.0, 1.0);
  // Hollow while it is closed; the tip turns up again once it lies open.
  float curl = position.y * position.y * mix(0.42, -0.22, open);
  vec3 body = vec3(position.x * abs(aBody.z), position.y * aBody.y, (position.z - curl) * aBody.y);
  float c = cos(aBody.x);
  float s = sin(aBody.x);
  body = vec3(body.x, body.y * c - body.z * s, body.y * s + body.z * c + 0.1);
  vec3 n = vec3(normal.x, normal.y * c - normal.z * s, normal.y * s + normal.z * c);
  float hc = cos(aRoot.w);
  float hs = sin(aRoot.w);
  vNormalW = vec3(n.x * hc + n.z * hs, n.y, n.z * hc - n.x * hs);
  vWorld = aRoot.xyz + vec3(body.x * hc + body.z * hs, body.y, body.z * hc - body.x * hs);
  vLook = aLook;
  vState = vec3(position.y, position.x, aBody.w);
  vBlack = step(aBody.z, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const PETAL_FRAGMENT = /* glsl */ `
#include <common>
${LOCAL_LIGHT_GLSL}
uniform sampler2D uNoise;
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform vec3 uRimColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vLook;
varying vec3 vState;
varying float vBlack;
void main() {
  if (vState.z > 0.0 && texture2D(uNoise, vWorld.xz * 0.35 + vWorld.y * 0.2).r * 1.5 < vState.z * 1.15) discard;
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 view = normalize(cameraPosition - vWorld);
  float up = saturate(vState.x);
  // White petals, tinged at the root and along the hem, with veins that run towards the tip.
  float vein = 0.88 + 0.12 * cos(vState.y * 26.0 * (1.0 - 0.4 * up));
  vec3 base = mix(vLook.rgb * 0.42, vec3(0.80, 0.84, 0.90), smoothstep(0.05, 0.8, up)) * mix(vec3(1.0), vLook.rgb, 0.45 * smoothstep(0.62, 1.0, up)) * vein;
  // Black ones are charred, and glow along their veins.
  float ember = vBlack * pow(0.5 + 0.5 * cos(vState.y * 19.0 * (1.0 - 0.4 * up)), 7.0) * (1.0 - 0.75 * up);
  base = mix(base, vec3(0.050, 0.038, 0.044) + vLook.rgb * 0.10 * smoothstep(0.7, 1.0, up), vBlack);
  // The ring above keeps the light from the lower half, and every petal darkens towards its fold.
  base *= mix(0.46, 1.0, smoothstep(0.0, 0.85, up)) * (0.80 + 0.20 * abs(vState.y));
  float wrap = dot(n, uKeyDir) * 0.5 + 0.5;
  vec3 light = uKey * (0.72 * wrap * wrap) + uHemi * (0.34 + 0.14 * n.y) + localLight(vWorld, n);
  float rim = pow(1.0 - saturate(dot(n, view)), 2.5);
  // The gift at its heart shines through them.
  float inner = exp(-up * 3.2);
  vec3 lit = min(base * light + uRimColor * rim * 0.22, vec3(0.96));
  float white = inner * 0.95 + 0.05 + 0.28 * rim;
  float black = exp(-up * 8.0) * 0.7 + 0.12 * rim + 0.5 * ember;
  gl_FragColor = vec4(lit + vLook.rgb * vLook.a * mix(white, black, vBlack), 1.0);
}
`;

export const petalMaterial = (uniforms: Record<string, IUniform>, name = 'vfx.lotus') =>
  new ShaderMaterial({ name, uniforms: { ...uniforms }, vertexShader: PETAL_VERTEX, fragmentShader: PETAL_FRAGMENT, side: DoubleSide });

export const petalLayout = { aRoot: 4, aBody: 4, aLook: 4 } as const;

/** From the outermost ring to the heart: how many petals, how far they lean when open, and their height and girth. */
const RINGS = [
  { count: 9, lean: 1.28, height: 0.98, girth: 0.31, lift: 0.02 },
  { count: 8, lean: 0.95, height: 0.86, girth: 0.28, lift: 0.06 },
  { count: 6, lean: 0.55, height: 0.66, girth: 0.22, lift: 0.1 },
] as const;
const PETALS = RINGS.reduce((sum, ring) => sum + ring.count, 0);
const CLOSED = 0.1;

// --- Signs ------------------------------------------------------------------------------

const CELL = 128;
/** What any calling can be offered, those of the swordsman first. */
const SIGNS: readonly GiftId[] = [...new Set<GiftId>([...CALLING_ORDER.flatMap((id) => CALLINGS[id].gifts), ...OATH_ORDER])];
const CELLS = SIGNS.length;

const isOath = (sign: GiftId): sign is OathId => OATH_ORDER.some((id) => id === sign);
const tintOf = (sign: GiftId) => (isOath(sign) ? COLORS.hostile : BLESSING_COLORS[sign]);

/** All signs in a row: red holds the strokes, green the light around them. */
function drawSigns(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * CELLS;
  canvas.height = CELL;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  SIGNS.forEach((id, i) => {
    const path = new Path2D(EMBLEMS[id]);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.rect(i * CELL, 0, CELL, CELL);
    g.clip();
    const scale = (CELL * 0.72) / 24;
    g.setTransform(scale, 0, 0, scale, i * CELL + CELL * 0.14, CELL * 0.14);
    // Many faint strokes, each a little wider, add up to a soft glow.
    g.strokeStyle = 'rgb(0 26 0)';
    for (let width = 1.6; width < 8.8; width += 0.72) {
      g.lineWidth = width;
      g.stroke(path);
    }
    g.strokeStyle = '#f00';
    g.lineWidth = 1.5;
    g.stroke(path);
    g.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.name = 'vfx.signs';
  texture.colorSpace = NoColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
}

const SIGN_VERTEX = /* glsl */ `
attribute vec4 aPlace;  // position, half size
attribute vec4 aState;  // cell, presence, heat, seed
attribute vec3 aTint;
varying vec2 vUv;
varying vec2 vAt;
varying vec4 vState;
varying vec3 vTint;
void main() {
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  vAt = position.xy * 2.0;
  c.xy += vAt * aPlace.w;
  vUv = vec2((aState.x + uv.x) / ${CELLS.toFixed(1)}, uv.y);
  vState = aState;
  vTint = aTint;
  gl_Position = projectionMatrix * c;
}
`;

const SIGN_FRAGMENT = /* glsl */ `
uniform sampler2D tSigns;
uniform float uNow;
varying vec2 vUv;
varying vec2 vAt;
varying vec4 vState;
varying vec3 vTint;
void main() {
  // It writes itself from the bottom up, with a ragged edge.
  float grain = spread(texture2D(uNoise, vAt * 0.17 + vec2(vState.w, -uNow * 0.05)).r);
  float shown = smoothstep(0.0, 0.16, vState.y * 1.35 - (vAt.y * 0.5 + 0.5) - grain * 0.18);
  vec2 ink = texture2D(tSigns, vUv, -0.5).rg;
  float line = smoothstep(0.30, 0.72, ink.r);
  float glow = ink.g * ink.g;
  float breath = 0.88 + 0.12 * sin(uNow * 2.4 + vState.w * 6.28);
  vec3 light = kindle(vTint) * line * (1.25 + 1.3 * vState.z) * breath + vTint * glow * (0.85 + 1.4 * vState.z) * (0.75 + 0.5 * grain);
  // A little ink behind it keeps it readable on snow.
  float round_ = 1.0 - smoothstep(0.2, 0.95, length(vAt));
  paint(light * shown, (line * 0.75 + glow * 0.35 + round_ * 0.30 * (1.0 - vState.z)) * shown);
}
`;

// --- Seals on the water -------------------------------------------------------------------

const SEAL_VERTEX = /* glsl */ `
attribute vec4 aPlace;  // x, z, radius, seed
attribute vec3 aState;  // presence, how much of the choice is made, seconds alive
attribute vec3 aTint;
varying vec2 vAt;
varying vec4 vPlace;
varying vec3 vState;
varying vec3 vTint;
void main() {
  vAt = position.xy * 2.0 * aPlace.z * 1.9;
  vPlace = aPlace;
  vState = aState;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x, 0.045, aPlace.y - vAt.y, 1.0);
}
`;

const SEAL_FRAGMENT = /* glsl */ `
uniform float uNow;
varying vec2 vAt;
varying vec4 vPlace;
varying vec3 vState;
varying vec3 vTint;
${BRUSH_GLSL}
void main() {
  float r = vPlace.z;
  float l = length(vAt);
  float px = fwidth(l);
  vec3 hot = kindle(vTint);
  vec3 stroke = brushRing(vAt, r, 0.075, vState.x * 1.05, 0.12, vPlace.w);
  // The choice runs round once, from the top.
  float a = fract(atan(vAt.x, vAt.y) / 6.28318);
  float ring = 1.0 - smoothstep(0.045, 0.05 + px, abs(l - r * 1.16));
  float chosen = ring * step(a, vState.y) * step(0.001, vState.y);
  float head = chosen * exp(-(vState.y - a) * 14.0);
  // Rings that wander outwards on the water.
  float reach = (l / r - 1.1) / 0.75;
  float swell = 0.0;
  for (int i = 0; i < 2; i++) {
    float t = fract(vState.z * 0.28 + float(i) * 0.5);
    swell += exp(-pow((reach - t) / 0.05, 2.0)) * (1.0 - t) * step(0.0, reach);
  }
  float pool = exp(-l * l / (r * r) * 1.5);
  vec3 light = vTint * (stroke.x * 0.7 + pool * 0.42 + swell * 0.28) + hot * (stroke.y * 0.55 + chosen * 1.1 + head * 1.4);
  paint(light * vState.x, (stroke.x * 0.4 + chosen * 0.6 + pool * 0.16) * vState.x);
}
`;

// --- Timing and particles --------------------------------------------------------------------

const FLURRY: SparkRecipe = { kind: 'mote', life: [0.7, 1.5], size: [0.03, 0.065], speed: [0.2, 0.8], spread: 1, lift: [0.7, 1.7], scatter: 0.55, drag: 0.5, gravity: -0.25, glow: 2, cover: 0.4 };
const SCATTER: SparkRecipe = { kind: 'mote', life: [0.7, 1.5], size: [0.05, 0.11], speed: [2.5, 6], spread: 1, lift: [1.5, 4.5], scatter: 0.4, drag: 2.6, gravity: 1.2, glow: 1.8, cover: 0.5 };
const DROPS: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.03, 0.06], speed: [0.8, 2.4], spread: 0.6, lift: [2, 4.2], scatter: 0.5, drag: 0.4, gravity: 13, glow: 0.9, cover: 0.45 };

/** Metres above the water at which a sign hangs, and half its size. */
const SIGN = { height: 1.86, size: 0.6 };
/** Seconds in which a lotus breaks the surface, closes again, or comes apart; motes it sheds per second. */
const TIME = { rises: 0.9, folds: 0.7, bursts: 0.75, flies: 0.42, lingers: 0.85 };
const MOTES = 7;
/** What an oath gives off, for as long as he lives, and how much of it a second. */
const SMOULDER: SparkRecipe = { kind: 'mote', life: [0.8, 1.6], size: [0.025, 0.05], speed: [0.1, 0.4], spread: 1, lift: [0.5, 1.2], scatter: 0.28, drag: 0.5, gravity: -0.2, glow: 1.7, cover: 0.45 };
const EMBERS = 5;
/** Three and a black one, twice. */
const BLOOMS = 8;
/** The sign of the twin, where a bond would wake: its size and way round the other, and how far apart both begin behind his back. */
const TWIN = { size: 0.27, wide: 0.74, high: 0.2, turns: 1.5, apart: 1.05 };

/** A lotus as it is drawn. It outlives the one in the simulation by the moment it takes to go. */
interface Bloom {
  holds: GiftId;
  /** The gift with which this one would wake a bond. */
  twin: BlessingId | null;
  x: number;
  z: number;
  seed: number;
  age: number;
  held: number;
  /** Seconds since it was taken, or since the others were left; -1 while it is open. */
  taken: number;
  left: number;
}

export function createLotuses(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks, debris } = kit;
  const { env, anchors, camera } = ctx;
  const signs = drawSigns();
  const petals = new LiveBatch(ctx.scene, {
    name: 'lotus',
    shape: petalShape(),
    material: petalMaterial(uniforms),
    layout: petalLayout,
    // The last ones may still be going while the next rise.
    capacity: PETALS * BLOOMS,
    order: 0,
    reflect: true,
  });
  const seals = new LiveBatch(ctx.scene, {
    name: 'lotus.seals',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('lotus.seals', { uNoise: uniforms.uNoise, uNow: uniforms.uNow }, SEAL_VERTEX, SEAL_FRAGMENT),
    layout: { aPlace: 4, aState: 3, aTint: 3 },
    capacity: BLOOMS,
    order: ORDER.mark,
  });
  const lights = new LiveBatch(ctx.scene, {
    name: 'lotus.signs',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('lotus.signs', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, tSigns: { value: signs } }, SIGN_VERTEX, SIGN_FRAGMENT),
    layout: { aPlace: 4, aState: 4, aTint: 3 },
    capacity: BLOOMS * 2,
    order: ORDER.glint,
    reflect: true,
  });
  let blooms: Bloom[] = [];
  const at = new Vector3();
  const right = new Vector3();
  let owed = 0;
  let embers = 0;

  const open = (e: Event<'offer'>) => {
    for (const bloom of blooms) if (bloom.left < 0 && bloom.taken < 0) bloom.left = 0;
    const all: { holds: GiftId; x: number; z: number }[] = e.lotuses.map(({ blessing, x, z }) => ({ holds: blessing, x, z }));
    if (e.oath) all.push({ holds: e.oath.id, x: e.oath.x, z: e.oath.z });
    for (const [i, { holds, x, z }] of all.entries()) {
      const tint = isOath(holds) ? COLORS.hostile : COLORS.slash;
      blooms.push({ holds, twin: null, x, z, seed: hash(clock.now * 7 + i), age: -0.12 * i, held: 0, taken: -1, left: -1 });
      const ring = marks.add('ring', clock.now, 0.9, x, z, 2.2);
      ring.born += 0.12 * i;
      ring.from = 0.3;
      ring.line = 0.12;
      ring.tint.copy(tint);
      ring.power = 0.5;
      sparks.burst(DROPS, 14, x, 0, z, 0, 0.4, 0, tint, 1, 0.12 * i, 0.25);
    }
  };

  /** What he has chosen comes apart around him, and its sign goes into him. */
  const take = (sign: GiftId, e: { x: number; z: number }) => {
    const tint = tintOf(sign);
    const { now } = clock;
    for (const bloom of blooms) {
      if (bloom.taken >= 0 || bloom.left >= 0) continue;
      if (bloom.holds === sign) bloom.taken = 0;
      // After an oath he may still choose a gift.
      else if (!isOath(sign)) bloom.left = 0;
    }
    sparks.burst(SCATTER, 30, e.x, 0.6, e.z, 0, 0.5, 0, tint);
    debris.burst(12, e.x, e.z, 1, 4.5);
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const streak = glints.add('comet', now, rand(0.7, 0.95), Math.cos(angle) * 1.5, rand(-1, -0.3), Math.sin(angle) * 1.5, 0.06);
      streak.to.set(0, 0, 0);
      streak.follow = anchors.chest;
      streak.tint.copy(tint);
      streak.power = 1;
    }
    for (let i = 0; i < 2; i++) {
      const ring = marks.add('ring', now, 0.75 + i * 0.3, e.x, e.z, 2.6 + i * 1.8);
      ring.born += TIME.flies * 0.8 + i * 0.1;
      ring.from = 0.5;
      ring.line = 0.24 - i * 0.08;
      ring.tint.copy(tint);
      ring.power = 0.95 - i * 0.3;
      ring.cover = 0.25;
    }
    const wall = walls.add('pillar', now, 1.5, 0, 0, 0);
    wall.born += TIME.flies * 0.7;
    wall.follow = anchors.root;
    wall.from = 0.6;
    wall.to = 0.95;
    wall.height = 4.6;
    wall.tint.copy(tint);
    wall.power = 1.3;
    wall.cover = 0.3;
    env.flash(e.x, 1.4, e.z, tint, 1.7, 0.9, 7);
  };

  const drawPetals = (bloom: Bloom, tint: Color, rise: number, unfold: number, sink: number, burst: number) => {
    const { data } = petals;
    const thrown = easeOut(burst, 2);
    const second = bloom.twin ? BLESSING_COLORS[bloom.twin] : tint;
    const black = isOath(bloom.holds) ? -1 : 1;
    RINGS.forEach((ring, r) => {
      // Two gifts in one flower: the heart has the colour of the other.
      const { r: red, g: green, b: blue } = r === 0 ? tint : second;
      // The heart opens last.
      const spread_ = smooth(r * 0.14, 0.72 + r * 0.14, unfold);
      const sway = Math.sin(clock.now * 1.3 + bloom.seed * 6 + r) * 0.03;
      for (let n = 0; n < ring.count; n++) {
        const own = hash(bloom.seed * 31 + r * 17 + n);
        const heading = ((n + r * 0.5) / ring.count) * Math.PI * 2 + bloom.seed * 6 + (own - 0.5) * 0.16 + thrown * (own - 0.5) * 2;
        const out = thrown * lerp(0.8, 2.1, own);
        const size = lerp(0.35, 1, rise) * lerp(0.92, 1.08, own) * (1 - 0.35 * burst);
        let i = petals.next();
        data[i++] = bloom.x + Math.sin(heading) * out;
        data[i++] = ring.lift - 0.95 * (1 - rise) - 1.05 * sink + thrown * lerp(0.5, 1.7, own) - burst * burst * 0.6;
        data[i++] = bloom.z + Math.cos(heading) * out;
        data[i++] = heading;
        data[i++] = lerp(CLOSED, ring.lean, spread_) + sway + burst * (own - 0.2) * 1.4;
        data[i++] = ring.height * size;
        data[i++] = ring.girth * size * black;
        data[i++] = Math.max(burst, sink * 0.6);
        data[i++] = red;
        data[i++] = green;
        data[i++] = blue;
        data[i++] = (0.35 + 0.5 * unfold + 0.9 * bloom.held) * (1 - sink) + burst;
      }
    });
  };

  const drawSign = (id: GiftId, seed: number, x: number, y: number, z: number, size: number, presence: number, heat: number) => {
    const { data } = lights;
    const tint = tintOf(id);
    let i = lights.next();
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
    data[i++] = size;
    data[i++] = SIGNS.indexOf(id);
    data[i++] = presence;
    data[i++] = heat;
    data[i++] = seed;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
  };

  const drawSeal = (bloom: Bloom, tint: Color, presence: number) => {
    const { data } = seals;
    let i = seals.next();
    data[i++] = bloom.x;
    data[i++] = bloom.z;
    data[i++] = OFFER.radius;
    data[i++] = bloom.seed;
    data[i++] = presence;
    data[i++] = bloom.held;
    data[i++] = bloom.age;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
  };

  const draw = (bloom: Bloom, sheds: number) => {
    const { age, x, z, taken, left, holds, twin, seed } = bloom;
    if (age < 0) return;
    const tint = tintOf(holds);
    const rise = easeOut(age / TIME.rises, 2.2);
    const going = left >= 0 ? clamp01(left / TIME.folds) : 0;
    const burst = taken >= 0 ? clamp01(taken / TIME.bursts) : 0;
    const unfold = smooth(0.25, 1.15, age) * (1 - smooth(0, 0.7, going));
    const presence = smooth(0.5, 1.2, age) * (1 - smooth(0, 0.6, going)) * (1 - smooth(0, 0.5, burst));
    if (burst < 1) drawPetals(bloom, tint, rise, unfold, going * going, burst);
    if (presence > 0) {
      drawSeal(bloom, tint, presence);
      walls.draw('pillar', x, 0, z, 0.5, 0.5, 2.7, 0, tint, 0.12 * presence, 0.5 * presence, 0.35, bloom.seed, age);
      for (let i = 0; i < sheds; i++) sparks.burst(FLURRY, 1, x, 0.3, z, 0, 0.6, 0, tint);
    }
    if (taken < 0) {
      const bob = Math.sin(clock.now * 1.7 + bloom.seed * 6) * 0.05;
      if (presence > 0) {
        drawSign(holds, seed, x, SIGN.height + bob, z, SIGN.size * (1 + 0.16 * bloom.held), presence, bloom.held);
        if (twin) {
          // It circles the other, and closes in while the choice is made.
          const angle = clock.now * TWIN.turns + seed * 6;
          const reach = TWIN.wide * (1 - 0.4 * bloom.held);
          at.set(x, SIGN.height + bob + Math.sin(angle) * TWIN.high, z).addScaledVector(right, Math.cos(angle) * reach);
          drawSign(twin, seed + 0.5, at.x, at.y, at.z, TWIN.size * (1 + 0.12 * Math.sin(angle)), presence, bloom.held);
        }
      }
    } else {
      // Into him, and out again behind his back, large and pale.
      const flown = clamp01(taken / TIME.flies);
      const after = clamp01((taken - TIME.flies) / TIME.lingers);
      at.set(x, SIGN.height, z);
      if (after > 0) at.copy(anchors.back).setY(anchors.back.y + 0.35);
      else at.lerp(anchors.chest, flown * flown);
      const size = after > 0 ? lerp(0.9, 1.75, easeOut(after, 3)) : SIGN.size * (1.16 - 0.8 * flown * flown);
      if (after >= 1) return;
      const heat = after > 0 ? 1 - after * 1.6 : 1;
      if (after > 0 && twin) {
        // Side by side, and then one in the other.
        const apart = TWIN.apart * (1 - smooth(0.1, 0.75, after));
        drawSign(twin, seed + 0.5, at.x - right.x * apart, at.y - right.y * apart, at.z - right.z * apart, size, 1, heat);
        at.addScaledVector(right, apart);
      }
      drawSign(holds, seed, at.x, at.y, at.z, size, 1, heat);
    }
  };

  /** Brings a bloom up to what the simulation says of it. False once that knows it no longer. */
  const follow = (bloom: Bloom, { offer, blessings }: Readonly<SimState>): boolean => {
    const { holds } = bloom;
    if (isOath(holds)) {
      if (offer?.oath?.id !== holds) return false;
      bloom.held = offer.oath.held;
      return true;
    }
    const lotus = offer?.lotuses.find((other) => other.blessing === holds && other.x === bloom.x);
    if (!lotus) return false;
    bloom.held = lotus.held;
    bloom.twin = wakenedBy(blessings, holds) && twinOf(holds);
    return true;
  };

  return {
    name: 'vfx.lotuses',
    onEvent(event) {
      if (event.type === 'offer') open(event);
      else if (event.type === 'blessing') take(event.blessing, event);
      else if (event.type === 'sworn') take(event.oath, event);
      else if (event.type === 'runStart') blooms = [];
    },
    update(_, sim) {
      const { dt } = clock;
      owed += MOTES * dt;
      const sheds = Math.floor(owed);
      owed -= sheds;
      embers = (sim.oath || sim.vows.length) && sim.phase === 'playing' ? embers + EMBERS * dt : 0;
      for (; embers >= 1; embers--) sparks.burst(SMOULDER, 1, anchors.back.x, anchors.back.y, anchors.back.z, 0, 0.5, 0, COLORS.hostile);
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      for (const bloom of blooms) {
        bloom.age += dt;
        if (bloom.taken >= 0) bloom.taken += dt;
        else if (bloom.left >= 0) bloom.left += dt;
        else if (!follow(bloom, sim)) bloom.left = 0;
        draw(bloom, sheds);
      }
      if (blooms.length > 0) blooms = blooms.filter(({ taken, left }) => left < TIME.folds && taken < TIME.flies + TIME.lingers);
      petals.flush();
      seals.flush();
      lights.flush();
    },
    dispose() {
      signs.dispose();
      for (const batch of [petals, seals, lights]) batch.dispose();
    },
  };
}
