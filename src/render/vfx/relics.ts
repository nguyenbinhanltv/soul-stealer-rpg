/**
 * Thần Binh: what the blades of the last tier set loose. A moon lies in the pond and wanes while sabres of light
 * circle over it, and mountains burst out of the water one behind the other. The lightning is in lightning.ts.
 * Also the moment a blade awakens, and what it gives off from then on.
 */
import { Color, PlaneGeometry, Vector3 } from 'three';
import { MAX_TIER, MOON, PEAKS } from '../../game/config';
import type { BladeArchetype, GameEvent, MoonState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, GOLD } from '../palette';
import { LiveBatch } from './batch';
import type { BladePose } from './blades';
import { groundAt } from './ground';
import { Growths } from './growths';
import type { Kit } from './kit';
import { easeOut, rand, smooth } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** Moonlight on water: hardly any colour of its own. */
const PALE = new Color('#f4ecd8');
const STONE = new Color('#8b8e8d');
const DUST_COLOR = new Color('#c9c3b8');

/** How far the light of the moon reaches over its edge, as a share of its radius. */
const HALO = 1.45;

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, radius, how far it has risen
attribute vec3 aLook;  // share that is lit, seed, brightness
varying vec2 vAt;
varying vec4 vLook;
void main() {
  vAt = position.xy * 2.0 * ${HALO.toFixed(2)};
  vLook = vec4(aLook, aPlace.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x * aPlace.z, 0.046, aPlace.y - vAt.y * aPlace.z, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vLook;
uniform float uNow;
uniform vec3 uTint;
uniform vec3 uPale;
void main() {
  float open = vLook.w;
  // The pond never holds still, so neither does what it mirrors: every line of water shifts it a little.
  float wave = texture2D(uNoise, vec2(vAt.y * 0.55 + vLook.y, uNow * 0.16)).r - 0.5;
  float wind = texture2D(uNoise, vAt * 0.22 + vec2(uNow * 0.05, vLook.y)).r - 0.5;
  vec2 p = vAt + vec2(wave * 0.20 + wind * 0.10, wind * 0.05);
  float l = length(p) / max(mix(0.25, 1.0, open), 0.01);
  if (l > ${HALO.toFixed(2)}) discard;
  float px = fwidth(l) + 0.004;
  float disc = 1.0 - smoothstep(1.0 - px * 2.0, 1.0, l);

  // It wanes: the shadow comes in from one side and leaves a sickle.
  float half_ = sqrt(max(0.0, 1.0 - p.y * p.y));
  float edge = half_ * (1.0 - 2.0 * vLook.x);
  float day = smoothstep(edge - 0.05, edge + 0.07, p.x);

  // Dark seas on its face, and gaps where a ripple turns its light away. There are more of them towards the edge.
  float seas = spread(texture2D(uNoise, p * 0.21 + vLook.y * 7.0).r);
  float fine = spread(texture2D(uNoise, p * 0.62 - vLook.y * 3.0).r);
  float face = mix(0.16, 1.0, smoothstep(0.25, 0.72, seas * 0.72 + fine * 0.28));
  float ripple = spread(texture2D(uNoise, vec2(p.x * 0.24 + uNow * 0.03, p.y * 1.7 - uNow * 0.22)).r);
  float comb = mix(1.0, smoothstep(0.18, 0.5, ripple), 0.35 + 0.55 * smoothstep(0.35, 1.0, l));
  float limb = exp(-pow((l - 0.985) / 0.028, 2.0));
  float glow = exp(-max(0.0, l - 1.0) * 6.5) * (1.0 - disc);

  float lit = disc * day * face * comb;
  vec3 light = vec3(0.012, 0.034, 0.070) * disc + uPale * lit * 0.8 + uTint * (disc * (0.02 + 0.09 * day) + glow * 0.4 * (0.35 + 0.65 * day)) + kindle(uTint) * limb * (0.2 + 0.8 * day) * 1.1;
  // It lies in dark water, on stone as well.
  float cover = disc * mix(0.74, 0.62, lit) + limb * 0.4 + glow * 0.18;
  float here = smoothstep(0.0, 0.25, open);
  paint(light * vLook.z * here, cover * min(1.0, vLook.z) * here);
}
`;

/** Seconds in which it rises and in which it goes, and how it shrinks to a sickle in between. */
const RISES = 0.28;
const SETS = 0.35;
/** The sabres of light over it: how many, how high, how large, how fast they go round, and how far from the middle their grips are. */
const SABRES = { count: 3, height: 0.75, size: 1.4, spin: 8.5, grip: 0.42, power: 3.2, cover: 0.45 };
/** With every beat a stroke of light runs along its edge. */
const STROKE = { sweep: 0.13, fade: 0.2, arc: 2.5 };
/** Light that rises off it, per second. */
const VAPOUR = 26;
const RISING: SparkRecipe = { kind: 'mote', life: [0.7, 1.5], size: [0.025, 0.055], speed: [0.1, 0.5], spread: 1, lift: [0.7, 2], scatter: 1.7, drag: 0.6, gravity: -0.4, glow: 1.9, cover: 0.35 };
const SPLASH: SparkRecipe = { kind: 'drop', life: [0.4, 0.85], size: [0.03, 0.07], speed: [2, 5], spread: 0.6, lift: [2.5, 6], scatter: 0.4, drag: 0.5, gravity: 13, glow: 0.9, cover: 0.45 };
const SHEARED: SparkRecipe = { kind: 'spark', life: [0.15, 0.35], size: [0.04, 0.09], speed: [4, 9], spread: 0.3, lift: [0, 1.6], scatter: 0.3, drag: 3, gravity: 5, glow: 2.2, cover: 0.45 };

/** Metres between two peaks, how far they stray to either side, and how long they stand. */
const RIDGE = { every: 0.72, stray: 0.34, life: [1.5, 1.9], height: [1.4, 2.5], girth: [1.5, 2] };
const DUST: SparkRecipe = { kind: 'puff', life: [0.6, 1.2], size: [0.45, 0.95], speed: [0.8, 2.6], spread: 0.8, lift: [0.4, 1.6], scatter: 0.5, drag: 2.6, gravity: -0.1, glow: 0.95, cover: 0.55 };
const EMBERS: SparkRecipe = { kind: 'spark', life: [0.25, 0.6], size: [0.04, 0.09], speed: [3, 9], spread: 0.55, lift: [2, 6], scatter: 0.3, drag: 1.8, gravity: 11, glow: 2.4, cover: 0.45 };
const BLOCKS: ShardRecipe = { life: [0.9, 1.6], size: [0.07, 0.18], stretch: [0.85, 1.25], speed: [1.5, 4.5], spread: 0.7, lift: [3, 6.5], scatter: 0.3, gravity: 17, tumble: true, glow: 0 };

/** What an awakened blade gives off while it rests, per second. */
const BREATH: Record<BladeArchetype, { rate: number; tint: Color; recipe: SparkRecipe }> = {
  slash: { rate: 5, tint: PALE, recipe: { kind: 'mote', life: [0.7, 1.4], size: [0.02, 0.04], speed: [0.05, 0.3], spread: 1, lift: [0.1, 0.5], scatter: 0.12, drag: 0.8, gravity: 0.3, glow: 2, cover: 0.3 } },
  pierce: { rate: 7, tint: FAMILY_COLORS.pierce, recipe: { kind: 'spark', life: [0.08, 0.2], size: [0.025, 0.05], speed: [1, 3], spread: 1, scatter: 0.06, drag: 4, gravity: 0, glow: 2.4, cover: 0.35 } },
  crush: { rate: 5, tint: FAMILY_COLORS.crush, recipe: { kind: 'mote', life: [0.5, 1.1], size: [0.025, 0.05], speed: [0.1, 0.4], spread: 1, lift: [-0.2, 0.3], scatter: 0.16, drag: 0.5, gravity: 1.6, glow: 1.8, cover: 0.35 } },
};

/** Seconds from the merge to the flash in which it awakens. */
const WAITS = 0.16;

export function createRelics(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, arcs, walls, marks, glints, seals, sparks, rubble, shards, debris, phantoms, blades } = kit;
  const { anchors, env } = ctx;
  const moon = new LiveBatch(ctx.scene, {
    name: 'moon',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('moon', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uTint: { value: FAMILY_COLORS.slash }, uPale: { value: PALE } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aLook: 3 },
    capacity: 4,
    order: ORDER.seal,
  });
  const peaks = new Growths(ctx, uniforms, 'peak', 48, ctx.assets.parts('props', 'stone_peak')[0].geometry.clone());
  const grip = new Vector3();
  const along = new Vector3();
  const side = new Vector3();
  let vapour = 0;

  const rise = ({ x, z }: Event<'relic'>) => {
    const { now } = clock;
    const ring = marks.add('ring', now, 0.6, x, z, MOON.radius * 1.25);
    ring.from = 0.3;
    ring.line = 0.2;
    ring.tint.copy(FAMILY_COLORS.slash);
    ring.power = 0.8;
    const crown = walls.add('crown', now, 0.55, x, 0, z);
    crown.from = MOON.radius * 0.55;
    crown.to = MOON.radius * 1.02;
    crown.height = 0.85;
    crown.lean = 0.4;
    crown.tint.copy(PALE);
    crown.power = 0.55;
    crown.cover = 0.35;
    const star = glints.add('star', now, 0.3, x, 1, z, 1.9);
    star.turn = rand(0.2, 0.7);
    star.tint.copy(FAMILY_COLORS.slash);
    star.power = 1.4;
    star.pull = 1;
    sparks.burst(SPLASH, 18, x, 0.05, z, 0, 0.6, 0, PALE, 1.1);
    env.flash(x, 1, z, FAMILY_COLORS.slash, 1.5, 0.5, 6);
  };

  const cut = (id: number, beat: number, x: number, z: number, radius: number) => {
    const stroke = arcs.add(clock.now, STROKE.sweep, STROKE.fade);
    const way = beat % 2 ? -1 : 1;
    stroke.at.set(x, SABRES.height, z);
    stroke.facing = id + beat * 2.4;
    stroke.from = -way * STROKE.arc * 0.5;
    stroke.to = way * STROKE.arc * 0.5;
    stroke.roll = way * 0.1;
    stroke.reach = radius;
    stroke.width = radius * 0.3;
    stroke.thick = 0.1;
    stroke.power = 1;
    stroke.tint.copy(FAMILY_COLORS.slash);
  };

  const shine = ({ id, x, z, radius, time, duration }: MoonState, ahead: number) => {
    const t = Math.min(duration, time + ahead);
    const beat = Math.floor(t / MOON.beat);
    if (beat > 0 && beat !== Math.floor((t - clock.dt) / MOON.beat)) cut(id, beat, x, z, radius);
    const open = easeOut(t / RISES) * (1 - smooth(duration - SETS, duration, t));
    const lit = 1 - 0.86 * smooth(RISES, duration - SETS * 0.5, t);
    const { data } = moon;
    let i = moon.next();
    data[i++] = x;
    data[i++] = z;
    data[i++] = radius;
    data[i++] = open;
    data[i++] = lit;
    data[i++] = (id * 0.37) % 1;
    data[i] = 1 + 0.8 * Math.exp(-t * 6);
    for (let k = 0; k < SABRES.count; k++) {
      const angle = id + (k / SABRES.count) * Math.PI * 2 + t * SABRES.spin;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      // They trail a little behind their own grip, as anything does that is swung.
      along.set(dx - dz * 0.28, 0.05, dz + dx * 0.28).normalize();
      side.set(dz, 0, -dx);
      grip.set(x + dx * SABRES.grip, SABRES.height + 0.12 * Math.sin(t * 5 + k * 2), z + dz * SABRES.grip);
      phantoms.show('slash', grip, along, side, SABRES.size * (0.5 + 0.5 * open), FAMILY_COLORS.slash, SABRES.power * open, SABRES.cover * open, 0);
      if (Math.random() < 14 * clock.dt) sparks.burst(SHEARED, 1, x + dx * radius * 0.95, SABRES.height, z + dz * radius * 0.95, dz, 0.1, -dx, PALE);
    }
  };

  /** One peak after the other, as fast as the ridge runs, the highest of them past the middle. */
  const upheave = ({ x, z, dirX, dirZ }: Event<'relic'>, length: number) => {
    const { now } = clock;
    const count = Math.max(1, Math.round(length / RIDGE.every));
    const heading = Math.atan2(dirX, dirZ);
    for (let k = 0; k <= count; k++) {
      const share = k / count;
      const far = share * length;
      const after = far / PEAKS.speed;
      const way = k % 2 ? 1 : -1;
      const off = way * rand(0.4, 1) * RIDGE.stray;
      const px = x + dirX * far + dirZ * off;
      const pz = z + dirZ * far - dirX * off;
      const bulk = Math.sin(Math.PI * (0.18 + 0.68 * share));
      const height = bulk * rand(RIDGE.height[0], RIDGE.height[1]);
      peaks.grow(now + after, rand(RIDGE.life[0], RIDGE.life[1]), px, pz, heading + rand(-0.9, 0.9), rand(0.05, 0.3), height, (0.55 + 0.45 * bulk) * rand(RIDGE.girth[0], RIDGE.girth[1]), STONE, 0);
      sparks.burst(DUST, 3, px, 0.25, pz, dirX * 0.4, 0.4, dirZ * 0.4, DUST_COLOR, 1, after);
      sparks.burst(EMBERS, 5, px, 0.15, pz, dirX * 0.3, 0.7, dirZ * 0.3, FAMILY_COLORS.crush, 1, after);
      sparks.burst(SPLASH, 5, px, 0.05, pz, 0, 0.7, 0, COLORS.slash, 1, after);
      if (k % 2) rubble.burst(BLOCKS, 3, px, 0.3, pz, dirX * 0.3, 0.6, dirZ * 0.3, STONE, 1, after);
      if (k % 3 !== 1) continue;
      const crack = marks.add('crack', now, 2.1, px, pz, 1.45);
      crack.born += after;
      crack.line = 0.06;
      crack.tint.copy(FAMILY_COLORS.crush);
      crack.power = 1.3;
      crack.cover = 0.8;
      if (groundAt(px, pz, env.biome, env.uniforms.uWaterLevel.value > 0) !== 'water') continue;
      const crown = walls.add('crown', now, 0.5, px, 0, pz);
      crown.born += after;
      crown.from = 0.5;
      crown.to = 1.3;
      crown.height = 1.1;
      crown.lean = 0.5;
      crown.tint.copy(COLORS.slash);
      crown.power = 0.55;
      crown.cover = 0.4;
    }
    debris.burst(14, x + dirX * length * 0.5, z + dirZ * length * 0.5, length * 0.4, 5);
    env.flash(x + dirX * 2, 1.1, z + dirZ * 2, FAMILY_COLORS.crush, 1.5, 0.5, 7);
  };

  /** The whole pond is told: a pillar of gold round him, the drum on the ground, and light that climbs. */
  const awaken = (pose: BladePose | undefined, first: boolean) => {
    const { now } = clock;
    const { root } = anchors;
    const wall = walls.add('pillar', now, first ? 1.9 : 1, root.x, 0, root.z);
    wall.born += WAITS;
    wall.follow = root;
    wall.from = 0.7;
    wall.to = first ? 1.25 : 0.95;
    wall.height = first ? 6.5 : 3.6;
    wall.power = first ? 1.5 : 1;
    wall.cover = 0.3;
    wall.tint.copy(GOLD);
    const count = first ? 16 : 7;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const reach = rand(0.8, 1.5);
      const from = rand(0, 0.4);
      const thread = glints.add('comet', now, rand(0.6, 1), Math.sin(angle) * reach, from, Math.cos(angle) * reach, rand(0.025, 0.05));
      thread.born += WAITS + (i / count) * 0.8;
      thread.to.set(thread.from.x, from + rand(2.4, 4.4), thread.from.z);
      thread.follow = root;
      thread.tint.copy(GOLD);
      thread.power = 0.9;
      thread.pull = 0;
    }
    const drum = seals.stamp(now, first ? 2 : 1.2, root.x, root.z, first ? 3.1 : 2.1);
    drum.tint.copy(GOLD);
    drum.power = first ? 0.75 : 0.6;
    drum.cover = 0.2;
    for (let i = 0; i < (first ? 3 : 1); i++) {
      const ring = marks.add('ring', now, 0.9, root.x, root.z, 3 + i * 1.7);
      ring.born += WAITS + i * 0.16;
      ring.from = 0.5;
      ring.line = 0.3 - i * 0.06;
      ring.tint.copy(GOLD);
      ring.power = 0.9 - i * 0.2;
    }
    sparks.burst(RISING, first ? 30 : 12, root.x, 0.4, root.z, 0, 0.6, 0, GOLD, 1.2, WAITS, 0.9);
    if (pose) {
      const star = glints.add('star', now, 0.7, 0, 0, 0, first ? 3 : 2);
      star.born += WAITS;
      star.follow = pose.middle;
      star.turn = Math.PI / 2;
      star.tint.copy(GOLD);
      star.power = 1.7;
      star.cover = 0.5;
      star.pull = 1;
    }
    env.flash(root.x, 1.8, root.z, GOLD, first ? 2.2 : 1.3, 0.9, 8);
    if (first) env.glare(0.35);
  };

  const breathe = ({ archetype, base, tip }: BladePose) => {
    const { rate, recipe, tint } = BREATH[archetype];
    if (Math.random() >= rate * clock.dt) return;
    const s = Math.random();
    sparks.burst(recipe, 1, base.x + (tip.x - base.x) * s, base.y + (tip.y - base.y) * s, base.z + (tip.z - base.z) * s, 0, 0.3, 0, tint);
  };

  /** Those who awoke this frame. They have a pose only once the poses were refreshed. */
  const waking: { bladeId: number; first: boolean }[] = [];

  return {
    name: 'vfx.relics',
    onEvent(event, sim) {
      if (event.type === 'runStart') waking.length = 0;
      else if (event.type === 'awaken') waking.push({ bladeId: event.bladeId, first: event.first });
      else if (event.type === 'relic') {
        if (event.family === 'slash') rise(event);
        else if (event.family === 'crush') upheave(event, sim.ridges.at(-1)?.length ?? PEAKS.length);
      } else if (event.type === 'hit' && event.source === 'peaks') shards.burst(BLOCKS, 4, event.x, event.y * 0.6, event.z, event.dirX, 0.5, event.dirZ, STONE, 0.5);
    },
    update({ alpha }, { moons }) {
      for (const { bladeId, first } of waking) awaken(blades.find(bladeId), first);
      waking.length = 0;
      const ahead = (alpha - 1) / 60;
      for (const state of moons) shine(state, ahead);
      vapour += VAPOUR * moons.length * clock.dt;
      for (; vapour >= 1; vapour--) {
        const { x, z } = moons[Math.floor(Math.random() * moons.length)] ?? anchors.root;
        sparks.burst(RISING, 1, x, 0.08, z, 0, 0.5, 0, Math.random() < 0.5 ? FAMILY_COLORS.slash : PALE);
      }
      moon.flush();
      for (const pose of blades.list) if (pose.present && pose.tier === MAX_TIER && pose.phase === 'orbit') breathe(pose);
      peaks.flush(clock.now);
    },
    dispose() {
      moon.dispose();
      peaks.dispose();
    },
  };
}
