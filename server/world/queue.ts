import { HZ } from '../../src/world/protocol';
import { searching } from '../../src/world/versus';
import type { Arms } from './referee';

/** Somebody who looks for an opponent. */
export type Wait = {
  since: number;
  arms: Arms;
  /** Both fight with the plain numbers of their calling, so it does not matter how strong they are. */
  even: boolean;
  /** For a place in the ranking, and so only against somebody who wants that too. */
  ranked?: true;
  /** Takes a match of the other kind too, with equal numbers or without. */
  both?: true;
  /** Who is in the same party at this moment, and so never the stranger that is looked for. */
  party: string[];
  /** Whom this one did not want, or who did not want them. Until the end of this search they are not brought together again. */
  refused: Set<string>;
  /** Who has not answered in time, and until when nobody puts the same question again. It may have reached them while they
   * were looking elsewhere. */
  missed: Map<string, number>;
  /** Since when their connection is lost. */
  lost?: number;
};
/** What the queue has to know about somebody at this moment. */
export type Seeker = {
  rating: number;
  /** The same on the ladder of equal numbers. */
  fair: number;
  might: number;
  /** Has a connection. Without one nobody is matched, and after a while they are not looking any more. */
  session: boolean;
  /** Can begin at once. */
  ready: boolean;
  /** Has something to do meanwhile, so no question is put to them. */
  busy: boolean;
};
type Offer = { who: string; until: number; yes?: true };
/** For so many seconds a search waits for a lost connection, and a question for its answer. */
const patience = 10,
  answers = 20,
  /** And for so many the two are left alone when one of them has not answered. */
  silence = 30;
/** By how many hundredths the stronger one may be ahead for somebody who has waited since then. */
export const reach = ({ since }: Pick<Wait, 'since'>, t: number) =>
  t - since >= searching.widens * HZ ? searching.far : searching.near;
const gap = (a: number, b: number) => (100 * Math.abs(a - b)) / Math.min(a, b);

/** Whether two who look would fight with equal numbers: as both want it, or as the one does who takes only that. Where both take
 * either it goes by who has waited longer. Nothing if it is never a match. */
export function evenFor(x: Wait, y: Wait): boolean | undefined {
  if (x.ranked !== y.ranked) return;
  if (x.even === y.even) return x.even;
  if (x.both && y.both) return (y.since < x.since ? y : x).even;
  return x.both ? y.even : y.both ? x.even : undefined;
}

/** Who looks for an opponent in the arena, and who is brought together. It only decides. The arena begins the matches, and
 * whoever begins one is taken out of here. */
export class Queue {
  readonly waits = new Map<string, Wait>();
  /** Who is asked whether they want somebody further away. Both sides are in here, or neither. */
  readonly offers = new Map<string, Offer>();
  constructor(
    private readonly look: (id: string) => Seeker | undefined,
    private readonly fits: (a: string, b: string) => boolean,
  ) {}
  seek(id: string, wait: Pick<Wait, 'arms' | 'even' | 'ranked' | 'both' | 'party'>, t: number) {
    this.stop(id);
    this.waits.set(id, { ...wait, since: t, refused: new Set(), missed: new Map() });
  }
  /** Goes on with a search whose match came to nothing, as if it had never been interrupted. */
  resume(id: string, wait: Wait) {
    this.waits.set(id, wait);
  }
  /** Their party has changed while they were looking. Two friends who join it now have not found each other by chance, so a
   * question that waits for their answer is taken back at the next look. */
  joined(id: string, party: string[]) {
    const wait = this.waits.get(id);
    if (wait) wait.party = party;
  }
  stop(id: string) {
    this.waits.delete(id);
    this.withdraw(id);
  }
  private withdraw(id: string) {
    const offer = this.offers.get(id);
    this.offers.delete(id);
    if (offer) this.offers.delete(offer.who);
  }
  refuse(a: string, b: string) {
    this.waits.get(a)?.refused.add(b);
    this.waits.get(b)?.refused.add(a);
    this.withdraw(a);
  }
  /** The question has run out. Nobody has said no, so later it is put once more, unless somebody nearer has come. */
  private miss(a: string, b: string, t: number) {
    this.waits.get(a)?.missed.set(b, t + silence * HZ);
    this.waits.get(b)?.missed.set(a, t + silence * HZ);
    this.withdraw(a);
  }
  /** The answer to the question. It takes two to agree, and one to end it. */
  answer(id: string, yes: boolean) {
    const offer = this.offers.get(id);
    if (!offer) return false;
    if (yes) offer.yes = true;
    else this.refuse(id, offer.who);
    return true;
  }
  /** Whether these two could ever be matched in this search, however strong they are. */
  private suits(a: string, b: string) {
    const x = this.waits.get(a)!,
      y = this.waits.get(b)!;
    return (
      evenFor(x, y) !== undefined &&
      !x.refused.has(b) &&
      !y.refused.has(a) &&
      !x.party.includes(b) &&
      !y.party.includes(a) &&
      this.fits(a, b)
    );
  }
  /** Looks everybody over. Returns who has to be told that the search has ended without them. */
  sweep(t: number): string[] {
    const gone: string[] = [];
    for (const [id, wait] of this.waits) {
      const now = this.look(id);
      if (now?.session) wait.lost = undefined;
      else wait.lost ??= t;
      if (now && (wait.lost === undefined || t - wait.lost < patience * HZ)) continue;
      this.stop(id);
      gone.push(id);
    }
    for (const [id, { who, until }] of this.offers) {
      const both = [id, who].map((i) => this.look(i));
      if (!both.every((b) => b?.ready && !b.busy) || !this.suits(id, who)) this.withdraw(id);
      else if (until <= t && !(this.offers.get(id)?.yes && this.offers.get(who)?.yes)) this.miss(id, who, t);
    }
    return gone;
  }
  /** The pairs whose match can begin now. Whoever has waited longest has the first choice: the nearest in rating, then in
   * strength. Neither side ever meets somebody outside what their own search has reached. A pair that finds no room free is
   * brought together again the next time. */
  match(t: number): [string, string][] {
    const found: [string, string][] = [],
      seekers = [...this.waits]
        .map(([id, wait]) => ({ id, wait, ...this.look(id)! }))
        .filter((s) => s.ready && s.session)
        .sort((a, b) => a.wait.since - b.wait.since),
      taken = new Set<string>();
    const take = (a: string, b: string) => {
      found.push([a, b]);
      taken.add(a).add(b);
    };
    for (const [id, { who, yes }] of this.offers)
      if (yes && this.offers.get(who)?.yes && !taken.has(id)) take(id, who);
    const nearest = (a: (typeof seekers)[0], from: number, open: (b: (typeof seekers)[0], apart: number) => boolean) => {
      let best: (typeof seekers)[0] | undefined,
        [rated, near] = [Infinity, Infinity];
      for (let i = from; i < seekers.length; i++) {
        const b = seekers[i];
        if (taken.has(b.id)) continue;
        const even = evenFor(a.wait, b.wait),
          apart = even ? 0 : gap(a.might, b.might),
          far = even ? Math.abs(a.fair - b.fair) : Math.abs(a.rating - b.rating);
        if (far > rated || (far === rated && apart >= near) || !open(b, apart) || !this.suits(a.id, b.id)) continue;
        [best, rated, near] = [b, far, apart];
      }
      return best;
    };
    for (const [i, a] of seekers.entries()) {
      if (taken.has(a.id)) continue;
      // A hair more, or what is written on the screen as the last one within reach would not be.
      const best = nearest(a, i + 1, (b, apart) => apart <= Math.min(reach(a.wait, t), reach(b.wait, t)) + 1e-9);
      if (best) take(a.id, best.id);
    }
    // Whoever is left has nobody near. Two who have waited long enough are asked whether they want each other all the same.
    const asks = (s: (typeof seekers)[0]) =>
      !s.busy && !taken.has(s.id) && !this.offers.has(s.id) && reach(s.wait, t) === searching.far;
    for (const [i, a] of seekers.entries()) {
      if (!asks(a)) continue;
      const best = nearest(a, i + 1, (b) => asks(b) && (a.wait.missed.get(b.id) ?? 0) <= t);
      if (!best) continue;
      const until = t + answers * HZ;
      this.offers.set(a.id, { who: best.id, until }).set(best.id, { who: a.id, until });
    }
    return found;
  }
}
