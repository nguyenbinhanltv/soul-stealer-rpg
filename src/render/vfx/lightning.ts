/**
 * Lightning that leaps from one body to the next, or comes down out of a storm or on an awakened sword:
 * a crooked line of light that jumps to another shape before it dies. One that he takes with his sword
 * goes on into his blades, and they crackle for as long as they hold it.
 */
import { Color, PlaneGeometry, Vector3 } from 'three';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { BOUND, HEAVEN, LEVIN } from '../../game/config';
import { BLESSING_COLORS, FAMILY_COLORS, STORM_COLOR } from '../palette';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { rand } from './math';
import { Pool, progress, type Timed } from './pool';
import { effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

/** Each instance is one straight link. The quad is wide enough for round ends, so links join without a seam. */
const VERTEX = /* glsl */ `
attribute vec4 aFrom;  // position, half width of the light
attribute vec4 aTo;    // position, strength
attribute vec3 aTint;
varying vec3 vAt;      // along the link and across it, in half widths; length of the link
varying float vPower;
varying vec3 vTint;
void main() {
  vTint = aTint;
  vec4 a = viewMatrix * vec4(aFrom.xyz, 1.0);
  vec4 b = viewMatrix * vec4(aTo.xyz, 1.0);
  vec2 d = b.xy - a.xy;
  float l = max(length(d), 1e-4);
  d /= l;
  float w = aFrom.w;
  float s = position.x + 0.5;
  vec4 c = mix(a, b, s);
  c.xy += d * (position.x * 2.0 * w) + vec2(-d.y, d.x) * (position.y * 2.0 * w);
  c.xyz *= 1.0 - 0.9 / max(length(c.xyz), 1.0);
  vAt = vec3(s * l / w + position.x * 2.0, position.y * 2.0, l / w);
  vPower = aTo.w;
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vAt;
varying float vPower;
varying vec3 vTint;
void main() {
  float d = length(vec2(vAt.x - clamp(vAt.x, 0.0, vAt.z), vAt.y));
  float glow = pow(max(0.0, 1.0 - d), 2.5);
  float core = 1.0 - smoothstep(0.10, 0.24, d);
  paint((kindle(vTint) * core * 2.4 + vTint * glow * 0.9) * vPower, (core * 0.8 + glow * 0.3) * min(1.0, vPower));
}
`;

const CRACKLE: SparkRecipe = { kind: 'spark', life: [0.1, 0.26], size: [0.05, 0.09], speed: [3, 9], spread: 1, lift: [0, 2.5], drag: 5, gravity: 7, glow: 2.4, cover: 0.45 };

/** Where a bolt out of the storm comes down. */
const SPLINTERS: SparkRecipe = { kind: 'spark', life: [0.18, 0.5], size: [0.06, 0.12], speed: [5, 14], spread: 0.75, lift: [1, 5], drag: 3, gravity: 12, glow: 2.6, cover: 0.5 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.8], size: [0.03, 0.07], speed: [2, 6], spread: 0.7, lift: [2, 6], scatter: 0.7, drag: 0.5, gravity: 13, glow: 0.9, cover: 0.45 };
const STEAM: SparkRecipe = { kind: 'puff', life: [0.7, 1.4], size: [0.4, 0.9], speed: [0.4, 1.4], spread: 1, lift: [0.4, 1.2], scatter: 0.8, drag: 1.6, gravity: -0.3, glow: 0.8, cover: 0.3 };
/** The air above a marked spot begins to crackle. Per second, at the end of the notice. */
const STATIC: SparkRecipe = { kind: 'spark', life: [0.12, 0.3], size: [0.03, 0.05], speed: [1, 3], spread: 0.35, scatter: 1.5, drag: 2, gravity: -3, glow: 1.8, cover: 0.3 };
const CRACKLES = 46;

const MAX_BOLTS = 26;
const MAX_JOINTS = 12;
/** Height of the clouds, half width of a bolt at its foot, and how long it is seen. */
const STORM = { height: 11, width: 0.5, life: 0.42 };
/** The one that a sword calls down meets it at its pommel, and those that leap from there are a little stronger than others. */
const CALLED = { foot: 1.3, width: 0.46, leaps: 0.38 };
/** The one he takes with his sword, how long it runs down into him, and into how many of his blades. */
const TAKEN = { width: 0.42, great: 0.62, arcs: 9 };
/** Blades that hold it: arcs per second at the most, and their width. */
const LADEN = { arcs: 16, width: 0.15, life: 0.13, reach: 2.4 };
/** The one a dash calls down. */
const DASHED = { width: 0.4, reach: 2 };
/** Metres between two bends, and how far they stray, as a share of the length up to a limit. */
const BEND = { every: 0.55, share: 0.13, most: 0.42 };
/** Shapes a bolt takes one after another, and its side branch. */
const SHAPES = 3;
const LIFE = 0.24;
const TWIG = 3;

interface Bolt extends Timed {
  joints: number;
  shape: number;
  /** Half width of its light, in metres. */
  width: number;
  /** Out of the clouds rather than from body to body. */
  falls: boolean;
  readonly tint: Color;
  /** From end to end, one after another: x, y, z. */
  readonly path: Float32Array;
  readonly twig: Float32Array;
  readonly from: Vector3;
  readonly to: Vector3;
}

export function createLightning(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, glints, marks, seals, sparks, walls, blades } = kit;
  const { env, anchors } = ctx;
  const batch = new LiveBatch(ctx.scene, {
    name: 'lightning',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('lightning', { uNoise: uniforms.uNoise }, VERTEX, FRAGMENT),
    layout: { aFrom: 4, aTo: 4, aTint: 3 },
    capacity: MAX_BOLTS * (MAX_JOINTS + TWIG),
    order: ORDER.glint,
    reflect: true,
  });
  const pool = new Pool<Bolt>(MAX_BOLTS, () => ({
    born: 0, life: LIFE, joints: 0, shape: 0, width: 0.3, falls: false, tint: new Color(), path: new Float32Array((MAX_JOINTS + 1) * 3), twig: new Float32Array((TWIG + 1) * 3), from: new Vector3(), to: new Vector3(),
  }));
  const along = new Vector3();
  const aside = new Vector3();

  /** Bends a bolt anew. Its ends stay where they are. */
  const bend = (bolt: Bolt) => {
    const { joints, path, twig, from, to, falls } = bolt;
    along.copy(to).sub(from);
    const length = along.length();
    // One that falls strays to the side of the screen, where it can be seen.
    if (falls) aside.set(1, 0, 0);
    else aside.set(-along.z, 0, along.x).normalize();
    const stray = falls ? 0.8 : Math.min(BEND.most, length * BEND.share);
    const branch = falls ? 1.1 : 0.34;
    for (let j = 0; j <= joints; j++) {
      const off = j === 0 || j === joints ? 0 : rand(-stray, stray);
      const up = j === 0 || j === joints ? 0 : rand(-stray, stray);
      path[j * 3] = from.x + (along.x * j) / joints + aside.x * off;
      path[j * 3 + 1] = from.y + (along.y * j) / joints + up;
      path[j * 3 + 2] = from.z + (along.z * j) / joints + aside.z * off;
    }
    const root = 1 + Math.floor(rand(0, joints - 1));
    const way = Math.random() < 0.5 ? -1 : 1;
    for (let j = 0; j <= TWIG; j++) {
      const out = j * branch;
      twig[j * 3] = path[root * 3] + aside.x * way * out + (along.x / length) * out * 0.8 + (j ? rand(-0.12, 0.12) : 0);
      twig[j * 3 + 1] = path[root * 3 + 1] + (j ? rand(-0.25, 0.2) : 0);
      twig[j * 3 + 2] = path[root * 3 + 2] + aside.z * way * out + (along.z / length) * out * 0.8 + (j ? rand(-0.12, 0.12) : 0);
    }
  };

  const strike = (e: Extract<GameEvent, { type: 'thunder' }>) => {
    const tint = e.divine ? FAMILY_COLORS.pierce : BLESSING_COLORS.thunder;
    if (!e.divine && e.fromY === BOUND.storm.sky) {
      strikeDown(e, tint);
      return;
    }
    const bolt = pool.take(clock.now, LIFE);
    bolt.from.set(e.fromX, e.fromY, e.fromZ);
    bolt.to.set(e.x, e.y, e.z);
    bolt.joints = Math.min(MAX_JOINTS, Math.max(3, Math.round(bolt.from.distanceTo(bolt.to) / BEND.every)));
    bolt.shape = -1;
    bolt.width = e.divine ? CALLED.leaps : 0.3;
    bolt.falls = false;
    bolt.tint.copy(tint);
    const star = glints.add('star', clock.now, 0.24, e.x, e.y, e.z, 1.2);
    star.turn = rand(0, 3);
    star.tint.copy(tint);
    star.power = 1.2;
    star.pull = 1;
    sparks.burst(CRACKLE, 9, e.x, e.y, e.z, 0, 0.2, 0, tint);
    env.flash(e.x, e.y + 0.4, e.z, tint, 1.2, 0.24, 5);
  };

  const descend = (x: number, y: number, z: number, width: number, tint: Color) => {
    const bolt = pool.take(clock.now, STORM.life);
    // Leaning away from the camera, or it would pass right in front of it.
    bolt.from.set(x + rand(-4, 4), STORM.height, z - rand(6, 9));
    bolt.to.set(x, y, z);
    bolt.joints = MAX_JOINTS;
    bolt.shape = -1;
    bolt.width = width;
    bolt.falls = true;
    bolt.tint.copy(tint);
  };

  /** Phong Lôi: out of the sky, on whoever his dash has just cut. */
  const strikeDown = ({ x, y, z }: Extract<GameEvent, { type: 'thunder' }>, tint: Color) => {
    const { now } = clock;
    descend(x, y, z, DASHED.width, tint);
    const star = glints.add('star', now, 0.3, x, y, z, 2);
    star.turn = rand(0, 3);
    star.tint.copy(tint);
    star.power = 1.5;
    star.pull = 1;
    const ring = marks.add('ring', now, 0.45, x, z, DASHED.reach);
    ring.from = 0.3;
    ring.line = 0.2;
    ring.tint.copy(tint);
    ring.power = 0.8;
    sparks.burst(CRACKLE, 16, x, y, z, 0, 0.3, 0, tint);
    sparks.burst(SPRAY, 10, x, 0.05, z, 0, 1, 0, env.palette.rim);
    env.flash(x, 1.6, z, tint, 2, 0.32, 7);
  };

  /** The sword stands in the ground, and heaven answers it. */
  const answer = ({ x, z }: Extract<GameEvent, { type: 'relic' }>) => {
    const { now } = clock;
    const tint = FAMILY_COLORS.pierce;
    descend(x, CALLED.foot, z, CALLED.width, tint);
    const star = glints.add('star', now, 0.36, x, CALLED.foot, z, 3);
    star.turn = rand(0, 3);
    star.tint.copy(tint);
    star.power = 1.7;
    star.pull = 1;
    const ring = marks.add('ring', now, 0.5, x, z, HEAVEN.reach);
    ring.from = 0.5;
    ring.line = 0.24;
    ring.tint.copy(tint);
    ring.power = 0.7;
    const brand = seals.stamp(now, 1.2, x, z, 1.9);
    brand.tint.copy(tint);
    brand.cover = 0.3;
    sparks.burst(SPLINTERS, 22, x, CALLED.foot, z, 0, 0.4, 0, tint);
    sparks.burst(SPRAY, 14, x, 0.05, z, 0, 1, 0, env.palette.rim);
    env.flash(x, 1.8, z, tint, 2.2, 0.4, 8);
    env.glare(0.45);
  };

  const fall = ({ x, z, radius }: Extract<GameEvent, { type: 'skyfall' }>) => {
    const { now } = clock;
    descend(x, 0.05, z, STORM.width, STORM_COLOR);
    const star = glints.add('star', now, 0.3, x, 0.5, z, 3.2);
    star.turn = rand(0, 3);
    star.tint.copy(STORM_COLOR);
    star.power = 1.6;
    star.pull = 1;
    const ring = marks.add('ring', now, 0.55, x, z, radius * 1.15);
    ring.from = 0.3;
    ring.line = 0.22;
    ring.tint.copy(STORM_COLOR);
    const crack = marks.add('crack', now, 2.4, x, z, radius * 0.95);
    crack.line = 0.07;
    crack.tint.copy(STORM_COLOR);
    crack.power = 1.4;
    const crown = walls.add('crown', now, 0.5, x, 0, z);
    crown.from = 0.4;
    crown.to = radius * 0.9;
    crown.height = 1.7;
    crown.tint.copy(STORM_COLOR);
    sparks.burst(SPLINTERS, 26, x, 0.15, z, 0, 1, 0, STORM_COLOR);
    sparks.burst(SPRAY, 26, x, 0.05, z, 0, 1, 0, env.palette.rim);
    sparks.burst(STEAM, 9, x, 0.2, z, 0, 1, 0, env.palette.fog, 1, 0.05);
    env.flash(x, 1.8, z, STORM_COLOR, 2.6, 0.42, 9);
    env.glare(0.9);
  };

  /** A short one, from one point to another. */
  const leap = (from: Vector3, to: Vector3, width: number, life: number, tint: Color) => {
    const bolt = pool.take(clock.now, life);
    bolt.from.copy(from);
    bolt.to.copy(to);
    bolt.joints = Math.min(MAX_JOINTS, Math.max(3, Math.round(from.distanceTo(to) / BEND.every)));
    bolt.shape = -1;
    bolt.width = width;
    bolt.falls = false;
    bolt.tint.copy(tint);
  };

  /** Down his sword, which he holds up to it, and out into the fan. */
  const take = ({ x, z, great }: Extract<GameEvent, { type: 'boltCaught' }>) => {
    const { now } = clock;
    const size = great ? 1.5 : 1;
    const { bladeTip, chest } = anchors;
    // His arms are still on their way up.
    along.set(x, Math.max(2.3, bladeTip.y), z);
    descend(along.x, along.y, along.z, great ? TAKEN.great : TAKEN.width, STORM_COLOR);
    const star = glints.add('star', now, 0.32, along.x, along.y, along.z, 2.3 * size);
    star.turn = rand(0, 3);
    star.tint.copy(STORM_COLOR);
    star.power = 1.4;
    star.pull = 1.2;
    const halo = glints.add('ring', now, 0.42, along.x, along.y, along.z, 2.2 * size);
    halo.start = 0.3;
    halo.line = 0.06;
    halo.tint.copy(BLESSING_COLORS.thunder);
    halo.power = 1.3;
    halo.pull = 1.2;
    leap(aside.copy(along), chest, 0.34 * size, 0.34, STORM_COLOR);
    let arcs = 0;
    for (const { present, phase, middle } of blades.list) {
      if (!present || phase !== 'orbit' || arcs++ >= TAKEN.arcs) continue;
      leap(chest, middle, 0.24, rand(0.26, 0.42), BLESSING_COLORS.thunder);
      sparks.burst(CRACKLE, 4, middle.x, middle.y, middle.z, 0, 0.2, 0, BLESSING_COLORS.thunder);
    }
    // What is left of it runs off over the water.
    for (const [delay, reach] of [[0, 3.4], [0.09, 5.2]] as const) {
      const ring = marks.add('ring', now, 0.6, x, z, reach * size);
      ring.born += delay;
      ring.from = 0.4;
      ring.line = 0.2;
      ring.tint.copy(BLESSING_COLORS.thunder);
      ring.power = 0.9;
    }
    const crown = walls.add('crown', now, 0.45, x, 0, z);
    crown.from = 0.5;
    crown.to = 1.9 * size;
    crown.height = 1.3 * size;
    crown.tint.copy(STORM_COLOR);
    sparks.burst(SPLINTERS, 24 * size, along.x, along.y, along.z, 0, 0.5, 0, STORM_COLOR);
    sparks.burst(SPRAY, 22 * size, x, 0.05, z, 0, 1, 0, env.palette.rim);
    env.flash(x, 2.2, z, STORM_COLOR, 3 * size, 0.5, 10);
    env.glare(great ? 1 : 0.75);
  };

  /** From one blade to another, or along one of them. The less they still hold the seldomer. */
  const crackle = (laden: number, dt: number) => {
    if (laden === 0 || Math.random() > LADEN.arcs * (0.3 + 0.7 * Math.min(1, laden / LEVIN.great)) * dt) return;
    const near = blades.list.filter(({ present }) => present);
    if (near.length === 0) return;
    const one = near[Math.floor(Math.random() * near.length)];
    const other = near[Math.floor(Math.random() * near.length)];
    const together = other !== one && one.middle.distanceTo(other.middle) < LADEN.reach;
    leap(together ? one.tip : one.grip, together ? other.middle : one.tip, LADEN.width, LADEN.life, BLESSING_COLORS.thunder);
    if (Math.random() < 0.4) sparks.burst(CRACKLE, 2, one.tip.x, one.tip.y, one.tip.z, 0, 0.2, 0, BLESSING_COLORS.thunder);
  };

  /** Static gathers where the next bolt will come down. */
  const gather = ({ omen, ordeal, telegraphs }: Readonly<SimState>, dt: number) => {
    const thundery = omen?.id === 'storm' ? omen.ownerId : 0;
    if (thundery === 0 && !ordeal) return;
    for (const { ownerId, x, z, time, duration } of telegraphs) {
      if (ownerId !== thundery && ownerId !== ordeal?.ownerId) continue;
      const near = time / duration;
      if (Math.random() < CRACKLES * near * near * dt) sparks.burst(STATIC, 1, x, 0.1, z, 0, 1, 0, STORM_COLOR);
    }
  };

  const draw = (path: Float32Array, links: number, width: number, power: number, thins: boolean, { r, g, b }: Color) => {
    const { data } = batch;
    for (let j = 0; j < links; j++) {
      let i = batch.next();
      data[i++] = path[j * 3];
      data[i++] = path[j * 3 + 1];
      data[i++] = path[j * 3 + 2];
      data[i++] = width * (thins ? 1 - j / (links + 0.5) : 1);
      data[i++] = path[j * 3 + 3];
      data[i++] = path[j * 3 + 4];
      data[i++] = path[j * 3 + 5];
      data[i++] = power;
      data[i++] = r;
      data[i++] = g;
      data[i++] = b;
    }
  };

  return {
    name: 'vfx.lightning',
    onEvent(event) {
      if (event.type === 'thunder') strike(event);
      else if (event.type === 'skyfall') fall(event);
      else if (event.type === 'boltCaught') take(event);
      else if (event.type === 'relic' && event.family === 'pierce') answer(event);
    },
    update(frame, sim) {
      gather(sim, frame.foeDt);
      crackle(sim.laden, frame.simDt);
      for (const bolt of pool.items) {
        const t = progress(bolt, clock.now);
        if (t < 0) continue;
        const shape = Math.floor(t * SHAPES);
        if (shape !== bolt.shape) {
          bolt.shape = shape;
          bend(bolt);
        }
        // Every new shape flares up and is a little fainter than the last.
        const flare = 1 - (t * SHAPES - shape) * 0.55;
        const power = flare * (1 - 0.65 * t);
        draw(bolt.path, bolt.joints, bolt.width * (1 - 0.4 * t), power, false, bolt.tint);
        draw(bolt.twig, TWIG, bolt.width * 0.66, power * 0.7, true, bolt.tint);
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
