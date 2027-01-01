import { social } from '../../src/world/community';
import { requireRule, type Family, type Hero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import { HZ } from '../../src/world/protocol';
import type { Spar } from './spar';

/** What somebody takes into a match, and on what kind of device. `calling` is the class they have asked for in a match with equal
 * numbers, and without it they fight as what they are. */
export type Arms = { blade: Family; touch?: boolean; calling?: Calling };
/** Nothing but the arms, of an offer or a flag that keeps more beside them. */
export const bare = ({ blade, touch, calling }: Arms): Arms => ({ blade, touch, ...(calling && { calling }) });
const order =
  /^vs:(open|war|sub|invite|accept):(slash|crush|pierce)(?::([a-f0-9-]{1,36}))?(?::(even|fair|ranked)(?::(sword|fist|seal))?(?::(both))?)?(?::(touch|desk))?$/;
/** The words of a challenge are the same at the ring and in the arena. Whoever accepts says `even` only to name a class: the terms
 * are those of whoever has asked. `ranked` is a match for a place at one's own strength and `fair` one with equal numbers. Whoever
 * looks for one of them takes the other as well with `both`, and a class is only that of the matches with equal numbers. */
export function parseOrder(arg: string) {
  const m = order.exec(arg);
  // For a place at one's own strength alone there is no other class.
  requireRule(m && !(m[4] === 'ranked' && m[5] && !m[6]), 'refusals.chooseArms');
  const arms: Arms = { blade: m[2] as Family, touch: m[7] ? m[7] === 'touch' : undefined, ...(m[5] && { calling: m[5] as Calling }) };
  return {
    what: m[1] as 'open' | 'war' | 'sub' | 'invite' | 'accept',
    who: m[3],
    ...{ even: m[4] === 'even' || m[4] === 'fair', ranked: m[4] === 'fair' || m[4] === 'ranked', both: !!m[6] },
    arms,
  };
}

const patience = 30 * HZ;
/** Everything outside the fight that can end a match, looked at before each of its ticks. Whoever blocks the other one gives
 * it up and is returned as `blocker`. If both do, nobody has. Somebody who may no longer fight voids it. Whoever is without
 * a connection for thirty seconds is returned as lost. `away` keeps since when. */
export function referee(
  r: Spar,
  look: (id: string) => { hero?: Hero; session: boolean } | undefined,
  away: Map<string, number>,
  may: (h: Hero) => boolean,
): { lost?: string; blocker?: string; unfit?: Hero } {
  const ids = [...r.fighters.keys()];
  // Look at both sides before adjudicating. When blocks arrive together there is no unique conceding player.
  const blockers = ids.filter((id) => {
    const h = look(id)?.hero;
    return h && social(h)?.blocks.some((p) => ids.includes(p.id));
  });
  if (blockers.length === 1) return { blocker: blockers[0] };
  if (blockers.length > 1) r.aborted = true;
  for (const id of ids) {
    if (r.aborted || r.result) break;
    const c = look(id);
    if (!c?.hero || !may(c.hero)) {
      r.aborted = true;
      return { unfit: c?.hero };
    }
    if (c.session) away.delete(id);
    else {
      const since = away.get(id) ?? r.z.t;
      away.set(id, since);
      if (r.z.t - since >= patience) return { lost: id };
    }
  }
  return {};
}
