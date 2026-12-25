/** Phản Kiếm: a ring that closes where a blow is about to meet him, and the clash of blades if his own is there in time. */
import { Vector3 } from 'three';
import { isBoss, PARRY } from '../../game/config';
import { SKY } from '../../game/parry';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Glint } from './glints';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';

/** Steel on steel: a sheet of sparks that follows the blade, and a few that jump every way. */
const SHEET: SparkRecipe = { kind: 'spark', life: [0.16, 0.42], size: [0.045, 0.1], speed: [8, 22], spread: 0.2, lift: [-0.6, 2.6], scatter: 0.06, drag: 4.2, gravity: 11, glow: 2.8, cover: 0.5 };
const JUMPS: SparkRecipe = { kind: 'spark', life: [0.2, 0.55], size: [0.03, 0.06], speed: [3, 9], spread: 1, lift: [1, 5], scatter: 0.05, drag: 2, gravity: 14, glow: 2.4, cover: 0.45 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.025, 0.055], speed: [2, 6], spread: 0.5, lift: [1.6, 4.2], scatter: 0.3, drag: 0.8, gravity: 13, glow: 0.9, cover: 0.45 };

/** Height of the swords where they meet, and the radii between which the ring closes. */
const HEIGHT = 1.28;
/** The same for a bolt out of the sky, which he meets with the point of his sword. */
const ABOVE = 2.35;
const RING = { from: 1.35, to: 0.24, line: 0.055 };

export function createParry(kit: Kit): SceneSystem {
  const { ctx, clock, glints, marks, sparks, debris } = kit;
  const { env } = ctx;
  /** Where the blow will meet him; the ring goes with it. */
  const meets = new Vector3();
  let ring: Glint | null = null;
  let watched = 0;

  /** Whoever was about to strike has thought better of it, has struck, or somebody else is quicker. */
  const drop = () => {
    if (ring && ring.follow === meets) ring.life = 0;
    ring = null;
  };

  const watch = ({ player, enemies }: Readonly<SimState>) => {
    const { threatId, threatIn } = player;
    const foe = threatId === 0 ? undefined : enemies.find(({ id }) => id === threatId);
    if (!foe && threatId !== SKY) {
      drop();
      watched = 0;
      return;
    }
    const { now } = clock;
    if (foe) {
      const away = Math.max(0.01, Math.hypot(foe.x - player.x, foe.z - player.z));
      const reach = Math.min(PARRY.reach, away);
      meets.set(player.x + ((foe.x - player.x) / away) * reach, HEIGHT, player.z + ((foe.z - player.z) / away) * reach);
    } else meets.set(player.x, ABOVE, player.z);
    if (watched !== threatId) {
      drop();
      watched = threatId;
      ring = glints.add('ring', now, threatIn, 0, 0, 0, RING.to);
      ring.follow = meets;
      ring.start = RING.from;
      ring.line = RING.line;
      ring.tint.copy(COLORS.soul);
      ring.power = 1.5;
      ring.cover = 0.4;
      ring.pull = 1.2;
    }
    // In still water it closes as slowly as the blow falls.
    if (ring) ring.life = now - ring.born + threatIn;
    if (threatIn > PARRY.notice) return;
    const near = 1 - threatIn / PARRY.notice;
    glints.draw('star', meets, 0.5 + 0.35 * near, 0.4, COLORS.soul, 0.75 + 0.5 * near, 0.35, 1.2);
  };

  const clash = ({ x, z, facing, side, enemyId }: Extract<GameEvent, { type: 'parry' }>, { enemies }: Readonly<SimState>) => {
    const { now } = clock;
    const foe = enemies.find(({ id }) => id === enemyId);
    const size = foe && isBoss(foe) ? 1.45 : 1;
    const [ahead, aside] = [Math.sin(facing), Math.cos(facing)];
    // To his right for side 0, to his left for side 1: the way his blade goes.
    const way = side === 0 ? -1 : 1;
    const [dx, dz] = [aside * way, -ahead * way];

    const star = glints.add('star', now, 0.3, x, HEIGHT, z, 1.9 * size);
    star.turn = way * rand(0.3, 0.6);
    star.tint.copy(COLORS.slash);
    star.power = 1.6;
    star.cover = 0.5;
    star.pull = 1.4;
    const burst = glints.add('ring', now, 0.34, x, HEIGHT, z, 1.7 * size);
    burst.start = 0.2;
    burst.line = 0.05;
    burst.tint.copy(COLORS.soul);
    burst.power = 1.2;
    burst.pull = 1.2;

    // The two blades, one across the other: his goes on, the other is thrown up.
    const his = glints.add('cut', now, 0.26, x - dx * 0.7, HEIGHT - 0.5, z - dz * 0.7, 0.1 * size);
    his.to.set(x + dx * 1.9 * size, HEIGHT + 0.75, z + dz * 1.9 * size);
    his.tint.copy(COLORS.soul);
    his.power = 1.5;
    his.cover = 0.5;
    his.pull = 1;
    const other = glints.add('cut', now, 0.2, x + dx * 0.8, HEIGHT - 0.35, z + dz * 0.8, 0.07 * size);
    other.to.set(x - dx * 1.1 + ahead * 0.6, HEIGHT + 1.25, z - dz * 1.1 + aside * 0.6);
    other.tint.copy(COLORS.slash);
    other.power = 1.1;
    other.cover = 0.4;
    other.pull = 1;

    sparks.burst(SHEET, 26 * size, x, HEIGHT, z, dx + ahead * 0.35, 0.35, dz + aside * 0.35, COLORS.slash);
    sparks.burst(JUMPS, 14 * size, x, HEIGHT, z, 0, 0.5, 0, COLORS.soul);
    sparks.burst(SPRAY, 10, x, 0.08, z, ahead, 0.6, aside, COLORS.soul);
    debris.burst(4, x, z, 0.6, 3.6);

    // The water between them gives way.
    const wave = marks.add('ring', now, 0.5, x, z, 2.5 * size);
    wave.from = 0.3;
    wave.line = 0.16;
    wave.tint.copy(COLORS.soul);
    wave.power = 0.8;
    wave.cover = 0.3;
    env.flash(x, HEIGHT, z, COLORS.soul, 2.2 * size, 0.28, 6);
  };

  return {
    name: 'vfx.parry',
    onEvent(event, sim) {
      if (event.type === 'parry') clash(event, sim);
    },
    update(_, sim) {
      watch(sim);
    },
    dispose() {},
  };
}
