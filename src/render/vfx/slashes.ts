/** The ronin's three cuts, what his step makes of the third, the one he draws, and the swings of those who fight him. */
import { Color } from 'three';
import { flags } from '../../flags';
import { SOUL_COLOR } from '../palette';
import type { CutForm, EnemyState, GameEvent, SimState } from '../../game/types';
import { cuts } from '../bladed';
import type { SceneSystem } from '../contracts';
import type { Arc } from './arcs';
import { calm } from './crowd';
import { groundAt } from './ground';
import { HAND } from './hands';
import type { Kit } from './kit';
import { PIERCED, thrustNeedle } from './needles';
import { COLORS, INK } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';
import { SWINGS, shapeSwing, swingOf } from './swings';
import { bundle } from './threads';

const SPRAY: SparkRecipe = {
  kind: 'drop', life: [0.28, 0.5], size: [0.025, 0.05], speed: [1.5, 4], spread: 0.55, lift: [1.4, 3.2], scatter: 0.15, drag: 0.6, gravity: 12, glow: 0.9, cover: 0.4,
};

/** Thrown off the blade before it goes home. */
const FLUNG: SparkRecipe = {
  kind: 'drop', life: [0.3, 0.55], size: [0.02, 0.045], speed: [3, 6.5], spread: 0.22, lift: [0.2, 1], scatter: 0.2, drag: 0.8, gravity: 11, glow: 0.4, cover: 0.8,
};
/** Torn along by the cut out of the scabbard. */
const WAKE: SparkRecipe = {
  kind: 'spark', life: [0.22, 0.42], size: [0.035, 0.07], speed: [5, 11], spread: 0.12, lift: [-0.2, 0.8], scatter: 0.12, drag: 4, gravity: 3, glow: 2, cover: 0.4,
};

/** Water that a blade from below takes along. */
const SCOOPED: SparkRecipe = {
  kind: 'drop', life: [0.4, 0.75], size: [0.03, 0.065], speed: [0.6, 2.6], spread: 0.5, lift: [4, 7.5], scatter: 0.25, drag: 0.7, gravity: 13, glow: 0.8, cover: 0.45,
};

/** Thrown off where nails go through stone, and the stone itself. */
const RAKED: SparkRecipe = {
  kind: 'spark', life: [0.16, 0.34], size: [0.03, 0.06], speed: [3, 8], spread: 0.35, lift: [0.3, 2.2], scatter: 0.3, drag: 4, gravity: 9, glow: 2, cover: 0.5,
};
const GRIT: ShardRecipe = { life: [0.4, 0.8], size: [0.02, 0.05], stretch: [0.8, 1.6], speed: [1.5, 4], spread: 0.6, lift: [1.2, 3.2], scatter: 0.3, gravity: 15, tumble: true, glow: 0 };
const SPATTERED: SparkRecipe = {
  kind: 'blot', life: [0.32, 0.62], size: [0.035, 0.085], speed: [3, 8], spread: 0.3, lift: [0.4, 2.2], scatter: 0.35, drag: 1.2, gravity: 12, glow: 1, cover: 0.92,
};
/** Dust that a heavy blade drags along the ground. */
const STIRRED: SparkRecipe = {
  kind: 'puff', life: [0.5, 1], size: [0.22, 0.5], speed: [1.8, 4.6], spread: 0.3, lift: [0.15, 0.9], scatter: 0.45, drag: 3, gravity: -0.15, glow: 0.8, cover: 0.34,
};
const DUST = new Color('#8f877c');
const GROUND = { stone: new Color('#6b7076'), ice: new Color('#a9c4d6') };

/** Seconds from the click of the guard to the first gleam, and from one to the next. */
const BREATH = { first: 1.1, every: 1.5 };

export function createSlashes(kit: Kit): SceneSystem {
  const { deep, walls, sparks, debris, clock, ctx } = kit;
  /** What is his own is drawn with these. Whoever fights him has those of the kit. */
  const { arcs, glints, marks } = deep ?? kit;
  const { anchors } = ctx;
  /** In layers a blade is a line, and what it pulls after it are threads. */
  const pulls = (arc: Arc) => {
    if (deep) Object.assign(arc, { hand: HAND.threads, width: arc.width * 1.25, thick: 0.34, fade: arc.fade + 0.09 });
  };

  /** One stroke from hip to hip that hangs in the air after he has stopped, with a thin one ahead of it. */
  const draw = (e: Extract<GameEvent, { type: 'slash' }>) => {
    const { start, travel, roll } = swingOf(e);
    const sweep = e.duration * travel;
    const delay = e.duration * start;
    for (let i = 0; i < 3; i++) {
      const arc = arcs.add(clock.now, sweep, i ? 0.24 : 0.42);
      arc.born += delay + i * 0.018;
      arc.follow = anchors.root;
      arc.attached = sweep + 0.03;
      arc.lift = 1.06;
      arc.facing = e.facing;
      arc.from = e.halfAngle;
      arc.to = -e.halfAngle;
      arc.roll = roll + [0, 0.09, -0.07][i]!;
      arc.reach = e.range * [1, 0.8, 1.07][i]!;
      arc.width = e.range * [0.34, 0.12, 0.05][i]!;
      arc.gather = 0.22;
      arc.thick = i ? 0.08 : 0.2;
      arc.power = [1.7, 1, 1.3][i]!;
      arc.tint.copy(SOUL_COLOR);
      if (i < 2) pulls(arc);
    }
    const { sheath } = anchors;
    const gleam = glints.add('star', clock.now, 0.22, sheath.x, sheath.y, sheath.z, 0.8);
    gleam.tint.copy(COLORS.soul);
    gleam.power = 1.2;
    gleam.pull = 1;
    // What the edge passes over is torn along with it.
    for (let i = 0; i < 5; i++) {
      const angle = e.facing + e.halfAngle * (0.8 - 0.4 * i);
      const x = e.x + Math.sin(angle) * e.range * 0.82;
      const z = e.z + Math.cos(angle) * e.range * 0.82;
      const when = delay + (sweep * (i + 1)) / 5;
      sparks.burst(WAKE, 5, x, 1, z, -Math.cos(angle), 0.05, Math.sin(angle), COLORS.soul, 1, when);
      sparks.burst(SPRAY, 3, x, 0.08, z, Math.sin(angle), 0.4, Math.cos(angle), COLORS.slash, 1, when);
    }
  };

  /** The blood goes to his right; then nothing is heard but the guard. */
  const fling = (e: Extract<GameEvent, { type: 'sheathe' }>) => {
    const away = e.facing - 1.75;
    sparks.burst(FLUNG, 12, e.x + Math.sin(away) * 1.1, 0.95, e.z + Math.cos(away) * 1.1, Math.sin(away - 0.5), -0.15, Math.cos(away - 0.5), INK, 1, e.duration * 0.17);
  };

  const click = (e: Extract<GameEvent, { type: 'sheathed' }>) => {
    const { sheath } = anchors;
    const star = glints.add('star', clock.now, 0.3, sheath.x, sheath.y, sheath.z, 0.85);
    star.tint.copy(COLORS.soul);
    star.power = 1.3;
    star.pull = 1;
    if (deep) {
      // No ring is a sword's: from both sides threads run home with it.
      for (const side of [-1.1, 1.1]) bundle(glints, { x: sheath.x + side, z: sheath.z + 0.3 }, 0.7, sheath, sheath.y, 0.22, 0.4, COLORS.soul, 0.7, 0.95, clock.now);
      return;
    }
    const ring = marks.add('ring', clock.now, 0.9, e.x, e.z, 2.1);
    ring.from = 0.3;
    ring.line = 0.07;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.5;
    ring.cover = 0.2;
  };

  /** Xuyên Vân: a needle of light as long as it reaches, the air it goes through in rings, and its wake on the water. */
  const thrust = (e: Extract<GameEvent, { type: 'slash' }>) => {
    const { start, travel } = swingOf(e);
    const delay = e.duration * start;
    const dx = Math.sin(e.facing);
    const dz = Math.cos(e.facing);
    thrustNeedle(glints, marks, clock.now, { x: e.x, y: 1, z: e.z, facing: e.facing, range: e.range, delay, travel: e.duration * travel, follow: anchors.root, tint: SOUL_COLOR, power: 1, threads: !!deep });
    const when = e.duration * (start + travel);
    sparks.burst(PIERCED, e.burst ? 14 : 10, e.x + dx * 2.2, 1, e.z + dz * 2.2, dx, 0.02, dz, COLORS.soul, 1, when);
    sparks.burst(SPRAY, 8, e.x + dx * 2, 0.08, e.z + dz * 2, dx, 0.3, dz, COLORS.slash, 1, when);
  };

  /** Hồi Phong: one level stroke all the way round, and the pond that shrinks back from it. */
  const whirl = (e: Extract<GameEvent, { type: 'slash' }>) => {
    const { start, travel, roll } = swingOf(e);
    const sweep = e.duration * travel;
    const delay = e.duration * start;
    for (let i = 0; i < 3; i++) {
      const arc = arcs.add(clock.now, sweep, i ? 0.2 : 0.3);
      arc.born += delay + i * 0.014;
      arc.follow = anchors.root;
      arc.attached = sweep + 0.05;
      arc.lift = [1.16, 1.02, 1.3][i]!;
      arc.facing = e.facing;
      arc.from = -1.62;
      arc.to = 3.95;
      arc.roll = roll + [0, 0.1, -0.08][i]!;
      arc.reach = e.range * [1, 0.82, 1.05][i]!;
      arc.width = e.range * [0.36, 0.13, 0.05][i]!;
      arc.gather = 0.12;
      arc.thick = i ? 0.08 : 0.2;
      arc.power = [e.burst ? 1.4 : 1.15, 0.7, 0.9][i]!;
      arc.tint.copy(SOUL_COLOR);
      if (i < 2) pulls(arc);
    }
    if (!deep) {
      const ring = marks.add('ring', clock.now, 0.5, e.x, e.z, e.range * 1.1);
      ring.born += delay + sweep * 0.3;
      ring.from = 0.5;
      ring.line = 0.12;
      ring.tint.copy(SOUL_COLOR);
      ring.power = 0.55;
      ring.cover = 0.2;
    }
    for (let i = 0; i < 8; i++) {
      const angle = e.facing - 1.62 + (5.57 * (i + 0.5)) / 8;
      const x = Math.sin(angle);
      const z = Math.cos(angle);
      sparks.burst(SPRAY, 3, e.x + x * e.range * 0.8, 0.08, e.z + z * e.range * 0.8, x, 0.35, z, COLORS.slash, 1, delay + (sweep * (i + 0.5)) / 8);
    }
  };

  /** Thăng Long: from the water behind him, under whoever stands there, and up over the hat. */
  const rise = (e: Extract<GameEvent, { type: 'slash' }>) => {
    const { start, travel, roll } = swingOf(e);
    const sweep = e.duration * travel;
    const delay = e.duration * start;
    for (let i = 0; i < 2; i++) {
      const arc = arcs.add(clock.now, sweep, i ? 0.24 : 0.34);
      arc.born += delay + i * 0.03;
      arc.follow = anchors.root;
      arc.attached = sweep + 0.04;
      arc.lift = 1.12;
      arc.facing = e.facing;
      arc.from = -1.95;
      arc.to = 1.8;
      arc.roll = roll - i * 0.16;
      arc.reach = e.range * (i ? 0.84 : 1);
      arc.width = e.range * (i ? 0.2 : 0.46);
      arc.gather = 0.24;
      arc.thick = 0.22;
      arc.power = (e.burst ? 1.3 : 1.1) * (i ? 0.6 : 1);
      arc.tint.copy(SOUL_COLOR);
      pulls(arc);
    }
    const x = e.x + Math.sin(e.facing) * 1.3;
    const z = e.z + Math.cos(e.facing) * 1.3;
    const when = delay + sweep * 0.3;
    if (!deep) {
      const crown = walls.add('crown', clock.now, 0.46, x, 0, z);
      crown.born += when;
      crown.from = 0.14;
      crown.to = 0.62;
      crown.height = 1.25;
      crown.lean = 0.3;
      crown.tint.copy(SOUL_COLOR);
      crown.power = 0.8;
      crown.cover = 0.35;
    }
    sparks.burst(SCOOPED, e.burst ? 18 : 13, x, 0.1, z, Math.sin(e.facing), 0.6, Math.cos(e.facing), COLORS.slash, 1, when);
  };

  const FORMS: Partial<Record<CutForm, (e: Extract<GameEvent, { type: 'slash' }>) => void>> = { thrust, whirl, rise };

  /** Somebody comes down on the water. */
  const splashDown = ({ x, z, radius }: Extract<GameEvent, { type: 'landed' }>) => {
    const crown = walls.add('crown', clock.now, 0.42, x, 0, z);
    crown.from = radius * 0.7;
    crown.to = radius + 0.75;
    crown.height = 0.7;
    crown.lean = 0.7;
    crown.tint.copy(COLORS.slash);
    crown.power = 0.6;
    crown.cover = 0.4;
    sparks.burst(SPRAY, 10, x, 0.08, z, 0, 1, 0, COLORS.slash);
    debris.burst(2, x, z, 0.5, 3);
  };

  const slash = (e: Extract<GameEvent, { type: 'slash' }>) => {
    const own = e.drawn ? draw : e.combo === 2 ? FORMS[e.form] : undefined;
    if (own) {
      own(e);
      return;
    }
    const { start, travel } = SWINGS[e.combo];
    const sweep = e.duration * travel;
    const strokes = e.burst ? 2 : 1;
    for (let i = 0; i < strokes; i++) {
      const echo = i > 0;
      const arc = arcs.add(clock.now, sweep, e.combo === 2 ? 0.26 : 0.21);
      arc.born += e.duration * start + (echo ? 0.035 : 0);
      arc.follow = anchors.root;
      arc.attached = sweep + 0.04;
      arc.lift = 1.08;
      arc.facing = e.facing;
      shapeSwing(arc, e.combo, e.range, e.halfAngle, e.burst, echo);
      arc.tint.copy(SOUL_COLOR);
      pulls(arc);
    }
    if (e.combo === 2) land(e, e.duration * (start + travel * 0.9));
  };

  /** Where the overhead cut meets the ground. */
  const land = (e: Extract<GameEvent, { type: 'slash' }>, delay: number) => {
    const x = e.x + Math.sin(e.facing) * e.range * 0.86;
    const z = e.z + Math.cos(e.facing) * e.range * 0.86;
    if (!deep) {
      const crown = walls.add('crown', clock.now, 0.34, x, 0, z);
      crown.born += delay;
      crown.from = 0.12;
      crown.to = e.burst ? 0.75 : 0.55;
      crown.height = e.burst ? 0.75 : 0.55;
      crown.lean = 0.7;
      crown.tint.copy(SOUL_COLOR);
      crown.power = 0.7;
      crown.cover = 0.35;
    }
    sparks.burst(SPRAY, e.burst ? 9 : 6, x, 0.1, z, Math.sin(e.facing), 0.4, Math.cos(e.facing), COLORS.slash, 1, delay);
    debris.burst(3, x, z, 0.4, 3, delay);
  };

  /**
   * Three strokes over the floor from its right to its left, and together they fill what it hits. Upright they were as tall as the swordsman:
   * they hid him, and nobody saw where they came down.
   */
  const rake = (foe: EnemyState, reach: number, half: number, share: number) => {
    const arc = kit.arcs.add(clock.now, 0.11, 0.38);
    arc.born += 0.02;
    arc.hand = HAND.nails;
    arc.at.set(foe.x, foe.y + 0.07, foe.z);
    arc.facing = foe.facing;
    arc.from = -half;
    arc.to = half;
    arc.roll = 0;
    // A stroke goes on by a twentieth while it dries.
    arc.reach = reach * 0.95;
    arc.width = reach * 0.66;
    arc.thick = 0;
    arc.power = 1;
    arc.tint.copy(COLORS.hostile);
    // Where it comes down it tears something loose.
    const way = foe.facing + 0.45;
    const [dx, dz] = [Math.sin(way), Math.cos(way)];
    const [x, z] = [foe.x + dx * reach * 0.72, foe.z + dz * reach * 0.72];
    const ground = groundAt(x, z, ctx.env.biome, ctx.env.uniforms.uWaterLevel.value > 0);
    sparks.burst(RAKED, 4 * share, x, 0.12, z, dz, 0.35, -dx, COLORS.hostile, 1, 0.07);
    if (ground === 'water') sparks.burst(SPRAY, 9 * share, x, 0.06, z, dz, 0.5, -dx, COLORS.slash, 1, 0.07);
    else kit.shards.burst(GRIT, 5 * share, x, 0.06, z, dz, 0.5, -dx, GROUND[ground], 1, 0.07);
  };

  /** The warden's blade is as long as a man, and what it drives before it goes as far as it hits: one stroke of a wide brush, and the stone that comes up behind it. */
  const sever = (foe: EnemyState, facing: number, reach: number, half: number) => {
    // His right hand leads the first cut, and the one that comes back goes the other way.
    const way = foe.encore ? -1 : 1;
    const begins = 0.03, sweep = 0.2;
    for (let i = 0; i < 2; i++) {
      const arc = kit.arcs.add(clock.now, sweep, i ? 0.26 : 0.52);
      arc.born += begins + i * 0.025;
      arc.hand = i ? HAND.sheet : HAND.brush;
      arc.at.set(foe.x, i ? 0.5 : 1.0, foe.z);
      arc.facing = facing;
      arc.from = -way * (half + 0.12);
      arc.to = way * (half + 0.05);
      arc.roll = -0.1 * way;
      arc.reach = reach * (i ? 0.9 : 1);
      arc.width = reach * (i ? 0.1 : 0.34);
      arc.gather = i ? 0 : 0.12;
      arc.thick = i ? 0.05 : 0.24;
      arc.power = i ? 0.7 : 1.1;
      arc.tint.copy(COLORS.hostile);
    }
    const { biome, uniforms } = ctx.env;
    for (let i = 0; i < 6; i++) {
      const share = (i + 0.5) / 6, angle = facing + way * half * (2 * share - 1);
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
      const [x, z] = [foe.x + dx * 4.2, foe.z + dz * 4.2], when = begins + sweep * (1 - Math.sqrt(1 - share));
      const ground = groundAt(x, z, biome, uniforms.uWaterLevel.value > 0);
      // Along with the blade, and a little outwards.
      const [ax, az] = [dz * way + dx * 0.5, -dx * way + dz * 0.5];
      if (ground === 'water') sparks.burst(SCOOPED, 5, x, 0.08, z, ax, 0.5, az, COLORS.slash, 1, when);
      else {
        sparks.burst(STIRRED, 4, x, 0.16, z, ax, 0.12, az, DUST, 1, when);
        kit.shards.burst(GRIT, 3, x, 0.06, z, ax, 0.5, az, GROUND[ground], 1.5, when);
      }
      sparks.burst(RAKED, 3, x, 0.1, z, ax, 0.3, az, COLORS.hostile, 1.2, when);
    }
    ctx.env.flash(foe.x + Math.sin(facing) * 3, 0.9, foe.z + Math.cos(facing) * 3, COLORS.hostile, 1.1, 0.3, 5.5);
  };

  /** Ink that flies on when the sword of the reflection has stopped: to the side it swung to, or up from the stone it came down on. */
  const spatter = (foe: EnemyState, facing: number, reach: number, combo: 0 | 1 | 2, end: number) => {
    const angle = facing + (combo === 2 ? 0 : end * 0.8);
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)], turn = combo === 2 ? 0 : Math.sign(end);
    const [x, z] = [foe.x + dx * reach * 0.8, foe.z + dz * reach * 0.8];
    const [ax, az] = [dz * turn + dx * 0.6, -dx * turn + dz * 0.6];
    sparks.burst(SPATTERED, combo === 2 ? 14 : 9, x, combo === 2 ? 0.2 : 1, z, ax, combo === 2 ? 0.9 : 0.15, az, INK, 1, 0.07);
    sparks.burst(RAKED, 5, x, combo === 2 ? 0.15 : 0.9, z, ax, 0.3, az, COLORS.hostile, 1, 0.07);
    if (combo === 2 && groundAt(x, z, ctx.env.biome, ctx.env.uniforms.uWaterLevel.value > 0) === 'water') sparks.burst(SCOOPED, 9, x, 0.08, z, dx * 0.3, 0.8, dz * 0.3, COLORS.slash, 1, 0.06);
  };

  const strike = (e: Extract<GameEvent, { type: 'enemyAttack' }>, sim: Readonly<SimState>) => {
    const foe = sim.enemies.find((enemy) => enemy.id === e.enemyId);
    if (!foe) return;
    if (e.attack === 'claw' && flags.savage) {
      const sign = sim.telegraphs.find((t) => t.ownerId === e.enemyId);
      rake(foe, sign?.radius ?? foe.radius + 1.4, sign?.halfAngle ?? 0.85, calm(sim));
    } else if (e.attack === 'claw') {
      for (let i = 0; i < 3; i++) {
        const arc = kit.arcs.add(clock.now, 0.09, 0.15);
        arc.born += i * 0.012;
        arc.at.set(foe.x, foe.height * (0.42 + i * 0.11), foe.z);
        arc.facing = foe.facing;
        arc.from = 0.85;
        arc.to = -0.75;
        arc.roll = -0.5;
        arc.reach = foe.radius + 0.85 + i * 0.08;
        arc.width = 0.17;
        arc.thick = 0.03;
        arc.power = 0.85;
        arc.tint.copy(COLORS.hostile);
      }
    } else if (e.attack === 'cleave' && flags.savage) {
      const warning = sim.telegraphs.find((t) => t.ownerId === e.enemyId && t.shape === 'sector');
      sever(foe, warning?.facing ?? foe.facing, warning?.radius ?? foe.radius + 3.6, warning?.halfAngle ?? 1.05);
    } else if (e.attack === 'cleave') {
      const warning = sim.telegraphs.find((t) => t.ownerId === e.enemyId && t.shape === 'sector');
      const half = warning?.halfAngle ?? 1.1;
      const arc = kit.arcs.add(clock.now, 0.17, 0.3);
      arc.at.set(foe.x, 1.05, foe.z);
      arc.facing = warning?.facing ?? foe.facing;
      const way = foe.encore ? -1 : 1;
      arc.from = way * half;
      arc.to = -way * half;
      arc.roll = -0.1 * way;
      arc.reach = warning?.radius ?? foe.radius + 3.6;
      arc.width = arc.reach * 0.36;
      arc.thick = 0.22;
      arc.power = 1.15;
      arc.tint.copy(COLORS.hostile);
    } else if (e.attack === 'cut' && sim.rival) {
      // The same three as the ronin's, seen from the other side.
      const { combo } = sim.rival;
      const arc = kit.arcs.add(clock.now, 0.1, (combo === 2 ? 0.28 : 0.24) + (flags.savage ? 0.2 : 0));
      const warning = sim.telegraphs.find((t) => t.ownerId === e.enemyId);
      const way = combo === 0 ? 1 : -1;
      const half = warning?.halfAngle ?? 1.2;
      if (flags.savage) {
        // He was made of ink, and so is what his sword leaves: black where the ronin's is light.
        arc.hand = HAND.brush;
      }
      arc.at.set(foe.x, 1.08, foe.z);
      arc.facing = warning?.facing ?? foe.facing;
      arc.roll = SWINGS[combo].roll;
      arc.from = combo === 2 ? 2.35 : -way * half;
      arc.to = combo === 2 ? -0.36 : way * half;
      arc.gather = combo === 2 ? 0.3 : 0;
      arc.reach = warning?.radius ?? 3.1;
      arc.width = arc.reach * 0.42;
      arc.thick = 0.2;
      arc.power = flags.savage ? 0.85 : 1.2;
      arc.tint.copy(COLORS.hostile);
      if (flags.savage) spatter(foe, arc.facing, arc.reach, combo, way * half);
    }
  };

  /** As long as the sword is home, light seeps out under the guard, and the water under him breathes. */
  let breath = 0;
  const wait = ({ player }: Readonly<SimState>) => {
    breath = player.home ? breath - clock.dt : BREATH.first;
    if (breath > 0) return;
    breath += BREATH.every;
    const gleam = glints.add('star', clock.now, 0.7, 0, 0, 0, 0.42);
    gleam.follow = anchors.sheath;
    gleam.tint.copy(COLORS.soul);
    gleam.power = 0.8;
    gleam.pull = 1;
    if (deep || player.action !== 'idle') return;
    const ring = marks.add('ring', clock.now, 1.5, anchors.root.x, anchors.root.z, 1.35);
    ring.from = 0.45;
    ring.line = 0.05;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.42;
    ring.cover = 0.15;
  };

  return {
    name: 'vfx.slashes',
    onEvent(event, sim) {
      if (event.type === 'slash' && cuts(sim)) slash(event);
      else if (event.type === 'landed') splashDown(event);
      else if (event.type === 'sheathe') fling(event);
      else if (event.type === 'sheathed') click(event);
      else if (event.type === 'enemyAttack') strike(event, sim);
    },
    update(_frame, sim) {
      wait(sim);
    },
    dispose() {},
  };
}
