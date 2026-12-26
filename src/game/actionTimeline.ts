import type { World } from './world';
import { isFlashing } from './issen';
import { isCalling } from './myriad';

export const BUFFER = 0.2;
export function dashWindow(w: World) {
  const p = w.state.player;
  if (p.dashBuffer <= 0) return 'empty';
  if (p.dashCooldownLeft > 0) return 'cooldown';
  if (isFlashing(p) || isCalling(w)) return 'locked';
  return 'execute';
}
export function canStartSlash(action:string){
  return action==='idle'||action==='run'||action==='sheathe';
}
