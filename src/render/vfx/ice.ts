/** What flies when the ice of the pond breaks, when it closes again, and when somebody sealed in it bursts. The rim that closes in is the warning. */
import { Color } from 'three';
import { ICE } from '../../game/config';
import { openness } from '../../game/ice';
import type { GameEvent, HoleState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { clamp01, rand } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const PIECES: ShardRecipe = { life: [0.6, 1.2], size: [0.035, 0.11], stretch: [0.7, 1.8], speed: [1.6, 5], spread: 0.8, lift: [2.4, 6], scatter: 0.7, gravity: 15, tumble: true, glow: 0.3 };
const SPLINTERS: ShardRecipe = { life: [0.4, 0.8], size: [0.03, 0.085], stretch: [1.6, 3.6], speed: [5, 12], spread: 0.95, lift: [0.6, 4], scatter: 0.4, gravity: 13, tumble: false, glow: 0.6 };
const CRUMBS: ShardRecipe = { life: [0.35, 0.7], size: [0.02, 0.055], stretch: [0.8, 1.6], speed: [0.6, 2], spread: 0.9, lift: [0.6, 2.2], scatter: 0.5, gravity: 12, tumble: true, glow: 0.3 };
const DROPS: SparkRecipe = { kind: 'drop', life: [0.4, 0.85], size: [0.03, 0.075], speed: [1, 3.6], spread: 0.6, lift: [3, 7], scatter: 0.7, drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 };
const BREATH: SparkRecipe = { kind: 'puff', life: [0.5, 1.1], size: [0.5, 1.1], speed: [0.5, 2], spread: 0.8, lift: [0.2, 1], scatter: 0.6, drag: 2.6, gravity: -0.1, glow: 1, cover: 0.4 };

const COLD = new Color('#8fc0de');
const PALE = new Color('#d6ecf9');
const SNOW = new Color('#e4edf5');

export function createIceEffects(kit: Kit): SceneSystem {
  const { clock, ctx, glints, marks, shards, sparks, walls } = kit;
  const { env } = ctx;
  /** Whoever was sealed in a frame ago, so that what falls off them when they get loose is seen as well. */
  const sealed = new Map<number, { x: number; z: number; height: number }>();

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, tint: Color, line = 0.1) => {
    const mark = marks.add('ring', clock.now, life, x, z, to);
    mark.from = from;
    mark.line = line;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = 0.3;
  };

  const smash = ({ radius, x, z }: Event<'iceBreak'>) => {
    shards.burst(PIECES, Math.round(9 + radius * 7), x, 0.05, z, 0, 1, 0, COLD, 1);
    shards.burst(PIECES, 8, x, 0.05, z, 0, 1, 0, PALE, 0.7);
    sparks.burst(DROPS, 20, x, 0.05, z, 0, 1, 0, PALE);
    const crown = walls.add('crown', clock.now, 0.5, x, 0, z);
    crown.from = 0.3;
    crown.to = radius * 0.85;
    crown.height = 1.3;
    crown.lean = 0.3;
    crown.tint.copy(PALE);
    crown.power = 0.5;
    crown.cover = 0.4;
    // Cracks run on into what still holds.
    const crack = marks.add('crack', clock.now, 1.6, x, z, radius * 1.9);
    crack.yaw = rand(0, Math.PI * 2);
    crack.tint.copy(PALE);
    crack.power = 0.5;
    crack.cover = 0.35;
  };

  const seal = ({ caught, radius, x, z }: Event<'iceSealed'>) => {
    ring(x, z, radius * 0.1, radius, 0.4, 0.7, PALE);
    sparks.burst(BREATH, 5 + caught * 2, x, 0.15, z, 0, 0.4, 0, SNOW, radius * 0.5);
  };

  const close = ({ x, z }: Event<'iced'>) => {
    const star = glints.add('star', clock.now, 0.24, x, 0.9, z, 0.9);
    star.tint.copy(PALE);
    star.power = 1.2;
    shards.burst(CRUMBS, 6, x, 0.3, z, 0, 1, 0, PALE);
  };

  const burst = ({ height, x, z }: Event<'iceBurst'>) => {
    for (const share of [0.25, 0.65]) shards.burst(SPLINTERS, 13, x, height * share, z, 0, 0.2, 0, share < 0.5 ? COLD : PALE);
    shards.burst(PIECES, 8, x, height * 0.4, z, 0, 0.6, 0, PALE);
    sparks.burst(BREATH, 6, x, height * 0.4, z, 0, 0.3, 0, SNOW);
    ring(x, z, 0.3, ICE.frost.burst.radius, 0.3, 0.9, PALE, 0.14);
    const halo = glints.add('halo', clock.now, 0.22, x, height * 0.5, z, 1.5);
    halo.tint.copy(PALE);
    halo.power = 1.1;
    env.flash(x, 0.9, z, PALE, 1.3, 0.22, 5);
  };

  const grip = ({ x, z }: Event<'chilled'>) => {
    ring(x, z, 1.1, 0.35, 0.3, 1, COLORS.hostile);
    shards.burst(CRUMBS, 9, x, 0.1, z, 0, 1, 0, PALE);
  };

  /** Its rim creeps inwards, and is red for him if he stands in it. */
  const rim = (hole: HoleState, player: { x: number; z: number }) => {
    const open = openness(hole);
    const { age, id, radius, x, z } = hole;
    const near = clamp01((age - ICE.hole.stays + 0.6) / 0.6);
    if (near <= 0) return;
    const inside = Math.hypot(player.x - x, player.z - z) < radius;
    marks.circle(x, z, radius * Math.max(0.06, open), 0.09, id % 7, inside ? COLORS.hostile : PALE, (inside ? 1 : 0.55) * near, inside ? 0.45 : 0.25);
    if (inside) marks.circle(x, z, radius, 0.06, (id + 3) % 7, COLORS.hostile, 0.45 * near, 0.2);
  };

  return {
    name: 'vfx.ice',
    onEvent(event) {
      switch (event.type) {
        case 'iceBreak':
          smash(event);
          break;
        case 'iceSealed':
          seal(event);
          break;
        case 'iced':
          close(event);
          break;
        case 'iceBurst':
          sealed.delete(event.enemyId);
          burst(event);
          break;
        case 'chilled':
          grip(event);
          break;
        case 'runStart':
          sealed.clear();
          break;
      }
    },
    update({ simDt }, { enemies, holes, player }) {
      for (const hole of holes) {
        rim(hole, player);
        if (openness(hole) < 1 && rand() < simDt * 26) {
          const a = rand(0, Math.PI * 2);
          const r = hole.radius * openness(hole);
          sparks.burst(BREATH, 1, hole.x + Math.sin(a) * r, 0.08, hole.z + Math.cos(a) * r, 0, 0.2, 0, SNOW, 0.5);
        }
      }
      if (sealed.size === 0 && !enemies.some(({ iced }) => iced > 0)) return;
      for (const [id, { height, x, z }] of sealed) {
        const enemy = enemies.find((other) => other.id === id);
        if (enemy && enemy.iced > 0) continue;
        sealed.delete(id);
        if (enemy) shards.burst(CRUMBS, 12, x, height * 0.35, z, 0, 0.6, 0, PALE, 1.2);
      }
      for (const { height, iced, id, x, z } of enemies) if (iced > 0) sealed.set(id, { x, z, height });
    },
    dispose() {},
  };
}
