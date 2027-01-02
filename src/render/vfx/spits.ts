/** What a lantern does around its ball of burning oil: it draws breath, spits, and the ball bursts. The ball itself is in bolts.ts. */
import { flags } from '../../flags';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { calm } from './crowd';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

/** What a lantern draws in before it spits: embers that reach its mouth just as they go out. */
const INHALED = { from: 1.25, embers: 20, height: 1.15, ahead: 0.5 };
const INHALE: SparkRecipe = { kind: 'mote', life: [0.34, 0.4], size: [0.06, 0.12], speed: [3, 3.4], spread: 0, drag: 0, gravity: 0, glow: 3, cover: 0.6 };
/** The tongue that leaves with the ball, the soot behind it, and what the ball throws about where it bursts. */
const TONGUE: SparkRecipe = { kind: 'spark', life: [0.16, 0.34], size: [0.06, 0.12], speed: [4, 9], spread: 0.28, lift: [-0.4, 0.8], drag: 4.5, gravity: 1, glow: 2.3, cover: 0.5 };
const SOOT: SparkRecipe = { kind: 'wisp', life: [0.7, 1.25], size: [0.35, 0.7], speed: [0.2, 1.3], spread: 0.5, lift: [0.5, 1.3], scatter: 0.16, drag: 2, gravity: -0.5, glow: 1, cover: 0.85 };
const SPLASH: SparkRecipe = { kind: 'blot', life: [0.34, 0.6], size: [0.06, 0.13], speed: [2, 6], spread: 1, lift: [0.6, 2.4], drag: 1.2, gravity: 12, glow: 1, cover: 0.9 };
const STEAM: SparkRecipe = { kind: 'puff', life: [0.6, 1.1], size: [0.3, 0.55], speed: [0.2, 0.8], spread: 1, lift: [0.9, 1.7], scatter: 0.2, drag: 1.6, gravity: -0.4, glow: 0.6, cover: 0.32 };

/** So many balls burst with all of it at a time; the others only go out. */
const BURSTS = 8;

export function createSpits(kit: Kit): SceneSystem {
  const { ctx, clock, sparks, glints, marks } = kit;
  let left = BURSTS;

  const inhale = (e: Extract<GameEvent, { type: 'enemyWindup' }>, sim: Readonly<SimState>) => {
    const foe = sim.enemies.find(({ id }) => id === e.enemyId);
    if (!foe || foe.kind !== 'wisp') return;
    const [x, z] = [foe.x + Math.sin(foe.facing) * INHALED.ahead, foe.z + Math.cos(foe.facing) * INHALED.ahead];
    for (let n = 0; n < INHALED.embers; n++) {
      const turn = rand(0, 2 * Math.PI), rise = rand(-0.75, 0.75), flat = Math.sqrt(1 - rise * rise);
      const [dx, dz] = [Math.sin(turn) * flat, Math.cos(turn) * flat];
      const share = n / INHALED.embers;
      sparks.burst(INHALE, 1, x + dx * INHALED.from, INHALED.height + rise * INHALED.from, z + dz * INHALED.from, -dx, -rise, -dz, COLORS.hostile, 1, e.duration * (0.08 + 0.5 * share));
    }
    const halo = glints.add('halo', clock.now, 0.3, x, INHALED.height, z, 0.8);
    halo.born += e.duration - 0.24;
    halo.tint.copy(COLORS.hostile);
    halo.power = 0.9;
    halo.pull = 1;
  };

  /** A lantern has a mouth, so what leaves it has a way to go. */
  const spat = ({ x, y, z }: Extract<GameEvent, { type: 'shoot' }>, sim: Readonly<SimState>) => {
    let [dx, dz, near] = [0, 0, 1];
    for (const foe of sim.enemies) {
      const off = Math.hypot(x - foe.x, z - foe.z);
      if (foe.attack === 'bolt' && off < near) [dx, dz, near] = [Math.sin(foe.facing), Math.cos(foe.facing), off];
    }
    const share = calm(sim);
    sparks.burst(TONGUE, 12 * share, x, y, z, dx, 0, dz, COLORS.hostile);
    sparks.burst(SOOT, 9 * share, x, y, z, dx, 0.1, dz, INK);
    const halo = glints.add('halo', clock.now, 0.24, x, y, z, 1);
    halo.tint.copy(COLORS.hostile);
    halo.power = 1.2;
    halo.pull = 1.3;
    ctx.env.flash(x, y, z, COLORS.hostile, 1, 0.25, 5);
  };

  /** Oil and paper: it bursts into ink and fire, and over the pond into steam. */
  const burst = ({ x, y, z }: Extract<GameEvent, { type: 'projectileEnd' }>, sim: Readonly<SimState>) => {
    const share = calm(sim);
    sparks.burst(SPLASH, 12 * share, x, y, z, 0, 0, 0, INK);
    sparks.burst(SOOT, 3 * share, x, y * 0.7, z, 0, 1, 0, INK);
    const ring = marks.add('ring', clock.now, 0.34, x, z, 1.15);
    ring.from = 0.25;
    ring.line = 0.1;
    ring.tint.copy(COLORS.hostile);
    ring.power = 0.9 * share;
    ring.cover = 0.3 * share;
    if (groundAt(x, z, sim.biome) === 'water') sparks.burst(STEAM, 5, x, 0.15, z, 0, 0.6, 0, COLORS.slash);
    ctx.env.flash(x, y, z, COLORS.hostile, 0.9, 0.25, 4);
  };

  return {
    name: 'vfx.spits',
    onEvent(event, sim) {
      if (!flags.savage) return;
      if (event.type === 'enemyWindup' && event.attack === 'bolt') inhale(event, sim);
      else if (event.type === 'shoot' && event.kind === 'wisp') spat(event, sim);
      else if (event.type === 'projectileEnd' && event.kind === 'wisp' && left-- > 0) burst(event, sim);
    },
    update() {
      left = BURSTS;
    },
    dispose() {},
  };
}
