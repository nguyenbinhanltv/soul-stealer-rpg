/**
 * Tĩnh Thủy, still water: a dash out from under a blow at the last moment, and
 * the pond holds its breath. Everything hostile then takes one step where it
 * used to take several, while the ronin and his blades go on as before.
 *
 * Those steps are whole ticks as ever, only further apart, so no rule about
 * enemies has to know about it. One Flash and the rise of the ten thousand swords slow them in the same way,
 * and while the soldiers of the night look at him they take none at all.
 */
import { Math } from './exact';
import { isWatched } from './army';
import { isBonded } from './bonds';
import { BOUND, GIFTS, PLAYER, STILL, TICK } from './config';
import { isFlashing } from './issen';
import { countDown, EPSILON } from './math';
import { isAwed } from './myriad';
import { addFervor } from './progression';
import { emit, type World } from './world';

/** Ticks per step while the pond wakes up again. */
const WAKING_SPAN = 2;

export const isStill = (w: World) => w.state.still.left > 0;

/** A dash has just carried him through an attack. If it began late enough, the water goes still. */
export function honourDodge(w: World): void {
  const { player, still, blessings } = w.state;
  const early = player.dodgeLeft < PLAYER.dashInvuln - STILL.window - EPSILON;
  if (early || still.restLeft > 0) return;
  still.left = STILL.lasts + GIFTS.mirror.lasts * blessings.mirror;
  still.restLeft = STILL.rest - GIFTS.mirror.rest * blessings.mirror;
  player.dashCooldownLeft = 0;
  if (isBonded(blessings, 'tide')) addFervor(w, BOUND.tide.fervor);
  if (w.state.school) {
    w.state.school.perfects++;
    player.dodgeLeft += 3*TICK;
    player.invulnLeft = Math.max(player.invulnLeft,player.dodgeLeft);
  }
  if (w.arts) w.state.decoy = { x:player.x, z:player.z, facing:player.facing, until:w.state.tick + 72 };
  emit(w, { type: 'still', x: player.x, z: player.z, duration: still.left });
}

/** Runs once per tick. Returns whether the enemies, and all they have set in motion, take a step on it. */
export function flow(w: World): boolean {
  const { still } = w.state;
  still.left = countDown(still.left);
  still.restLeft = countDown(still.restLeft);
  if (isWatched(w)) return false;
  still.since++;
  if (still.since < still.span) return false;
  still.since = 0;
  still.span = still.left > STILL.waking || isFlashing(w.state.player) || isAwed(w) ? STILL.span : still.left > 0 ? WAKING_SPAN : 1;
  still.clock += TICK;
  return true;
}
