/** Nhất Thiểm: a slit of light over whoever stands open, a thread that shows the way through them, and the cut that opens once he is past. */
import { PlaneGeometry, Vector3 } from 'three';
import { ISSEN, LAST } from '../../game/config';
import { isBare, isWithinFlash } from '../../game/issen';
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import { longCut } from './cuts';
import type { Kit } from './kit';
import { clamp01, hash, lerp, rand } from './math';
import { COLORS, effectMaterial, INK, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.06], speed: [3, 9], spread: 0.25, lift: [1, 3.4], scatter: 0.25, drag: 0.9, gravity: 13, glow: 0.9, cover: 0.45 };
const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.14, 0.34], size: [0.05, 0.11], speed: [10, 24], spread: 0.14, lift: [-0.4, 1.4], scatter: 0.12, drag: 5, gravity: 4, glow: 2.4, cover: 0.5 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.35, 0.7], size: [0.05, 0.12], speed: [3, 11], spread: 0.35, lift: [0.5, 3], scatter: 0.15, drag: 1.2, gravity: 13, glow: 1, cover: 0.95 };
/** What is left of the light once it has opened. */
const MOTES: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.04, 0.08], speed: [0.5, 2.4], spread: 0.9, lift: [0.3, 1.8], scatter: 0.4, drag: 1.6, gravity: -0.4, glow: 2, cover: 0.35 };

const MAX_SIGNS = 16;
/** Half size of the sign, against the radius of a body, and how fast it comes and goes. */
const SIGN = { size: 0.62, least: 0.5, comes: 0.07, goes: 0.12, tilt: -0.62 };
/** How bright it is for one he cannot reach yet, or while he has to catch his breath. */
const DIM = 0.42;
/** Half width of the thread on the ground. */
const THREAD = 0.11;

const VERTEX = /* glsl */ `
attribute vec4 aFrom;  // centre of the sign and its size, or start of the thread and its half width
attribute vec4 aTo;    // end of the thread; 0 for a sign, 1 for a thread
attribute vec4 aState; // power, share of the time left, seconds, seed
varying vec3 vAt;
varying vec4 vState;
void main() {
  vState = aState;
  if (aTo.w > 0.5) {
    vec3 along = aTo.xyz - aFrom.xyz;
    float l = max(length(along), 1e-3);
    vec3 side = vec3(along.z, 0.0, -along.x) / l;
    float t = position.x + 0.5;
    vAt = vec3(t * l, position.y * 2.0, l);
    gl_Position = projectionMatrix * viewMatrix * vec4(aFrom.xyz + along * t + side * position.y * 2.0 * aFrom.w, 1.0);
  } else {
    vAt = vec3(position.xy * 2.0, -1.0);
    vec4 c = viewMatrix * vec4(aFrom.xyz, 1.0);
    c.xy += vAt.xy * aFrom.w;
    // Towards the eye, so that no body buries it.
    c.xyz *= 1.0 - 1.3 / max(length(c.xyz), 2.0);
    gl_Position = projectionMatrix * c;
  }
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vAt;
varying vec4 vState;
uniform vec3 uTint;
void main() {
  float power = vState.x;
  float left = vState.y;
  vec3 hot = kindle(uTint);
  if (vAt.z > 0.0) {
    // Dashes that run ahead of him, and fade at both ends.
    float run = fract(vAt.x * 1.15 - vState.z * 2.6);
    float dash = smoothstep(0.0, 0.08, run) * (1.0 - smoothstep(0.42, 0.62, run));
    float ends = smoothstep(0.3, 1.1, vAt.x) * smoothstep(0.0, 0.9, vAt.z - vAt.x);
    float line = exp(-vAt.y * vAt.y * 9.0) * dash * ends;
    paint((uTint * 0.9 + hot * line * 0.8) * line * power, line * 0.4 * power);
    return;
  }
  float s = sin(${SIGN.tilt.toFixed(3)});
  float k = cos(${SIGN.tilt.toFixed(3)});
  vec2 p = vec2(vAt.x * k - vAt.y * s, vAt.x * s + vAt.y * k);
  float l = length(vAt.xy);
  float px = fwidth(l);
  // The slit: an eye that narrows as the chance runs out.
  float reach = 0.98;
  float x = max(0.0, 1.0 - abs(p.x) / reach);
  float w = (0.03 + 0.075 * left) * x + 0.002;
  float slit = x * exp(-p.y * p.y / (w * w));
  float sheath = x * exp(-p.y * p.y / (w * w * 7.0));
  // The ring round it burns down like a fuse, from both ends of the slit at once.
  float a = abs(atan(p.y, p.x)) / 3.14159;
  float quarter = 1.0 - abs(a * 2.0 - 1.0);
  float lit = smoothstep(1.0 - left - 0.04, 1.0 - left + 0.02, quarter);
  float ring = (1.0 - smoothstep(0.018, 0.018 + px * 1.5, abs(l - 0.66))) * lit;
  float beat = 0.88 + 0.12 * sin(vState.z * 21.0 + vState.w * 6.0);
  vec3 light = hot * (slit * 2.6 * beat + ring * 0.8) + uTint * (sheath * 0.8 + ring * 0.9);
  paint(light * power, saturate(slit * 0.8 + sheath * 0.35 + ring * 0.6) * saturate(power));
}
`;

interface Sign {
  id: number;
  presence: number;
  bright: number;
  x: number;
  y: number;
  z: number;
  size: number;
  left: number;
}

export function createIssen(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, glints, marks, sparks, walls, debris } = kit;
  const { anchors, env } = ctx;
  const batch = new LiveBatch(ctx.scene, {
    name: 'issen',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('issen', { uNoise: uniforms.uNoise, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aFrom: 4, aTo: 4, aState: 4 },
    capacity: MAX_SIGNS + 1,
    order: ORDER.glint,
  });
  const signs = new Map<number, Sign>();
  const thread = { power: 0, x: 0, z: 0 };
  /** Where he set off. */
  const from = new Vector3();

  const setOff = (e: Event<'issen'>) => {
    from.set(e.x, 0, e.z);
    const { sheath } = anchors;
    // The guard clears the mouth of the sheath.
    const gleam = glints.add('star', clock.now, 0.2, sheath.x, sheath.y, sheath.z, 0.95);
    gleam.tint.copy(COLORS.soul);
    gleam.power = 1.5;
    gleam.pull = 1;
    const splash = walls.add('crown', clock.now, 0.4, e.x, 0, e.z);
    splash.born += ISSEN.draw;
    splash.from = 0.26;
    splash.to = 0.75;
    splash.height = 0.85;
    splash.lean = 0.5;
    splash.tint.copy(COLORS.slash);
    splash.power = 0.9;
    splash.cover = 0.45;
    sparks.burst(SPRAY, 16, e.x, 0.05, e.z, -e.dirX, 0.35, -e.dirZ, COLORS.slash, 1, ISSEN.draw);
    debris.burst(6, e.x, e.z, 0.5, 4, ISSEN.draw);
    // All that is seen of him on the way: a hair of light at the height of the sword.
    const line = glints.add('cut', clock.now, ISSEN.lands - ISSEN.draw + 0.1, e.x, 1.05, e.z, 0.035);
    line.born += ISSEN.draw;
    line.to.set(e.toX, 1.05, e.toZ);
    line.tint.copy(COLORS.soul);
    line.power = 1.1;
    line.cover = 0.3;
    line.pull = 0.6;
  };

  const land = (e: Event<'issenLand'>) => {
    const ahead = 1.6;
    const x = from.x - e.dirX * 0.4;
    const z = from.z - e.dirZ * 0.4;
    const length = Math.hypot(e.x - x, e.z - z) + ahead;
    longCut(kit, { x, z, facing: Math.atan2(e.x - x, e.z - z), length, delay: 0, weight: 1.5, tint: COLORS.soul });
    const ring = marks.add('ring', clock.now, 0.6, e.x, e.z, 2.6);
    ring.from = 0.4;
    ring.line = 0.16;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.7;
    ring.cover = 0.25;
    // The guard clicks home.
    const { sheath } = anchors;
    const click = glints.add('star', clock.now, 0.24, sheath.x, sheath.y, sheath.z, 0.8);
    click.tint.copy(COLORS.soul);
    click.power = 1.3;
    click.pull = 1;
  };

  /** Two halves that no longer fit. */
  const open = (e: Event<'hit'>) => {
    const { x, y, z, dirX, dirZ } = e;
    for (const [turn, size, delay] of [[0.32, 2.5, 0], [-0.75, 1.5, 0.03]]) {
      const star = glints.add('star', clock.now, 0.34, x, y, z, size);
      star.born += delay;
      star.turn = turn;
      star.tint.copy(COLORS.soul);
      star.power = 1.35;
      star.heat = 0.8;
      star.cover = 0.55;
      star.pull = 1.2;
    }
    sparks.burst(NEEDLES, 16, x, y, z, dirX, 0.08, dirZ, COLORS.soul);
    sparks.burst(BLOTS, 14, x, y, z, dirX, 0.25, dirZ, INK, 1.1);
    sparks.burst(BLOTS, 6, x, y, z, -dirX, 0.3, -dirZ, INK);
    sparks.burst(MOTES, 14, x, y, z, dirX, 0.3, dirZ, COLORS.soul);
    env.flash(x, y, z, COLORS.soul, 1.8, 0.45, 7);
  };

  const write = (ax: number, ay: number, az: number, size: number, bx: number, by: number, bz: number, kind: number, power: number, left: number, seed: number) => {
    const { data } = batch;
    let i = batch.next();
    data[i++] = ax;
    data[i++] = ay;
    data[i++] = az;
    data[i++] = size;
    data[i++] = bx;
    data[i++] = by;
    data[i++] = bz;
    data[i++] = kind;
    data[i++] = power;
    data[i++] = left;
    data[i++] = clock.now % 100;
    data[i++] = seed;
  };

  const signFor = (enemy: EnemyState): Sign | null => {
    let sign = signs.get(enemy.id);
    if (!sign && signs.size < MAX_SIGNS) signs.set(enemy.id, (sign = { id: enemy.id, presence: 0, bright: DIM, x: 0, y: 0, z: 0, size: 1, left: 1 }));
    return sign ?? null;
  };

  /** Follows the open one, shows how long it stays so, and returns how near it is. */
  const follow = (enemy: EnemyState, sim: Readonly<SimState>, alpha: number, dt: number): number => {
    const sign = signFor(enemy);
    if (!sign) return Infinity;
    const { player } = sim;
    sign.x = lerp(enemy.px, enemy.x, alpha);
    sign.y = lerp(enemy.py, enemy.y, alpha) + enemy.height * 0.55;
    sign.z = lerp(enemy.pz, enemy.z, alpha);
    sign.size = SIGN.least + SIGN.size * enemy.radius;
    sign.left = clamp01(enemy.kneels > 0 ? enemy.kneels / LAST.waits : 1 - enemy.animTime / Math.max(0.01, enemy.animDuration));
    sign.presence = clamp01(sign.presence + (dt / SIGN.comes) * 2);
    const near = player.dashCooldownLeft === 0 && isWithinFlash(player, enemy);
    sign.bright += ((near ? 1 : DIM) - sign.bright) * (1 - Math.exp(-18 * dt));
    return near ? Math.hypot(sign.x - anchors.root.x, sign.z - anchors.root.z) : Infinity;
  };

  return {
    name: 'vfx.issen',
    onEvent(event) {
      if (event.type === 'issen') setOff(event);
      else if (event.type === 'issenLand') land(event);
      else if (event.type === 'hit' && event.source === 'issen') open(event);
      else if (event.type === 'runStart') signs.clear();
    },
    update(frame: FrameInfo, sim) {
      const { dt } = clock;
      for (const sign of signs.values()) {
        sign.presence -= dt / SIGN.goes;
        if (sign.presence <= 0) signs.delete(sign.id);
      }
      let closest = Infinity;
      let aim: EnemyState | null = null;
      if (sim.phase === 'playing') {
        for (const enemy of sim.enemies) {
          if (!isBare(enemy)) continue;
          const distance = follow(enemy, sim, frame.foeAlpha, dt);
          if (distance >= closest) continue;
          closest = distance;
          aim = enemy;
        }
      }
      for (const { id, presence, bright, x, y, z, size, left } of signs.values()) {
        const shown = clamp01(presence);
        // It snaps shut on the body from further out.
        write(x, y, z, size * (1 + 0.9 * (1 - shown) ** 2), 0, 0, 0, 0, shown * bright * 1.15, left, hash(id));
      }
      if (aim) {
        thread.x = aim.x;
        thread.z = aim.z;
      }
      thread.power = clamp01(thread.power + (aim ? dt / 0.08 : -dt / 0.12));
      if (thread.power > 0) {
        const { root } = anchors;
        const dx = thread.x - root.x;
        const dz = thread.z - root.z;
        const size = Math.max(0.01, Math.hypot(dx, dz));
        const reach = size + 1.9;
        write(root.x, 0.06, root.z, THREAD, root.x + (dx / size) * reach, 0.06, root.z + (dz / size) * reach, 1, thread.power * 1.1, 1, rand(0, 1));
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
