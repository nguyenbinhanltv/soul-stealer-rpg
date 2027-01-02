/** Water ghosts: the place where hands come up, their grip on the ronin, and how he gets out of it. */
import { Color } from 'three';
import { flags } from '../../flags';
import { MADA } from '../../game/config';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { whose } from './pool';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const BURST: SparkRecipe = { kind: 'drop', life: [0.4, 0.85], size: [0.03, 0.075], speed: [1, 3.4], spread: 0.6, lift: [2.4, 5.6], scatter: 0.55, drag: 0.4, gravity: 13, glow: 0.85, cover: 0.45 };
/** Black water, and what is in it. */
const MURK: SparkRecipe = { kind: 'blot', life: [0.35, 0.75], size: [0.04, 0.1], speed: [0.8, 3.4], spread: 0.8, lift: [1.2, 3.6], scatter: 0.4, drag: 1, gravity: 12, glow: 1, cover: 0.9 };
const BUBBLES: SparkRecipe = { kind: 'drop', life: [0.25, 0.5], size: [0.025, 0.05], speed: [0.2, 0.9], spread: 1, lift: [0.5, 1.5], scatter: 0.75, drag: 1, gravity: 7, glow: 0.8, cover: 0.45 };
/** What is pulled out of him. */
const DRAWN: SparkRecipe = { kind: 'mote', life: [0.35, 0.7], size: [0.035, 0.07], speed: [0.4, 1.8], spread: 0.8, lift: [-1.2, 0.2], scatter: 0.25, drag: 1.6, gravity: 5, glow: 2.2, cover: 0.45 };
const SNAPPED: SparkRecipe = { kind: 'spark', life: [0.18, 0.4], size: [0.05, 0.1], speed: [5, 11], spread: 0.8, lift: [0.5, 3], drag: 4, gravity: 7, glow: 2.4, cover: 0.5 };

const BLACK = new Color('#05080b');
const BONE = new Color(0.86, 0.79, 0.62);
/**
 * One hand of black water, as wide as the circle it was announced by: thumb first, then the four fingers. `way` is where each
 * goes from the wrist, `long` how far its knuckle and its tip are, as shares of the grip, and `bends` how far the tip turns in.
 */
const FINGERS = [
  { way: 1.02, long: [0.72, 1.16], bends: -0.34, half: 0.19 },
  { way: 0.42, long: [1.12, 1.84], bends: -0.13, half: 0.175 },
  { way: 0.08, long: [1.2, 2.02], bends: -0.02, half: 0.18 },
  { way: -0.26, long: [1.12, 1.9], bends: 0.09, half: 0.17 },
  { way: -0.62, long: [0.95, 1.52], bends: 0.24, half: 0.145 },
] as const;
/** Seconds: how fast it reaches over, how long it holds on, and a nail. The wrist lies so far behind the middle, in shares of the grip. */
const HAND = { runs: 0.07, lasts: 1.5, nail: 0.3, wrist: 0.95 };
/** Seconds between two rings on the water while it holds him. */
const THROBS = 0.5;

export function createGhosts(kit: Kit): SceneSystem {
  const { ctx, clock, walls, marks, glints, sparks } = kit;
  const { env, anchors } = ctx;
  let throb = 0;
  const hand = createHand(kit, 36);

  /** It comes out of the floor on her side and closes over him. */
  const reach = ({ x, z, enemyId }: Event<'grasp'>, { enemies }: Readonly<SimState>) => {
    const ghost = enemies.find(({ id }) => id === enemyId);
    if (!ghost || groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'water') return;
    const { grip } = MADA;
    const from = { x: x - Math.sin(ghost.facing) * grip * HAND.wrist, z: z - Math.cos(ghost.facing) * grip * HAND.wrist };
    const side = ghost.id % 2 ? 1 : -1;
    const ink = { tint: COLORS.hostile, strength: 0.16, cools: 12 };
    whose.own = false;
    for (const { way, long, bends, half } of FINGERS) {
      const at = ghost.facing + side * way, tip = at + side * bends;
      const [kx, kz] = [from.x + Math.sin(at) * long[0] * grip, from.z + Math.cos(at) * long[0] * grip];
      const [tx, tz] = [from.x + Math.sin(tip) * long[1] * grip, from.z + Math.cos(tip) * long[1] * grip];
      hand.write(STROKE.line, from.x, from.z, half * 1.25, HAND.runs, HAND.lasts, { ...ink, tx: kx, tz: kz });
      hand.write(STROKE.line, kx, kz, half, HAND.runs, HAND.lasts - 0.05, { ...ink, tx, tz }).born += HAND.runs * 0.7;
      const a = Math.atan2(tx - kx, tz - kz);
      hand.write(STROKE.line, tx - Math.sin(a) * 0.1, tz - Math.cos(a) * 0.1, half * 0.62, 0.04, HAND.lasts - 0.1, { tint: BONE, strength: 1.5, cools: 0.6, tx: tx + Math.sin(a) * HAND.nail, tz: tz + Math.cos(a) * HAND.nail }).born += HAND.runs * 1.6;
    }
    whose.own = true;
  };

  const crown = (x: number, z: number, radius: number, height: number, life: number, delay = 0) => {
    const wall = walls.add('crown', clock.now, life, x, 0, z);
    wall.born += delay;
    wall.from = radius * 0.6;
    wall.to = radius * 1.2;
    wall.height = height;
    wall.lean = 0.45;
    wall.tint.copy(COLORS.slash).lerp(BLACK, 0.45);
    wall.power = 0.6;
    wall.cover = 0.6;
  };

  const ringOn = (x: number, z: number, from: number, radius: number, life: number, tint: Color, power: number) => {
    const ring = marks.add('ring', clock.now, life, x, z, radius);
    ring.from = from;
    ring.line = 0.12;
    ring.tint.copy(tint);
    ring.power = power;
    ring.cover = 0.2;
  };

  const grasp = (event: Event<'grasp'>, sim: Readonly<SimState>) => {
    const { x, z } = event;
    if (flags.savage) {
      reach(event, sim);
      crown(x, z, MADA.grip * 0.75, 0.6, 0.4);
      sparks.burst(BURST, 12, x, 0, z, 0, 0.6, 0, COLORS.slash);
      return;
    }
    crown(x, z, MADA.grip * 0.75, 0.85, 0.5);
    crown(x, z, MADA.grip * 0.4, 1.25, 0.6, 0.05);
    sparks.burst(BURST, 22, x, 0, z, 0, 0.6, 0, COLORS.slash);
    sparks.burst(MURK, 14, x, 0.05, z, 0, 0.8, 0, BLACK);
    ringOn(x, z, 0.5, MADA.grip * 1.7, 0.6, COLORS.slash, 0.35);
  };

  const seized = ({ x, z }: Event<'seized'>) => {
    ringOn(x, z, 1.4, 0.7, 0.4, COLORS.hostile, 0.9);
    env.flash(x, 0.4, z, COLORS.hostile, 1.1, 0.4, 4);
    throb = 0;
  };

  const drain = ({ x, z }: Event<'drain'>) => {
    const { chest } = anchors;
    sparks.burst(DRAWN, 9, chest.x, chest.y, chest.z, 0, -1, 0, COLORS.hostile);
    crown(x, z, 0.6, 0.4, 0.35);
    env.flash(x, 0.5, z, COLORS.hostile, 0.7, 0.25, 3);
  };

  const freed = ({ x, z, torn }: Event<'freed'>) => {
    crown(x, z, 0.8, torn ? 1.5 : 0.7, torn ? 0.65 : 0.45);
    sparks.burst(BURST, torn ? 30 : 12, x, 0, z, 0, 0.8, 0, COLORS.slash, torn ? 1.25 : 0.9);
    if (!torn) return;
    sparks.burst(MURK, 16, x, 0.2, z, 0, 0.8, 0, BLACK, 1.2);
    sparks.burst(SNAPPED, 14, x, 0.35, z, 0, 0.4, 0, COLORS.soul);
    ringOn(x, z, 0.4, 2.6, 0.5, COLORS.soul, 0.8);
    const star = glints.add('star', clock.now, 0.26, x, 0.4, z, 1.5);
    star.turn = rand(0.2, 1);
    star.tint.copy(COLORS.soul);
    star.power = 1.4;
    star.pull = 1;
    env.flash(x, 0.6, z, COLORS.soul, 1.5, 0.35, 5);
  };

  const dredge = ({ x, z }: Event<'dredge'>) => {
    crown(x, z, 0.9, 1.9, 0.7);
    crown(x, z, 0.5, 2.4, 0.8, 0.06);
    sparks.burst(BURST, 34, x, 0, z, 0, 1, 0, COLORS.slash, 1.35);
    sparks.burst(MURK, 18, x, 0.1, z, 0, 1, 0, BLACK, 1.3);
  };

  return {
    name: 'vfx.ghosts',
    onEvent(event, sim) {
      switch (event.type) {
        case 'grasp':
          return grasp(event, sim);
        case 'seized':
          return seized(event);
        case 'drain':
          return drain(event);
        case 'freed':
          return freed(event);
        case 'dredge':
          return dredge(event);
        default:
      }
    },
    update({ foeDt }, { player, enemies }) {
      hand.draw();
      if (player.heldBy !== 0) {
        throb -= foeDt;
        if (throb <= 0) {
          throb = THROBS;
          ringOn(player.x, player.z, 0.5, 1.9, 0.8, BLACK, 0.2);
          sparks.burst(BUBBLES, 5, player.x, 0, player.z, 0, 1, 0, COLORS.slash);
        }
      }
      // The water seethes where the hands are about to come up.
      for (const { kind, anim, attack, x, z, facing, animTime, animDuration } of enemies) {
        if (kind !== 'mada' || anim !== 'windup' || attack !== 'grasp' || foeDt === 0) continue;
        if (Math.random() < foeDt * (8 + 30 * (animTime / animDuration))) sparks.burst(BUBBLES, 1, x + Math.sin(facing) * MADA.reach, 0, z + Math.cos(facing) * MADA.reach, 0, 1, 0, COLORS.slash);
      }
    },
    dispose() {},
  };
}
