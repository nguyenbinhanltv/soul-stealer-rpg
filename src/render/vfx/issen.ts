/** Nhất Thiểm: a slit of light over whoever stands open, a thread that shows the way through them, and the cut that opens once he is past. */
import { Vector3 } from 'three';
import { ISSEN, LAST } from '../../game/config';
import { isBare, isWithinFlash } from '../../game/issen';
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { longCut } from './cuts';
import type { Kit } from './kit';
import { clamp01, hash, lerp, rand } from './math';
import { COLORS, INK } from './shading';
import { Slits } from './slits';
import type { SparkRecipe } from './sparks';
import { bundle } from './threads';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.06], speed: [3, 9], spread: 0.25, lift: [1, 3.4], scatter: 0.25, drag: 0.9, gravity: 13, glow: 0.9, cover: 0.45 };
const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.14, 0.34], size: [0.05, 0.11], speed: [10, 24], spread: 0.14, lift: [-0.4, 1.4], scatter: 0.12, drag: 5, gravity: 4, glow: 2.4, cover: 0.5 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.35, 0.7], size: [0.05, 0.12], speed: [3, 11], spread: 0.35, lift: [0.5, 3], scatter: 0.15, drag: 1.2, gravity: 13, glow: 1, cover: 0.95 };
/** What is left of the light once it has opened. */
const MOTES: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.04, 0.08], speed: [0.5, 2.4], spread: 0.9, lift: [0.3, 1.8], scatter: 0.4, drag: 1.6, gravity: -0.4, glow: 2, cover: 0.35 };

const MAX_SIGNS = 16;
/** Half size of the sign, against the radius of a body, and how fast it comes and goes. */
const SIGN = { size: 0.62, least: 0.5, comes: 0.07, goes: 0.12 };
/** How bright it is for one he cannot reach yet, or while he has to catch his breath. */
const DIM = 0.42;
interface Sign {
  id: number;
  presence: number;
  bright: number;
  x: number;
  y: number;
  z: number;
  size: number;
  left: number;
}

export function createIssen(kit: Kit): SceneSystem {
  const { ctx, clock, deep, uniforms, sparks, walls, debris } = kit;
  const { glints, marks } = deep ?? kit;
  const { anchors, env } = ctx;
  const slits = new Slits(ctx, uniforms, MAX_SIGNS + 1, deep?.depth);
  const signs = new Map<number, Sign>();
  const thread = { power: 0, x: 0, z: 0 };
  /** Where he set off. */
  const from = new Vector3();
  /** Somebody has been cut in two by this one. */
  let halved = false;

  const setOff = (e: Event<'issen'>) => {
    from.set(e.x, 0, e.z);
    halved = false;
    const { sheath } = anchors;
    // The guard clears the mouth of the sheath.
    const gleam = glints.add('star', clock.now, 0.2, sheath.x, sheath.y, sheath.z, 0.95);
    gleam.tint.copy(COLORS.soul);
    gleam.power = 1.5;
    gleam.pull = 1;
    // Where he stood there are only threads left, and they point after him.
    if (deep) bundle(glints, { x: e.x - e.dirX * 1.3, z: e.z - e.dirZ * 1.3 }, 0.35, { x: e.x + e.dirX * 1.4, z: e.z + e.dirZ * 1.4 }, 1.05, 0.55, 0.5, COLORS.soul, 1, 0.9, clock.now + ISSEN.draw);
    else {
      const splash = walls.add('crown', clock.now, 0.4, e.x, 0, e.z);
      splash.born += ISSEN.draw;
      splash.from = 0.26;
      splash.to = 0.75;
      splash.height = 0.85;
      splash.lean = 0.5;
      splash.tint.copy(COLORS.slash);
      splash.power = 0.9;
      splash.cover = 0.45;
    }
    sparks.burst(SPRAY, 16, e.x, 0.05, e.z, -e.dirX, 0.35, -e.dirZ, COLORS.slash, 1, ISSEN.draw);
    debris.burst(6, e.x, e.z, 0.5, 4, ISSEN.draw);
    // All that is seen of him on the way: a hair of light at the height of the sword.
    const line = glints.add('cut', clock.now, ISSEN.lands - ISSEN.draw + 0.1, e.x, 1.05, e.z, 0.035);
    line.born += ISSEN.draw;
    line.to.set(e.toX, 1.05, e.toZ);
    line.tint.copy(COLORS.soul);
    line.power = 1.1;
    line.cover = 0.3;
    line.pull = 0.6;
  };

  const land = (e: Event<'issenLand'>) => {
    const ahead = 1.6;
    const x = from.x - e.dirX * 0.4;
    const z = from.z - e.dirZ * 0.4;
    const length = Math.hypot(e.x - x, e.z - z) + ahead;
    longCut({ ...kit, glints, marks }, { x, z, facing: Math.atan2(e.x - x, e.z - z), length, delay: 0, weight: 1.5, tint: COLORS.soul });
    if (!deep) {
      const ring = marks.add('ring', clock.now, 0.6, e.x, e.z, 2.6);
      ring.from = 0.4;
      ring.line = 0.16;
      ring.tint.copy(COLORS.soul);
      ring.power = 0.7;
      ring.cover = 0.25;
    }
    // The guard clicks home.
    const { sheath } = anchors;
    const click = glints.add('star', clock.now, 0.24, sheath.x, sheath.y, sheath.z, 0.8);
    click.tint.copy(COLORS.soul);
    click.power = 1.3;
    click.pull = 1;
  };

  /** Two halves that no longer fit. */
  const open = (e: Event<'hit'>) => {
    const { x, y, z, dirX, dirZ } = e;
    // In layers everybody has a line of his own, and the first of them this as well.
    if (deep && halved) return;
    halved = true;
    for (const [turn, size, delay] of [[0.32, 2.5, 0], [-0.75, 1.5, 0.03]]) {
      const star = glints.add('star', clock.now, 0.34, x, y, z, size);
      star.born += delay;
      star.turn = turn;
      star.tint.copy(COLORS.soul);
      star.power = 1.35;
      star.heat = 0.8;
      star.cover = 0.55;
      star.pull = 1.2;
    }
    sparks.burst(NEEDLES, 16, x, y, z, dirX, 0.08, dirZ, COLORS.soul);
    sparks.burst(BLOTS, 14, x, y, z, dirX, 0.25, dirZ, INK, 1.1);
    sparks.burst(BLOTS, 6, x, y, z, -dirX, 0.3, -dirZ, INK);
    sparks.burst(MOTES, 14, x, y, z, dirX, 0.3, dirZ, COLORS.soul);
    env.flash(x, y, z, COLORS.soul, 1.8, 0.45, 7);
  };

  const signFor = (enemy: EnemyState): Sign | null => {
    let sign = signs.get(enemy.id);
    if (!sign && signs.size < MAX_SIGNS) signs.set(enemy.id, (sign = { id: enemy.id, presence: 0, bright: DIM, x: 0, y: 0, z: 0, size: 1, left: 1 }));
    return sign ?? null;
  };

  /** Follows the open one, shows how long it stays so, and returns how near it is. */
  const follow = (enemy: EnemyState, sim: Readonly<SimState>, alpha: number, dt: number): number => {
    const sign = signFor(enemy);
    if (!sign) return Infinity;
    const { player } = sim;
    sign.x = lerp(enemy.px, enemy.x, alpha);
    sign.z = lerp(enemy.pz, enemy.z, alpha);
    sign.size = (SIGN.least + SIGN.size * enemy.radius) * (deep ? 0.6 : 1);
    // In layers it hangs over the bar of his health, and leaves the body to be seen.
    sign.y = lerp(enemy.py, enemy.y, alpha) + (deep ? enemy.height + 0.55 + 1.5 * sign.size : enemy.height * 0.55);
    sign.left = clamp01(enemy.kneels > 0 ? enemy.kneels / LAST.waits : 1 - enemy.animTime / Math.max(0.01, enemy.animDuration));
    sign.presence = clamp01(sign.presence + (dt / SIGN.comes) * 2);
    const near = player.dashCooldownLeft === 0 && isWithinFlash(player, enemy);
    sign.bright += ((near ? 1 : DIM) - sign.bright) * (1 - Math.exp(-18 * dt));
    return near ? Math.hypot(sign.x - anchors.root.x, sign.z - anchors.root.z) : Infinity;
  };

  return {
    name: 'vfx.issen',
    onEvent(event) {
      if (event.type === 'issen') setOff(event);
      else if (event.type === 'issenLand') land(event);
      else if (event.type === 'hit' && event.source === 'issen') open(event);
      else if (event.type === 'runStart') signs.clear();
    },
    update(frame: FrameInfo, sim) {
      const { dt } = clock;
      for (const sign of signs.values()) {
        sign.presence -= dt / SIGN.goes;
        if (sign.presence <= 0) signs.delete(sign.id);
      }
      let closest = Infinity;
      let aim: EnemyState | null = null;
      if (sim.phase === 'playing') {
        for (const enemy of sim.enemies) {
          if (!isBare(enemy)) continue;
          const distance = follow(enemy, sim, frame.foeAlpha, dt);
          if (distance >= closest) continue;
          closest = distance;
          aim = enemy;
        }
      }
      for (const { id, presence, bright, x, y, z, size, left } of signs.values()) {
        const shown = clamp01(presence);
        // It snaps shut on the body from further out.
        slits.sign(x, y, z, size * (1 + 0.9 * (1 - shown) ** 2), shown * bright * 1.15, left, clock.now, hash(id));
      }
      if (aim) {
        thread.x = aim.x;
        thread.z = aim.z;
      }
      thread.power = clamp01(thread.power + (aim ? dt / 0.08 : -dt / 0.12));
      if (thread.power > 0) {
        slits.thread(anchors.root, thread, 1.9, thread.power * 1.1, clock.now, rand(0, 1));
      }
      slits.flush();
    },
    dispose() {
      slits.dispose();
    },
  };
}
