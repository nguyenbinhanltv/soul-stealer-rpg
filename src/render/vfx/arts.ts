/** What the warden calls out of each season: blossoms that burst open, cuts as long as the pond, and a crystal of ice. */
import { Color } from 'three';
import { ARENA } from '../../game/config';
import type { BiomeId, GameEvent, SimState, TelegraphState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { groundAt } from './ground';
import { Growths } from './growths';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import { scaledCount, type SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const RISING: SparkRecipe = { kind: 'mote', life: [0.5, 0.95], size: [0.06, 0.12], speed: [0.5, 1.6], spread: 0.5, lift: [2.2, 5], scatter: 2, drag: 0.8, gravity: -1.5, glow: 2.4, cover: 0.55 };
const SPRAY: SparkRecipe = { kind: 'spark', life: [0.16, 0.36], size: [0.05, 0.1], speed: [6, 14], spread: 0.9, lift: [1, 5], scatter: 0.2, drag: 4, gravity: 9, glow: 2.4, cover: 0.5 };
const ALONG: SparkRecipe = { ...SPRAY, speed: [9, 20], spread: 0.12, lift: [0, 1.6], scatter: 0.35 };
const DROPS: SparkRecipe = { kind: 'drop', life: [0.4, 0.8], size: [0.03, 0.07], speed: [1, 3], spread: 0.6, lift: [2.5, 6], scatter: 0.6, drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 };
const POLLEN: SparkRecipe = { kind: 'mote', life: [0.6, 1.3], size: [0.03, 0.06], speed: [0.6, 2], spread: 0.8, lift: [1, 3], scatter: 0.5, drag: 1.6, gravity: -0.3, glow: 1.5, cover: 0.4 };
const FROST: SparkRecipe = { kind: 'puff', life: [0.5, 0.95], size: [0.5, 0.95], speed: [0.8, 2.4], spread: 0.7, lift: [0.4, 1.4], scatter: 0.5, drag: 2.8, gravity: -0.1, glow: 1, cover: 0.42 };
const SPLINTERS: ShardRecipe = { life: [0.45, 0.85], size: [0.03, 0.075], stretch: [1.2, 3], speed: [1.6, 4.5], spread: 0.8, lift: [1.5, 4.5], scatter: 0.3, gravity: 15, tumble: true, glow: 0.35 };

const PETAL = new Color('#f285ab');
const PETAL_PALE = new Color('#ffd3e0');
const ICE = new Color('#7fb4d8');
const ICE_PALE = new Color('#cfe8f8');
const SNOW = new Color('#e4edf5');

/** Where the sword goes in, from the middle of the warden: ahead of him and to his right. */
const PLANTED = { ahead: 1.62, aside: -0.5 };
/** Cuts follow each other this quickly, so that the eye sees a flurry. */
const FLURRY = 0.035;
/** Metres between two rows of ice, and how fast the ice runs outwards. */
const ROW = 1.35;
const ICE_SPEED = 85;

export function createArts(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks, shards, debris } = kit;
  const { env } = ctx;
  const crystals = new Growths(ctx, uniforms, 'crystal', 380);
  const petals = new Growths(ctx, uniforms, 'petal', 180);
  const tint = new Color();

  const ring = (x: number, z: number, radius: number, life: number, power: number) => {
    const mark = marks.add('ring', clock.now, life, x, z, radius);
    mark.from = radius * 0.2;
    mark.line = 0.16;
    mark.tint.copy(COLORS.hostile);
    mark.power = power;
  };

  /** The pond gathers under him while he lifts the sword. */
  const gather = (e: Event<'enemyWindup'>) => {
    sparks.burst(RISING, 70, e.x, 0.2, e.z, 0, 1, 0, COLORS.hostile, 1, 0, e.duration * 0.8);
    const wall = walls.add('pillar', clock.now, e.duration + 0.4, e.x, 0, e.z);
    wall.from = wall.to = 2;
    wall.height = 6;
    wall.tint.copy(COLORS.hostile);
    wall.power = 1.7;
    wall.cover = 0.3;
  };

  const plant = (e: Event<'artDraw'>, sim: Readonly<SimState>) => {
    const facing = sim.enemies.find((enemy) => enemy.id === e.enemyId)?.facing ?? 0;
    const x = e.x + Math.sin(facing) * PLANTED.ahead + Math.cos(facing) * PLANTED.aside;
    const z = e.z + Math.cos(facing) * PLANTED.ahead - Math.sin(facing) * PLANTED.aside;
    ring(x, z, 2.6, 0.6, 0.9);
    sparks.burst(RISING, 12, x, 0.2, z, 0, 1, 0, COLORS.hostile, 0.6);
    env.flash(x, 1, z, COLORS.hostile, 1.2, 0.55, 6);
    if (e.round > 0) return;
    // The first time the sword itself comes down.
    if (groundAt(x, z, e.season) !== 'water') {
      const crack = marks.add('crack', clock.now, 3.2, x, z, 2.4);
      crack.line = 0.055;
      crack.tint.copy(COLORS.hostile);
      crack.power = 1.6;
      crack.cover = 0.85;
    }
    sparks.burst(SPRAY, 18, x, 0.2, z, 0, 0.5, 0, COLORS.hostile);
    sparks.burst(DROPS, 14, x, 0.1, z, 0, 0.6, 0, COLORS.slash);
    debris.burst(12, x, z, 0.8, 5);
  };

  /** A blossom as wide as the warning: five petals fold down over it, five smaller ones stand inside. */
  const bloom = ({ x, z, radius, facing }: TelegraphState) => {
    const { now } = clock;
    for (let i = 0; i < 10; i++) {
      const inner = i >= 5;
      const heading = facing + ((i + (inner ? 0.5 : 0)) / 5) * Math.PI * 2;
      const height = radius * (inner ? 0.62 : 0.98) * rand(0.94, 1.06);
      tint.copy(PETAL).lerp(PETAL_PALE, inner ? rand(0.5, 0.9) : rand(0, 0.35));
      petals.grow(now + (inner ? 0.03 : 0), rand(0.95, 1.15), x + Math.sin(heading) * 0.12, z + Math.cos(heading) * 0.12, heading, inner ? 0.72 : 1.22, height, height * 0.52, tint, 0.22);
    }
    ring(x, z, radius * 1.05, 0.4, 0.65);
    sparks.burst(POLLEN, 7, x, 0.4, z, 0, 0.6, 0, PETAL_PALE);
    sparks.burst(SPRAY, 4, x, 0.2, z, 0, 0.5, 0, COLORS.hostile, 0.8);
    if (groundAt(x, z, 'spring') === 'water') sparks.burst(DROPS, 5, x, 0.1, z, 0, 0.6, 0, COLORS.slash);
    debris.burst(5, x, z, radius * 0.7, 5);
  };

  /** One cut from rim to rim: a line of light at the height of a neck, its scar on the ground, and the leaves it drags up. */
  const slash = ({ x, z, facing, radius: length }: TelegraphState, order: number) => {
    const born = clock.now + order * FLURRY;
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    const slope = rand(-0.5, 0.5);
    const stroke = glints.add('cut', born, 0.34, x, 1.15 - slope, z, 0.24);
    stroke.to.set(x + dx * length, 1.15 + slope, z + dz * length);
    stroke.tint.copy(COLORS.hostile);
    stroke.power = 1.5;
    stroke.cover = 0.6;
    stroke.pull = 0.6;
    const scar = marks.add('wake', born, 0.75, x + (dx * length) / 2, z + (dz * length) / 2, 0.5);
    scar.yaw = facing;
    scar.length = length / 2;
    scar.stroke = 0.12;
    scar.tint.copy(COLORS.hostile);
    scar.power = 1.1;
    scar.cover = 0.5;
    const delay = order * FLURRY;
    for (let at = 1; at < length; at += 2.2) {
      debris.burst(2, x + dx * at, z + dz * at, 0.7, 4.6, delay);
      sparks.burst(ALONG, 2, x + dx * at, 0.7, z + dz * at, dx, 0.05, dz, COLORS.hostile, 0.9, delay);
    }
  };

  /** One arm of the crystal: rows of ice, higher and wider the further out they stand. */
  const freeze = ({ x, z, facing, radius, halfAngle }: TelegraphState) => {
    const { now } = clock;
    for (let away = 1.9; away < radius; away += ROW) {
      const spread = away * Math.sin(halfAngle) * 0.86;
      const count = Math.max(1, scaledCount((spread * 2) / 1.05, 0.5 + 0.5 * ctx.quality.particles));
      const delay = away / ICE_SPEED;
      for (let i = 0; i < count; i++) {
        const side = count === 1 ? rand(-0.4, 0.4) : ((i + rand(0.2, 0.8)) / count) * 2 - 1;
        const out = away + rand(-0.4, 0.4);
        const px = x + Math.sin(facing) * out + Math.cos(facing) * side * spread;
        const pz = z + Math.cos(facing) * out - Math.sin(facing) * side * spread;
        if (px * px + pz * pz > (ARENA.radius + 0.6) ** 2) continue;
        // Tall down the middle of the arm, low towards its edges, so the outline stays readable.
        const height = (0.75 + 0.065 * away) * (1.25 - 0.7 * side * side) * rand(0.7, 1.25);
        const life = rand(0.62, 0.85);
        tint.copy(ICE).lerp(ICE_PALE, rand(0, 0.8));
        crystals.grow(now + delay, life, px, pz, facing + side * 0.9 + rand(-0.3, 0.3), rand(0.1, 0.42), height, height * rand(0.15, 0.22), tint, 0.3);
        if (i % 3 === 0) shards.burst(SPLINTERS, 1, px, height * 0.5, pz, 0, 0.4, 0, ICE_PALE, 1, delay + life * 0.72);
      }
      if (away < 9) sparks.burst(FROST, 1, x + Math.sin(facing) * away, 0.3, z + Math.cos(facing) * away, 0, 0.5, 0, SNOW, 0.8 + away * 0.05, delay);
    }
    sparks.burst(ALONG, 5, x + Math.sin(facing) * 2, 0.5, z + Math.cos(facing) * 2, Math.sin(facing), 0.1, Math.cos(facing), COLORS.hostile);
  };

  const STRIKES: Record<BiomeId, (figure: TelegraphState, order: number) => void> = { spring: bloom, autumn: slash, winter: freeze };

  const strike = ({ season, x, z, figures }: Event<'artStrike'>, sim: Readonly<SimState>) => {
    figures.forEach(STRIKES[season]);
    const { player } = sim;
    // One light where he is, one where it comes from.
    env.flash(player.x, 1.4, player.z, COLORS.hostile, 1.3, 0.4, 7);
    env.flash(x, 2, z, COLORS.hostile, 1.1, 0.4, 8);
  };

  return {
    name: 'vfx.arts',
    onEvent(event, sim) {
      if (event.type === 'enemyWindup' && event.attack === 'art') gather(event);
      else if (event.type === 'artDraw') plant(event, sim);
      else if (event.type === 'artStrike') strike(event, sim);
    },
    update() {
      crystals.flush(clock.now);
      petals.flush(clock.now);
    },
    dispose() {
      crystals.dispose();
      petals.dispose();
    },
  };
}
