/** What gives the elites away: the seal of an aegis and its threads, the core of a volatile, the smoke of a shade. */
import { Color, PlaneGeometry, Vector3 } from 'three';
import { flags } from '../../flags';
import { AEGIS } from '../../game/config';
import type { CoreState, EnemyState, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { TRAIT_COLORS } from '../palette';
import { LiveBatch } from './batch';
import { createHand } from './crafts/lines';
import type { Kit } from './kit';
import { easeOut, hash, lerp, rand, smooth } from './math';
import { whose } from './pool';
import { BRUSH_GLSL, COLORS, effectMaterial, INK, ORDER } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';
import { splashed, waysOut } from './reaps';
import { STROKE } from './strokes';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/**
 * seal    the reach of a shield, painted round its bearer
 * thread  runs from him to someone he shields
 * omen    where a shade is about to take shape
 */
const KIND = { seal: 0, thread: 1, omen: 2 } as const;

const GROUND_VERTEX = /* glsl */ `
attribute vec4 aPlace;  // x, z, yaw, kind
attribute vec4 aSize;   // half width, half length, radius, seed
attribute vec4 aTint;   // rgb, power
attribute float aPhase;
varying vec2 vAt;
varying vec4 vSize;
varying vec4 vTint;
varying float vPhase;
varying float vKind;
void main() {
  vec2 p = position.xy * 2.0 * aSize.xy;
  float s = sin(aPlace.z);
  float c = cos(aPlace.z);
  vAt = p;
  vSize = aSize;
  vTint = aTint;
  vPhase = aPhase;
  vKind = aPlace.w;
  vec3 world = vec3(aPlace.x + p.x * c + p.y * s, 0.05, aPlace.y - p.x * s + p.y * c);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const GROUND_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vSize;
varying vec4 vTint;
varying float vPhase;
varying float vKind;
uniform float uNow;
${BRUSH_GLSL}
vec2 turned(vec2 p, float a) {
  float s = sin(a);
  float c = cos(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}

void main() {
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);
  float power = vTint.a;
  float seed = vSize.w;
  if (vKind < 0.5) {
    float r = vSize.z;
    float l = length(vAt);
    vec3 outer = brushRing(turned(vAt, uNow * 0.12), r, 0.11, vPhase, 0.05, seed);
    vec3 inner = brushRing(turned(vAt, -uNow * 0.2), r * 0.9, 0.045, vPhase, 0.0, seed + 0.4);
    // Eight petals between the rings, like the guard of a sword.
    float a = atan(vAt.y, vAt.x) + uNow * 0.12;
    float petal = abs(fract(a / 6.28318 * 8.0) - 0.5) * 2.0;
    float band = (l - r * 0.95) / (r * 0.045);
    float px = fwidth(l) / (r * 0.045);
    float mark_ = (1.0 - smoothstep(0.55 - px, 0.55 + px, abs(band) + petal * petal * 5.0)) * smoothstep(0.6, 1.0, vPhase);
    float wash = smoothstep(r * 0.45, r, l) * (1.0 - smoothstep(r - 0.05, r + 0.02, l)) * spread(texture2D(uNoise, vAt * 0.055 + uNow * 0.012 + seed).r);
    vec3 light = tint * (outer.x * 0.55 + inner.x * 0.6 + wash * 0.10) + mix(tint, hot, 0.5) * (outer.y * 0.8 + mark_ * 0.9) + hot * outer.z * 1.4;
    paint(light * power, (outer.x * 0.5 + inner.x * 0.35 + mark_ * 0.45 + wash * 0.09) * power);
  } else if (vKind < 1.5) {
    float u = vAt.y / vSize.y * 0.5 + 0.5;
    float along = vAt.y + vSize.y;
    // Pulses travel outwards along a taut line.
    float sway = (texture2D(uNoise, vec2(along * 0.12 - uNow * 0.22, seed)).r - 0.5) * 0.36 * sin(3.14159 * u);
    float v = (vAt.x - sway) / vSize.x;
    float pulse = pow(0.5 + 0.5 * cos(along * 3.4 - uNow * 9.0), 6.0);
    float ends = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.93, 1.0, u));
    float core = exp(-v * v * 60.0);
    float sheath = exp(-v * v * 9.0);
    vec3 light = tint * (sheath * 0.28 + core * 0.55) + hot * core * pulse * 1.5;
    paint(light * ends * power, (core * 0.5 + sheath * 0.2) * ends * power);
  } else {
    float r = vSize.z;
    float l = length(vAt) / r;
    // Ink runs together in a whirl; its rim is on fire.
    float whirl = atan(vAt.y, vAt.x) + 3.4 * (1.0 - l) * (0.4 + vPhase) + vPhase * 5.0;
    vec2 arm = vec2(cos(whirl), sin(whirl)) * 0.16;
    float grain = spread(texture2D(uNoise, arm + l * 0.22 + seed).r);
    float gather = smoothstep(0.0, 0.25, vPhase);
    float edge = mix(1.0, 0.62, vPhase) * (0.8 + 0.2 * grain);
    float pool = (1.0 - smoothstep(edge - 0.10, edge, l)) * gather;
    float rim = exp(-pow((l - edge + 0.04) / 0.05, 2.0)) * gather;
    float streak = pow(grain, 2.5) * pool * smoothstep(0.1, 0.8, l);
    vec3 light = vec3(0.012, 0.004, 0.012) * pool + tint * (rim * 1.1 + streak * 0.8) + hot * rim * grain * 0.7;
    paint(light * power, (pool * 0.8 + rim * 0.3) * power);
  }
}
`;

const CORE_VERTEX = /* glsl */ `
attribute vec4 aPlace;  // position, half size
attribute vec3 aState;  // how far it has burned, seconds alive, seed
varying vec2 vAt;
varying vec3 vState;
void main() {
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  vAt = position.xy * 2.0;
  vState = aState;
  c.xy += vAt * aPlace.w;
  gl_Position = projectionMatrix * c;
}
`;

const CORE_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vState;
uniform vec3 uTint;
uniform float uNow;
void main() {
  float l = length(vAt);
  float burned = vState.x;
  float seed = vState.z;
  // A crust over the fire. It breaks up as the core swells, but never quite gives way.
  float a = atan(vAt.y, vAt.x);
  float lump = texture2D(uNoise, vec2(cos(a), sin(a)) * 0.11 + seed + uNow * 0.03).r - 0.5;
  float ball = 0.38 + lump * 0.22;
  float d = l / ball;
  vec2 round_ = vAt / ball * (0.55 + 0.45 * d * d);
  float plates = spread(texture2D(uNoise, round_ * 0.15 + vec2(seed, uNow * 0.06)).r);
  float fine = spread(texture2D(uNoise, round_ * 0.42 - vec2(uNow * 0.09, seed)).r);
  float gap = abs(plates - 0.5) - fine * 0.07;
  float cracks = 1.0 - smoothstep(0.0, 0.07 + 0.15 * burned, gap);
  float seam = 1.0 - smoothstep(0.0, 0.03 + 0.05 * burned, gap);
  float inside = 1.0 - smoothstep(0.94, 1.0, d);
  float limb = pow(saturate(d), 3.5) * inside;
  vec3 hot = kindle(uTint);
  vec3 crust = mix(vec3(0.05, 0.014, 0.008), uTint * 0.38, burned * (0.4 + 0.6 * fine));
  vec3 ball_ = mix(crust, uTint * (1.0 + 0.7 * burned), cracks) + hot * seam * (0.7 + 1.6 * burned) + uTint * limb * (0.6 + 0.7 * burned);
  // Flames lick outwards all round.
  float tongue = spread(texture2D(uNoise, vec2(a * 0.32, l * 0.35 - uNow * 0.7 + seed)).r);
  float flame = (1.0 - inside) * (1.0 - smoothstep(0.0, 0.55, (l - ball) / (0.5 * (0.25 + tongue)) * 0.5));
  float glow = pow(max(0.0, 1.0 - l), 2.4);
  vec3 light = ball_ * inside + (uTint * flame * 1.2 + hot * flame * flame * 0.7) + uTint * glow * (0.25 + 0.5 * burned) * (1.0 - inside);
  paint(light, inside * 0.96 + flame * 0.55 + glow * 0.15);
}
`;

const CLANG: SparkRecipe = { kind: 'spark', life: [0.12, 0.28], size: [0.05, 0.09], speed: [3, 8], spread: 0.55, lift: [0.5, 2.5], scatter: 0.08, drag: 5, gravity: 9, glow: 2.2, cover: 0.45 };
const SPLINTERS: ShardRecipe = { life: [0.5, 1], size: [0.03, 0.08], stretch: [1.4, 3.2], speed: [2, 6], spread: 0.6, lift: [1.5, 5], scatter: 0.3, gravity: 11, tumble: true, glow: 1.5 };
const DRAWN_IN: SparkRecipe = { kind: 'mote', life: [0.25, 0.45], size: [0.03, 0.06], speed: [2.2, 3.6], spread: 0.1, lift: [-0.2, 0.2], drag: 0.2, gravity: 0, glow: 2.2, cover: 0.4 };
const FLINGS: SparkRecipe = { kind: 'spark', life: [0.2, 0.45], size: [0.07, 0.14], speed: [8, 18], spread: 1, lift: [1, 6], scatter: 0.3, drag: 4, gravity: 9, glow: 2.4, cover: 0.5 };
const FUMES: SparkRecipe = { kind: 'puff', life: [0.5, 1], size: [0.6, 1.1], speed: [2, 5], spread: 1, lift: [1, 3], scatter: 0.6, drag: 3, gravity: -0.6, glow: 0.4, cover: 0.55 };
/** What a shade has instead of legs: it stays low and behind it. */
const TRAIN: SparkRecipe = { kind: 'puff', life: [0.35, 0.8], size: [0.28, 0.5], speed: [0.05, 0.4], spread: 1, lift: [0, 0.25], scatter: 0.16, drag: 2.5, gravity: -0.05, glow: 1, cover: 0.9 };
const SMOKE: SparkRecipe = { kind: 'puff', life: [0.45, 0.95], size: [0.35, 0.7], speed: [0.3, 1.3], spread: 1, lift: [0.3, 1.8], scatter: 0.35, drag: 2.2, gravity: -0.5, glow: 1, cover: 0.85 };
const CINDERS: SparkRecipe = { kind: 'mote', life: [0.4, 0.9], size: [0.025, 0.05], speed: [0.3, 1.4], spread: 1, lift: [0.6, 2.4], scatter: 0.4, drag: 1.4, gravity: -0.6, glow: 2.1, cover: 0.4 };

/** Per second: motes drawn into a core, smoke and cinders of a shade on its way, and cinders it sheds at all other times. */
const RATE = { motes: 40, smoke: 46, cinders: 30, hem: 7, train: 34 };
/** Where a shade takes shape the rim of the ink is of bone. He harms nobody by arriving, so it has no colour of danger. */
const OMEN = new Color(0.62, 0.55, 0.42);
/** Seconds in which a seal is painted, and half the size of a core at its birth and at its end, flames included. */
const PAINTED = 0.8;
const CORE_SIZE = [0.75, 1.5] as const;
const MAX_CORES = 8;
/** Clangs of one shield that show in full; the rest of a flurry only throws sparks. */
const CLANG_REST = 0.07;

interface Seal {
  id: number;
  seen: boolean;
  age: number;
}

/**
 * A broken shield: its circle lies in pieces where it was. A ring that runs outwards is what the brute's fire does, and that one hurts.
 * `gap` is the share of the circle that is missing, `out` and `aside` how many metres a piece has been knocked off its place.
 */
const PIECES = { count: 6, gap: 0.24, half: 0.27, out: [0.1, 0.6], aside: 0.7, lasts: 0.9, glows: 0.55 } as const;

export function createTraits(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks, shards, debris } = kit;
  const { env } = ctx;
  const shared = { uNoise: uniforms.uNoise, uNow: uniforms.uNow };
  const ground = new LiveBatch(ctx.scene, {
    name: 'seals',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('seals', shared, GROUND_VERTEX, GROUND_FRAGMENT),
    layout: { aPlace: 4, aSize: 4, aTint: 4, aPhase: 1 },
    capacity: 40,
    order: ORDER.mark,
  });
  const cores = new LiveBatch(ctx.scene, {
    name: 'cores',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('cores', { ...shared, uTint: { value: TRAIT_COLORS.volatile } }, CORE_VERTEX, CORE_FRAGMENT),
    layout: { aPlace: 4, aState: 3 },
    capacity: MAX_CORES,
    order: ORDER.bolt,
    reflect: true,
  });
  const seals: Seal[] = Array.from({ length: 6 }, () => ({ id: 0, seen: false, age: 0 }));
  const owed = { motes: 0, smoke: 0, cinders: 0, hem: 0, train: 0 };
  const at = new Vector3();
  let nextClang = 0;

  /** How many of a kind are due by now, for each of those who shed them. */
  const due = (kind: keyof typeof RATE): number => {
    owed[kind] += RATE[kind] * clock.dt;
    const count = Math.floor(owed[kind]);
    owed[kind] -= count;
    return count;
  };

  const lay = (kind: keyof typeof KIND, x: number, z: number, yaw: number, width: number, length: number, radius: number, seed: number, tint: Color, power: number, phase: number) => {
    const { data } = ground;
    let i = ground.next();
    data[i++] = x;
    data[i++] = z;
    data[i++] = yaw;
    data[i++] = KIND[kind];
    data[i++] = width;
    data[i++] = length;
    data[i++] = radius;
    data[i++] = seed;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = power;
    data[i++] = phase;
  };

  // --- Events ---------------------------------------------------------------------

  const clang = (e: Event<'hit'>) => {
    const tint = TRAIT_COLORS.aegis;
    sparks.burst(CLANG, 5, e.x, e.y, e.z, -e.dirX, 0.4, -e.dirZ, tint);
    if (clock.now < nextClang) return;
    nextClang = clock.now + CLANG_REST;
    const ring = glints.add('ring', clock.now, 0.3, e.x, e.y, e.z, 0.85);
    ring.start = 0.5;
    ring.line = 0.08;
    ring.stroke = 0.3;
    ring.tint.copy(tint);
    ring.power = 1;
    ring.pull = 0.9;
  };

  const hand = createHand(kit, 60);
  const splinter = ({ x, z, radius }: Event<'wardBreak'>) => {
    const { aside, count, gap, glows, half, lasts, out } = PIECES, first = rand(0, Math.PI * 2);
    whose.own = false;
    for (let i = 0; i < count; i++) {
      const angle = first + ((i + rand(-0.12, 0.12)) / count) * Math.PI * 2, far = rand(...out), off = rand(-aside, aside);
      const [cx, cz] = [x + Math.sin(angle) * far + Math.cos(angle) * off, z + Math.cos(angle) * far - Math.sin(angle) * off];
      const reach = (Math.PI / count) * (1 - gap) * rand(0.65, 1.1), piece = { radius, from: angle - reach, to: angle + reach };
      hand.write(STROKE.line, cx, cz, half, 0.04, lasts * rand(0.85, 1.1), { ...piece, tint: COLORS.hostile, strength: 0.12, cools: 14 });
      hand.write(STROKE.line, cx, cz, half * 0.48, 0.04, glows * rand(0.85, 1.1), { ...piece, tint: TRAIT_COLORS.aegis, strength: 1.3, cools: 2.5 });
    }
    whose.own = true;
  };

  const shatter = (e: Event<'wardBreak'>) => {
    const { now } = clock;
    const tint = TRAIT_COLORS.aegis;
    if (flags.savage) splinter(e);
    else {
      const ring = marks.add('ring', now, 0.6, e.x, e.z, e.radius * 1.25);
      ring.from = e.radius * 0.85;
      ring.line = 0.4;
      ring.tint.copy(tint);
      ring.power = 1;
      ring.cover = 0.35;
      const wall = walls.add('ripple', now, 0.5, e.x, 0, e.z);
      wall.from = e.radius * 0.3;
      wall.to = e.radius * 1.1;
      wall.width = 0.9;
      wall.height = 0.55;
      wall.tint.copy(tint);
      wall.power = 0.9;
    }
    for (let i = 0; i < 26; i++) {
      const angle = ((i + rand(-0.4, 0.4)) / 26) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      shards.burst(SPLINTERS, 1, e.x + dx * e.radius, 0.1, e.z + dz * e.radius, dx * 0.4, 0.7, dz * 0.4, tint);
    }
    sparks.burst(CINDERS, 16, e.x, 1, e.z, 0, 0.4, 0, tint, 1.3);
    env.flash(e.x, 1.2, e.z, tint, 1.8, 0.5, 8);
  };

  const burst = (e: Event<'coreBurst'>) => {
    const { now } = clock;
    const tint = TRAIT_COLORS.volatile;
    const halo = glints.add('halo', now, 0.32, e.x, e.y, e.z, e.radius * 0.9);
    halo.tint.copy(tint);
    halo.power = 2;
    halo.cover = 0.6;
    const star = glints.add('star', now, 0.26, e.x, e.y, e.z, e.radius * 0.95);
    star.turn = rand(0, 1.5);
    star.tint.copy(tint);
    star.power = 1.5;
    // What is left of it is ink: the danger is over with the blast.
    if (flags.savage) splashed(hand, e.x, e.z, e.radius, waysOut(8));
    const ring = glints.add('ring', now, flags.savage ? 0.22 : 0.4, e.x, e.y, e.z, e.radius * 0.8);
    ring.start = 0.4;
    ring.line = 0.2;
    ring.stroke = 0.25;
    ring.tint.copy(tint);
    ring.power = 1.1;
    sparks.burst(FLINGS, 26, e.x, e.y, e.z, 0, 0.2, 0, tint);
    sparks.burst(FUMES, 12, e.x, e.y, e.z, 0, 0.2, 0, flags.savage ? INK : tint);
    debris.burst(14, e.x, e.z, 1.4, 6);
  };

  // --- Every frame -------------------------------------------------------------------

  /** Shows how far a shield reaches, and binds those behind it to its bearer. */
  const drawSeals = (enemies: readonly EnemyState[], alpha: number) => {
    const tint = TRAIT_COLORS.aegis;
    for (const seal of seals) seal.seen = false;
    for (const enemy of enemies) {
      if (enemy.trait !== 'aegis' || enemy.anim === 'spawn' || enemy.anim === 'death') continue;
      const seal = seals.find(({ id }) => id === enemy.id) ?? seals.find(({ id }) => id === 0);
      if (!seal) continue;
      if (seal.id !== enemy.id) Object.assign(seal, { id: enemy.id, age: 0 });
      seal.seen = true;
      seal.age += clock.dt;
      const x = lerp(enemy.px, enemy.x, alpha);
      const z = lerp(enemy.pz, enemy.z, alpha);
      const room = AEGIS.reach * 1.04 + 0.2;
      lay('seal', x, z, 0, room, room, AEGIS.reach, hash(enemy.id), tint, 0.85, easeOut(seal.age / PAINTED, 1.6));
      for (const other of enemies) {
        if (other.wardedBy !== enemy.id) continue;
        const dx = lerp(other.px, other.x, alpha) - x;
        const dz = lerp(other.pz, other.z, alpha) - z;
        const length = Math.hypot(dx, dz);
        if (length < 0.1) continue;
        lay('thread', x + dx / 2, z + dz / 2, Math.atan2(dx, dz), 0.3, length / 2, 0, hash(other.id), tint, 0.9, 0);
        marks.glow(x + dx, z + dz, other.radius * 2.2, tint, 0.4, 0.12);
      }
    }
    for (const seal of seals) if (!seal.seen) seal.id = 0;
  };

  const drawCore = ({ id, x, y, z, time, duration }: CoreState, motes: number) => {
    const burned = Math.min(1, time / duration);
    const beat = 1 + 0.07 * Math.sin(time * (14 + 26 * burned));
    const shiver = 0.05 * burned * burned;
    at.set(x + rand(-shiver, shiver), y + rand(-shiver, shiver), z + rand(-shiver, shiver));
    const { data } = cores;
    let i = cores.next();
    data[i++] = at.x;
    data[i++] = at.y;
    data[i++] = at.z;
    data[i++] = lerp(CORE_SIZE[0], CORE_SIZE[1], burned * burned) * beat * smooth(0, 0.12, time + 0.02);
    data[i++] = burned;
    data[i++] = time;
    data[i++] = hash(id);
    marks.glow(x, z, 1.4 + 1.2 * burned, TRAIT_COLORS.volatile, 0.5 + 0.7 * burned, 0.15);
    for (let n = 0; n < motes; n++) {
      const angle = rand(0, Math.PI * 2);
      const rise = rand(-0.4, 0.9);
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      sparks.burst(DRAWN_IN, 1, x + dx * 1.3, y + rise, z + dz * 1.3, -dx, -rise * 0.7, -dz, TRAIT_COLORS.volatile);
    }
  };

  return {
    name: 'vfx.traits',
    onEvent(event) {
      if (event.type === 'hit') {
        if (event.warded) clang(event);
      } else if (event.type === 'wardBreak') shatter(event);
      else if (event.type === 'coreBurst') burst(event);
    },
    update(frame, sim) {
      const { enemies } = sim;
      drawSeals(enemies, frame.foeAlpha);

      const motes = due('motes');
      for (const core of sim.cores) drawCore(core, motes);

      const smoke = due('smoke');
      const cinders = due('cinders');
      const hem = due('hem');
      const train = due('train');
      for (const enemy of enemies) {
        const { trait, anim, radius, height } = enemy;
        if (!trait || anim === 'spawn' || anim === 'death') continue;
        const x = lerp(enemy.px, enemy.x, frame.foeAlpha);
        const y = lerp(enemy.py, enemy.y, frame.foeAlpha);
        const z = lerp(enemy.pz, enemy.z, frame.foeAlpha);
        if (trait === 'volatile') {
          // Its heart shows through its ribs.
          at.set(x, y + height * 0.55, z);
          const beat = 0.6 + 0.5 * Math.sin(clock.now * 7 + enemy.id) ** 3;
          // Where the cracks in its body show the fire, a fog of light would only hide them.
          if (flags.savage) glints.draw('halo', at, radius * (0.75 + 0.35 * beat), 0, TRAIT_COLORS.volatile, 0.2 + 0.35 * beat, 0.05, radius * 1.2);
          else glints.draw('halo', at, radius * (1.5 + 0.5 * beat), 0, TRAIT_COLORS.volatile, 0.55 + 0.75 * beat, 0.2, radius * 1.2);
          sparks.burst(CINDERS, hem, x, y + height * 0.5, z, 0, 0.5, 0, TRAIT_COLORS.volatile);
        } else if (trait === 'shade') {
          if (flags.savage) sparks.burst(TRAIN, train, x, y + rand(0.05, height * 0.22), z, 0, 0.1, 0, INK, 0.7 + radius * 0.5);
          else sparks.burst(CINDERS, enemy.slipTo ? cinders : hem, x, y + 0.2, z, 0, 0.5, 0, TRAIT_COLORS.shade);
          if (!enemy.slipTo) continue;
          sparks.burst(SMOKE, smoke, x, y + rand(0.1, height * 0.8), z, 0, 0.2, 0, INK, 0.8 + radius * 0.4);
          const progress = Math.min(1, enemy.animTime / enemy.animDuration);
          const size = radius * 1.9;
          lay('omen', enemy.slipTo.x, enemy.slipTo.z, 0, size, size, size, hash(enemy.id), OMEN, 1 - smooth(0.8, 1, progress), progress);
        }
      }
      hand.draw();
      ground.flush();
      cores.flush();
    },
    dispose() {
      ground.dispose();
      cores.dispose();
    },
  };
}
