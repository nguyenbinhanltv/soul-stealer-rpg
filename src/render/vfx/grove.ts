/** What happens to the bamboo: shoots that break the ground, chips and leaves that fly from a cut, and what a stalk stirs up where it comes down. */
import { Color } from 'three';
import { GROVE } from '../../game/config';
import { isStanding } from '../../game/grove';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand, smooth } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.8], size: [0.025, 0.065], speed: [0.8, 3], spread: 0.7, lift: [1.6, 4.4], scatter: 0.3, drag: 0.6, gravity: 12, glow: 0.85, cover: 0.45 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.4, 0.9], size: [0.25, 0.6], speed: [0.8, 2.6], spread: 0.7, lift: [0.2, 1], scatter: 0.3, drag: 3, gravity: -0.12, glow: 1, cover: 0.42 };
const STREAKS: SparkRecipe = { kind: 'spark', life: [0.2, 0.45], size: [0.04, 0.08], speed: [5, 12], spread: 0.22, lift: [0.2, 1.6], scatter: 0.4, drag: 3.5, gravity: 1, glow: 2, cover: 0.45 };
const CHIPS: ShardRecipe = { life: [0.6, 1.2], size: [0.014, 0.034], stretch: [2, 4.5], speed: [1.4, 5], spread: 0.75, lift: [1.6, 4.6], scatter: 0.1, gravity: 14, tumble: true, glow: 0 };
const GRIT: ShardRecipe = { ...CHIPS, size: [0.02, 0.06], stretch: [0.8, 1.5], speed: [0.8, 2.6], lift: [1.4, 3.6] };

const DUST_COLOR = new Color('#c4c1b0');
const WOOD = new Color('#d9cc94');
const SKIN = new Color('#6fa14c');
const STONE = new Color('#6b7076');
/** Its crown begins so far up. */
const CROWN = 1.7;
/** Metres from him at which the foot of a stalk that would throw him on begins to shine. */
const NEAR = 3.4;

export function createGroveEffects(kit: Kit): SceneSystem {
  const { clock, ctx, debris, glints, marks, shards, sparks, walls } = kit;
  const { env } = ctx;
  const isWet = (x: number, z: number) => groundAt(x, z, env.biome) !== 'stone';

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, tint: Color) => {
    const mark = marks.add('ring', clock.now, life, x, z, to);
    mark.from = from;
    mark.line = 0.1;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = 0.2;
  };
  const crown = (x: number, z: number, size: number) => {
    const wall = walls.add('crown', clock.now, 0.5, x, 0, z);
    wall.from = 0.15 * size;
    wall.to = 0.7 * size;
    wall.height = 0.8 * size;
    wall.lean = 0.4;
    wall.tint.copy(COLORS.slash);
    wall.power = 0.75;
    wall.cover = 0.4;
  };

  const rise = ({ x, z }: Event<'bambooRise'>) => {
    if (isWet(x, z)) {
      crown(x, z, 0.8);
      sparks.burst(SPRAY, 7, x, 0.05, z, 0, 0.7, 0, COLORS.slash);
      ring(x, z, 0.1, 1.1, 0.6, 0.35, COLORS.slash);
      return;
    }
    shards.burst(GRIT, 7, x, 0.05, z, 0, 0.7, 0, STONE);
    sparks.burst(DUST, 3, x, 0.15, z, 0, 0.4, 0, DUST_COLOR);
  };

  const cut = ({ at, by, heading, length, x, z }: Event<'bambooCut'>) => {
    const [dirX, dirZ] = [Math.sin(heading), Math.cos(heading)];
    const clean = by === 'cut' || by === 'lord';
    shards.burst(CHIPS, clean ? 4 : 12, x, at, z, dirX, 0.5, dirZ, WOOD);
    shards.burst(CHIPS, clean ? 3 : 8, x, at, z, dirX, 0.5, dirZ, SKIN);
    debris.shed(by === 'lord' ? 5 : 9, x, at + CROWN * 0.8, z, 0.5, Math.max(0.5, length - CROWN), dirX * 0.5, dirZ * 0.5);
    if (by === 'lord') return;
    if (!clean) {
      sparks.burst(DUST, 5, x, at, z, dirX, 0.3, dirZ, DUST_COLOR);
      return;
    }
    // Across the culm, falling off the way it will slide.
    const stroke = glints.add('cut', clock.now, 0.2, x - dirX * 0.75, at + 0.55, z - dirZ * 0.75, 0.05);
    stroke.to.set(x + dirX * 0.75, at - 0.55, z + dirZ * 0.75);
    stroke.tint.copy(COLORS.soul);
    stroke.power = 1.1;
    stroke.cover = 0.4;
    stroke.pull = 0.6;
  };

  /** It comes down along its whole length at once. */
  const fall = ({ by, count, heading, length, x, z }: Event<'bambooFall'>) => {
    const [dirX, dirZ] = [Math.sin(heading), Math.cos(heading)];
    for (let i = 0; i < 6; i++) {
      const away = 0.6 + (i / 5) * (length - 0.6);
      const [px, pz] = [x + dirX * away, z + dirZ * away];
      const side = i % 2 ? 1 : -1;
      if (isWet(px, pz)) {
        sparks.burst(SPRAY, 6, px, 0.05, pz, dirZ * side, 0.6, -dirX * side, COLORS.slash);
        if (i === 4) ring(px, pz, 0.3, 1.7, 0.7, 0.22, COLORS.slash);
      } else sparks.burst(DUST, 3, px, 0.12, pz, dirZ * side, 0.2, -dirX * side, DUST_COLOR);
    }
    const wake = marks.add('wake', clock.now, 0.45, x + (dirX * length) / 2, z + (dirZ * length) / 2, GROVE.width * 0.42);
    wake.yaw = heading;
    wake.length = length / 2;
    wake.stroke = 0.12;
    wake.tint.copy(by === 'foe' ? COLORS.hostile : COLORS.slash);
    wake.power = count > 0 ? 0.8 : 0.45;
    wake.cover = 0.25;
    debris.shed(8, x + dirX * length * 0.7, 0.2, z + dirZ * length * 0.7, 0.8, 0.5, 0, 0, 2.4);
  };

  const spring = ({ dirX, dirZ, x, z }: Event<'bambooSpring'>) => {
    const halo = glints.add('ring', clock.now, 0.34, x, 1.1, z, 1.25);
    halo.start = 0.25;
    halo.line = 0.07;
    halo.stroke = 0.3;
    halo.tint.copy(COLORS.soul);
    halo.power = 1.1;
    halo.pull = 0.6;
    ring(x, z, 0.2, 1.9, 0.45, 0.8, COLORS.soul);
    sparks.burst(STREAKS, 12, x, 0.9, z, dirX, 0.05, dirZ, COLORS.soul);
    debris.shed(12, x, 2.2, z, 0.6, 3, dirX * 2, dirZ * 2);
    env.flash(x, 1, z, COLORS.soul, 1.5, 0.35, 5);
  };

  return {
    name: 'vfx.grove',
    onEvent(event) {
      if (event.type === 'bambooRise') rise(event);
      else if (event.type === 'bambooCut') cut(event);
      else if (event.type === 'bambooFall') fall(event);
      else if (event.type === 'bambooSpring') spring(event);
    },
    update({ time }, { grove, player }) {
      // A stalk that would throw him on says so, once he is near.
      for (const stalk of grove.stalks) {
        if (!isStanding(stalk) || stalk.rest > 0) continue;
        const near = 1 - smooth(1, NEAR, Math.hypot(stalk.x - player.x, stalk.z - player.z));
        if (near > 0) marks.glow(stalk.x, stalk.z, 0.55, COLORS.soul, near * (0.34 + 0.08 * Math.sin(time * 3 + stalk.x * 5)), 0.05 * near);
      }
      if (rand() < 0.004 * grove.stalks.length) {
        // Now and then one leaf comes loose.
        const stalk = grove.stalks[Math.floor(rand(0, grove.stalks.length))];
        if (isStanding(stalk)) debris.shed(1, stalk.x, CROWN + 0.6, stalk.z, 0.6, stalk.height - CROWN - 0.8, 0, 0);
      }
    },
    dispose() {},
  };
}
