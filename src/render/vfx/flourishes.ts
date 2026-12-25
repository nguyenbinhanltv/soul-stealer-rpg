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
/** The ink of a merge: in lengths of the blade how wide it winds, also round a new one, and how far it flies, radians per second, and the seconds it stays and in which the other blade runs over. */
const MERGE = { swirl: 1.05, gained: 0.8, burst: 1.25, spin: 8, life: 1, runs: 0.3 };

interface Notice {
  bladeId: number;
  /** The blade it has taken in, or 0. */
  consumedId: number;
  tier: BladeTier;
  merged: boolean;
}

export function createFlourishes(kit: Kit): SceneSystem {
  const { ctx, clock, walls, marks, glints, sparks, stamps, debris, blades } = kit;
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

  /** A stroke that winds itself up round a blade, in the colour of its family. */
  const wind = (pose: BladePose, size: number, life: number) => {
    const swirl = stamps.add('swirl', clock.now, life, 0, 0, 0, size);
    swirl.follow = pose.middle;
    swirl.starts = 1.5;
    swirl.grows = life / 2;
    swirl.turn = rand(0, Math.PI * 2);
    swirl.spin = -MERGE.spin;
    swirl.wears = 0.45;
    swirl.seams = 0.9;
    swirl.cools = 3;
    swirl.near = 1;
    swirl.print.tint.copy(FAMILY_COLORS[pose.archetype]);
  };

  const gained = (pose: BladePose) => {
    const { archetype, grip, middle, tip } = pose;
    const tint = FAMILY_COLORS[archetype];
    wind(pose, grip.distanceTo(tip) * MERGE.gained, 0.7);
    gather(middle, 4, 1, 0.22, 0.045, tint, 0.7);
    const star = glints.add('star', clock.now, 0.35, 0, 0, 0, 0.6);
    star.born += 0.22;
    star.follow = middle;
    star.turn = Math.PI / 2;
    star.tint.copy(tint);
    star.power = 0.9;
    sparks.burst(RISING, 6, middle.x, middle.y, middle.z, 0, 0.5, 0, tint, 0.6, 0.2, 0.2);
  };

  /** Two blades have become one, or souls have tempered a single one: ink runs together where they were and winds itself up. */
  const merged = (pose: BladePose, tier: BladeTier, consumed: BladePose | undefined) => {
    const { now } = clock;
    const { archetype, direction, grip, middle, tip } = pose;
    const tint = FAMILY_COLORS[archetype];
    const size = grip.distanceTo(tip);
    gather(middle, 5, 1.5, GATHER, 0.05, tint, 0.8);
    wind(pose, size * MERGE.swirl, MERGE.life);
    // The one that is taken in goes over as one long drop.
    if (consumed) {
      const drop = stamps.add('spray', now, MERGE.runs, consumed.middle.x, consumed.middle.y, consumed.middle.z, Math.max(size * 0.7, consumed.middle.distanceTo(middle) * 1.2));
      drop.faces = false;
      drop.print.root = 0.1;
      drop.print.way.copy(middle).sub(consumed.middle);
      if (drop.print.way.lengthSq() < 1e-4) drop.print.way.copy(direction);
      drop.print.way.normalize();
      drop.starts = 0.3;
      drop.grows = MERGE.runs * 0.5;
      drop.fill = 0.1;
      drop.near = 1;
      drop.print.tint.copy(tint);
    }
    let slot = due[0];
    for (const entry of due) if (entry.at < slot.at) slot = entry;
    slot.at = now + GATHER;
    slot.bladeId = pose.id;
    slot.tier = tier;
  };

  /** The moment itself: its new shape comes out of the ink, point first, and ink flies in all directions. */
  const evolve = (pose: BladePose, tier: BladeTier) => {
    const { now } = clock;
    const { archetype, grip, middle, tip } = pose;
    const tint = FAMILY_COLORS[archetype];
    const strength = 0.85 + TIER_GLOW[tier] * 0.1;
    const size = grip.distanceTo(tip);
    const burst = stamps.add('star', now, 0.42, 0, 0, 0, size * MERGE.burst);
    burst.follow = middle;
    burst.starts = 0.35;
    burst.grows = 0.1;
    burst.turn = rand(0, Math.PI * 2);
    burst.wears = 0.25;
    burst.seams = 1.6 * strength;
    burst.fill = 0.35 * strength;
    burst.cools = 7;
    burst.near = 1;
    burst.print.tint.copy(tint);
    // Light runs along the blade from beyond its point to the grip.
    const sheen = glints.add('cut', now, 0.32, (tip.x - middle.x) * 1.7, (tip.y - middle.y) * 1.7, (tip.z - middle.z) * 1.7, 0.1);
    sheen.follow = middle;
    sheen.to.copy(grip).sub(middle);
    sheen.tint.copy(tint);
    sheen.power = 1.4;
    sheen.cover = 0.5;
    sparks.burst(SHOWER, 12, middle.x, middle.y, middle.z, 0, 0.3, 0, tint);
    sparks.burst(RISING, 7, middle.x, middle.y, middle.z, 0, 0.3, 0, tint, 0.8, 0.05, 0.3);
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
        waiting.push({ bladeId: event.bladeId, tier: event.tier, consumedId: 0, merged: false });
        break;
      case 'bladeMerged':
        waiting.push({ bladeId: event.bladeId, tier: event.tier, consumedId: event.consumedId, merged: true });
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
      for (const { bladeId, consumedId, tier, merged: merges } of waiting) {
        const pose = blades.find(bladeId);
        if (!pose) continue;
        if (merges) merged(pose, tier, consumedId && consumedId !== bladeId ? blades.find(consumedId) : undefined);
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
