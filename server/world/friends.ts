import { requireRule, type Family, type Hero } from '../../src/world/build';
import { blocked, reachable, social } from '../../src/world/community';
import type { Calling } from '../../src/world/callings';
import { classFor } from '../../src/world/journey';
import { HZ } from '../../src/world/protocol';
import { say, type Saying } from '../../src/world/say';
import { readyToFight, rival, type Friend, type FriendsView, type Rival } from '../../src/world/versus';
import { Challenges } from './challenges';
import { bare, type Arms } from './referee';
import type { Pact } from './region';

/** Somebody who plays now, as the gateway knows them. */
export type Present = {
  id: string;
  hero: Hero;
  /** Has a page open and is not on the way from one place to another. */
  here: boolean;
  arena: boolean;
  duel: boolean;
  /** Is on a run, or waits for one to begin. */
  engaged: boolean;
  party: string[];
};
export type Call = { ids: [string, string]; pact: Pact };
const order = /^(ask|yes):(slash|crush|pierce):([a-f0-9-]{1,36})(?::(even)(?::(sword|fist|seal))?)?(?::(touch|desk))?$/;
/** The invitations count in ticks everywhere. The gateway has none, so it takes the clock on the wall. */
const ticks = () => Math.floor((Date.now() * HZ) / 1000);

/** Asks a friend for a match in the arena, wherever the two are. Friends are guild mates, who are told about each other
 * anyway, and whoever is in the same party. Two of one party may do this, unlike at the ring or in the queue: it is asked for
 * by name, and the match counts for nothing but itself. */
export class Friends {
  private readonly asking = new Challenges();
  private readonly cards = new WeakMap<Hero, Rival>();
  constructor(
    private readonly look: (id: string) => Present | undefined,
    private readonly everybody: () => Iterable<Present>,
  ) {}
  private card({ id, hero }: Present) {
    let card = this.cards.get(hero);
    if (!card) this.cards.set(hero, (card = rival(id, hero)));
    return card;
  }
  private close(a: Present, b: Present) {
    const guild = social(a.hero)?.guild?.id;
    return a.party.includes(b.id) || (!!guild && guild === social(b.hero)?.guild?.id);
  }
  private free(p?: Present): p is Present {
    return !!p && p.here && !p.duel && !p.engaged && readyToFight(p.hero, Date.now(), 'arena');
  }
  /** Everything that ends an invitation. */
  private stands(from: Present | undefined, to: Present | undefined): from is Present {
    return this.free(from) && this.free(to) && !blocked(from.hero, from.id, to.hero, to.id);
  }
  forget(id: string) {
    this.asking.forget(id);
  }
  /** Drops every invitation that has run out or can lead nowhere any more. */
  sweep() {
    for (const [id, { from, until }] of this.asking.offers)
      if (until <= ticks() || !this.stands(this.look(from), this.look(id))) this.asking.offers.delete(id);
  }
  /** Asks, answers or takes it back. Returns the match that both have agreed on, or whom to tell what. */
  action(me: Present, arg: string): Call | { tell: string; said: Saying } | undefined {
    const t = ticks();
    if (arg === 'no') return void this.asking.clear(me.id);
    const m = order.exec(arg);
    requireRule(m, 'refusals.chooseArms');
    const [, what, blade, who, even, calling, device] = m,
      arms: Arms = {
        ...{ blade: blade as Family, touch: device ? device === 'touch' : undefined },
        ...(calling && { calling: calling as Calling }),
      },
      other = this.look(who);
    requireRule(readyToFight(me.hero, Date.now(), 'arena'), 'refusals.duelNeeds');
    requireRule(!me.duel, 'refusals.fighting');
    requireRule(!me.engaged, 'refusals.leaveQueue');
    if (what === 'yes') {
      const offer = this.asking.accept(me.id, who, t);
      requireRule(this.stands(other, me), 'refusals.duelOther');
      for (const id of [who, me.id]) this.asking.clear(id);
      return { ids: [who, me.id], pact: { ids: [who, me.id], arms: [bare(offer), arms], even: offer.even } };
    }
    const muted = !!other && !!social(other.hero)?.muted.includes(me.id);
    requireRule(
      other && this.close(me, other) && !muted && reachable(me.hero, me.id, other.hero, who) && this.stands(me, other),
      'refusals.duelOther',
    );
    this.asking.invite(me.id, who, arms, !!even, t);
    return { tell: who, said: say(even ? 'tidings.friendAsksEven' : 'tidings.friendAsks', { who: me.hero.name }) };
  }
  view(me: Present): FriendsView {
    const { offers } = this.asking,
      offer = offers.get(me.id),
      from = offer && this.look(offer.from),
      out = this.asking.asked(me.id);
    return {
      friends: [...this.everybody()]
        .filter((b) => b.id !== me.id && b.here && this.close(me, b) && !blocked(me.hero, me.id, b.hero, b.id))
        .map((b): Friend => ({
          ...this.card(b),
          ...(b.arena && { arena: true }),
          ...(me.party.includes(b.id) && { party: true }),
          ...(!this.free(b) && { busy: true }),
        })),
      ...(from && { from: { ...this.card(from), ...(offer.even && { even: true, calling: classFor(from.hero, offer.calling) }) } }),
      ...(out && { out: { name: this.look(out)!.hero.name, ...(offers.get(out)!.even && { even: true }) } }),
    };
  }
}
