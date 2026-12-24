/** Quỷ Môn: the cold wind out of its doors, the souls it takes back, and how it comes down. */
import { Color } from 'three';
import { ENEMIES, GATE } from '../../game/config';
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { COLORS, INK } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** Drawn back between the doors before they open, and driven out along the strip when they do. */
const DRAWN: SparkRecipe = { kind: 'mote', life: [0.3, 0.55], size: [0.03, 0.065], speed: [2.5, 5], spread: 0.35, lift: [0, 0.8], scatter: 0.7, drag: 0.6, gravity: -0.4, glow: 2.2, cover: 0.45 };
const GUST: SparkRecipe = { kind: 'spark', life: [0.3, 0.6], size: [0.05, 0.1], speed: [11, 21], spread: 0.16, lift: [0, 1.6], scatter: 0.6, drag: 2.4, gravity: 1, glow: 2.2, cover: 0.5 };
const COLD: SparkRecipe = { kind: 'puff', life: [0.6, 1.2], size: [0.6, 1.3], speed: [4, 10], spread: 0.25, lift: [0, 0.8], scatter: 0.6, drag: 2.6, gravity: -0.15, glow: 1, cover: 0.4 };
const SOOT: SparkRecipe = { kind: 'blot', life: [0.35, 0.8], size: [0.04, 0.1], speed: [5, 14], spread: 0.3, lift: [0.4, 2.4], scatter: 0.5, drag: 1.4, gravity: 9, glow: 1, cover: 0.9 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.03, 0.065], speed: [2, 5], spread: 0.6, lift: [1.4, 3.8], scatter: 0.6, drag: 0.6, gravity: 12, glow: 0.85, cover: 0.4 };
/** Seeps out for as long as it stands open. */
const SEEPING: SparkRecipe = { kind: 'mote', life: [0.7, 1.5], size: [0.03, 0.06], speed: [0.6, 2], spread: 0.6, lift: [0.2, 1.4], scatter: 0.6, drag: 1.2, gravity: -0.5, glow: 2, cover: 0.4 };
/** A soul on its way back; its speed and life are those of the way. */
const CLAIMED: SparkRecipe = { kind: 'mote', life: [0.5, 0.62], size: [0.05, 0.11], speed: [1, 1], spread: 0.025, lift: [0, 0], scatter: 0.16, drag: 0, gravity: 0, glow: 2.6, cover: 0.5 };
const TIMBER: SparkRecipe = { kind: 'puff', life: [0.8, 1.7], size: [0.7, 1.5], speed: [1.2, 4], spread: 1, lift: [0.4, 1.8], scatter: 1.1, drag: 2.2, gravity: -0.15, glow: 1, cover: 0.5 };
const FREED: SparkRecipe = { kind: 'wisp', life: [0.7, 1.5], size: [0.26, 0.55], speed: [1.5, 5], spread: 0.8, lift: [2, 5], scatter: 0.9, drag: 1.6, gravity: -0.8, glow: 1.4, cover: 0.35 };
/** Splinters of its beams and tiles off its roof. */
const BEAMS: ShardRecipe = { life: [1.1, 2], size: [0.07, 0.17], stretch: [1, 2.4], speed: [2, 6.5], spread: 0.9, lift: [2.2, 5.5], scatter: 1, gravity: 16, tumble: true, glow: 0 };

const FROST = new Color('#8fa0a8');
const DUST = new Color('#8b8478');
const WOOD = new Color('#4a2b2b');
/** How high the souls are drawn: to the moon on its ridge. */
const RIDGE = 4.6;
/** Where the lowest edge of the falling roof meets the water, as a share of its death. */
const FALLS_AT = 0.36;
const SEEPS = 16;

export function createGateEffects(kit: Kit): SceneSystem {
  const { ctx, clock, walls, marks, glints, sparks, rubble, debris } = kit;
  const { env } = ctx;
  let owed = 0;
  let down = 0;

  const gateOf = (sim: Readonly<SimState>, id: number) => sim.enemies.find((enemy) => enemy.id === id);

  const crown = (x: number, z: number, radius: number, height: number, life: number, tint: Color, power: number, delay = 0) => {
    const wall = walls.add('crown', clock.now, life, x, 0, z);
    wall.born += delay;
    wall.from = radius * 0.4;
    wall.to = radius;
    wall.height = height;
    wall.lean = 0.5;
    wall.tint.copy(tint);
    wall.power = power;
    wall.cover = 0.45;
  };

  const ring = (x: number, z: number, radius: number, life: number, tint: Color, power: number, delay = 0) => {
    const mark = marks.add('ring', clock.now, life, x, z, radius);
    mark.born += delay;
    mark.from = 0.5;
    mark.line = 0.18;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = 0.2;
  };

  /** Everything loose is drawn towards the doors. */
  const inhale = ({ x, z, facing }: EnemyState, duration: number) => {
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    for (let i = 0; i < 6; i++) {
      const at = 1.6 + i * 0.8;
      sparks.burst(DRAWN, 5, x + dx * at + dz * rand(-1, 1), 0.7, z + dz * at - dx * rand(-1, 1), -dx, 0.1, -dz, COLORS.hostile, 1, 0, duration * 0.75);
    }
    const star = glints.add('star', clock.now, 0.34, x + dx * 0.7, 1.4, z + dz * 0.7, 2.1);
    star.born += duration * 0.72;
    star.turn = rand(-0.2, 0.2);
    star.tint.copy(COLORS.hostile);
    star.power = 1.5;
    star.heat = 0.8;
    star.cover = 0.45;
    star.pull = 0.9;
  };

  const exhale = ({ x, z, facing }: EnemyState) => {
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    const { length, width } = GATE.wind;
    const wake = marks.add('wake', clock.now, 0.75, x + dx * (0.7 + length / 2), z + dz * (0.7 + length / 2), width / 2);
    wake.yaw = facing;
    wake.length = length / 2;
    wake.stroke = 0.14;
    wake.tint.copy(COLORS.hostile);
    wake.power = 0.85;
    wake.cover = 0.35;
    sparks.burst(GUST, 34, x + dx * 0.9, 1.1, z + dz * 0.9, dx, 0, dz, COLORS.hostile);
    sparks.burst(COLD, 12, x + dx * 0.9, 0.8, z + dz * 0.9, dx, 0, dz, FROST);
    sparks.burst(SOOT, 16, x + dx * 0.9, 1, z + dz * 0.9, dx, 0.1, dz, INK);
    // The water parts before it, further and further out.
    for (let i = 0; i < 4; i++) {
      const at = 1.6 + (i * (length - 1.4)) / 3;
      crown(x + dx * at, z + dz * at, width * 0.55, 1.1 - 0.12 * i, 0.5, COLORS.slash, 0.75, 0.035 * i);
      sparks.burst(SPRAY, 7, x + dx * at, 0.05, z + dz * at, dx * 0.5, 0.6, dz * 0.5, COLORS.slash, 1, 0.035 * i, 0.03);
    }
    debris.burst(16, x + dx * 2.5, z + dz * 2.5, 1.6, 6);
    env.flash(x + dx * 1.6, 1.5, z + dz * 1.6, COLORS.hostile, 2.2, 0.5, 9);
  };

  const claim = (event: Event<'claim'>, gate: EnemyState) => {
    const dx = gate.x - event.x;
    const dy = RIDGE - event.y;
    const dz = gate.z - event.z;
    const way = Math.hypot(dx, dy, dz) || 1;
    // The recipe is this one soul's own: as fast as it takes to be there when it is over.
    const speed = way / 0.56;
    sparks.burst({ ...CLAIMED, speed: [speed * 0.96, speed * 1.04] }, 9, event.x, event.y, event.z, dx / way, dy / way, dz / way, COLORS.soul, 1, 0, 0.12);
    const flare = glints.add('ring', clock.now, 0.3, gate.x, RIDGE, gate.z, 0.8);
    flare.born += 0.55;
    flare.start = 0.2;
    flare.line = 0.12;
    flare.tint.copy(COLORS.soul);
    flare.power = 1.2;
  };

  /** It gives way: light out of every joint first, then timber and tiles, and the souls it held. */
  const fall = ({ x, z }: Event<'kill'>) => {
    const pillar = walls.add('pillar', clock.now, 1.6, x, 0, z);
    pillar.from = pillar.to = 1.5;
    pillar.height = 9;
    pillar.tint.copy(COLORS.soul);
    pillar.power = 0.95;
    sparks.burst(FREED, 26, x, 1.6, z, 0, 0.8, 0, COLORS.soul, 1.2, 0, 0.7);
    ring(x, z, 6.5, 0.8, COLORS.soul, 0.95);
    ring(x, z, 4, 0.7, COLORS.slash, 0.4, 0.1);
    env.flash(x, 2.2, z, COLORS.soul, 2.6, 0.9, 11);
    down = ENEMIES.gate.radius;
  };

  /** Its roof meets the water. */
  const crash = ({ x, z }: EnemyState) => {
    crown(x, z, 3.2, 2.4, 0.9, COLORS.slash, 0.95);
    crown(x, z, 2.1, 1.5, 0.75, COLORS.slash, 0.8, 0.08);
    ring(x, z, 5.5, 0.9, COLORS.slash, 0.5);
    sparks.burst(TIMBER, 18, x, 0.9, z, 0, 0.3, 0, DUST, 1.2);
    sparks.burst(SPRAY, 40, x, 0.2, z, 0, 0.8, 0, COLORS.slash, 1.5);
    rubble.burst(BEAMS, 18, x, 1.4, z, 0, 0.5, 0, WOOD);
    debris.burst(22, x, z, 2.2, 6);
  };

  return {
    name: 'vfx.gate',
    onEvent(event, sim) {
      if (event.type === 'enemyWindup' && event.attack === 'exhale') {
        const gate = gateOf(sim, event.enemyId);
        if (gate) inhale(gate, event.duration);
      } else if (event.type === 'enemyAttack' && event.attack === 'exhale') {
        const gate = gateOf(sim, event.enemyId);
        if (gate) exhale(gate);
      } else if (event.type === 'claim') {
        const gate = gateOf(sim, event.enemyId);
        if (gate) claim(event, gate);
      } else if (event.type === 'kill' && event.kind === 'gate') fall(event);
      else if (event.type === 'runStart') owed = down = 0;
    },
    update({ foeDt }, { enemies }) {
      const gate = enemies.find(({ kind }) => kind === 'gate');
      if (!gate) return;
      const { anim, animTime, animDuration, facing, x, z } = gate;
      if (anim === 'death') {
        if (down > 0 && animTime / animDuration >= FALLS_AT) {
          down = 0;
          crash(gate);
        }
        return;
      }
      if (anim !== 'attack' && anim !== 'stagger') return;
      // Its light lies on the water in front of it.
      const dx = Math.sin(facing);
      const dz = Math.cos(facing);
      const fading = anim === 'attack' ? 1 - 0.5 * (animTime / animDuration) : 0.6;
      marks.glow(x + dx * 1.9, z + dz * 1.9, 2.3, COLORS.hostile, 0.42 * fading, 0.1);
      owed += SEEPS * foeDt;
      const count = Math.floor(owed);
      owed -= count;
      if (count > 0) sparks.burst(SEEPING, count, x + dx * 0.5, lerp(0.6, 1.8, Math.random()), z + dz * 0.5, dx, 0.2, dz, COLORS.hostile);
    },
    dispose() {},
  };
}
