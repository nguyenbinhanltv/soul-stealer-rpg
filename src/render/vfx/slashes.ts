/** The ronin's three cuts, and the swings of those who fight him. */
import { SOUL_COLOR } from '../palette';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';
import { SWINGS } from './swings';

const SPRAY: SparkRecipe = {
  kind: 'drop', life: [0.28, 0.5], size: [0.025, 0.05], speed: [1.5, 4], spread: 0.55, lift: [1.4, 3.2], scatter: 0.15, drag: 0.6, gravity: 12, glow: 0.9, cover: 0.4,
};

export function createSlashes(kit: Kit): SceneSystem {
  const { arcs, walls, sparks, debris, clock, ctx } = kit;
  const { anchors } = ctx;

  const slash = (e: Extract<GameEvent, { type: 'slash' }>) => {
    const { start, travel, roll } = SWINGS[e.combo];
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
      arc.reach = e.range * (echo ? 0.84 : 1);
      arc.width = e.range * (e.burst ? 0.46 : 0.42) * (echo ? 0.5 : 1);
      arc.thick = 0.22;
      arc.power = (e.burst ? 1.3 : 1) * (echo ? 0.6 : 1);
      arc.tint.copy(SOUL_COLOR);
      if (e.combo === 2) {
        // From behind the shoulder, over the hat, down to the ground in front.
        arc.roll = roll - (echo ? 0.17 : 0);
        arc.from = 2.35;
        arc.to = -0.36;
        arc.gather = 0.3;
        arc.width *= 1.15;
      } else {
        const way = e.combo === 0 ? 1 : -1;
        arc.roll = roll - (echo ? 0.22 : 0);
        arc.from = -way * e.halfAngle;
        arc.to = way * e.halfAngle;
      }
    }
    if (e.combo === 2) land(e, e.duration * (start + travel * 0.9));
  };

  /** Where the overhead cut meets the ground. */
  const land = (e: Extract<GameEvent, { type: 'slash' }>, delay: number) => {
    const x = e.x + Math.sin(e.facing) * e.range * 0.86;
    const z = e.z + Math.cos(e.facing) * e.range * 0.86;
    const crown = walls.add('crown', clock.now, 0.34, x, 0, z);
    crown.born += delay;
    crown.from = 0.12;
    crown.to = e.burst ? 0.75 : 0.55;
    crown.height = e.burst ? 0.75 : 0.55;
    crown.lean = 0.7;
    crown.tint.copy(SOUL_COLOR);
    crown.power = 0.7;
    crown.cover = 0.35;
    sparks.burst(SPRAY, e.burst ? 9 : 6, x, 0.1, z, Math.sin(e.facing), 0.4, Math.cos(e.facing), COLORS.slash, 1, delay);
    debris.burst(3, x, z, 0.4, 3, delay);
  };

  const strike = (e: Extract<GameEvent, { type: 'enemyAttack' }>, sim: Readonly<SimState>) => {
    const foe = sim.enemies.find((enemy) => enemy.id === e.enemyId);
    if (!foe) return;
    if (e.attack === 'claw') {
      for (let i = 0; i < 3; i++) {
        const arc = arcs.add(clock.now, 0.09, 0.15);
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
    } else if (e.attack === 'cleave') {
      const warning = sim.telegraphs.find((t) => t.ownerId === e.enemyId && t.shape === 'sector');
      const half = warning?.halfAngle ?? 1.1;
      const arc = arcs.add(clock.now, 0.17, 0.3);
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
      const arc = arcs.add(clock.now, 0.1, combo === 2 ? 0.28 : 0.24);
      const warning = sim.telegraphs.find((t) => t.ownerId === e.enemyId);
      const way = combo === 0 ? 1 : -1;
      const half = warning?.halfAngle ?? 1.2;
      arc.at.set(foe.x, 1.08, foe.z);
      arc.facing = warning?.facing ?? foe.facing;
      arc.roll = SWINGS[combo].roll;
      arc.from = combo === 2 ? 2.35 : -way * half;
      arc.to = combo === 2 ? -0.36 : way * half;
      arc.gather = combo === 2 ? 0.3 : 0;
      arc.reach = warning?.radius ?? 3.1;
      arc.width = arc.reach * 0.42;
      arc.thick = 0.2;
      arc.power = 1.2;
      arc.tint.copy(COLORS.hostile);
    }
  };

  return {
    name: 'vfx.slashes',
    onEvent(event, sim) {
      if (event.type === 'slash') slash(event);
      else if (event.type === 'enemyAttack') strike(event, sim);
    },
    update() {},
    dispose() {},
  };
}
