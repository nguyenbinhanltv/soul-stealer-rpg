/** Around a fight with a lord the light of the day goes out: the pond and its banks sink into dusk, the lamps burn on, and the two are left. */
import { MathUtils } from 'three';
import type { SimState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';

/** How much of the light is gone, and how much under a sky that is dark already. */
const DEEP = { day: 0.8, eclipse: 0.4 };
/** Metres around the middle between the two that stay as they are: at least so many, and so many behind each of them. */
const ROOM = { least: 5.5, behind: 2.5 };
/** Per second: how soon it grows dark, how soon light again, and how the middle follows them. */
const PACE = { falls: 1.1, rises: 0.9, follows: 2.5 };

/** Where the fight with the lord is, or nothing if there is none. */
export function duelWith({ boss, enemies, phase, player }: Pick<Readonly<SimState>, 'boss' | 'enemies' | 'phase' | 'player'>) {
  const lord = boss && phase === 'playing' ? enemies.find(({ id }) => id === boss.enemyId) : undefined;
  if (!lord) return null;
  return { x: (lord.x + player.x) / 2, z: (lord.z + player.z) / 2, reach: Math.max(ROOM.least, Math.hypot(lord.x - player.x, lord.z - player.z) / 2 + ROOM.behind) };
}

export function createHush({ env }: RenderContext): SceneSystem {
  const hush = env.uniforms.uHush.value;
  const { damp, lerp } = MathUtils;
  return {
    name: 'hush',
    onEvent(event) {
      if (event.type === 'runStart') hush.w = 0;
    },
    update({ dt }, sim) {
      const fight = duelWith(sim);
      if (fight) {
        // It begins where they are, and does not come from where the last one was.
        const first = hush.w < 0.01;
        hush.x = first ? fight.x : damp(hush.x, fight.x, PACE.follows, dt);
        hush.y = first ? fight.z : damp(hush.y, fight.z, PACE.follows, dt);
        hush.z = first ? fight.reach : damp(hush.z, fight.reach, PACE.follows, dt);
      }
      hush.w = damp(hush.w, fight ? lerp(DEEP.day, DEEP.eclipse, env.palette.eclipse) : 0, fight ? PACE.falls : PACE.rises, dt);
      if (!fight && hush.w < 0.004) hush.w = 0;
    },
    dispose() {
      hush.w = 0;
    },
  };
}
