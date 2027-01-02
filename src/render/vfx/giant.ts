/** What Vạn Cốt does to the pond and the stone: the pits his claws come out of, the dust his arm drives before it, the ground that gives way to ribs. */
import { Color, Vector3 } from 'three';
import { flags } from '../../flags';
import { GIANT } from '../../game/config';
import type { EnemyState, GameEvent, GiantState, SimState } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { clamp01, lerp, rand, smooth } from './math';
import { COLORS, INK } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const { home: HOME, sweep: SWEEP, cage: CAGE, clap: CLAP } = GIANT;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.45, 0.95], size: [0.035, 0.085], speed: [1.2, 4], spread: 0.7, lift: [3, 7], scatter: 0.5, drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 };
const SPURT: SparkRecipe = { kind: 'drop', life: [0.3, 0.65], size: [0.03, 0.075], speed: [5, 12], spread: 0.3, lift: [0.8, 4], scatter: 0.3, drag: 1, gravity: 12, glow: 0.9, cover: 0.45 };
const MIST: SparkRecipe = { kind: 'puff', life: [0.8, 1.7], size: [0.7, 1.5], speed: [0.2, 1.1], spread: 0.9, lift: [0.2, 0.9], scatter: 0.9, drag: 1.8, gravity: -0.06, glow: 1, cover: 0.2 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.4, 0.85], size: [0.35, 0.75], speed: [1, 3.4], spread: 0.6, lift: [0.3, 1.5], scatter: 0.3, drag: 3, gravity: -0.15, glow: 1, cover: 0.55 };
const GUST: SparkRecipe = { ...DUST, life: [0.35, 0.7], speed: [4, 9], spread: 0.25, lift: [0.2, 1.4], drag: 3.6 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.35, 0.8], size: [0.03, 0.075], speed: [0.2, 1.1], spread: 0.9, lift: [0.6, 2], scatter: 0.5, drag: 1.2, gravity: -0.8, glow: 2.3, cover: 0.45 };
const EYES: SparkRecipe = { kind: 'mote', life: [0.3, 0.75], size: [0.035, 0.085], speed: [0.1, 0.4], spread: 0.6, lift: [0.7, 1.8], scatter: 0.1, drag: 0.8, gravity: -1.4, glow: 2.6, cover: 0.5 };
const SOULS: SparkRecipe = { ...MOTES, life: [0.8, 1.8], size: [0.04, 0.1], lift: [0.8, 3], scatter: 0.4, gravity: -0.6 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.3, 0.6], size: [0.04, 0.1], speed: [2, 7], spread: 0.6, lift: [1.5, 5], scatter: 0.4, drag: 1, gravity: 13, glow: 1, cover: 0.9 };
const CHIPS: ShardRecipe = { life: [0.6, 1.2], size: [0.035, 0.11], stretch: [0.8, 1.6], speed: [1.4, 5], spread: 0.8, lift: [2.4, 6.4], scatter: 0.4, gravity: 16, tumble: true, glow: 0 };

const MIST_COLOR = new Color('#9fc0c8');
const DUST_COLOR = new Color('#c9c3b8');
const STONE = new Color('#6b7076');
const BONE = new Color('#cfc4a4');
/** The hole his claws come out of. */
const PIT = { radius: 1.75, dark: 0.92, motes: 34, grit: 16 };
/** Along the arm that sweeps: metres from where it turns, and how many clouds a second it drives before it. */
const WAKE = { from: 2.6, clouds: 95, drops: 120 };
/** The way out of a cage: how many lights a second run through the gap, and how far. */
const WAY = { beats: 1.7, lights: 4, from: 0.18, to: 1.35, size: 0.85 };
/** Splashes of falling bones that are drawn in one frame. */
const SPLASHES = 5;
/** Motes a second that rise from his eyes and his heart once he rages, and clouds a second round his waist. */
const RAGE = 26;
const HAZE = 5;

export function createGiantEffects(kit: Kit): SceneSystem {
  const { arcs, clock, ctx, debris, glints, marks, shards, sparks, walls } = kit;
  const { env, giant: body } = ctx;
  const spot = new Vector3();
  /** The place where a hand is about to come up has been settled, and the ground there is broken. */
  let broken = false;
  let motes = 0;
  let grit = 0;
  let clouds = 0;
  let drops = 0;
  let haze = 0;
  let rage = 0;

  const crown = (x: number, z: number, from: number, to: number, height: number, life: number, power: number, delay = 0) => {
    const wall = walls.add('crown', clock.now + delay, life, x, 0, z);
    wall.from = from;
    wall.to = to;
    wall.height = height;
    wall.lean = 0.45;
    wall.tint.copy(COLORS.slash);
    wall.power = power;
    wall.cover = 0.45;
  };
  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, hostile = false, delay = 0) => {
    const mark = marks.add('ring', clock.now + delay, life, x, z, to);
    mark.from = from;
    mark.line = 0.16;
    mark.tint.copy(hostile ? COLORS.hostile : COLORS.slash);
    mark.power = power;
    mark.cover = 0.22;
  };
  const star = (at: Vector3, size: number, life: number, delay = 0) => {
    const glint = glints.add('star', clock.now + delay, life, 0, 0, 0, size);
    glint.follow = at;
    glint.turn = rand(-0.25, 0.25);
    glint.tint.copy(COLORS.hostile);
    glint.power = 1.5;
    glint.heat = 0.8;
    glint.cover = 0.45;
    glint.pull = 0.9;
  };
  /** The water opens for something of this size. */
  const splash = (x: number, z: number, size: number) => {
    crown(x, z, 0.4 * size, 1.3 * size, 1.8 * size, 0.7, 0.9);
    sparks.burst(SPRAY, 11 * size, x, 0.1, z, 0, 0.6, 0, COLORS.slash, size);
    ring(x, z, 0.3, 2.6 * size, 0.7, 0.3);
  };
  const isWet = (x: number, z: number) => groundAt(x, z, env.biome) !== 'stone';

  /** Something breaks through the ground: stone chips and dust, or water. */
  const burst = (x: number, z: number, size: number, delay = 0) => {
    if (isWet(x, z)) {
      crown(x, z, 0.3 * size, 1.1 * size, 1.5 * size, 0.6, 0.85, delay);
      sparks.burst(SPRAY, 7 * size, x, 0.1, z, 0, 0.6, 0, COLORS.slash, size, delay);
      return;
    }
    sparks.burst(DUST, 4 * size, x, 0.2, z, 0, 0.4, 0, DUST_COLOR, size, delay);
    shards.burst(CHIPS, 5 * size, x, 0.1, z, 0, 0.6, 0, STONE, 1, delay);
  };

  const windUp = ({ attack, duration }: Event<'enemyWindup'>) => {
    broken = false;
    if (attack === 'palm' || attack === 'clap') star(body.brow, 1.2, 0.3, duration * 0.42);
    else if (attack === 'gnaw') star(body.mouth, 1.6, 0.3, duration * 0.45);
    else if (attack === 'art') {
      for (const palm of body.palms) star(palm, 1.7, 0.36, duration * 0.4);
      const pillar = walls.add('pillar', clock.now, duration + 0.5, HOME.x, 0, HOME.z + 1);
      pillar.from = pillar.to = 3.4;
      pillar.height = 9;
      pillar.tint.copy(COLORS.hostile);
      pillar.power = 1.1;
      pillar.cover = 0.25;
    }
  };

  /** The claws are out. */
  const comeUp = ({ x, z }: Readonly<GiantState>) => {
    burst(x, z, 2);
    shards.burst(CHIPS, 14, x, 0.2, z, 0, 0.8, 0, isWet(x, z) ? BONE : STONE, 1.2);
    sparks.burst(BLOTS, 16, x, 0.3, z, 0, 0.8, 0, INK, 1.2);
    ring(x, z, 0.5, 3.4, 0.5, 0.9, true);
    debris.burst(12, x, z, 1.2, 5.5);
    env.flash(x, 0.9, z, COLORS.hostile, 1.7, 0.35, 6);
  };

  /** What was between his palms goes out at both ends. */
  const meet = ({ x, z, along }: Readonly<GiantState>) => {
    const dx = Math.sin(along + Math.PI / 2);
    const dz = Math.cos(along + Math.PI / 2);
    spot.set(x, 1.5, z);
    const flash = glints.add('ring', clock.now, 0.32, x, 1.5, z, 3.4);
    flash.start = 0.5;
    flash.line = 0.16;
    flash.tint.copy(COLORS.hostile);
    flash.power = 1;
    flash.pull = 1.2;
    const heart = glints.add('star', clock.now, 0.24, x, 1.6, z, 2.5);
    heart.tint.copy(COLORS.hostile);
    heart.power = 1.5;
    heart.heat = 0.9;
    heart.cover = 0.4;
    heart.pull = 1.4;
    for (const way of [1, -1]) {
      for (const height of [0.4, 1.4, 2.3]) sparks.burst(GUST, 5, x + dx * way * 0.5, height, z + dz * way * 0.5, dx * way, 0.08, dz * way, DUST_COLOR, 1.2);
      sparks.burst(SPURT, 14, x, 0.2, z, dx * way, 0.3, dz * way, COLORS.slash);
      const wake = marks.add('wake', clock.now, 0.6, x + dx * way * 2.5, z + dz * way * 2.5, CLAP.width * 0.4);
      wake.yaw = Math.atan2(dx * way, dz * way);
      wake.length = 2.6;
      wake.stroke = 0.14;
      wake.tint.copy(COLORS.hostile);
      wake.power = 0.8;
      wake.cover = 0.35;
    }
    shards.burst(CHIPS, 12, x, 1.4, z, 0, 0.6, 0, BONE);
  };

  /** Two strokes that follow his arm round, one at the height of the hand and one over the ground. */
  const swing = ({ bearing }: Readonly<GiantState>, takes: number) => {
    for (const [height, reach, width, power, late] of [[0.95, SWEEP.reach, 3.4, 1, 0], [0.4, SWEEP.reach - 2.6, 5.4, 0.55, 0.04]] as const) {
      const arc = arcs.add(clock.now + late, takes, 0.34);
      arc.at.set(HOME.x, height, SWEEP.z);
      arc.facing = 0;
      arc.from = bearing;
      arc.to = -bearing;
      arc.reach = reach;
      arc.width = width;
      arc.thick = 0.18;
      arc.power = power;
      arc.tint.copy(COLORS.hostile);
    }
  };

  const strike = ({ attack }: Event<'enemyAttack'>, { enemies, giant }: Readonly<SimState>) => {
    if (!giant) return;
    if (attack === 'dig') comeUp(giant);
    else if (attack === 'clap') meet(giant);
    // With `savage` his arm writes one stroke of ink instead, see rakes.ts.
    else if (attack === 'sweep') {
      if (!flags.savage) swing(giant, SWEEP.time);
    }
    else if (attack === 'gnaw') shards.burst(CHIPS, 10, giant.x, 0.4, giant.z, 0, 0.7, 0, BONE);
    else if (attack === 'palm') {
      sparks.burst(GUST, 16, giant.x, 0.25, giant.z, 0, 0.1, 0, DUST_COLOR, 1.3);
      if (isWet(giant.x, giant.z)) crown(giant.x, giant.z, 1.2, 3.4, 2.4, 0.75, 0.95);
    } else if (attack === 'art') {
      for (const side of [1, -1]) splash(HOME.x + side * 3.4, HOME.z + 4.4, 1.7);
      ring(HOME.x, HOME.z + 4, 1, 15, 0.9, 0.7, true);
      env.flash(HOME.x, 2, HOME.z + 4, COLORS.hostile, 2.2, 0.5, 12);
    } else if (attack === 'roar') {
      const lord = enemies.find(({ kind }) => kind === 'giant');
      ring(HOME.x, HOME.z, 2, 13, 1, 0.75, true, 0.3);
      for (let i = 0; i < 12; i++) burst(HOME.x + rand(-6, 6), HOME.z + rand(1.5, 5), rand(0.5, 1.1), rand(0.2, 1.1));
      if (lord) env.flash(HOME.x, 4, HOME.z + 2, COLORS.hostile, 2.4, 1, 14);
    }
  };

  /** The ground gives way in a circle, but for the gap. */
  const cage = ({ x, z, radius, gap }: Event<'cageRise'>) => {
    for (let i = 0; i < 18; i++) {
      const share = i / 17;
      const heading = gap + lerp(CAGE.gap + 0.1, Math.PI * 2 - CAGE.gap - 0.1, share);
      burst(x + Math.sin(heading) * radius, z + Math.cos(heading) * radius, 0.75, 0.05 + 0.16 * Math.abs(share * 2 - 1));
    }
    ring(x, z, radius - 0.4, radius + 0.9, 0.5, 0.8, true);
    env.flash(x, 0.8, z, COLORS.hostile, 1.1, 0.4, 7);
  };
  const shut = ({ x, z, caught }: Event<'cageShut'>) => {
    shards.burst(CHIPS, 16, x, 2.2, z, 0, 0.2, 0, BONE);
    sparks.burst(DUST, 10, x, 1.8, z, 0, 0.1, 0, DUST_COLOR, 1.3);
    ring(x, z, 0.6, CAGE.radius * 0.9, 0.4, 0.9, true);
    env.flash(x, 1.6, z, COLORS.hostile, caught ? 2.2 : 1.4, 0.35, 7);
    debris.burst(10, x, z, 1.6, 5);
  };
  const fall = ({ x, z, radius }: Event<'cageFall'>) => {
    for (let i = 0; i < 12; i++) {
      const heading = (i / 12) * Math.PI * 2;
      burst(x + Math.sin(heading) * (radius + 1), z + Math.cos(heading) * (radius + 1), 0.6, 0.2 + rand(0, 0.15));
    }
  };

  /** A hole opens under the feet of whoever he is after, and the stone begins to jump. */
  const open = ({ x, z }: Readonly<GiantState>, { animDuration, animTime }: Readonly<EnemyState>, dt: number) => {
    const t = clamp01(animTime / animDuration);
    const wide = PIT.radius * (0.25 + 0.75 * smooth(0.1, 0.9, t));
    marks.glow(x, z, wide * 1.7, INK, 1, PIT.dark * smooth(0.02, 0.3, t));
    marks.glow(x, z, wide * 1.15, COLORS.hostile, 0.5 * smooth(0.55, 1, t), 0);
    motes += PIT.motes * dt * (0.4 + t);
    for (; motes >= 1; motes--) {
      const angle = rand(0, Math.PI * 2);
      sparks.burst(MOTES, 1, x + Math.sin(angle) * wide * rand(0.2, 0.8), 0.1, z + Math.cos(angle) * wide * rand(0.2, 0.8), 0, 1, 0, COLORS.hostile);
    }
    grit += PIT.grit * dt * t * 2;
    for (; grit >= 1; grit--) {
      const angle = rand(0, Math.PI * 2);
      const [px, pz] = [x + Math.sin(angle) * wide, z + Math.cos(angle) * wide];
      if (isWet(px, pz)) sparks.burst(SPRAY, 1, px, 0.1, pz, 0, 1, 0, COLORS.slash, 0.6);
      else shards.burst(CHIPS, 1, px, 0.1, pz, 0, 1, 0, STONE, 0.6);
    }
    if (broken || t < 0.6 || isWet(x, z)) return;
    broken = true;
    const crack = marks.add('crack', clock.now, 1.9, x, z, 2.5);
    crack.line = 0.05;
    crack.tint.copy(COLORS.hostile);
    crack.power = 1.3;
    crack.cover = 0.9;
  };

  /** Dust and water fly before the arm as it comes round. */
  const drive = ({ bearing, pbearing }: Readonly<GiantState>, alpha: number, dt: number) => {
    const heading = lerp(pbearing, bearing, alpha);
    const way = Math.sign(bearing - pbearing) || 1;
    const along = [Math.sin(heading), Math.cos(heading)] as const;
    const across = [Math.cos(heading) * way, -Math.sin(heading) * way] as const;
    const blow = (recipe: SparkRecipe, color: Color, wet: boolean) => {
      const away = lerp(WAKE.from, SWEEP.reach, Math.sqrt(rand()));
      const [x, z] = [HOME.x + along[0] * away, SWEEP.z + along[1] * away];
      if (isWet(x, z) === wet) sparks.burst(recipe, 1, x, rand(0.1, 0.9), z, across[0], 0.15, across[1], color, 0.6 + away * 0.06);
    };
    clouds += (flags.savage ? WAKE.clouds / 6 : WAKE.clouds) * dt;
    for (; clouds >= 1; clouds--) blow(GUST, DUST_COLOR, false);
    drops += WAKE.drops * dt;
    for (; drops >= 1; drops--) blow(SPURT, COLORS.slash, true);
  };

  /** The way out: lights that run from him to the gap and on. */
  const lead = ({ x, z, gap, radius, time, closes }: NonNullable<GiantState['cage']>) => {
    const haste = 0.65 + 0.35 * smooth(closes * 0.4, closes, time);
    for (let i = 0; i < WAY.lights; i++) {
      const run = (time * WAY.beats + i / WAY.lights) % 1;
      const away = lerp(WAY.from, WAY.to, run) * radius;
      const seen = smooth(0, 0.2, run) * (1 - smooth(0.75, 1, run)) * smooth(0.05, 0.25, time);
      marks.glow(x + Math.sin(gap) * away, z + Math.cos(gap) * away, WAY.size * (0.8 + 0.5 * run), COLORS.soul, 0.95 * seen * haste, 0.12 * seen);
    }
    // Where he has to get to stays lit all the time.
    marks.glow(x + Math.sin(gap) * (radius + 0.5), z + Math.cos(gap) * (radius + 0.5), 1.9, COLORS.soul, 0.5 * smooth(0.05, 0.3, time) * haste, 0.1);
  };

  /** His eyes and his heart burn, and mist lies round his waist, where nobody sees what he stands on. */
  const smoulder = (lord: Readonly<EnemyState>, awake: boolean, dt: number) => {
    if (!body.present) return;
    haze += HAZE * dt;
    for (; haze >= 1; haze--) sparks.burst(MIST, 1, HOME.x + rand(-2.4, 2.4), 0.3, HOME.z + rand(-1, 1.6), 0, 0.2, 0, MIST_COLOR);
    if (lord.kneels > 0 || lord.anim === 'death') return;
    rage += RAGE * (awake ? 1 : lord.anim === 'windup' ? 0.45 : 0.1) * dt;
    for (; rage >= 1; rage--) {
      const from = rand() < 0.68 ? body.brow : body.heart;
      const aside = from === body.brow ? (rand() < 0.5 ? 0.35 : -0.35) : rand(-0.3, 0.3);
      sparks.burst(EYES, 1, from.x + aside, from.y, from.z, 0, 0.4, 0, COLORS.hostile, awake ? 1.15 : 0.9);
    }
  };

  return {
    name: 'vfx.giant',
    onEvent(event, sim) {
      const { giant } = sim;
      switch (event.type) {
        case 'cageRise':
          return cage(event);
        case 'cageShut':
          return shut(event);
        case 'cageFall':
          return fall(event);
        case 'enemySpawn':
          if (event.kind !== 'giant') return;
          broken = false;
          for (const [from, to, height, delay] of [[1.4, 4.2, 3.6, 0], [2.4, 6.4, 2.2, 0.16], [0.8, 3, 4.6, 0.5]] as const) crown(HOME.x, HOME.z, from, to, height, 1, 0.9, delay);
          ring(HOME.x, HOME.z, 1, 9, 1.4, 0.5);
          ring(HOME.x, HOME.z, 1, 7, 1.2, 0.8, true, 0.2);
          sparks.burst(MIST, 16, HOME.x, 0.5, HOME.z, 0, 0.3, 0, MIST_COLOR, 1.8);
          env.flash(HOME.x, 1.5, HOME.z + 1, COLORS.hostile, 2, 1.6, 12);
          return;
        case 'enemyWindup':
          if (event.enemyId === giant?.enemyId) windUp(event);
          return;
        case 'enemyAttack':
          if (event.enemyId === giant?.enemyId) strike(event, sim);
          return;
        case 'lastStroke':
          if (event.kind === 'giant') sparks.burst(SOULS, 40, event.x, event.y, event.z - 1, 0, 0.6, 0, COLORS.soul, 1.6, 0.4);
          return;
        default:
      }
    },
    update({ foeAlpha, foeDt: dt }: FrameInfo, { boss, enemies, giant }) {
      const lord = giant && enemies.find(({ id }) => id === giant.enemyId);
      if (!giant || !lord) return;
      const { anim, attack } = lord;
      const { splashes } = body;
      for (let i = 0; i < Math.min(SPLASHES, splashes.length); i++) {
        const { size, x, z } = splashes[i];
        splash(x, z, size);
        if (anim === 'death') sparks.burst(SOULS, 5, x, 0.4, z, 0, 0.7, 0, COLORS.soul);
      }
      smoulder(lord, boss?.phase === 2, dt);
      if (anim === 'windup' && attack === 'dig') open(giant, lord, dt);
      if (anim === 'attack' && attack === 'sweep') drive(giant, foeAlpha, dt);
      if (giant.cage) lead(giant.cage);
    },
    dispose() {},
  };
}
