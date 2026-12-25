/** What the soldiers of the night bring along: mist round their knees, rings where they tread, a gong that is felt all over the pond, and the ring in which he has to stand still. */
import { Color } from 'three';
import { placeOf } from '../../game/army';
import { ARMY } from '../../game/config';
import type { ArmyState, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { DEAD_COLOR } from '../palette';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { clamp01, easeOut, rand } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const MIST: SparkRecipe = { kind: 'puff', life: [1.5, 3], size: [0.8, 1.7], speed: [0.1, 0.5], spread: 0.9, lift: [0.02, 0.2], scatter: 0.6, drag: 1.2, gravity: -0.03, glow: 0.75, cover: 0.32 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.7, 1.5], size: [0.03, 0.065], speed: [0.2, 1.1], spread: 0.9, lift: [0.5, 1.7], scatter: 0.3, drag: 1.7, gravity: -0.4, glow: 1.7, cover: 0.3 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.75], size: [0.025, 0.065], speed: [1, 3.4], spread: 0.6, lift: [2, 5.5], scatter: 0.3, drag: 0.5, gravity: 12, glow: 0.8, cover: 0.45 };
const CHIPS: ShardRecipe = { life: [0.5, 1.1], size: [0.02, 0.055], stretch: [0.8, 1.6], speed: [1.2, 4], spread: 0.7, lift: [2, 5], scatter: 0.4, gravity: 14, tumble: true, glow: 0 };

const MIST_COLOR = new Color('#a3afb9');
const STONE = new Color('#6b7076');
const ICE = new Color('#bfe0ee');
const { column, gaze, gong } = ARMY;
const LORD = column.find(({ who }) => who === 'lord')!.behind;
const WALKERS = column.filter(({ who }) => who !== 'gong' && who !== 'lord' && who !== 'horse');
const LENGTH = Math.max(...column.map(({ behind }) => behind));
/** Metres between two treads, as they walk in step. */
const TREADS = 0.95;
/** The ring round him: how wide it opens, and how wide it is while they look. */
const RING = { opens: 2.6, holds: 1.15 };

export function createArmyEffects(kit: Kit): SceneSystem {
  const { clock, ctx, glints, marks, shards, sparks, walls } = kit;
  const { env } = ctx;
  let trodden = 0;
  /** Seconds until the ring round him is drawn anew. */
  let draws = 0;

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, tint: Color, line = 0.12, cover = 0.25) => {
    const mark = marks.add('ring', clock.now, life, x, z, to);
    mark.from = from;
    mark.line = line;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = cover;
  };

  const sound = ({ x, z }: Event<'gongSound'>, player: { x: number; z: number }) => {
    // Three rings over the whole pond, each fainter than the one before.
    ring(x, z, 0.4, 15, 1.15, 0.85, DEAD_COLOR, 0.24);
    ring(x, z, 0.3, 11, 1.4, 0.45, DEAD_COLOR, 0.14);
    ring(x, z, 0.2, 6, 1.5, 0.35, DEAD_COLOR, 0.1);
    const halo = glints.add('halo', clock.now, 0.45, x, 1, z, 1.5);
    halo.tint.copy(DEAD_COLOR);
    halo.power = 0.8;
    halo.pull = 0.4;
    env.flash(x, 1.2, z, DEAD_COLOR, 1.4, 0.5, 8);
    // Now they look.
    ring(player.x, player.z, RING.holds, RING.holds * 1.06, gaze.lasts + 0.1, 0.9, COLORS.hostile, 0.07, 0.4);
  };

  const pass = ({ x, z }: Event<'gazeHeld'>) => {
    ring(x, z, RING.holds, 2.3, 0.6, 0.7, DEAD_COLOR, 0.08);
    sparks.burst(MOTES, 12, x, 0.3, z, 0, 1, 0, COLORS.soul);
  };

  const rouse = ({ x, z }: Event<'armyRoused'>, army: Readonly<ArmyState> | null) => {
    ring(x, z, RING.holds, 0.3, 0.3, 1.2, COLORS.hostile, 0.12, 0.45);
    if (!army) return;
    const lord = placeOf(army, LORD, 0);
    const star = glints.add('star', clock.now, 0.35, lord.x, 3.2, lord.z, 1.3);
    star.tint.copy(COLORS.hostile);
    star.power = 1.6;
    star.pull = 0.7;
  };

  const strike = ({ radius, x, z }: Event<'spearFall'>) => {
    const ground = groundAt(x, z, env.biome);
    const crown = walls.add('crown', clock.now, 0.45, x, 0, z);
    crown.from = 0.15;
    crown.to = radius * 0.7;
    crown.height = 1.1;
    crown.lean = 0.35;
    crown.tint.copy(COLORS.hostile);
    crown.power = 0.7;
    crown.cover = 0.45;
    ring(x, z, 0.2, radius, 0.35, 0.9, COLORS.hostile);
    if (ground === 'water') sparks.burst(SPRAY, 14, x, 0.05, z, 0, 0.8, 0, COLORS.slash);
    else shards.burst(CHIPS, 12, x, 0.05, z, 0, 0.8, 0, ground === 'ice' ? ICE : STONE);
    env.flash(x, 0.7, z, COLORS.hostile, 1.1, 0.3, 4);
  };

  /** Mist goes along with them, thickest at the head. */
  const drift = (army: Readonly<ArmyState>, dt: number) => {
    const [x, z] = [Math.sin(army.heading), Math.cos(army.heading)];
    for (let due = dt * 38; due > 0; due--) {
      if (due < 1 && rand() > due) break;
      const behind = rand() < 0.3 ? rand(-1.6, 0.5) : rand(-0.5, LENGTH + 1);
      const at = placeOf(army, behind, rand(-1.7, 1.7));
      if (Math.hypot(at.x, at.z) < 16.5) sparks.burst(MIST, 1, at.x, rand(0.05, 0.5), at.z, -x, 0.1, -z, MIST_COLOR);
    }
  };

  /** All feet at once, though nobody has any: only the water knows. */
  const treadOn = (army: Readonly<ArmyState>) => {
    const step = Math.floor(army.at / TREADS);
    if (step === trodden) return;
    trodden = step;
    WALKERS.forEach(({ behind, aside }, i) => {
      if ((i + step) % 4 !== 0) return;
      const { x, z } = placeOf(army, behind, aside + (step % 2 === 0 ? 0.16 : -0.16));
      if (Math.hypot(x, z) > 14.5) return;
      ring(x, z, 0.12, 0.85, 0.7, 0.22, DEAD_COLOR, 0.05, 0.1);
    });
  };

  /** The nearer the blow of the mallet, the closer the ring that is drawn round him. */
  const warn = (army: Readonly<ArmyState>, player: { x: number; z: number }, dt: number) => {
    if (army.lifts < 0) {
      draws = 0;
      return;
    }
    draws -= dt;
    if (draws > 0) return;
    draws = gong.lifts / 4;
    const near = easeOut(clamp01(1 - army.lifts / gong.lifts), 1.6);
    const from = RING.opens + (RING.holds - RING.opens) * near;
    ring(player.x, player.z, from, Math.max(RING.holds, from - 0.5), draws * 1.5, 0.35 + 0.45 * near, DEAD_COLOR, 0.07, 0.3);
  };

  return {
    name: 'vfx.army',
    onEvent(event, sim) {
      switch (event.type) {
        case 'armyCome':
          for (let i = 0; i < 5; i++) {
            const { x, z } = placeOf({ at: -14.4, heading: event.heading }, i * 0.4, rand(-1.6, 1.6));
            sparks.burst(MIST, 6, x, rand(0.2, 1.8), z, Math.sin(event.heading), 0, Math.cos(event.heading), MIST_COLOR, 1.4);
          }
          break;
        case 'gongSound':
          sound(event, sim.player);
          break;
        case 'gazeHeld':
          pass(event);
          break;
        case 'armyRoused':
          rouse(event, sim.army);
          break;
        case 'spearFall':
          strike(event);
          break;
        case 'armyBow':
          ring(sim.player.x, sim.player.z, 0.6, 3.4, 1.3, 0.8, COLORS.soul, 0.12);
          sparks.burst(MOTES, 26, sim.player.x, 0.2, sim.player.z, 0, 1, 0, COLORS.soul, 1.4);
          break;
      }
    },
    update({ foeDt, simDt }, { army, player }) {
      if (!army || army.waits > 0) return;
      // It lies on the water under them, thin and pale.
      for (let behind = 0; behind <= LENGTH; behind += 2.2) {
        const { x, z } = placeOf(army, behind, 0);
        const here = clamp01((15 - Math.hypot(x, z)) / 3);
        if (here > 0) marks.glow(x, z, 2.1, DEAD_COLOR, 0.13 * here, 0.2 * here);
      }
      if (simDt === 0) return;
      warn(army, player, foeDt);
      drift(army, army.gazes >= 0 ? simDt * 0.4 : foeDt);
      treadOn(army);
    },
    dispose() {},
  };
}
