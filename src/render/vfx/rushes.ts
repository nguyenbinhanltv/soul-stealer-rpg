/** The rush of an umbrella: a saw of light round its rim, the spray it throws up, and what comes of a stone lantern in its way. */
import { Color, PlaneGeometry } from 'three';
import { flags } from '../../flags';
import type { EnemyState, GameEvent } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { LiveBatch } from './batch';
import { groundAt } from './ground';
import { HAND } from './hands';
import type { Kit } from './kit';
import { hash, lerp, rand, smooth } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** The open canopy: radius, height of its rim as a share of the body, and how far it leans into the rush. */
const RIM = { radius: 0.94, height: 0.5, lean: 0.3 };
const SPIN = 27;
const MAX_SAWS = 10;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // centre, facing
attribute vec4 aState;  // radius, turn, power, seed
uniform float uLean;
varying vec2 vAt;
varying vec4 vState;
void main() {
  vAt = position.xy * 2.0 * 1.4;
  vec2 p = vAt * aState.x;
  float s = sin(aPlace.w);
  float c = cos(aPlace.w);
  vec3 front = vec3(s * cos(uLean), -sin(uLean), c * cos(uLean));
  vec3 left = vec3(c, 0.0, -s);
  vState = aState;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + front * p.y + left * p.x, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vState;
uniform vec3 uTint;
void main() {
  float r = length(vAt);
  float seed = vState.w;
  // Three teeth chase each other round the rim, each with a tail.
  float turn = (vState.y - atan(vAt.x, vAt.y)) / 6.28318;
  float tail = fract(turn * 3.0 + seed);
  float bristle = spread(texture2D(uNoise, vec2(r * 0.55 + seed, turn * 0.5)).r);
  float fine = spread(texture2D(uNoise, vec2(r * 1.7 - seed, turn * 0.8 + seed)).r);
  float fade = exp(-tail * 3.4) * smoothstep(0.0, 0.03, tail);
  float whole = smoothstep(tail * 0.9 - 0.25, tail * 0.9 + 0.05, bristle * 0.6 + fine * 0.4);
  float edge = exp(-pow((r - 1.0) / (0.018 + 0.04 * fade), 2.0));
  float inner = smoothstep(0.66, 1.0, r) * step(r, 1.0);
  // Sparks torn off at the rim fly out along it.
  float outer = (1.0 - smoothstep(1.0, 1.32, r + tail * 0.10)) * step(1.0, r) * pow(fine, 2.0);
  vec3 hot = kindle(uTint);
  vec3 light = hot * edge * (0.10 + 3.0 * fade) + (uTint * (inner * inner * 1.3 + outer * 1.6) + hot * inner * fine * 0.5) * fade * whole;
  float cover = edge * (0.08 + 0.5 * fade) + inner * inner * fade * whole * 0.45 + outer * fade * 0.25;
  paint(light * vState.z, cover * vState.z);
}
`;

const SHAKEN: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.025, 0.055], speed: [2.5, 5], spread: 0.12, lift: [0.4, 1.8], scatter: 0.1, drag: 0.8, gravity: 12, glow: 0.9, cover: 0.45 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.06], speed: [2.5, 6], spread: 0.3, lift: [1, 3.4], scatter: 0.2, drag: 0.6, gravity: 12, glow: 0.9, cover: 0.45 };
const MIST: SparkRecipe = { kind: 'puff', life: [0.4, 0.8], size: [0.25, 0.5], speed: [0.4, 1.6], spread: 0.7, lift: [0.2, 0.9], scatter: 0.4, drag: 2.4, gravity: -0.2, glow: 0.7, cover: 0.3 };
const STRUCK: SparkRecipe = { kind: 'spark', life: [0.18, 0.45], size: [0.06, 0.12], speed: [4, 12], spread: 0.7, lift: [0.5, 5], scatter: 0.1, drag: 3.5, gravity: 10, glow: 2.4, cover: 0.5 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.5, 1.1], size: [0.35, 0.8], speed: [0.8, 3], spread: 0.8, lift: [0.4, 1.6], scatter: 0.3, drag: 2.6, gravity: -0.1, glow: 0.6, cover: 0.5 };
const CHIPS: ShardRecipe = { life: [0.6, 1.2], size: [0.04, 0.1], stretch: [0.7, 1.5], speed: [2, 6], spread: 0.6, lift: [1.5, 5], scatter: 0.2, gravity: 13, tumble: true, glow: 0 };
const DIZZY: SparkRecipe = { kind: 'mote', life: [0.32, 0.5], size: [0.07, 0.11], speed: [0, 0.1], spread: 1, drag: 1, gravity: -0.3, glow: 2.2, cover: 0.5 };
const STONE = new Color('#8d8778');
const FLINT = new Color('#ffc46a');

/** Dust from under its one foot, where there is stone. */
const KICKED: SparkRecipe = { kind: 'puff', life: [0.45, 0.95], size: [0.25, 0.6], speed: [0.6, 2.4], spread: 0.6, lift: [0.2, 1], scatter: 0.35, drag: 2.6, gravity: -0.12, glow: 0.7, cover: 0.36 };
const GROUND_DUST = new Color('#8f877c');
const TORN = [new Color('#7c2720'), new Color('#bfa97e')] as const;
/** What the rim flings off as it goes by: seconds from one stroke to the next, and how far round it runs. They fall on either side in turn. */
const CURL = { every: 0.07, from: 0.1, to: 2.5, reach: 1.18 };

/** Per second: drops and mist along the way, and lights round the head of one that reels. */
const RATE = { spray: 90, mist: 22, dizzy: 48 };
/** Seconds the saw takes to die down after the rush. */
const RUN_DOWN = 0.4;

export function createRushes(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, marks, glints, sparks, shards, debris } = kit;
  const saws = new LiveBatch(ctx.scene, {
    name: 'saws',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('saws', { uNoise: uniforms.uNoise, uTint: { value: COLORS.hostile }, uLean: { value: RIM.lean } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aState: 4 },
    capacity: MAX_SAWS,
    order: ORDER.arc,
    reflect: true,
  });
  /** The last stroke each of them has flung off, for as long as it rushes. */
  const curls = new Map<number, number>();
  const owed = { spray: 0, mist: 0, dizzy: 0 };
  let turn = 0;

  const saw = (enemy: EnemyState, x: number, z: number, size: number, power: number) => {
    if (power <= 0.01) return;
    const { data } = saws;
    let i = saws.next();
    data[i++] = x;
    data[i++] = RIM.height * enemy.height;
    data[i++] = z;
    data[i++] = enemy.facing;
    data[i++] = RIM.radius * size;
    data[i++] = turn;
    data[i++] = power;
    data[i++] = hash(enemy.id);
    marks.glow(x, z, 1.7 * size, COLORS.hostile, 0.5 * power, 0.15);
  };

  /** Throws the water off as it bursts open. */
  const shake = (e: Event<'enemyWindup'>) => {
    for (let i = 0; i < 18; i++) {
      const angle = ((i + rand(-0.4, 0.4)) / 18) * Math.PI * 2;
      sparks.burst(SHAKEN, 1, e.x + Math.sin(angle) * 0.5, 1.45, e.z + Math.cos(angle) * 0.5, Math.sin(angle), 0.1, Math.cos(angle), COLORS.slash, 1, e.duration * 0.4);
    }
  };

  const crash = (e: Pick<Event<'crash'>, 'x' | 'z' | 'dirX' | 'dirZ'>) => {
    const { now } = clock;
    const y = 0.85;
    const star = glints.add('star', now, 0.24, e.x, y, e.z, 1.5);
    star.turn = rand(0, 1.5);
    star.tint.copy(FLINT);
    star.power = 1.5;
    const ring = glints.add('ring', now, 0.34, e.x, y, e.z, 1.2);
    ring.start = 0.35;
    ring.line = 0.14;
    ring.stroke = 0.25;
    ring.tint.copy(FLINT);
    ring.power = 0.9;
    sparks.burst(STRUCK, 24, e.x, y, e.z, -e.dirX, 0.4, -e.dirZ, FLINT);
    sparks.burst(DUST, 9, e.x, y, e.z, -e.dirX, 0.3, -e.dirZ, STONE);
    shards.burst(CHIPS, 12, e.x, y, e.z, -e.dirX, 0.5, -e.dirZ, STONE);
    debris.burst(6, e.x - e.dirX * 0.6, e.z - e.dirZ * 0.6, 0.8, 4);
    ctx.env.flash(e.x, 1.2, e.z, FLINT, 1.6, 0.35, 6);
  };

  const wake = ({ facing }: EnemyState, x: number, z: number, size: number, drops: number, puffs: number) => {
    const dirX = Math.sin(facing);
    const dirZ = Math.cos(facing);
    for (let i = 0; i < drops; i++) {
      const side = i % 2 ? 1 : -1;
      const wide = side * rand(0.3, 0.9) * size;
      const behind = rand(-0.2, 0.5);
      sparks.burst(SPRAY, 1, x + dirZ * wide - dirX * behind, 0.08, z - dirX * wide - dirZ * behind, dirZ * side - dirX * 0.5, 0.2, -dirX * side - dirZ * 0.5, COLORS.slash);
    }
    if (puffs > 0) sparks.burst(MIST, puffs, x - dirX * 0.5, 0.2, z - dirZ * 0.5, -dirX, 0.1, -dirZ, COLORS.slash);
  };

  /** The saw leaves a stroke of ink in the air, curled as the rim is, now to its left and now to its right. */
  const curl = ({ facing, height }: EnemyState, x: number, z: number, size: number, side: number) => {
    // Gone before the next but one, and black: the wheel is the danger, not where it has been.
    const arc = kit.arcs.add(clock.now, 0.1, 0.27);
    arc.hand = HAND.brush;
    arc.at.set(x, height * (RIM.height - 0.06), z);
    arc.facing = facing;
    arc.from = side * CURL.from;
    arc.to = side * CURL.to;
    arc.roll = side * 0.16;
    arc.reach = CURL.reach * size;
    arc.width = size * 0.66;
    arc.gather = 0.06;
    arc.thick = 0.06;
    arc.power = 0.3;
    arc.tint.copy(COLORS.hostile);
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    if (groundAt(x, z, ctx.env.biome, ctx.env.uniforms.uWaterLevel.value > 0) !== 'water') sparks.burst(KICKED, 4, x - dx * 0.3, 0.14, z - dz * 0.3, -dx * 0.6 + dz * side * 0.7, 0.2, -dz * 0.6 - dx * side * 0.7, GROUND_DUST, size);
  };

  /** It comes to rest: the last of its speed goes round it once, with the paper that came off. */
  const spent = ({ facing, height }: EnemyState, x: number, z: number, size: number) => {
    const arc = kit.arcs.add(clock.now, 0.3, 0.5);
    arc.hand = HAND.brush;
    arc.at.set(x, height * 0.34, z);
    arc.facing = facing;
    arc.from = 0.2;
    arc.to = 5.9;
    arc.reach = 1.35 * size;
    arc.width = 0.42 * size;
    arc.gather = 0.3;
    arc.thick = 0.03;
    arc.power = 0.3;
    arc.tint.copy(COLORS.hostile);
    for (let i = 0; i < 2; i++) kit.scraps.burst(i ? 4 : 7, x, height * 0.5, z, Math.sin(facing), 0.5, Math.cos(facing), 2.8, 0.1, TORN[i]!);
    if (groundAt(x, z, ctx.env.biome, ctx.env.uniforms.uWaterLevel.value > 0) === 'water') return;
    for (let i = 0; i < 8; i++) sparks.burst(KICKED, 1, x, 0.14, z, Math.sin(i * 0.785), 0.15, Math.cos(i * 0.785), GROUND_DUST, size);
  };

  const due = (kind: keyof typeof RATE, dt: number): number => {
    owed[kind] += RATE[kind] * dt;
    const count = Math.floor(owed[kind]);
    owed[kind] -= count;
    return count;
  };

  return {
    name: 'vfx.rushes',
    onEvent(event) {
      if (event.type === 'runStart') curls.clear();
      if (event.type === 'enemyWindup' && event.attack === 'rush') shake(event);
      else if (event.type === 'crash' || (event.type === 'collide' && event.otherId === 0)) crash(event);
    },
    update(frame: FrameInfo, sim) {
      // Everything here goes at the pace of the enemies.
      const { foeAlpha: alpha, foeDt: dt } = frame;
      turn = (turn + SPIN * dt) % (Math.PI * 2);
      const drops = due('spray', dt);
      const puffs = due('mist', dt);
      const lights = due('dizzy', dt);
      for (const enemy of sim.enemies) {
        if (enemy.kind !== 'kasa') continue;
        const { anim, animTime, animDuration } = enemy;
        const x = lerp(enemy.px, enemy.x, alpha);
        const z = lerp(enemy.pz, enemy.z, alpha);
        const size = enemy.radius / 0.5;
        if (anim === 'windup') saw(enemy, x, z, size, 0.75 * smooth(0.6, 1, animTime / animDuration));
        else if (anim === 'attack') {
          saw(enemy, x, z, size, 1);
          wake(enemy, x, z, size, drops, puffs);
          const count = Math.floor(animTime / CURL.every);
          if (flags.savage && curls.get(enemy.id) !== count) {
            curls.set(enemy.id, count);
            curl(enemy, x, z, size, count % 2 ? 1 : -1);
          }
        } else if (anim === 'recover') {
          if (curls.delete(enemy.id)) spent(enemy, x, z, size);
          saw(enemy, x, z, size, 0.8 * (1 - smooth(0, RUN_DOWN, animTime)));
          if (animTime < RUN_DOWN || animTime > animDuration - 0.25) continue;
          // Three lights go round its head: now it can be cut down.
          for (let i = 0; i < lights; i++) {
            const angle = animTime * 5.5 + ((i + Math.floor(animTime * 60)) % 3) * 2.094;
            sparks.burst(DIZZY, 1, x + Math.sin(angle) * 0.42 * size, enemy.height * 1.12, z + Math.cos(angle) * 0.42 * size, 0, 1, 0, SOUL_COLOR);
          }
        }
      }
      saws.flush();
    },
    dispose() {
      saws.dispose();
    },
  };
}
