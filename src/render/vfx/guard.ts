/** Hộ Pháp: the lords who serve him break out of the water, and what they do is written into the air in his own light. */
import { Color } from 'three';
import { ENEMIES, GUARD } from '../../game/config';
import type { GameEvent, GuardianState, LordKind } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { longCut } from './cuts';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.4, 0.9], size: [0.03, 0.075], speed: [1.5, 5], spread: 0.6, lift: [2.6, 6.6], scatter: 0.5, drag: 0.5, gravity: 13, glow: 0.9, cover: 0.45 };
const SPURT: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.03, 0.07], speed: [5, 13], spread: 0.35, lift: [0.8, 3.4], scatter: 0.35, drag: 1, gravity: 12, glow: 0.9, cover: 0.45 };
const MIST: SparkRecipe = { kind: 'puff', life: [0.6, 1.2], size: [0.6, 1.2], speed: [0.6, 2.2], spread: 0.8, lift: [0.4, 1.6], scatter: 0.6, drag: 2.4, gravity: -0.1, glow: 1, cover: 0.26 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.5, 1.2], size: [0.04, 0.09], speed: [0.4, 2.2], spread: 0.9, lift: [0.8, 3], scatter: 0.6, drag: 1.2, gravity: -0.5, glow: 2.2, cover: 0.4 };
const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.16, 0.4], size: [0.05, 0.11], speed: [8, 20], spread: 0.3, lift: [0, 2.4], scatter: 0.3, drag: 4, gravity: 6, glow: 2.4, cover: 0.5 };
const SOOT: SparkRecipe = { kind: 'wisp', life: [0.4, 0.85], size: [0.4, 0.8], speed: [0.8, 2.6], spread: 0.9, lift: [0.4, 1.8], scatter: 0.5, drag: 2.4, gravity: -0.8, glow: 1, cover: 0.7 };
const MIST_COLOR = new Color('#9fc0c8');

/** The great sword: seconds before the blow at which its light sets out, how long that needs, and how far beyond its reach it goes on either side. */
const SWEEP = { early: 0.075, takes: 0.16, stays: 0.46, beyond: 0.28, height: 1.5 };
/** Where along it the water leaps up. */
const SPOUTS = 7;
/** Drops a second that the dragon tears out of the pond as it hunts. */
const TEARS = 70;
/** The way of the reflection, once more. The strokes of a star lie on top of each other, so none of them is bright by itself. */
const FLARE = { wide: 0.15, power: 1.05 };
/** What is left of a soul flows into his sword: seconds after the last stroke from when to when, and how many motes a second. */
const HOME = { from: 0.95, until: 1.6, rate: 130, takes: [0.3, 0.55] } as const;

export function createGuardEffects(kit: Kit): SceneSystem {
  const { ctx, clock, arcs, debris, glints, marks, seals, sparks, walls } = kit;
  const { anchors, env } = ctx;
  /** A soul on its way into his sword. */
  const soul = { age: -1, x: 0, z: 0, height: 1, wide: 1 };
  /** What the reflection has gone through since it was called. */
  const way: Event<'guardPass'>[] = [];
  let due = 0;
  let swung = false;
  let depth = 0;

  const crown = (x: number, z: number, from: number, to: number, height: number, life: number, delay = 0) => {
    const wall = walls.add('crown', clock.now + delay, life, x, 0, z);
    wall.from = from;
    wall.to = to;
    wall.height = height;
    wall.lean = 0.45;
    wall.tint.copy(COLORS.slash).lerp(COLORS.soul, 0.45);
    wall.power = 0.95;
    wall.cover = 0.45;
  };
  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, delay = 0) => {
    const mark = marks.add('ring', clock.now + delay, life, x, z, to);
    mark.from = from;
    mark.line = 0.14;
    mark.tint.copy(COLORS.soul);
    mark.power = power;
    mark.cover = 0.25;
  };
  const star = (x: number, y: number, z: number, size: number, life: number, power: number) => {
    const glint = glints.add('star', clock.now, life, x, y, z, size);
    glint.turn = rand(-0.4, 0.4);
    glint.tint.copy(COLORS.soul);
    glint.power = power;
    glint.heat = 0.8;
    glint.cover = 0.45;
    glint.pull = 1;
  };
  const seal = (x: number, z: number, radius: number, life: number) => {
    const stamp = seals.stamp(clock.now, life, x, z, radius);
    stamp.tint.copy(COLORS.soul);
    stamp.power = 0.9;
    stamp.cover = 0.3;
  };

  /** It comes through the water, or goes. */
  const splash = (x: number, z: number, size: number) => {
    crown(x, z, 0.5 * size, 1.5 * size, 2.1 * size, 0.7);
    crown(x, z, 0.9 * size, 2.3 * size, 1.1 * size, 0.6, 0.07);
    ring(x, z, 0.5, 3.6 * size, 0.8, 0.6);
    sparks.burst(SPRAY, 24 * size, x, 0.1, z, 0, 0.6, 0, COLORS.slash, size);
    sparks.burst(MIST, 5 * size, x, 0.3, z, 0, 0.3, 0, MIST_COLOR, size);
    debris.burst(9, x, z, 1.2 * size, 4.8);
  };

  const RISES: Record<LordKind, (event: Event<'guardRise'>) => void> = {
    warden({ x, z }) {
      seal(x, z, 2.9, 1.3);
      splash(x, z, 1.45);
      sparks.burst(MOTES, 26, x, 1.4, z, 0, 0.6, 0, COLORS.soul, 1.5, 0, 0.35);
      env.flash(x, 2.6, z, COLORS.soul, 2, 0.6, 9);
    },
    rival({ x, z }) {
      ring(x, z, 0.4, 2.6, 0.5, 0.8);
      sparks.burst(SOOT, 10, x, 0.9, z, 0, 0.3, 0, INK);
      sparks.burst(MOTES, 12, x, 0.9, z, 0, 0.4, 0, COLORS.soul);
      env.flash(x, 1.4, z, COLORS.soul, 1.4, 0.35, 6);
    },
    dragon({ x, z }) {
      seal(x, z, 2.4, 1.1);
    },
    giant({ x, z }) {
      seal(x, z, 3.4, 1.5);
      splash(x, z, 1.8);
      sparks.burst(MOTES, 30, x, 1.8, z, 0, 0.7, 0, COLORS.soul, 1.8, 0, 0.4);
      env.flash(x, 3, z, COLORS.soul, 2, 0.6, 10);
    },
    fox({ x, z }) {
      splash(x, z, 1.1);
      sparks.burst(MOTES, 24, x, 1.4, z, 0, 0.6, 0, COLORS.soul, 1.4, 0, 0.4);
      env.flash(x, 2.2, z, COLORS.soul, 1.8, 0.6, 8);
    },
  };

  const passed = (event: Event<'guardPass'>) => {
    const { fromX, fromZ, x, z, facing } = event;
    longCut(kit, { x: fromX, z: fromZ, facing, length: Math.hypot(x - fromX, z - fromZ), delay: 0.03, weight: 0.8, tint: COLORS.soul });
    way.push(event);
  };
  /** Where it has been, all of it at once. */
  const flare = () => {
    way.forEach(({ fromX, fromZ, x, z, facing }, i) => {
      const length = Math.hypot(x - fromX, z - fromZ);
      const stroke = glints.add('cut', clock.now + i * 0.012, 0.4, fromX, 1.15, fromZ, FLARE.wide);
      stroke.to.set(x, 1.15, z);
      stroke.tint.copy(COLORS.soul);
      stroke.power = FLARE.power;
      stroke.cover = 0.6;
      stroke.pull = 0.8;
      const trace = marks.add('wake', clock.now, 1.2, (fromX + x) / 2, (fromZ + z) / 2, 0.42);
      trace.yaw = facing;
      trace.length = length / 2;
      trace.stroke = 0.1;
      trace.tint.copy(COLORS.soul);
      trace.power = 0.9;
      trace.cover = 0.5;
    });
  };

  const STRIKES: Record<LordKind, (event: Event<'guardStrike'>) => void> = {
    warden({ x, z, facing }) {
      const { reach, halfAngle } = GUARD.warden;
      const ahead = facing + 0.1;
      star(x + Math.sin(ahead) * reach * 0.7, 1.4, z + Math.cos(ahead) * reach * 0.7, 2.4, 0.3, 1.3);
      env.flash(x + Math.sin(facing) * reach * 0.6, 1.8, z + Math.cos(facing) * reach * 0.6, COLORS.soul, 2.6, 0.5, 11);
      for (let i = 0; i < SPOUTS; i++) {
        const share = (i + 0.5) / SPOUTS;
        const angle = facing + lerp(halfAngle, -halfAngle, share);
        const dx = Math.sin(angle);
        const dz = Math.cos(angle);
        const out = reach * rand(0.76, 0.94);
        const delay = share * 0.09;
        crown(x + dx * out, z + dz * out, 0.25, rand(0.9, 1.3), rand(1.2, 1.9), 0.6, delay);
        sparks.burst(SPURT, 7, x + dx * out, 0.15, z + dz * out, dx, 0.3, dz, COLORS.slash, 1.1, delay);
        sparks.burst(NEEDLES, 4, x + dx * out * 0.8, 1.2, z + dz * out * 0.8, dx, 0.1, dz, COLORS.soul, 1, delay);
        debris.burst(4, x + dx * out * 0.8, z + dz * out * 0.8, 0.9, 5.5, delay);
      }
    },
    rival({ x, z, facing }) {
      flare();
      // The guard meets the mouth of the scabbard.
      star(x + Math.cos(facing) * 0.28, 0.98, z - Math.sin(facing) * 0.28, 1.5, 0.28, 1.6);
      ring(x, z, 0.3, 3.4, 0.5, 0.9);
      env.flash(x, 1.2, z, COLORS.soul, 1.8, 0.4, 8);
    },
    dragon({ x, z, facing }) {
      crown(x, z, 0.3, 1.3, 1.6, 0.55);
      sparks.burst(NEEDLES, 10, x, 0.9, z, Math.sin(facing), 0.4, Math.cos(facing), COLORS.soul);
      sparks.burst(SPURT, 10, x, 0.2, z, Math.sin(facing), 0.6, Math.cos(facing), COLORS.slash);
      star(x, 1.1, z, 1.5, 0.22, 1.2);
      env.flash(x, 1.3, z, COLORS.soul, 1.5, 0.3, 6);
    },
    giant({ x, z, facing }) {
      const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
      star(x, 1.2, z, 3, 0.32, 1.6);
      ring(x, z, 0.4, GUARD.giant.radius * 1.5, 0.55, 1);
      crown(x, z, 0.4, GUARD.giant.radius * 0.8, 2.2, 0.65);
      // What was between them goes out at both ends.
      for (const way of [1, -1]) {
        const wake = marks.add('wake', clock.now, 0.7, x + dx * way * 2.6, z + dz * way * 2.6, 1);
        wake.yaw = Math.atan2(dx * way, dz * way);
        wake.length = 2.8;
        wake.stroke = 0.14;
        wake.tint.copy(COLORS.soul);
        wake.power = 1;
        wake.cover = 0.45;
        sparks.burst(NEEDLES, 12, x, 1.1, z, dx * way, 0.25, dz * way, COLORS.soul, 1.2);
        sparks.burst(SPURT, 12, x, 0.3, z, dx * way, 0.5, dz * way, COLORS.slash, 1.2);
      }
      debris.burst(14, x, z, 1.6, 6);
      env.flash(x, 1.6, z, COLORS.soul, 2.6, 0.45, 10);
    },
    fox({ x, z, facing }) {
      star(x, 1, z, 1.25, 0.2, 1.3);
      ring(x, z, 0.2, 1.2, 0.3, 0.8);
      sparks.burst(NEEDLES, 6, x, 1, z, Math.sin(facing), 0.35, Math.cos(facing), COLORS.soul);
      sparks.burst(MOTES, 4, x, 1, z, 0, 0.6, 0, COLORS.soul);
      env.flash(x, 1.2, z, COLORS.soul, 1.1, 0.22, 5);
    },
  };

  const swing = ({ x, z, facing }: Readonly<GuardianState>) => {
    const { reach, halfAngle } = GUARD.warden;
    const half = halfAngle + SWEEP.beyond;
    const broad = arcs.add(clock.now, SWEEP.takes, SWEEP.stays);
    broad.at.set(x, SWEEP.height, z);
    broad.facing = facing;
    broad.from = half;
    broad.to = -half;
    broad.roll = -0.07;
    broad.reach = reach + 0.35;
    broad.width = reach * 0.4;
    broad.thick = 0.3;
    broad.power = 1.25;
    broad.tint.copy(COLORS.soul);
    // A thin one after it, as when a heavy blade tears the air.
    const thin = arcs.add(clock.now, SWEEP.takes * 1.15, SWEEP.stays * 0.7);
    thin.born += 0.035;
    thin.at.set(x, SWEEP.height + 0.65, z);
    thin.facing = facing;
    thin.from = half * 0.92;
    thin.to = -half * 0.96;
    thin.roll = -0.03;
    thin.reach = reach - 0.7;
    thin.width = 0.9;
    thin.thick = 0.08;
    thin.power = 0.9;
    thin.tint.copy(COLORS.slash);
  };

  /** Drops fly off its head, and the pond closes over it. */
  const hunt = ({ x, y, z, facing }: Readonly<GuardianState>) => {
    if (depth < 0 !== y < 0) {
      splash(x, z, y < 0 ? 1 : 1.3);
      if (y >= 0) env.flash(x, 1.5, z, COLORS.soul, 1.8, 0.5, 8);
    }
    depth = y;
    if (y < 0) return;
    due += clock.dt * TEARS;
    for (; due >= 1; due--) sparks.burst(rand() < 0.5 ? SPURT : MOTES, 1, x, y * rand(0.4, 1.1), z, -Math.sin(facing) * 0.3, 0.6, -Math.cos(facing) * 0.3, rand() < 0.5 ? COLORS.slash : COLORS.soul, 0.8);
  };

  /** Each mote sets out so that it is there when its light goes out. */
  const goHome = () => {
    const { sheath } = anchors;
    due += clock.dt * HOME.rate;
    for (; due >= 1; due--) {
      const x = soul.x + rand(-soul.wide, soul.wide);
      const y = rand(0.3, soul.height);
      const z = soul.z + rand(-soul.wide, soul.wide);
      const way = Math.hypot(sheath.x - x, sheath.y - y, sheath.z - z);
      const life = rand(HOME.takes[0], HOME.takes[1]);
      const pace = way / life;
      sparks.burst({ kind: 'mote', life: [life, life], size: [0.05, 0.11], speed: [pace, pace], spread: 0, drag: 0, gravity: 0, glow: 2.4, cover: 0.4 }, 1, x, y, z, (sheath.x - x) / way, (sheath.y - y) / way, (sheath.z - z) / way, COLORS.soul);
    }
  };

  return {
    name: 'vfx.guard',
    onEvent(event) {
      switch (event.type) {
        case 'runStart':
          soul.age = -1;
          break;
        case 'guardTaken': {
          const { height, radius } = ENEMIES[event.kind];
          Object.assign(soul, { age: 0, x: event.x, z: event.z, height: Math.min(3.4, height), wide: radius });
          seal(event.x, event.z, 2.6, 1.7);
          break;
        }
        case 'guardRise':
          swung = false;
          way.length = 0;
          depth = -1;
          due = 0;
          RISES[event.kind](event);
          break;
        case 'guardPass':
          passed(event);
          break;
        case 'guardStrike':
          STRIKES[event.kind](event);
          break;
      }
    },
    update(_, { guard: { guardian } }) {
      if (guardian?.kind === 'warden' && !swung && guardian.time >= GUARD.warden.strikes - SWEEP.early) {
        swung = true;
        swing(guardian);
      } else if (guardian?.kind === 'dragon') hunt(guardian);
      if (soul.age < 0) return;
      const before = soul.age;
      soul.age += clock.dt;
      if (soul.age >= HOME.from && soul.age < HOME.until) goHome();
      // The last of it is in the scabbard.
      if (before < HOME.until + HOME.takes[1] && soul.age >= HOME.until + HOME.takes[1]) {
        const { sheath } = anchors;
        star(sheath.x, sheath.y, sheath.z, 1.5, 0.4, 1.5);
        ring(sheath.x, sheath.z, 0.3, 2.6, 0.7, 0.8);
        env.flash(sheath.x, sheath.y, sheath.z, COLORS.soul, 1.6, 0.5, 6);
        soul.age = -1;
      }
    },
    dispose() {},
  };
}
