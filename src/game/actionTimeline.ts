import { TICK } from './config';
import { landsAt } from './callings';
import { EPSILON } from './math';
import type { World } from './world';
import { isFlashing } from './issen';
import { isCalling } from './myriad';
import { isThrusting } from './thrust';

export const BUFFER = 0.2;
export const GRACE = 5;
const RECOVERY = 6;

// A cancel can shorten recovery, never the damage frame itself.
export function canLink(w: World): boolean {
  const p = w.state.player;
  if (p.action === 'hurt' || p.action === 'dead') return false;
  return p.action !== 'slash' || (p.slashLanded && p.actionTime <= landsAt(w) + RECOVERY*TICK + EPSILON);
}

export function carryCombo(w: World) {
  const { school, player } = w.state;
  if (!school || player.action !== 'slash') return;
  school.cancels++;
  player.comboLeft = .55;
}
export function dashWindow(w: World) {
  const p = w.state.player;
  if (p.dashBuffer <= 0) return 'empty';
  if (p.dashCooldownLeft > 0) return 'cooldown';
  if (w.state.school && !canLink(w)) return 'locked';
  if (isFlashing(p) || isThrusting(p) || isCalling(w)) return 'locked';
  return 'execute';
}
export function canStartSlash(action:string){
  return action==='idle'||action==='run'||action==='sheathe';
}
