/** Hồ Hỏa: the fires on the tails of the fox, what they do where they come down, and the mist in which she hides. */
import { Color, type Vector3 } from 'three';
import { flags } from '../../flags';
import { FOX, GUARD } from '../../game/config';
import type { GameEvent, GuardianState } from '../../game/types';
import type { SceneSystem, TailFire } from '../contracts';
import { REST_COLOR } from '../palette';
import { tailThatLeaves } from '../actors/tails';
import { LiveBatch } from './batch';
import { boltShape, FLAME_LAYOUT, flameMaterial } from './bolts';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { COLORS, INK, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const EMBER: SparkRecipe = { kind: 'mote', life: [0.35, 0.8], size: [0.025, 0.055], speed: [0.1, 0.6], spread: 1, lift: [0.3, 1], scatter: 0.08, drag: 1.4, gravity: -0.9, glow: 2.2, cover: 0.45 };
const SPITS: SparkRecipe = { kind: 'spark', life: [0.18, 0.42], size: [0.05, 0.1], speed: [4, 12], spread: 0.5, lift: [0.6, 4], scatter: 0.25, drag: 3.4, gravity: 9, glow: 2.4, cover: 0.45 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.65], size: [0.03, 0.07], speed: [1.5, 4.5], spread: 0.7, lift: [2, 5], scatter: 0.35, drag: 0.6, gravity: 13, glow: 0.9, cover: 0.45 };
const SMOKE: SparkRecipe = { kind: 'puff', life: [0.5, 1], size: [0.4, 0.8], speed: [0.3, 1.2], spread: 0.9, lift: [0.5, 1.4], scatter: 0.4, drag: 2, gravity: -0.4, glow: 0.2, cover: 0.4 };
/** It rolls over the pond and thins out before anybody has to be told apart from anybody. */
const MIST: SparkRecipe = { kind: 'puff', life: [0.8, 1.35], size: [1, 1.9], speed: [0.4, 1.8], spread: 0.9, lift: [0.05, 0.5], scatter: 0.8, drag: 1.8, gravity: -0.05, glow: 1, cover: 0.55 };
const WISPS: SparkRecipe = { kind: 'wisp', life: [0.5, 1], size: [0.35, 0.7], speed: [0.3, 1.4], spread: 0.9, lift: [0.4, 1.6], scatter: 0.5, drag: 1.6, gravity: -0.6, glow: 1.3, cover: 0.4 };
const FREED: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.04, 0.09], speed: [0.6, 2.6], spread: 0.9, lift: [0.8, 2.6], scatter: 0.3, drag: 1.3, gravity: -0.6, glow: 2.4, cover: 0.4 };
const MIST_COLOR = new Color('#a9c3cc');

/** Half the width of a fire on a tail in metres, how far it streams, and embers that each of them sheds in a second. */
const FIRE = { radius: 0.105, stream: 0.85, embers: 1.6 };
/** A shadow that has been cut open burns up before it bursts. */
const BLAZE = { flames: 7, radius: 0.34 };

export function createFoxEffects(kit: Kit): SceneSystem {
  const { ctx, clock, debris, glints, marks, seals, sparks, walls } = kit;
  const { env, fox: body } = ctx;
  const flames = (name: string, capacity: number, reflect: boolean) =>
    new LiveBatch(ctx.scene, { name, shape: boltShape(), material: flameMaterial(kit), layout: FLAME_LAYOUT, capacity, order: ORDER.bolt, reflect });
  /** What is mirrored in the pond, and what is not. */
  const real = flames('foxfires', FOX.tails * 2, true);
  const false_ = flames('foxfires.shades', body.shades.length + BLAZE.flames * Math.max(...FOX.maze.counts), false);
  let embers = 0;
  let sent = 0;
  /** Fires of her soul that have set out. */
  let flown = 0;
  const ember = new Color();

  const flame = (batch: LiveBatch, { x, y, z }: Readonly<{ x: number; y: number; z: number }>, radius: number, stream: number, seed: number, his: number) => {
    const { data } = batch;
    let i = batch.next();
    data[i++] = x;
    data[i++] = y + radius * 0.4;
    data[i++] = z;
    data[i++] = radius;
    // Fire streams away from where it flies: down, so that this one burns upwards.
    data[i++] = 0.35 * Math.sin(clock.now * 2.3 + seed * 40);
    data[i++] = -1.6;
    data[i++] = 0.35 * Math.cos(clock.now * 1.9 + seed * 31);
    data[i++] = seed;
    data[i++] = clock.now + seed * 9;
    data[i++] = stream;
    data[i++] = his;
  };
  const burn = (batch: LiveBatch, fires: readonly TailFire[], his: number) => {
    fires.forEach(({ at, size }, i) => {
      if (size > 0.02) flame(batch, at, FIRE.radius * (0.4 + 0.6 * size) * (his > 0 ? 1.3 : 1), FIRE.stream * size, ((i * 0.618) % 1) * 0.9, his);
    });
  };

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, tint = COLORS.hostile, delay = 0) => {
    const mark = marks.add('ring', clock.now + delay, life, x, z, Math.max(from, to));
    mark.from = Math.min(from, to);
    mark.line = 0.15;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = 0.22;
  };
  const star = (x: number, y: number, z: number, size: number, life: number, power: number, tint = COLORS.hostile, delay = 0, follow?: Vector3) => {
    const glint = glints.add('star', clock.now + delay, life, x, y, z, size);
    if (follow) glint.follow = follow;
    glint.turn = rand(-0.4, 0.4);
    glint.tint.copy(tint);
    glint.power = power;
    glint.heat = 0.8;
    glint.cover = 0.45;
    glint.pull = 0.9;
  };
  const streak = (from: Readonly<Vector3>, x: number, y: number, z: number, life: number, wide: number, tint: Color, power: number) => {
    const comet = glints.add('comet', clock.now, life, from.x, from.y, from.z, wide);
    comet.to.set(x, y, z);
    comet.tint.copy(tint);
    comet.power = power;
    comet.cover = 0.5;
  };
  const crown = (x: number, z: number, to: number, height: number, life: number, tint: Color, power: number, delay = 0) => {
    const wall = walls.add('crown', clock.now + delay, life, x, 0, z);
    wall.from = to * 0.4;
    wall.to = to;
    wall.height = height;
    wall.lean = 0.45;
    wall.tint.copy(tint);
    wall.power = power;
    wall.cover = 0.4;
  };

  // --- What she does ---

  const windUp = ({ attack, duration, x, z }: Event<'enemyWindup'>) => {
    if (attack === 'fires') {
      sent = 0;
      for (const { at, size } of body.own) if (size > 0.5) star(0, 0, 0, 0.55, 0.3, 1, COLORS.hostile, duration * 0.72, at);
    } else if (attack === 'veil') {
      for (let i = 0; i < 3; i++) sparks.burst(MIST, 5, x, 0.4, z, 0, 0.3, 0, MIST_COLOR, 0.9, (duration * i) / 3);
      sparks.burst(WISPS, 9, x, 0.7, z, 0, 0.4, 0, COLORS.hostile, 1, duration * 0.4);
      ring(x, z, 0.5, 2.6, duration, 0.4);
    }
  };

  /** One of her tails has come down on this strip. */
  const lash = ({ x, z, facing, length, width }: Event<'lash'>) => {
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    // With `savage` what is left is ink, see reaps.ts: only the blow itself is red.
    const burnt = marks.add('wake', clock.now, flags.savage ? 0.22 : 0.95, x + (dx * length) / 2, z + (dz * length) / 2, width * 0.42);
    burnt.yaw = facing;
    burnt.length = length / 2;
    burnt.stroke = 0.05;
    burnt.tint.copy(COLORS.hostile);
    burnt.power = 1.3;
    burnt.cover = 0.55;
    const [endX, endZ] = [x + dx * (length - 0.4), z + dz * (length - 0.4)];
    for (let at = 1.6; at < length; at += 1.1) {
      const [px, pz] = [x + dx * at, z + dz * at];
      sparks.burst(SPITS, 3, px, 0.25, pz, dx * 0.4, 0.5, dz * 0.4, COLORS.hostile, 0.8);
      sparks.burst(SPRAY, 2, px, 0.1, pz, 0, 0.6, 0, COLORS.slash, 0.9);
    }
    const crack = marks.add('crack', clock.now, 1.1, endX, endZ, 1.05);
    crack.tint.copy(COLORS.hostile);
    crack.power = flags.savage ? 0.25 : 0.9;
    crack.cover = 0.6;
    crown(endX, endZ, 1.1, 1.1, 0.5, COLORS.slash, 0.8);
    star(endX, 0.35, endZ, 1.15, 0.2, 1.3);
    sparks.burst(SPITS, 9, endX, 0.3, endZ, dx, 0.5, dz, COLORS.hostile);
    debris.burst(4, endX, endZ, 0.9, 4);
    env.flash(endX, 0.9, endZ, COLORS.hostile, 1.2, 0.22, 5);
  };

  const throws = ({ x, y, z }: Event<'shoot'>) => {
    const lit = body.own.filter(({ size }) => size > 0.5);
    if (lit.length === 0) return;
    const { at } = lit[sent++ % lit.length];
    streak(at, x, y, z, 0.16, 0.13, COLORS.hostile, 1.6);
    sparks.burst(EMBER, 4, at.x, at.y, at.z, 0, 0.4, 0, COLORS.hostile, 1.4);
  };

  // --- The maze ---

  /** Mist runs out from her over all of the pond. */
  const hide = ({ x, z }: Event<'mazeRise'>) => {
    ring(x, z, 0.6, 7, 0.8, 0.5);
    ring(0, 0, 3, 11, 0.9, 0.35, COLORS.slash, 0.05);
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + rand(-0.12, 0.12);
      const out = FOX.maze.out + rand(-1.6, 1.2);
      sparks.burst(MIST, 3, Math.sin(angle) * out, 0.35, Math.cos(angle) * out, Math.sin(angle + 1.2), 0.1, Math.cos(angle + 1.2), MIST_COLOR, 1, (i % 3) * 0.05);
    }
  };

  const leap = ({ x, z, facing, length }: Event<'denLeap'>) => {
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    crown(x, z, 1.1, 0.9, 0.5, COLORS.slash, 0.7);
    sparks.burst(SPRAY, 10, x, 0.1, z, dx, 0.7, dz, COLORS.slash);
    const path = marks.add('wake', clock.now, 0.6, x + (dx * length) / 2, z + (dz * length) / 2, 0.55);
    path.yaw = facing;
    path.length = length / 2;
    path.stroke = 0.22;
    path.tint.copy(COLORS.hostile);
    path.power = 0.8;
    path.cover = 0.35;
    for (let at = 1; at < length; at += 1.5) sparks.burst(EMBER, 3, x + dx * at, rand(0.6, 1.5), z + dz * at, dx, 0.2, dz, COLORS.hostile, 1.6, (at / length) * FOX.maze.leap);
  };

  const cutOpen = ({ x, z, duration }: Event<'shadeCut'>) => {
    star(x, 1.1, z, 1.7, 0.24, 1.4);
    sparks.burst(SPITS, 14, x, 1.1, z, 0, 0.3, 0, COLORS.hostile);
    sparks.burst(WISPS, 6, x, 1, z, 0, 0.5, 0, INK);
    const swells = glints.add('halo', clock.now, duration, x, 1, z, 2.3);
    swells.tint.copy(COLORS.hostile);
    swells.power = 0.85;
    swells.pull = 0.6;
    env.flash(x, 1.2, z, COLORS.hostile, 1.4, duration, 6);
  };

  const burst = ({ x, z, radius }: Event<'shadeBurst'>) => {
    const wave = walls.add('wave', clock.now, 0.42, x, 0, z);
    wave.from = 0.4;
    wave.to = radius;
    wave.height = 1.1;
    wave.width = 0.9;
    wave.tint.copy(COLORS.hostile);
    wave.power = 1.1;
    wave.cover = 0.5;
    ring(x, z, 0.4, radius, 0.4, 1.2);
    const crack = marks.add('crack', clock.now, 1.3, x, z, radius * 0.8);
    crack.tint.copy(COLORS.hostile);
    crack.power = 1;
    crack.cover = 0.6;
    star(x, 0.9, z, 2.4, 0.26, 1.5);
    sparks.burst(SPITS, 22, x, 0.7, z, 0, 0.4, 0, COLORS.hostile, 1.2);
    sparks.burst(SMOKE, 6, x, 0.6, z, 0, 0.3, 0, COLORS.hostile);
    debris.burst(10, x, z, 1.5, 5);
    env.flash(x, 1.2, z, COLORS.hostile, 2, 0.35, 8);
  };

  const found = ({ x, z }: Event<'foxFound'>) => {
    star(x, 1.2, z, 3.2, 0.34, 1.7, COLORS.soul);
    ring(x, z, 0.4, 5, 0.6, 1, COLORS.soul);
    crown(x, z, 1.8, 1.6, 0.6, COLORS.slash, 0.95);
    sparks.burst(FREED, 26, x, 1.1, z, 0, 0.5, 0, COLORS.soul, 1.3);
    env.flash(x, 1.6, z, COLORS.soul, 2.2, 0.45, 9);
  };

  const lose = ({ left }: Event<'tailLost'>) => {
    const { at } = body.own[tailThatLeaves(left)];
    star(at.x, at.y, at.z, 1.2, 0.26, 1.2, COLORS.soul);
    sparks.burst(FREED, 12, at.x, at.y, at.z, 0, 0.5, 0, COLORS.soul);
    sparks.burst(SPITS, 8, at.x, at.y, at.z, 0, 0.5, 0, COLORS.hostile, 0.7);
  };

  // --- Her soul ---

  const serve = ({ time, way }: Readonly<GuardianState>) => {
    const { every, flies, starts } = GUARD.fox;
    if (way.length < flown) flown = 0;
    for (; flown < way.length; flown++) {
      const { x, z } = way[flown];
      const { at } = body.soul[flown];
      streak(at, x, 1, z, Math.max(0.05, starts + flown * every + flies - time), 0.2, COLORS.soul, 1.9);
      sparks.burst(FREED, 5, at.x, at.y, at.z, 0, 0.4, 0, COLORS.soul);
    }
  };

  return {
    name: 'vfx.fox',
    onEvent(event, sim) {
      switch (event.type) {
        case 'enemyWindup':
          if (event.enemyId === sim.fox?.enemyId) windUp(event);
          break;
        case 'lash':
          lash(event);
          break;
        case 'shoot':
          if (event.kind === 'foxfire') throws(event);
          break;
        case 'mazeRise':
          hide(event);
          break;
        case 'denLeap':
          leap(event);
          break;
        case 'shadeCut':
          cutOpen(event);
          break;
        case 'shadeBurst':
          burst(event);
          break;
        case 'foxFound':
          found(event);
          break;
        case 'tailLost':
          lose(event);
          break;
        case 'guardRise':
          flown = 0;
          if (event.kind === 'fox') {
            const stamp = seals.stamp(clock.now, 1.6, event.x, event.z, 2.6);
            stamp.tint.copy(COLORS.soul);
            stamp.power = 0.8;
            stamp.cover = 0.3;
          }
          break;
        default:
          break;
      }
    },
    update({ foeDt }, sim) {
      const { guardian } = sim.guard;
      burn(real, body.own, body.angry - 1);
      burn(real, body.soul, 1);
      burn(false_, body.shades, body.angry - 1);
      for (const den of sim.fox?.maze?.dens ?? []) {
        if (den.gone < 0 || den.by !== 'steel') continue;
        // Nothing but fire is left where it sat, and it draws itself together.
        const share = Math.min(1, den.gone / FOX.maze.burst.after);
        if (share >= 1) continue;
        for (let i = 0; i < BLAZE.flames; i++) {
          const angle = (i / BLAZE.flames) * Math.PI * 2 + clock.now * 5;
          const out = lerp(0.75, 0.12, share * share);
          flame(false_, { x: den.x + Math.sin(angle) * out, y: 0.35 + 0.75 * share + 0.25 * Math.sin(i * 2.4), z: den.z + Math.cos(angle) * out }, BLAZE.radius * (0.7 + 0.8 * share), 0.9, (i * 0.37) % 1, 0);
        }
      }
      if (body.present) {
        embers += FIRE.embers * foeDt * body.own.length;
        for (; embers >= 1; embers--) {
          const { at, size } = body.own[Math.floor(Math.random() * body.own.length)];
          if (size > 0.5) sparks.burst(EMBER, 1, at.x, at.y, at.z, 0, 0.3, 0, ember.copy(REST_COLOR).lerp(COLORS.hostile, body.angry));
        }
      }
      if (guardian?.kind === 'fox') serve(guardian);
      real.flush();
      false_.flush();
    },
    dispose() {
      real.dispose();
      false_.dispose();
    },
  };
}
