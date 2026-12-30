/** What the rules of more than one calling do alike. */
import { SLASH } from '../../game/config';
import type { Family } from '../build';
import { distance, toward, type Point } from '../shore';
import type { Skill } from '../skills';
import type { Mob, Zone } from '../zone';
import type { Adept } from './rules';

export const here = ({ x, z }: Point) => ({ x, z });

/** He begins, and until `sure` it can still come to nothing. He gets out of it neither by a guard nor by a dash before its time. */
export function begin(z: Zone, p: Adept, { id, slot, move: own }: Skill) {
  const { t } = z;
  p.refused = undefined;
  p.truce = 0;
  p.rebated = 0;
  if (own.cooldown) z.rest(p, slot, t + own.cooldown);
  p.doing = { skill: id, slot, began: t, until: t + (own.sure ?? own.startup) };
  z.animate(p, id, own.total);
  p.free = t + (own.cancelFrom ?? own.total);
}

type Blow = { family?: Family; heavy?: boolean };
/** So many first cuts at once with a skill he has begun at `began`, of one of the three systems or of none. A breath kept after a
 * dodge makes it stronger, as it does a cut. */
export function strike(z: Zone, p: Adept, own: string, began: number, m: Mob, cuts: number, { family, heavy }: Blow = {}) {
  const blow = (power: number) => ((SLASH.damage * cuts * power) / 100) * (p.still > z.t ? 1.25 : 1),
    power = z.weighed(p, blow(p.stats.power), blow(p.stats.plain)),
    hit = family ? z.land(m, p, { family, power }) : z.hit(m, p, power, undefined, false, undefined, heavy);
  if (hit) Object.assign(hit, { own, began, geared: true });
}

/** Whoever stands in a strip along the way from one place to the other. */
export function along(z: Zone, p: Adept, from: Point, to: Point, half: number) {
  const face = toward(from, to),
    far = distance(from, to);
  if (far < 0.01) return [];
  return z.targets(p, far + 2, from).filter((m) => {
    const d = distance(from, m),
      off = toward(from, m) - face,
      ahead = d * Math.cos(off),
      body = m.kind === 'gate' ? 1.6 : m.kind === 'warden' ? 0.8 : 0.35;
    return ahead > -body && ahead < far + body && Math.abs(d * Math.sin(off)) < half + body;
  });
}
