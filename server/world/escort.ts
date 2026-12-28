import { blocked } from '../../src/world/community';
import type { Fighter } from '../../src/world/hits';
import { distance, origin, places } from '../../src/world/shore';
import { canLead } from './guilds';

type Walker = { p: Fighter; parked?: Fighter; frozen: string };
/** Metres between two who walk together, and the seconds they may lose sight of each other. */
const beside = 14,
  patience = 10;
const afoot = ({ p, parked, frozen }: Walker) => p.session && !p.dead && p.hp > 0 && !parked && !frozen && !p.trip;

/** Sees who of a guild walks with a newcomer from the dock to the shrine. It looks once a second and writes nothing.
 * The thanks are given with the first touch of the shrine, in one transaction with it. */
export class Escort {
  /** For each newcomer the guides who were with them at the dock, and the seconds each has been out of sight. */
  private walks = new Map<string, Map<string, number>>();
  constructor(private people: ReadonlyMap<string, Walker>) {}
  private with(id: string, c: Walker, guide: string) {
    const g = this.people.get(guide);
    return !!g && guide !== id && afoot(g) && distance(g.p, c.p) <= beside;
  }
  step(now: number) {
    for (const id of this.walks.keys()) if (!this.people.has(id)) this.walks.delete(id);
    for (const [id, c] of this.people) {
      if (c.p.hero.quests.includes('shrine') || !afoot(c)) {
        this.walks.delete(id);
        continue;
      }
      let walk = this.walks.get(id);
      if (walk)
        for (const [who, apart] of walk)
          if (this.with(id, c, who)) walk.set(who, 0);
          else if (apart >= patience) walk.delete(who);
          else walk.set(who, apart + 1);
      if (distance(c.p, origin) >= beside) continue;
      for (const [who, g] of this.people)
        if (this.with(id, c, who) && canLead(g.p.hero, now) && !blocked(c.p.hero, id, g.p.hero, who)) {
          if (!walk) this.walks.set(id, (walk = new Map()));
          walk.set(who, 0);
        }
    }
  }
  /** Who has come along to the shrine with them. Of several it is the closest. */
  guide(id: string) {
    const c = this.people.get(id);
    if (!c) return;
    const far = (who: string) => distance(this.people.get(who)!.p, c.p);
    return [...(this.walks.get(id)?.keys() ?? [])]
      .filter((who) => this.with(id, c, who) && distance(this.people.get(who)!.p, places.shrine) <= beside)
      .sort((a, b) => far(a) - far(b))[0];
  }
}
