/** Rewards and turning points: new blades, merges, ranks, a zone won, and the boss's beginning and end. */
import type { Color, Vector3 } from 'three';
import type { BladeTier, GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import type { BladePose } from './blades';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

const RISING: SparkRecipe = { kind: 'mote', life: [0.9, 1.8], size: [0.03, 0.06], speed: [0.1, 0.5], spread: 1, lift: [0.9, 2.2], scatter: 0.7, drag: 0.5, gravity: -0.3, glow: 1.9, cover: 0.35 };
const SHOWER: SparkRecipe = { kind: 'spark', life: [0.3, 0.6], size: [0.05, 0.09], speed: [2.2, 6.5], spread: 0.95, lift: [0.8, 2.6], drag: 3.2, gravity: 9, glow: 2.2, cover: 0.45 };
const SPIRITS: SparkRecipe = { kind: 'wisp', life: [1.6, 3], size: [0.34, 0.62], speed: [0.4, 1.6], spread: 0.9, lift: [0.9, 2.6], scatter: 0.9, drag: 0.7, gravity: -0.6, glow: 1, cover: 0.28 };
const FLECKS: SparkRecipe = { kind: 'mote', life: [1.4, 3], size: [0.035, 0.08], speed: [0.6, 2.8], spread: 1, lift: [1.2, 3.6], scatter: 1, drag: 0.8, gravity: -0.4, glow: 2.1, cover: 0.35 };
const SOOT: SparkRecipe = { kind: 'wisp', life: [0.6, 1.2], size: [0.5, 0.9], speed: [2, 5], spread: 0.9, lift: [0.5, 2], scatter: 0.8, drag: 2.4, gravity: -0.8, glow: 1, cover: 0.75 };

/** Seconds the streaks of a merge take to meet, before the flash. */
const GATHER = 0.14;

interface Notice {
  bladeId: number;
  tier: BladeTier;
  merged: boolean;
}

export function createFlourishes(kit: Kit): SceneSystem {
  const { ctx, clock, walls, marks, glints, sparks, debris, blades } = kit;
  const { anchors, env } = ctx;

  /** A blade announced this frame has a place in the fan only once the poses were refreshed. */
  const waiting: Notice[] = [];
  /** Flashes due when the streaks of a merge have met. */
  const due = Array.from({ length: 4 }, () => ({ at: -1, bladeId: 0, tier: 1 as BladeTier }));

  /** Light runs together from all sides at a point that may move. */
  const gather = (into: Vector3, count: number, distance: number, seconds: number, width: number, tint: Color, power: number) => {
    const turn = rand(0, 6.28);
    for (let i = 0; i < count; i++) {
      const angle = turn + (i / count) * Math.PI * 2;
      const far = distance * rand(0.8, 1.15);
      const streak = glints.add('comet', clock.now, seconds / 0.42, Math.cos(angle) * far, Math.sin(i * 2.4) * far * 0.6 + 0.2, Math.sin(angle) * far, width);
      streak.to.set(0, 0, 0);
      streak.follow = into;
      streak.tint.copy(tint);
      streak.power = power;
      streak.cover = 0.35;
    }
  };

  /** A circle of one brush stroke, held up behind something. */
  const circle = (around: Vector3, radius: number, line: number, life: number, tint: Color, power: number, delay = 0) => {
    const ring = glints.add('ring', clock.now, life, 0, 0, 0, radius);
    ring.born += delay;
    ring.follow = around;
    ring.start = radius * 0.62;
    ring.line = line;
    ring.tint.copy(tint);
    ring.power = power;
    ring.cover = 0.45;
    return ring;
  };

  const groundCircle = (x: number, z: number, from: number, to: number, line: number, life: number, tint: Color, power: number, delay = 0) => {
    const ring = marks.add('ring', clock.now, life, x, z, to);
    ring.born += delay;
    ring.from = from;
    ring.line = line;
    ring.tint.copy(tint);
    ring.power = power;
  };

  const pillar = (x: number, z: number, radius: number, height: number, life: number, tint: Color, power: number, follow: Vector3 | null) => {
    const wall = walls.add('pillar', clock.now, life, x, 0, z);
    wall.follow = follow;
    wall.from = radius * 0.7;
    wall.to = radius;
    wall.height = height;
    wall.power = power;
    wall.cover = 0.3;
    wall.tint.copy(tint);
  };

  /** Threads of light that climb around a point, one after another. */
  const threads = (x: number, z: number, radius: number, height: number, count: number, during: number, tint: Color, power: number, follow: Vector3 | null) => {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const r = radius * rand(0.75, 1.1);
      const ox = x + Math.sin(angle) * r;
      const oz = z + Math.cos(angle) * r;
      const from = rand(0, 0.5);
      const thread = glints.add('comet', clock.now, rand(0.6, 1), ox, from, oz, rand(0.025, 0.045));
      thread.born += (i / count) * during;
      thread.to.set(ox, from + height * rand(0.6, 1), oz);
      thread.follow = follow;
      thread.tint.copy(tint);
      thread.power = power;
      thread.pull = 0;
    }
  };

  const gauge = () => {
    gather(anchors.back, 6, 1.25, 0.2, 0.055, COLORS.soul, 0.8);
    circle(anchors.back, 0.95, 0.085, 0.5, COLORS.soul, 0.85, 0.12);
  };

  const gained = (pose: BladePose) => {
    const tint = FAMILY_COLORS[pose.archetype];
    gather(pose.middle, 5, 1, 0.22, 0.05, COLORS.soul, 0.7);
    const star = glints.add('star', clock.now, 0.4, 0, 0, 0, 0.85);
    star.born += 0.22;
    star.follow = pose.middle;
    star.turn = Math.PI / 2;
    star.tint.copy(tint).lerp(COLORS.soul, 0.4);
    star.power = 1;
    circle(pose.middle, 0.7, 0.07, 0.5, COLORS.soul, 0.9, 0.2);
    sparks.burst(RISING, 8, pose.middle.x, pose.middle.y, pose.middle.z, 0, 0.5, 0, COLORS.soul, 0.6, 0.2, 0.2);
  };

  /** Two blades have become one, or souls have tempered a single one. */
  const merged = (pose: BladePose, tier: BladeTier) => {
    gather(pose.middle, 9, 1.6, GATHER, 0.075, FAMILY_COLORS[pose.archetype], 1.1);
    let slot = due[0];
    for (const entry of due) if (entry.at < slot.at) slot = entry;
    slot.at = clock.now + GATHER;
    slot.bladeId = pose.id;
    slot.tier = tier;
  };

  /** The moment itself: a flash in the light of its family, a brush circle around the blade, and a shower that falls. */
  const evolve = (pose: BladePose, tier: BladeTier) => {
    const { now } = clock;
    const { grip, middle, tip } = pose;
    const tint = FAMILY_COLORS[pose.archetype];
    const strength = 0.85 + TIER_GLOW[tier] * 0.1;
    const star = glints.add('star', now, 0.5, 0, 0, 0, 1.55);
    star.follow = middle;
    star.turn = Math.PI / 2;
    star.tint.copy(tint);
    star.power = 1.3 * strength;
    star.cover = 0.5;
    const halo = glints.add('halo', now, 0.35, 0, 0, 0, 1.1);
    halo.follow = middle;
    halo.tint.copy(tint);
    halo.power = 0.75 * strength;
    halo.cover = 0.2;
    circle(middle, 1.15, 0.15, 0.75, tint, 1.15 * strength);
    circle(middle, 1.5, 0.045, 0.6, COLORS.slash, 0.6, 0.08).turn = Math.PI;
    // A sheen runs along the blade from the grip to beyond its point.
    const sheen = glints.add('cut', now, 0.32, grip.x - middle.x, grip.y - middle.y, grip.z - middle.z, 0.12);
    sheen.follow = middle;
    sheen.to.copy(tip).sub(middle).multiplyScalar(1.7);
    sheen.tint.copy(tint);
    sheen.power = 1.4;
    sheen.cover = 0.5;
    sparks.burst(SHOWER, 16, middle.x, middle.y, middle.z, 0, 0.3, 0, tint);
    sparks.burst(RISING, 9, middle.x, middle.y, middle.z, 0, 0.3, 0, tint, 0.8, 0.05, 0.3);
    groundCircle(anchors.root.x, anchors.root.z, 0.3, 1.9, 0.16, 0.6, tint, 0.6);
    env.flash(middle.x, middle.y, middle.z, tint, 1.2, 0.45, 4);
  };

  const ascend = (radius: number, life: number, count: number) => {
    const { root } = anchors;
    pillar(root.x, root.z, radius, 4.6, life, COLORS.soul, 1.25, root);
    threads(0, 0, radius, 3.4, count, life * 0.55, COLORS.soul, 0.75, root);
    sparks.burst(RISING, count * 1.5, root.x, 0.3, root.z, 0, 0.6, 0, COLORS.soul, 1.15, 0, life * 0.55);
    groundCircle(root.x, root.z, radius * 0.6, radius * 2.1, 0.2, life * 0.55, COLORS.soul, 0.75);
    env.flash(root.x, 1.4, root.z, COLORS.soul, 0.7, life * 0.6, 4.5);
  };

  const arrival = (x: number, z: number) => {
    pillar(x, z, 2, 5.5, 1.7, COLORS.hostile, 1, null);
    sparks.burst(FLECKS, 26, x, 0.6, z, 0, 0.4, 0, COLORS.hostile, 1, 0, 0.9);
  };

  /** The lantern in his chest burns through. */
  const enraged = (x: number, y: number, z: number) => {
    const { now } = clock;
    const star = glints.add('star', now, 0.55, x, y, z, 3.4);
    star.turn = 0.12;
    star.tint.copy(COLORS.hostile);
    star.power = 1.5;
    star.heat = 0.5;
    star.pull = 2.2;
    const ring = glints.add('ring', now, 0.85, x, y, z, 3.2);
    ring.start = 1.2;
    ring.line = 0.3;
    ring.stroke = 0.35;
    ring.tint.copy(COLORS.hostile);
    ring.power = 1.1;
    ring.cover = 0.6;
    ring.pull = 2;
    pillar(x, z, 1.8, 6, 1.5, COLORS.hostile, 1.2, null);
    threads(x, z, 1.8, 5, 12, 0.7, COLORS.hostile, 0.9, null);
    sparks.burst(SOOT, 14, x, y * 0.7, z, 0, 0.2, 0, INK);
    sparks.burst(FLECKS, 36, x, y * 0.6, z, 0, 0.3, 0, COLORS.hostile, 1.3, 0, 0.5);
    env.flash(x, y, z, COLORS.hostile, 1.9, 1, 9);
  };

  /** Everything the warden had swallowed goes free, slowly. */
  const release = (x: number, z: number) => {
    const { now } = clock;
    pillar(x, z, 1.5, 9, 4.2, COLORS.soul, 1.5, null);
    pillar(x, z, 0.7, 11, 3.4, COLORS.slash, 1.1, null);
    threads(x, z, 1.7, 7, 20, 2.4, COLORS.soul, 1, null);
    for (let i = 0; i < 3; i++) groundCircle(x, z, 0.8, 4.2 + i * 2, 0.5 - i * 0.1, 1.5, i % 2 ? COLORS.slash : COLORS.soul, 0.95 - i * 0.15, i * 0.5);
    const star = glints.add('star', now, 0.8, x, 2, z, 3.8);
    star.turn = Math.PI / 2;
    star.tint.copy(COLORS.soul);
    star.power = 1.4;
    star.pull = 1.8;
    sparks.burst(SPIRITS, 46, x, 1.2, z, 0, 0.4, 0, COLORS.soul, 1.25, 0, 2.6);
    sparks.burst(FLECKS, 60, x, 1.4, z, 0, 0.3, 0, COLORS.soul, 1.3, 0, 2.4);
    sparks.burst(SHOWER, 26, x, 2, z, 0, 0.3, 0, COLORS.slash, 1.6);
    debris.burst(34, x, z, 3, 7);
    env.flash(x, 2.2, z, COLORS.soul, 1.6, 2.6, 10);
  };

  const warden = (sim: Readonly<SimState>) => sim.enemies.find((e) => e.id === sim.boss?.enemyId);

  const react = (event: GameEvent, sim: Readonly<SimState>) => {
    switch (event.type) {
      case 'gaugeFull':
        gauge();
        break;
      case 'bladeGained':
        waiting.push({ bladeId: event.bladeId, tier: event.tier, merged: false });
        break;
      case 'bladeMerged':
        waiting.push({ bladeId: event.bladeId, tier: event.tier, merged: true });
        break;
      case 'rankUp':
        ascend(0.85, 1.8, 9);
        break;
      case 'zoneClear':
      case 'duelWon':
        ascend(1.2, 2.8, 16);
        break;
      case 'bossSpawn': {
        const boss = warden(sim);
        if (boss) arrival(boss.x, boss.z);
        break;
      }
      case 'bossPhase': {
        const boss = warden(sim);
        if (boss) enraged(boss.x, boss.y + boss.height * 0.6, boss.z);
        break;
      }
      case 'bossDefeated':
        release(event.x, event.z);
        break;
      case 'runStart':
        waiting.length = 0;
        for (const entry of due) entry.at = -1;
        break;
      default:
    }
  };

  return {
    name: 'vfx.flourishes',
    onEvent: react,
    update() {
      for (const { bladeId, tier, merged: merges } of waiting) {
        const pose = blades.find(bladeId);
        if (!pose) continue;
        if (merges) merged(pose, tier);
        else gained(pose);
      }
      waiting.length = 0;
      for (const entry of due) {
        if (entry.at < 0 || clock.now < entry.at) continue;
        entry.at = -1;
        const pose = blades.find(entry.bladeId);
        if (pose) evolve(pose, entry.tier);
      }
    },
    dispose() {},
  };
}
