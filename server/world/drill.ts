import { tried, untested, type Line, type Slot } from '../../src/world/workshop';
import { say, type Said } from '../../src/world/say';
import { wantsField, type FieldEvent } from '../../src/world/journey';
import { requireRule } from '../../src/world/rules';
import { HZ } from '../../src/world/protocol';
import { distance, places } from '../../src/world/shore';
import type { Fighter } from '../../src/world/hits';
import { equip, type Zone } from '../../src/world/zone';

export const drillTime = 30 * HZ;
/** So many blows of the dummy in a row, each guarded or dodged. */
export const pureRow = 5;
/** Past this the next road begins, and whatever is tried stays behind. */
const reach = 6;
type Drill = { p: Fighter; set: number; line?: { slot: Slot; tone: Line }; row: number };

/** What the dummy offers beside plain training: an engraving that is not paid for yet, and the test without a hit.
 * An engraving changes the numbers of the fighter in this region and never the hero, so nothing of it can be saved,
 * and every other fight is set up from the hero. */
export class Drills {
  private at = new Map<string, Drill>();
  constructor(
    private zone: Zone,
    private notify: (id: string, said: Said) => void,
  ) {
    zone.drill = (p, answered) => this.blow(p, answered);
  }
  /** 'train', 'train:pure' or 'train:<slot>:<engraving>'. */
  start(p: Fighter, arg: string) {
    const t = this.zone.t,
      line = /^train:(weapon|charm):(wide|light)$/.exec(arg);
    requireRule(arg === 'train' || arg === 'train:pure' || line, 'refusals.badDrill');
    requireRule(arg === 'train' || (p.combat <= t && p.immune <= t), 'refusals.waitBeat');
    this.stop(p.id);
    let drill: Drill | undefined;
    if (line) {
      drill = { p, set: p.hero.active, line: { slot: line[1] as Slot, tone: line[2] as Line }, row: 0 };
      requireRule(this.wear(drill), 'refusals.trySlot');
    } else if (arg === 'train:pure') {
      requireRule(untested(p.hero).length, 'refusals.pureNeeds');
      drill = { p, set: p.hero.active, row: 0 };
    }
    if (drill) this.at.set(p.id, drill);
    p.train = t + drillTime;
    p.hp = Math.min(p.max, 90);
    this.notify(
      p.id,
      line
        ? say('lessons.trying', { engraving: say(line[2] === 'wide' ? 'lessons.wide' : 'lessons.light') })
        : drill
          ? say('lessons.pureStarts', { n: pureRow })
          : say('lessons.drillStarts'),
    );
  }
  private wear({ p, line }: Drill) {
    const own = p.hero,
      copy = tried(own, line!.slot, line!.tone);
    if (!copy) return false;
    equip(p, copy);
    p.hero = own;
    return true;
  }
  /** The hero has just been replaced, by a purchase or by something won here. The numbers are the real ones again. */
  renew(p: Fighter) {
    const d = this.at.get(p.id);
    if (!d?.line || d.p !== p) return;
    if (p.hero.active !== d.set || !this.wear(d)) this.stop(p.id);
  }
  stop(id: string, why?: Said) {
    const d = this.at.get(id);
    if (!this.at.delete(id)) return;
    if (d!.line) equip(d!.p, d!.p.hero);
    if (why) this.notify(id, why);
  }
  private blow(p: Fighter, answered: boolean) {
    const d = this.at.get(p.id);
    if (!d || d.line || d.p !== p) return;
    if (!answered) {
      if (d.row) this.notify(p.id, say('lessons.pureBroken'));
      d.row = 0;
      return;
    }
    if (++d.row < pureRow) return this.notify(p.id, say('lessons.pureRow', { n: d.row, all: pureRow }));
    this.at.delete(p.id);
    const z = this.zone;
    const e: FieldEvent = { id: p.id, kind: 'pure', source: z.epoch + '/' + z.area + '/pure/' + z.t };
    if (p.session && wantsField(p.hero, e)) z.settlements.push({ grants: {}, field: [e] });
  }
  step() {
    const z = this.zone;
    for (const [id, { p, set, line }] of this.at) {
      const here = z.people.get(id) === p && p.session && !p.dead && !p.trip;
      const near = distance(p, places.dummy) <= reach;
      if (here && near && p.train > z.t && p.combat <= z.t && p.hero.active === set) continue;
      this.stop(id, here ? say(line ? 'lessons.tryOver' : 'lessons.drillOver') : undefined);
    }
  }
}
