/** What the rules of more than one calling do alike. */
import type { Family } from '../build';
import type { Plate, Stroke } from '../lords';
import { distance, offset, toward, type Point } from '../shore';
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

type Blow = { family?: Family; heavy?: boolean; from?: Point };
/** So many first cuts at once with a skill he has begun at `began`, of one of the three systems or of none. `from`: where a guard has to
 * look for it, if that is not the middle of the ground it takes. */
export function strike(z: Zone, p: Adept, own: string, began: number, m: Mob, cuts: number, { family, heavy, from }: Blow = {}) {
  const power = z.cuts(p, cuts),
    hit = family ? z.land(m, p, { family, power }) : z.hit(m, p, power, undefined, false, undefined, heavy);
  if (hit) Object.assign(hit, { own, began, geared: true, ...(from && { at: here(from) }) });
}

/** How far somebody of the usual size reaches beyond the point where he stands. */
export const body = 0.35;
/** A blow that the others in a match see coming, on every tick until it strikes: where, and when. The number is the same on each. */
export function sign(z: Zone, nth: number, plate: Plate, lands: number, { ends = lands, from = lands - z.notice, run }: Partial<Pick<Stroke, 'ends' | 'from' | 'run'>> = {}): Stroke[] {
  if (z.t < from || z.t > ends) return [];
  return [{ id: (lands % 4096) * 8 + nth, ...plate, from, lands, ends, ...(run && { run }) }];
}
/** The ground on which `along` finds somebody of the usual size. */
export const strip = (from: Point, face: number, metres: number, half: number): Plate => ({
  ...{ shape: 'lane', ...offset(from, face, -body), face },
  ...{ reach: metres + 2 * body, width: 2 * (half + body) },
});
/** Whoever stands in a strip along the way from one place to the other. */
export function along(z: Zone, p: Adept, from: Point, to: Point, half: number) {
  const face = toward(from, to),
    far = distance(from, to);
  if (far < 0.01) return [];
  return z.targets(p, far + 2, from).filter((m) => {
    const d = distance(from, m),
      off = toward(from, m) - face,
      ahead = d * Math.cos(off),
      size = m.kind === 'gate' ? 1.6 : m.kind === 'warden' ? 0.8 : body;
    return ahead > -size && ahead < far + size && Math.abs(d * Math.sin(off)) < half + size;
  });
}
