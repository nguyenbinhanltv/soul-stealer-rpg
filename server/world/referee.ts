import { social } from '../../src/world/community';
import { requireRule, type Family, type Hero } from '../../src/world/build';
import { HZ } from '../../src/world/protocol';
import type { Spar } from './spar';

/** What somebody takes into a match, and on what kind of device. */
export type Arms = { blade: Family; touch?: boolean };
const order = /^vs:(open|war|sub|invite|accept):(slash|crush|pierce)(?::([a-f0-9-]{1,36}))?(?::(even|ranked))?(?::(touch|desk))?$/;
/** The words of a challenge are the same at the ring and in the arena. */
export function parseOrder(arg: string) {
  const m = order.exec(arg);
  requireRule(m, 'refusals.chooseArms');
  const arms: Arms = { blade: m[2] as Family, touch: m[5] ? m[5] === 'touch' : undefined };
  return {
    what: m[1] as 'open' | 'war' | 'sub' | 'invite' | 'accept',
    who: m[3],
    ...{ even: m[4] === 'even', ranked: m[4] === 'ranked' },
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
