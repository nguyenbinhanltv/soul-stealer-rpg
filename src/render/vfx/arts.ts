/** What the warden calls out of each season: blossoms that burst open, rows of bamboo, cuts as long as the pond, and a crystal of ice. */
import { Color, MathUtils, type BufferGeometry } from 'three';
import { ARENA } from '../../game/config';
import { flags } from '../../flags';
import type { BiomeId, GameEvent, SimState, TelegraphState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { longCut } from './cuts';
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
const YOUNG = new Color('#ffffff');
const OLD = new Color('#8fb07a');

/**
 * Bamboo as it is painted: leaves of wet black ink, stalks of thin grey ink. Green it is the only thing on the pond that is, and where many
 * rows stand nobody sees the two who fight.
 */
const WET = new Color('#07080c');
const THIN = new Color('#59616b');

/** The colours of the model by how light they are: what is dark in it is ink, and what is pale is paper that shines through. */
function inkedOver(shape: BufferGeometry): BufferGeometry {
  const { color } = shape.attributes;
  const light: number[] = [];
  for (let i = 0; i < color.count; i++) light.push(0.3 * color.getX(i) + 0.6 * color.getY(i) + 0.1 * color.getZ(i));
  const order = [...light].sort((a, b) => a - b), at = (share: number) => order[Math.floor(share * (order.length - 1))];
  const [low, high] = [at(0.55), at(0.95)];
  const ink = new Color();
  for (let i = 0; i < color.count; i++) {
    ink.copy(WET).lerp(THIN, MathUtils.smoothstep(light[i], low, high));
    color.setXYZ(i, ink.r, ink.g, ink.b);
  }
  return shape;
}

/** Where the sword goes in, from the middle of the warden: ahead of him and to his right. */
const PLANTED = { ahead: 1.62, aside: -0.5 };
/** Cuts follow each other this quickly, so that the eye sees a flurry. */
const FLURRY = 0.035;
/** Metres between two stalks of a row, and how fast a row runs out from where he stands. */
const STALK = 0.56;
const STALK_SPEED = 95;
/** Metres between two rows of ice, and how fast the ice runs outwards. */
const ROW = 1.35;
const ICE_SPEED = 85;

export function createArts(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, sparks, shards, debris } = kit;
  const { env } = ctx;
  const crystals = new Growths(ctx, uniforms, 'crystal', 380);
  const petals = new Growths(ctx, uniforms, 'petal', 180);
  const stalk = ctx.assets.parts('trees', 'bamboo')[0].geometry.clone();
  const bamboo = new Growths(ctx, uniforms, 'stalk', 330, flags.savage ? inkedOver(stalk) : stalk);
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

  /** One row of the weave: stalks that shoot up side by side, first where he stands. */
  const sprout = ({ x, z, facing, radius: length, width }: TelegraphState, _: number, sim: Readonly<SimState>) => {
    const { now } = clock;
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    const { player } = sim;
    const his = (player.x - x) * dx + (player.z - z) * dz;
    const count = Math.max(2, scaledCount(length / STALK, 0.45 + 0.55 * ctx.quality.particles));
    const gap = length / count;
    for (let i = 0; i < count; i++) {
      const along = (i + rand(0.2, 0.8)) * gap;
      // They take turns to either side, so the row is as wide as its warning.
      const aside = (i % 2 ? 1 : -1) * rand(0.1, 0.4) * width;
      const px = x + dx * along + dz * aside;
      const pz = z + dz * along - dx * aside;
      // Gone again in time for the next warning to be read.
      const delay = Math.abs(along - his) / STALK_SPEED;
      const height = rand(1.5, 2.8);
      if (flags.savage) tint.setScalar(rand(0.7, 1.15));
      else tint.copy(YOUNG).lerp(OLD, rand(0, 0.75));
      bamboo.grow(now + delay, rand(0.52, 0.72), px, pz, rand(0, Math.PI * 2), rand(0.02, 0.16), height, height * rand(1.05, 1.35), tint, flags.savage ? 0.02 : 0.12);
      if (i % 3 === 0) sparks.burst(DROPS, 2, px, 0.1, pz, 0, 0.6, 0, COLORS.slash, 1, delay);
      if (i % 5 === 0) debris.burst(1, px, pz, 0.4, 4.5, delay);
    }
    sparks.burst(ALONG, 4, x + dx * his, 0.4, z + dz * his, dx, 0.1, dz, COLORS.hostile);
    sparks.burst(ALONG, 4, x + dx * his, 0.4, z + dz * his, -dx, 0.1, -dz, COLORS.hostile);
  };

  /** One cut from rim to rim. */
  const slash = ({ x, z, facing, radius: length }: TelegraphState, order: number) => longCut(kit, { x, z, facing, length, delay: order * FLURRY, weight: 1 });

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

  const STRIKES: Record<BiomeId, (figure: TelegraphState, order: number, sim: Readonly<SimState>) => void> = { spring: bloom, summer: sprout, autumn: slash, winter: freeze };

  const strike = ({ season, x, z, figures }: Event<'artStrike'>, sim: Readonly<SimState>) => {
    figures.forEach((figure, order) => STRIKES[season](figure, order, sim));
    const { player } = sim;
    // One light where he is, one where it comes from.
    env.flash(player.x, 1.4, player.z, COLORS.hostile, 1.3, 0.4, 7);
    env.flash(x, 2, z, COLORS.hostile, 1.1, 0.4, 8);
  };

  return {
    name: 'vfx.arts',
    onEvent(event, sim) {
      if (event.type === 'enemyWindup' && event.attack === 'art' && !sim.dragon && !sim.giant && !sim.fox) gather(event);
      else if (event.type === 'artDraw') plant(event, sim);
      else if (event.type === 'artStrike') strike(event, sim);
    },
    update() {
      crystals.flush(clock.now);
      petals.flush(clock.now);
      bamboo.flush(clock.now);
    },
    dispose() {
      crystals.dispose();
      petals.dispose();
      bamboo.dispose();
    },
  };
}
