import { useEffect, useRef, useState } from 'react';
import { serverNow } from '../../net/world';
import type { Family, Hero } from '../../world/build';
import type { ArenaView, Outcome } from '../../world/versus';
import { sideOf } from '../WorldBout';
import { answerTo, termsOf } from '../WorldRivals';

/** How long an invitation stands, in seconds. */
const patience = 30;
/** Nobody can be asked for a moment after a match. Whoever still cannot be so many milliseconds later has left, is in
 * another match or takes no invitations. The page is not told which. */
const grace = 2500;
/** With so many others there, the list no longer names everybody. */
const listed = 12;

export type Rematch =
  | { is: 'open' | 'barred' }
  /** They have asked, and only have to be answered. Their terms can be others than those of the last match. */
  | { is: 'asked'; again: boolean }
  /** Asked for already, but both still have to rest. */
  | { is: 'resting'; seconds: number }
  | { is: 'sent'; seconds: number };

type Terms = {
  last: Outcome;
  me: string;
  hero: Hero;
  view?: ArenaView;
  /** Said after the blade of an order, for the statistics. */
  device: string;
  /** How well the last shadow played. */
  level: string;
  send: (s: string) => void;
};
/** One press asks for another match with the same blade, as the same class and on the same terms, however long both still have to
 * rest. */
export function useRematch({ last, me, hero, view, device, level, send }: Terms): [Rematch, blade: Family, press: () => void] {
  const side = sideOf(last, me),
    foe = last.sides[1 - side],
    blade = last.blades[side],
    terms = { even: !!last.even, calling: last.sides[side].calling },
    now = serverNow(),
    until = hero.journey?.record?.protection ?? 0,
    rests = until > now;
  const [wanted, want] = useState(false),
    sent = useRef(0);
  const out = view?.out?.name === foe.name,
    asks = view?.from?.id === foe.id,
    again = asks && !!view!.from!.even === !!last.even,
    peers = view?.peers ?? [],
    barred = !last.shade && !rests && !out && !asks && now - until > grace && peers.length < listed && !peers.some((p) => p.id === foe.id);
  const invite = () => {
    want(false);
    sent.current = now;
    send(`vs:invite:${blade}:${foe.id}${termsOf(hero, terms)}${device}`);
  };
  const accept = () => {
    want(false);
    send(`vs:accept:${blade}:${foe.id}${answerTo(hero, { ...terms, even: !!view?.from?.even })}${device}`);
  };
  // If they have asked for the same meanwhile, both have said yes. Otherwise a moment is added, because the server counts
  // the rest to the millisecond and the two of them need not end in the same one.
  const due = wanted && (again || (!asks && now - until > 400));
  useEffect(() => {
    if (due) again ? accept() : barred ? want(false) : invite();
  }, [due]);
  const press = () => {
    if (last.machine) return send(`vs:machine:${blade}${termsOf(hero, terms)}${device}`);
    if (last.shade) return send(`vs:shade:${blade}:${level}${device}`);
    if (asks) return accept();
    if (out) return send('vs:decline');
    if (rests) return want(!wanted);
    invite();
  };
  const seconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000));
  const is: Rematch = asks
    ? { is: 'asked', again }
    : out
      ? { is: 'sent', seconds: Math.min(patience, seconds(sent.current + patience * 1000 - now)) }
      : wanted
        ? { is: 'resting', seconds: seconds(until - now) }
        : { is: barred ? 'barred' : 'open' };
  return [is, blade, press];
}
