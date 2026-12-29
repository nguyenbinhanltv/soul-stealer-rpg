import { requireRule } from '../../src/world/build';
import { HZ } from '../../src/world/protocol';
import type { Arms } from './referee';

export type Offer = Arms & { from: string; until: number; even: boolean };
type Choice = Arms & { key: string; until: number };

/** Who has asked whom, and whose flag is up for whoever comes next. The ring and the arena keep it the same way. */
export class Challenges {
  readonly offers = new Map<string, Offer>();
  readonly flags = new Map<string, Choice>();
  private last = new Map<string, number>();
  clear(id: string) {
    this.flags.delete(id);
    this.offers.delete(id);
    for (const [i, o] of this.offers) if (o.from === id) this.offers.delete(i);
  }
  forget(id: string) {
    this.clear(id);
    this.last.delete(id);
  }
  /** Who has not answered this one yet. */
  asked(id: string) {
    return [...this.offers].find(([, o]) => o.from === id)?.[0];
  }
  /** Finds another flag of the same kind, or puts up the own one. */
  meet(id: string, key: string, arms: Arms, t: number, fits: (id: string) => boolean): [string, Arms] | undefined {
    this.clear(id);
    const found = [...this.flags].find(([who, f]) => f.key === key && fits(who));
    if (!found) this.flags.set(id, { key, ...arms, until: t + 60 * HZ });
    return found;
  }
  invite(id: string, who: string, arms: Arms, even: boolean, t: number) {
    requireRule(
      !this.offers.has(who) && t - (this.last.get(id) ?? -10000) >= 10 * HZ,
      'Đã có lời mời hoặc cần chờ 10 giây',
    );
    this.clear(id);
    this.offers.set(who, { from: id, until: t + 30 * HZ, even, ...arms });
    this.last.set(id, t);
  }
  /** Whether the other one has asked for the very same already. Whoever then asks as well has said yes. */
  crossed(id: string, who: string | undefined, even: boolean, t: number) {
    const o = this.offers.get(id);
    return !!o && o.from === who && o.even === even && o.until > t;
  }
  accept(id: string, who: string, t: number) {
    const o = this.offers.get(id);
    requireRule(o && o.from === who && o.until > t, 'Lời mời đã hết');
    return o;
  }
}
