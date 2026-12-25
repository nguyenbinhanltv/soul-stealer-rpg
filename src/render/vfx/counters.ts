/** A flying blade meets what it undoes: a sabre reaps the soul of a husk, thunder tears paper and sets fire to it, the breaker splits stone. */
import { Color } from 'three';
import { ENEMIES } from '../../game/config';
import type { EnemyKind, GameEvent } from '../../game/types';
import { depthOf, undoes } from '../../game/wounds';
import type { SceneSystem } from '../contracts';
import { writesInInk } from './blades';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const REAPED: SparkRecipe = { kind: 'wisp', life: [0.5, 1], size: [0.22, 0.4], speed: [1.5, 4], spread: 0.22, lift: [0.3, 1.2], scatter: 0.18, drag: 2.4, gravity: -0.8, glow: 1.3, cover: 0.35 };
/** Out of a husk or a toad that has been cut, for as long as it stands. */
const SEEPING: SparkRecipe = { kind: 'wisp', life: [0.7, 1.2], size: [0.1, 0.18], speed: [0.1, 0.5], spread: 0.8, lift: [0.5, 1.1], scatter: 0.14, drag: 1.2, gravity: -0.5, glow: 1.1, cover: 0.25 };
const SEEPS = 5;
const LIGHTS: SparkRecipe = { kind: 'mote', life: [0.45, 1], size: [0.03, 0.06], speed: [0.8, 3.4], spread: 0.55, lift: [0.4, 2], scatter: 0.25, drag: 1.8, gravity: -0.5, glow: 2.2, cover: 0.4 };
/** Paper smoulders on after it has been torn. */
const SMOULDER: SparkRecipe = { ...LIGHTS, life: [0.6, 1.5], size: [0.018, 0.035], speed: [0.5, 2.4], spread: 0.8, drag: 1.2 };
const SMOKE: SparkRecipe = { kind: 'puff', life: [0.5, 1.1], size: [0.2, 0.42], speed: [0.4, 1.6], spread: 0.7, lift: [0.5, 1.4], scatter: 0.2, drag: 2, gravity: -0.5, glow: 0.35, cover: 0.4 };
const FLINT: SparkRecipe = { kind: 'spark', life: [0.16, 0.4], size: [0.05, 0.11], speed: [4, 13], spread: 0.6, lift: [0.5, 4], scatter: 0.1, drag: 3.6, gravity: 11, glow: 2.5, cover: 0.5 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.5, 1.1], size: [0.4, 0.85], speed: [0.8, 3], spread: 0.8, lift: [0.3, 1.4], scatter: 0.35, drag: 2.8, gravity: -0.1, glow: 0.9, cover: 0.5 };
const BLOCKS: ShardRecipe = { life: [1.1, 1.9], size: [0.06, 0.15], stretch: [0.85, 1.25], speed: [2, 6], spread: 0.55, lift: [1.4, 4], scatter: 0.3, gravity: 17, tumble: true, glow: 0 };
const CHIPS: ShardRecipe = { life: [0.6, 1.2], size: [0.03, 0.07], stretch: [0.8, 1.6], speed: [3, 8], spread: 0.6, lift: [1, 4], scatter: 0.2, gravity: 15, tumble: true, glow: 0 };

/** The two colours that the paper of each is dyed in. */
const PAPERS: Partial<Record<EnemyKind, readonly [Color, Color]>> = {
  wisp: [new Color('#c05a34'), new Color('#e08a4c')],
  kasa: [new Color('#7c2720'), new Color('#bfa97e')],
};
const STONE = new Color('#6b7076');
const DUST_COLOR = new Color('#c9c3b8');
/** What breaks off a shell that is not of stone, and the dust of it: black lacquer over red. */
const LACQUER = [new Color('#3a2226'), new Color('#7d6a68')] as const;
const SOOT = new Color('#2a2624');

export function createCounters(kit: Kit): SceneSystem {
  const { ctx, blades, clock, marks, glints, sparks, shards, rubble, scraps } = kit;
  const { env } = ctx;
  let owed = 0;

  /** `half` of it lies on either side of the point struck. */
  const stroke = (e: Event<'counter'>, half: number, width: number, dx: number, dy: number, dz: number, life: number) => {
    const line = glints.add('cut', clock.now, life, e.x - dx * half, e.y - dy * half, e.z - dz * half, width);
    line.to.set(e.x + dx * half, e.y + dy * half, e.z + dz * half);
    line.tint.copy(COLORS.soul);
    line.power = 1.5;
    line.cover = 0.55;
    line.pull = 1.1;
  };

  const flare = (e: Event<'counter'>, size: number) => {
    const star = glints.add('star', clock.now, 0.3, e.x, e.y, e.z, size);
    star.turn = rand(0.2, 0.7);
    star.tint.copy(COLORS.soul);
    star.power = 1.5;
    star.pull = 1.2;
    const ring = glints.add('ring', clock.now, 0.32, e.x, e.y, e.z, size * 0.75);
    ring.start = 0.3;
    ring.line = 0.11;
    ring.tint.copy(COLORS.soul);
    ring.power = 1;
    ring.pull = 1;
    env.flash(e.x, e.y, e.z, COLORS.soul, 1.5, 0.32, 5);
  };

  /** One long stroke like a crescent moon, and the soul comes away with the blade. */
  const reap = (e: Event<'counter'>) => {
    const way = Math.random() < 0.5 ? -1 : 1;
    stroke(e, 1.15, 0.15, -e.dirZ * way * 0.86, 0.5, e.dirX * way * 0.86, 0.26);
    sparks.burst(REAPED, 6, e.x, e.y, e.z, e.dirX, 0.35, e.dirZ, COLORS.soul);
    sparks.burst(LIGHTS, 7, e.x, e.y, e.z, e.dirX, 0.4, e.dirZ, COLORS.soul);
  };

  const shred = (kind: EnemyKind, count: number, x: number, y: number, z: number, dx: number, dz: number, speed: number) => {
    const size = 0.2 * Math.sqrt(ENEMIES[kind].radius / ENEMIES.wisp.radius);
    for (const [i, dye] of (PAPERS[kind] ?? []).entries()) scraps.burst(i ? count * 0.4 : count, x, y, z, dx, 0.55, dz, speed, size, dye);
  };

  /** The sword is out on the other side before the first scrap has left. */
  const tear = (e: Event<'counter'>) => {
    // One that writes in ink brings its own light, see bites.ts.
    const ink = blades.striker !== undefined && writesInInk(blades.striker);
    if (!ink) stroke(e, 1.3, 0.06, e.dirX, 0, e.dirZ, 0.2);
    shred(e.kind, e.climax ? 13 : 7, e.x, e.y, e.z, e.dirX, e.dirZ, e.climax ? 7 : 5);
    sparks.burst(SMOULDER, e.climax ? 16 : 8, e.x, e.y, e.z, e.dirX, 0.5, e.dirZ, COLORS.soul);
    sparks.burst(SMOKE, 3, e.x, e.y, e.z, e.dirX, 0.6, e.dirZ, SOOT);
    if (e.climax && !ink) flare(e, 1.5);
  };

  const shellOf = (kind: EnemyKind) => (kind === 'spider' ? LACQUER : ([STONE, DUST_COLOR] as const));

  const split = (e: Event<'counter'>) => {
    const size = Math.sqrt(ENEMIES[e.kind].radius / ENEMIES.brute.radius);
    const [shell, dust] = shellOf(e.kind);
    if (e.kind !== 'spider') rubble.burst(BLOCKS, e.climax ? 12 : 4, e.x, e.y, e.z, e.dirX, 0.4, e.dirZ, shell, size);
    shards.burst(CHIPS, e.kind === 'spider' ? 16 : e.climax ? 12 : 6, e.x, e.y, e.z, e.dirX, 0.4, e.dirZ, shell, size);
    sparks.burst(FLINT, e.climax ? 20 : 9, e.x, e.y, e.z, e.dirX, 0.4, e.dirZ, COLORS.soul, size);
    sparks.burst(DUST, e.climax ? 9 : 4, e.x, e.y, e.z, e.dirX, 0.3, e.dirZ, dust, size);
    if (!e.climax) return;
    flare(e, 2 * size);
    const crack = marks.add('crack', clock.now, 2, e.x, e.z, 2.3 * size);
    crack.line = 0.055;
    crack.tint.copy(COLORS.soul);
    crack.power = 1.5;
    crack.cover = 0.85;
    const wave = marks.add('ring', clock.now, 0.5, e.x, e.z, 2.6 * size);
    wave.from = 0.3;
    wave.line = 0.24;
    wave.tint.copy(COLORS.soul);
    wave.power = 0.9;
  };

  /** What was torn or split before does not fall in one piece. */
  const collapse = ({ kind, x, y, z }: Event<'kill'>, depth: number) => {
    if (undoes('pierce', { kind })) {
      shred(kind, 5 + 8 * depth, x, y, z, 0, 0, 4);
      sparks.burst(SMOULDER, 8, x, y, z, 0, 0.5, 0, COLORS.soul);
    } else if (undoes('crush', { kind })) {
      const [shell, dust] = shellOf(kind);
      if (kind === 'spider') shards.burst(CHIPS, 10 + 14 * depth, x, y, z, 0, 0.5, 0, shell);
      else rubble.burst(BLOCKS, 6 + 12 * depth, x, y, z, 0, 0.35, 0, shell, 1.35);
      sparks.burst(DUST, 8, x, y * 0.6, z, 0, 0.25, 0, dust, kind === 'spider' ? 0.7 : 1.2);
      sparks.burst(FLINT, 10, x, y, z, 0, 0.4, 0, COLORS.soul);
    }
  };

  return {
    name: 'vfx.counters',
    onEvent(event, sim) {
      if (event.type === 'counter') {
        if (event.family === 'slash') reap(event);
        else if (event.family === 'pierce') tear(event);
        else split(event);
      } else if (event.type === 'kill') {
        const enemy = sim.enemies.find(({ id }) => id === event.enemyId);
        if (enemy && enemy.wounds > 0) collapse(event, depthOf(enemy));
      }
    },
    update({ foeAlpha, foeDt }, { enemies }) {
      owed += SEEPS * foeDt;
      const count = Math.floor(owed);
      owed -= count;
      if (!count) return;
      for (const enemy of enemies) {
        if (!undoes('slash', enemy) || enemy.wounds === 0 || enemy.hp <= 0) continue;
        sparks.burst(SEEPING, count, lerp(enemy.px, enemy.x, foeAlpha), enemy.y + enemy.height * 0.66, lerp(enemy.pz, enemy.z, foeAlpha), 0, 1, 0, COLORS.soul);
      }
    },
    dispose() {},
  };
}
