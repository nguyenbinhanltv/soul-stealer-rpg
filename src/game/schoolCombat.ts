import { TICK } from './config';
import { Math } from './exact';
import { EPSILON } from './math';
import type { School } from './schoolBuild';
import type { Player, State } from './world';

export const guardTicks = (s: School) => s.focus ? 9 : 7;

export function justGuard(s: School, p: Player) {
  const perfect = p.action === 'guard' && p.actionTime <= guardTicks(s) * TICK + EPSILON;
  if (p.action === 'guard') s.focus = perfect && s.skills.includes('focus');
  if (perfect) s.perfects++;
  return perfect;
}

export function armored(s: School, p: Player) {
  return p.action === 'slash' && !p.drawn && !p.slashLanded &&
    (p.combo === 2 || (p.combo === 1 && s.skills.includes('bulwark')));
}

export function absorb(state: State, damage: number) {
  const { school: s, player, tick } = state;
  if (!s || damage <= 0 || player.hp <= 0) return false;
  const held = armored(s, player);
  const before = s.poise;
  s.poise = Math.max(0, before - damage);
  s.recoverAt = tick + 75;
  if (before > 0 && !s.poise) s.breaks++;
  return held && s.poise > 0;
}

// Direction from the attacker to the victim dotted with the victim's facing.
export function exposure(facing: number, x: number, z: number, distance: number) {
  if (distance < .01) return 0;
  const dot = (x * Math.sin(facing) + z * Math.cos(facing)) / distance;
  return dot > .7071 ? 2 : dot > -.2588 ? 1 : 0;
}
