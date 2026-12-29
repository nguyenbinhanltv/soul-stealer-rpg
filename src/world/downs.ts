/** How somebody goes down and gets up again, in the open and in a match alike. All the numbers are in moves.ts. */
import type { Fighter } from './hits';
import { downs, type Heavy } from './moves';

type Body = Pick<Fighter, 'anim' | 'until' | 'free' | 'steady'>;
/** He goes down on tick `t`. For `rest` ticks after he stands again nothing does that to him once more. */
export function goDown(p: Body, what: Heavy, t: number, rest: number) {
  p.anim = what;
  p.until = t + downs[what].total;
  p.free = p.until + (what === 'fall' ? downs.get_up.total : 0);
  p.steady = p.free + rest;
}
/** On every tick before he does anything. Once he has touched the ground nothing hurts him until he stands. */
export function getUp(p: Body & Pick<Fighter, 'immune'>, t: number) {
  if (p.anim !== 'fall') return;
  if (t >= p.until - downs.fall.total + downs.fall.touches) p.immune = Math.max(p.immune, p.free);
  if (t < p.until) return;
  p.anim = 'get_up';
  p.until = p.free;
}
