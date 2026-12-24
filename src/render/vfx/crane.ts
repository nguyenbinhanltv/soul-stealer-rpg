/** What the spirit crane leaves in the air: two lines of light behind its wings as it falls, and feathers where it strikes. */
import { Color, Vector3 } from 'three';
import { CRANE } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import type { Kit } from './kit';
import { rand } from './math';
import { RIBBON } from './ribbons';
import type { SparkRecipe } from './sparks';
import { Trail, type TrailLook } from './trail';

type Strike = Extract<GameEvent, { type: 'craneStrike' }>;

const DOWN = new Color('#f1ece0');
const DOWNY: SparkRecipe = { kind: 'puff', life: [0.5, 1.1], size: [0.05, 0.12], speed: [1.2, 4.2], spread: 0.9, lift: [0.4, 2.2], scatter: 0.3, drag: 3.2, gravity: 0.8, glow: 1, cover: 0.75 };
const MOTES: SparkRecipe = { kind: 'spark', life: [0.2, 0.5], size: [0.05, 0.1], speed: [3, 9], spread: 0.7, lift: [0.5, 2.5], scatter: 0.2, drag: 3, gravity: 3, glow: 2, cover: 0.45 };
/** As long as it is this many metres higher than it will be, it is only just coming. */
const ARRIVES = 0.8;
/** Metres from its middle to the wing that is folded back, and how wide the line behind it is. */
const WING = { aside: 0.42, wide: 0.16, life: 0.32, strength: 1.2 };

export function createCraneEffects(kit: Kit): SceneSystem {
  const { ctx, clock, ribbons, marks, glints, scraps, sparks } = kit;
  const { camera, env } = ctx;
  const look: TrailLook = { style: RIBBON.soul, tint: SOUL_COLOR, strength: WING.strength, life: WING.life, facing: 0, opens: 0.2, steps: 3, seed: 0.41 };
  const lines = [-1, 1].map((side) => ({ side, trail: new Trail(40) }));
  const a = new Vector3();
  const b = new Vector3();

  const strike = ({ x, y, z, dirX, dirZ, guards }: Strike) => {
    const size = guards ? 1 : 0.7;
    const star = glints.add('star', clock.now, 0.24, x, y, z, 1.7 * size);
    star.tint.copy(SOUL_COLOR);
    star.power = 1.5;
    star.heat = 0.7;
    star.turn = rand(-0.4, 0.4);
    // Two claws, crossed.
    for (const way of [-1, 1]) {
      const cut = glints.add('cut', clock.now, 0.26, x - dirZ * way * 0.8 - dirX * 0.3, y + 0.75, z + dirX * way * 0.8 - dirZ * 0.3, 0.09 * size);
      cut.to.set(x + dirZ * way * 0.8 + dirX * 0.4, y - 0.6, z - dirX * way * 0.8 + dirZ * 0.4);
      cut.tint.copy(SOUL_COLOR);
      cut.power = 1.4;
      cut.cover = 0.4;
    }
    const ring = marks.add('ring', clock.now, 0.45, x, z, 2.1 * size);
    ring.from = 0.25;
    ring.line = 0.14;
    ring.tint.copy(SOUL_COLOR);
    ring.power = 0.8;
    ring.cover = 0.2;
    sparks.burst(DOWNY, guards ? 12 : 6, x, y, z, dirX, 0.5, dirZ, DOWN);
    scraps.burst(guards ? 16 : 9, x, y, z, dirX * 0.4, 1, dirZ * 0.4, 3.4, 0.11, DOWN);
    sparks.burst(MOTES, guards ? 18 : 10, x, y, z, dirX, 0.3, dirZ, SOUL_COLOR);
    env.flash(x, y + 0.4, z, SOUL_COLOR, 1.4 * size, 0.3, 6);
  };

  return {
    name: 'vfx.crane',
    onEvent(event) {
      if (event.type === 'craneStoop' || event.type === 'craneCome') for (const { trail } of lines) trail.clear();
      else if (event.type === 'craneStrike') strike(event);
    },
    update({ alpha }, { crane }) {
      const { now } = clock;
      if (crane.phase === 'stoops' || (crane.phase === 'soars' && crane.y > CRANE.circle.height + ARRIVES)) {
        const x = crane.px + (crane.x - crane.px) * alpha;
        const y = crane.py + (crane.y - crane.py) * alpha;
        const z = crane.pz + (crane.z - crane.pz) * alpha;
        const headX = Math.sin(crane.heading);
        const headZ = Math.cos(crane.heading);
        for (const { side, trail } of lines) {
          const near = side * (WING.aside - WING.wide / 2);
          const far = side * (WING.aside + WING.wide / 2);
          a.set(x + headZ * near - headX * 0.3, y + 0.1, z - headX * near - headZ * 0.3);
          b.set(x + headZ * far - headX * 0.3, y + 0.1, z - headX * far - headZ * 0.3);
          trail.record(now, a, b);
        }
      }
      for (const { trail } of lines) {
        if (trail.empty) continue;
        trail.expire(now, look.life);
        trail.draw(ribbons, now, camera.position, look);
      }
    },
    dispose() {},
  };
}
