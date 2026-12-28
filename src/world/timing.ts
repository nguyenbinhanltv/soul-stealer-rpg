import { PARRY } from '../game/config';
import { frameData } from './moves';
import { HZ } from './protocol';

export function guardAt(now: number, arrival: number, latency: number, freeSince: number, lastPress: number) {
  const start = Math.max(freeSince, now - Math.min(6, Math.max(0, Math.round(latency))));
  if (now < freeSince || now > arrival || arrival - start > PARRY.notice * HZ || start - lastPress < PARRY.calm * HZ) return null;
  return start;
}
export const perfect = (age: number, focus: boolean) => age >= 0 && age <= (focus ? 9 : 7);
/** Everybody dashes alike. */
const { dash } = frameData.sword;
export const follow = (age: number, pursuit: boolean) => age >= 0 && age <= (pursuit ? dash.pursued : dash.chain);
