/**
 * Cư Hợp, the drawn cut: left alone and standing still, he takes his sword
 * home. It stays there while he walks, dashes and commands his blades, and the
 * first cut from the scabbard goes out wider and deeper than any other.
 */
import { IAIDO, TICK } from './config';
import { isHittable } from './enemies/common';
import { length } from './math';
import { setAction } from './vitals';
import { emit, type World } from './world';

/** Slower than this he counts as standing, in metres per second. */
const STANDS = 0.4;

/** Nobody is close enough to disturb him, and heaven has nothing against him. */
function isAlone(w: World): boolean {
  const { player, enemies, ordeal } = w.state;
  return !ordeal && !enemies.some((enemy) => isHittable(enemy) && length(enemy.x - player.x, enemy.z - player.z) - enemy.radius < IAIDO.clear);
}

/** Runs while he neither strikes nor dodges. Returns whether he is busy taking the sword home. */
export function tendSword(w: World, wantsToMove: boolean): boolean {
  const { player } = w.state;
  if (player.home) return false;
  const calm = !wantsToMove && player.heldBy === 0 && length(player.vx, player.vz) < STANDS && isAlone(w);
  if (player.action === 'sheathe') return calm;
  player.calm = calm ? player.calm + TICK : 0;
  if (player.calm < IAIDO.settles) return false;
  setAction(player, 'sheathe', IAIDO.sheathes);
  emit(w, { type: 'sheathe', x: player.x, z: player.z, facing: player.facing, duration: IAIDO.sheathes });
  return true;
}

/** The guard clicks against the scabbard. */
export function bringHome(w: World): void {
  const { player } = w.state;
  player.home = true;
  emit(w, { type: 'sheathed', x: player.x, z: player.z });
}
