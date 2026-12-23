/** Phệ Hồn Trảm: souls burning along the edge of the katana, and the crescent they leave it as. */
import { PlaneGeometry, Vector3 } from 'three';
import { CRESCENT } from '../../game/config';
import type { CrescentState, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { strokeShape } from './arcs';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { easeOut, hash, lerp, rand, smooth } from './math';
import { RIBBON } from './ribbons';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';
import { Trail, type TrailLook } from './trail';

/** Half the width of the flame around the blade, in metres. */
const FLAME_WIDTH = 0.2;

const FLAME_VERTEX = /* glsl */ `
attribute vec4 aBase; // where the edge begins, how much of it burns
attribute vec4 aTip;  // where it ends, 1 once it is full
attribute float aSurge;
varying vec2 vAt;
varying vec3 vLook;
void main() {
  vec4 a = viewMatrix * vec4(aBase.xyz, 1.0);
  vec4 b = viewMatrix * vec4(aTip.xyz, 1.0);
  vec2 d = a.xy / min(a.z, -0.1) - b.xy / min(b.z, -0.1);
  float l = length(d);
  d = l > 1e-5 ? d / l : vec2(1.0, 0.0);
  vAt = vec2((position.x + 0.5) * 1.42 - 0.08, position.y * 2.0);
  vec4 c = mix(a, b, vAt.x);
  c.xy += vec2(-d.y, d.x) * (vAt.y * ${FLAME_WIDTH.toFixed(3)});
  // A little towards the eye, so that the steel does not hide it.
  c.xyz *= 1.0 - 0.12 / max(length(c.xyz), 1.0);
  vLook = vec3(aBase.w, aTip.w, aSurge);
  gl_Position = projectionMatrix * c;
}
`;

const FLAME_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vLook;
uniform float uNow;
uniform vec3 uTint;
void main() {
  float u = vAt.x;
  float v = abs(vAt.y);
  float full = vLook.y;
  // Tongues that run towards the point.
  float broad = spread(texture2D(uNoise, vec2(u * 0.34 - uNow * 0.62, vAt.y * 0.10 + 0.31)).r);
  float fine = spread(texture2D(uNoise, vec2(u * 0.85 - uNow * 1.25, vAt.y * 0.27 + 0.77)).r);
  float lick = broad * 0.6 + fine * 0.4;
  float front = vLook.x * (1.0 + 0.24 * full * lick);
  float burns = smoothstep(-0.08, 0.04, u) * (1.0 - smoothstep(front - 0.12, front + 0.03, u));
  // Slim at the guard, widest halfway, and drawn out into a point beyond the steel.
  float girth = mix(0.50, 0.90, full) * (0.12 + 1.15 * lick) * (0.45 + 0.55 * smoothstep(0.0, 0.4, u)) * (1.0 - 0.94 * smoothstep(0.45, 1.3, u));
  float flame = 1.0 - smoothstep(girth * 0.25, max(girth, 0.05), v);
  float core = exp(-v * v * 95.0) * (1.0 - smoothstep(0.98, 1.1, u));
  // The level the souls have reached.
  float bead = exp(-pow((u - vLook.x) / 0.045, 2.0)) * exp(-v * v * 26.0) * (1.0 - full);
  float heat = 0.95 + 0.6 * full + 1.3 * vLook.z;
  vec3 light = kindle(uTint) * (core * burns * heat + bead * (1.6 + vLook.z)) + uTint * flame * burns * (0.6 + 0.45 * full + 0.5 * vLook.z);
  paint(light, burns * (flame * 0.34 + core * 0.3) + bead * 0.3);
}
`;

/** The crescent is a piece of a circle through its middle and both tips, `SAG` metres behind it. */
const SAG = 1.14;
const RADIUS = (CRESCENT.halfSpan ** 2 + SAG ** 2) / (2 * SAG);
const HALF_ANGLE = Math.asin(CRESCENT.halfSpan / RADIUS);
const HEIGHT = 1;
/** Seconds in which it opens, and metres before its end over which it wears away. */
const OPENS = 0.09;
const WEARS = 3.6;

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, heading, lean
attribute vec3 aLook;  // open, worn, seed
varying vec4 vAt;      // along -1 .. 1, across 0 .. 1, side, seed
varying vec2 vLook;
void main() {
  float s = position.x * 2.0 - 1.0;
  float across = abs(position.y);
  float side = sign(position.y);
  float open = aLook.x;
  float swell = pow(max(0.0, 1.0 - s * s), 1.15);
  float f = aPlace.z;
  vec3 front = vec3(sin(f), 0.0, cos(f));
  vec3 left = vec3(cos(f), 0.0, -sin(f));
  vec3 rise = left * cos(aPlace.w) + vec3(0.0, sin(aPlace.w), 0.0);
  float a = s * ${HALF_ANGLE.toFixed(4)} * mix(0.35, 1.0, open);
  float r = ${RADIUS.toFixed(4)} * mix(0.7, 1.0, open);
  vec3 bow = front * (cos(a) - 1.0) + rise * sin(a);
  // The hollow side is drawn out backwards, like hair in the wind.
  float depth = swell * (0.55 + 0.95 * across) * across * open;
  vec3 world = vec3(aPlace.x, ${HEIGHT.toFixed(2)}, aPlace.y) + bow * r - front * depth * 0.95;
  world += cross(front, rise) * (side * sin(across * 1.5708) * 0.14 * swell);
  world.y = max(world.y, 0.04);
  vAt = vec4(s, across, side, aLook.z);
  vLook = aLook.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vAt;
varying vec2 vLook;
uniform float uNow;
uniform vec3 uTint;
void main() {
  float s = vAt.x;
  float across = saturate(vAt.y);
  float seed = vAt.w;
  vec3 hot = kindle(uTint);
  float broad = spread(texture2D(uNoise, vec2(s * 0.7 + seed, across * 0.24 - uNow * 0.95 + seed * 5.0 + vAt.z * 0.13), -0.6).r);
  float fine = spread(texture2D(uNoise, vec2(s * 1.05 - seed, across * 0.52 - uNow * 1.7 + seed * 3.0), -0.6).r);
  float hair = broad * 0.55 + fine * 0.45;
  // Whole along the edge, in shreds behind it; towards its end the shreds eat their way forward.
  float torn = across * 1.12 - 0.2 + vLook.y * 1.25;
  float whole = smoothstep(torn, torn + 0.22, hair) * (1.0 - smoothstep(0.95, 1.0, abs(s)));
  // As thin towards the tips as in the middle, although the sheet narrows there.
  float line_ = 0.085 / max(1.0 - s * s, 0.12);
  float edge = exp(-pow(across / line_, 2.0));
  float near = exp(-across * 5.0);
  float body = pow(1.0 - across, 1.2);
  float thread = pow(fine, 2.6) * body;
  // A second edge inside the first, thinner and cooler.
  float inner = exp(-pow((across - 0.30 - 0.05 * broad) / 0.035, 2.0)) * (1.0 - s * s);
  vec3 light = hot * (edge * 2.9 + thread * near * 1.5)
    + uTint * (near * 0.6 + thread * 1.2 + inner * 0.9)
    + deepen(uTint) * body * 0.9;
  float cover = body * 0.42 + edge * 0.45 + inner * 0.15;
  paint(light * whole, cover * whole);
}
`;

const MOTES: SparkRecipe = { kind: 'mote', life: [0.35, 0.8], size: [0.025, 0.055], speed: [0.3, 1.2], spread: 0.8, lift: [0.5, 1.5], scatter: 0.12, drag: 1.4, gravity: -0.5, glow: 2.1, cover: 0.35 };
const SHREDS: SparkRecipe = { kind: 'wisp', life: [0.5, 0.95], size: [0.22, 0.4], speed: [1.5, 4], spread: 0.3, lift: [0.2, 0.9], scatter: 0.25, drag: 2.4, gravity: -0.5, glow: 0.95, cover: 0.28 };
const STREAKS: SparkRecipe = { kind: 'spark', life: [0.16, 0.34], size: [0.05, 0.1], speed: [6, 14], spread: 0.28, lift: [-0.5, 1.5], scatter: 0.2, drag: 4.5, gravity: 5, glow: 2.3, cover: 0.45 };
/** The pond parts under it, to both sides. */
const FURROW: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.03, 0.065], speed: [1.6, 3.8], spread: 0.3, lift: [1.6, 3.6], scatter: 0.3, drag: 0.6, gravity: 12, glow: 0.95, cover: 0.42 };

/** Per second and crescent. */
const RATE = { shreds: 34, streaks: 46, furrow: 90 };
/** Sparks a full edge sheds per second. */
const SHEDS = 16;
const CAPACITY = 9;
const WAKE_LIFE = 0.26;

interface CrescentView {
  id: number;
  seen: boolean;
  lean: number;
  readonly trail: Trail;
}

export function createCrescents(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, marks, glints, sparks, debris, ribbons } = kit;
  const { anchors, env, camera } = ctx;
  const shared = { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uTint: { value: COLORS.soul } };
  const flame = new LiveBatch(ctx.scene, {
    name: 'edge',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('edge', shared, FLAME_VERTEX, FLAME_FRAGMENT),
    layout: { aBase: 4, aTip: 4, aSurge: 1 },
    capacity: 1,
    order: ORDER.arc,
    reflect: true,
  });
  const batch = new LiveBatch(ctx.scene, {
    name: 'crescents',
    shape: strokeShape(),
    material: effectMaterial('crescents', shared, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aLook: 3 },
    capacity: CAPACITY,
    order: ORDER.arc,
    reflect: true,
  });
  const views: CrescentView[] = Array.from({ length: CAPACITY }, () => ({ id: 0, seen: false, lean: 0, trail: new Trail(24) }));
  const wake: TrailLook = { style: RIBBON.rush, tint: COLORS.soul, strength: 0.75, life: WAKE_LIFE, facing: CRESCENT.halfSpan * 0.8, opens: 0, steps: 3, seed: 0.23 };
  const at = new Vector3();
  let level = 0;
  let full = 0;
  let surge = 0;
  let shed = 0;
  let owed = 0;

  /** The light has reached the point. */
  const brim = () => {
    const { bladeTip } = anchors;
    const star = glints.add('star', clock.now, 0.42, 0, 0, 0, 1.15);
    star.follow = bladeTip;
    star.turn = 0.5;
    star.tint.copy(COLORS.soul);
    star.power = 1.3;
    star.cover = 0.4;
    star.pull = 0.4;
    const ring = glints.add('ring', clock.now, 0.4, 0, 0, 0, 0.12);
    ring.follow = bladeTip;
    ring.start = 0.95;
    ring.line = 0.06;
    ring.tint.copy(COLORS.soul);
    ring.power = 1;
    sparks.burst(MOTES, 10, bladeTip.x, bladeTip.y, bladeTip.z, 0, 0.4, 0, COLORS.soul);
    env.flash(bladeTip.x, bladeTip.y, bladeTip.z, COLORS.soul, 1, 0.5, 4);
    surge = 1;
  };

  const release = (e: Extract<GameEvent, { type: 'crescent' }>) => {
    const dirX = Math.sin(e.facing);
    const dirZ = Math.cos(e.facing);
    const ring = marks.add('ring', clock.now, 0.45, e.x, e.z, 2.6);
    ring.from = 0.4;
    ring.line = 0.24;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.9;
    ring.cover = 0.3;
    sparks.burst(STREAKS, 18, e.x, HEIGHT, e.z, dirX, 0.05, dirZ, COLORS.soul);
    sparks.burst(FURROW, 14, e.x, 0.05, e.z, dirX, 0.4, dirZ, COLORS.slash);
    debris.burst(8, e.x, e.z, 0.8, 4.5);
    env.flash(e.x + dirX, 1.3, e.z + dirZ, COLORS.soul, 1.8, 0.4, 7);
  };

  const viewOf = ({ id, x, z, dirX, dirZ }: CrescentState): CrescentView | null => {
    let free: CrescentView | null = null;
    for (const view of views) {
      if (view.id === id) return view;
      if (!view.seen && view.trail.empty && !free) free = view;
    }
    if (!free) return null;
    free.id = id;
    // Never quite level, and always turned towards the eye: leaning away it would thin out to a line.
    const left = (camera.position.x - x) * dirZ - (camera.position.z - z) * dirX;
    free.lean = lerp(0.24, 0.42, hash(id)) * (left > 0 ? -1 : 1);
    return free;
  };

  /** What it tears loose on its way, from a random point of its edge. */
  const scatter = ({ dirX, dirZ }: CrescentState, x: number, z: number, lean: number, recipe: SparkRecipe) => {
    const out = rand(-1, 1);
    const aside = out * CRESCENT.halfSpan;
    const back = out * out * SAG;
    const px = x + dirZ * aside - dirX * back;
    const pz = z - dirX * aside - dirZ * back;
    if (recipe === FURROW) {
      const way = out < 0 ? -1 : 1;
      sparks.burst(recipe, 1, px, 0.05, pz, dirZ * way + dirX * 0.7, 0.2, -dirX * way + dirZ * 0.7, COLORS.slash);
    } else sparks.burst(recipe, 1, px, HEIGHT + Math.sin(lean) * aside, pz, dirX, 0, dirZ, COLORS.soul);
  };

  const burn = (share: number, playing: boolean) => {
    const { dt } = clock;
    const goal = playing ? share : 0;
    level += (goal - level) * (1 - Math.exp(-(goal < level ? 26 : 9) * dt));
    full += ((goal === 1 ? 1 : 0) - full) * (1 - Math.exp(-(goal === 1 ? 10 : 26) * dt));
    surge *= Math.exp(-6 * dt);
    if (level < 0.01) return;
    const { bladeBase, bladeTip } = anchors;
    const { data } = flame;
    let i = flame.next();
    data[i++] = bladeBase.x;
    data[i++] = bladeBase.y;
    data[i++] = bladeBase.z;
    data[i++] = level;
    data[i++] = bladeTip.x;
    data[i++] = bladeTip.y;
    data[i++] = bladeTip.z;
    data[i++] = full;
    data[i++] = surge;
    shed += full * SHEDS * dt;
    for (; shed >= 1; shed--) {
      at.lerpVectors(bladeBase, bladeTip, rand(0.2, 1));
      sparks.burst(MOTES, 1, at.x, at.y, at.z, 0, 0.5, 0, COLORS.soul, 0.8);
    }
  };

  return {
    name: 'vfx.crescents',
    onEvent(event) {
      if (event.type === 'devour') surge = Math.min(1, surge + 0.45);
      else if (event.type === 'edgeFull') brim();
      else if (event.type === 'crescent') release(event);
      else if (event.type === 'runStart') {
        level = full = surge = 0;
        for (const view of views) view.trail.clear();
      }
    },
    update(frame, sim) {
      const { now, dt } = clock;
      burn(sim.soul.edge / CRESCENT.souls, sim.phase === 'playing');
      flame.flush();

      for (const view of views) view.seen = false;
      owed += dt;
      const pulses = Math.floor(owed * RATE.furrow);
      owed -= pulses / RATE.furrow;
      const { data } = batch;
      for (const crescent of sim.crescents) {
        const view = viewOf(crescent);
        if (!view) continue;
        view.seen = true;
        const x = lerp(crescent.px, crescent.x, frame.alpha);
        const z = lerp(crescent.pz, crescent.z, frame.alpha);
        const flown = crescent.flown - Math.hypot(crescent.x - x, crescent.z - z);
        const open = easeOut(flown / (CRESCENT.speed * OPENS), 2);
        const worn = smooth(crescent.range - WEARS, crescent.range, flown);
        let i = batch.next();
        data[i++] = x;
        data[i++] = z;
        data[i++] = Math.atan2(crescent.dirX, crescent.dirZ);
        data[i++] = view.lean;
        data[i++] = open;
        data[i++] = worn;
        data[i++] = hash(crescent.id);
        marks.glow(x - crescent.dirX * 0.5, z - crescent.dirZ * 0.5, 2.6 * open, COLORS.soul, 0.5 * (1 - worn), 0.12);
        at.set(x - crescent.dirX * 0.4, HEIGHT * 0.8, z - crescent.dirZ * 0.4);
        view.trail.record(now, at, at);
        for (let n = 0; n < pulses; n++) {
          scatter(crescent, x, z, view.lean, FURROW);
          if (Math.random() < RATE.shreds / RATE.furrow) scatter(crescent, x, z, view.lean, SHREDS);
          if (Math.random() < RATE.streaks / RATE.furrow) scatter(crescent, x, z, view.lean, STREAKS);
        }
      }
      for (const { trail } of views) {
        if (trail.empty) continue;
        trail.expire(now, WAKE_LIFE);
        trail.draw(ribbons, now, camera.position, wake);
      }
      batch.flush();
    },
    dispose() {
      flame.dispose();
      batch.dispose();
    },
  };
}
