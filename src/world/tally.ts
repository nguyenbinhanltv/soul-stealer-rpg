/** What became of the blows of a match. The server only says who has won, so the page counts along with the frames it is
 * sent anyway. A match has two kinds of blow: the plain one, and whatever the second button does, or any skill where both have
 * all of theirs. */
import { isDown } from './moves';
import { terms } from './bouts';
import { isWay, ways } from './crafts/sword';
import type { Frame, Pose } from './protocol';
import type { Outcome } from './versus';

export type Count = { hit: number; parried: number; dodged: number; damage: number };
export type Blows = { plain: Count; second: Count };
/** `mine`: what the player has struck with, and what became of it at the other one. */
export type Counted = { id: string; mine: Blows; theirs: Blows };
/** `under`: it has begun to strike and met nobody so far. */
type Strike = { at: number; by: string; second: boolean; under?: true };
type Both = { mine?: Strike; theirs?: Strike };

const none = (): Count => ({ hit: 0, parried: 0, dodged: 0, damage: 0 });
const nothing = (): Blows => ({ plain: none(), second: none() });
export const thrown = ({ hit, parried, dodged }: Count) => hit + parried + dodged;
/** Ticks between two frames. With more than that one is missing, and nobody knows what was in it. */
const step = 4;
/** What goes on striking by itself, whatever he turns to meanwhile. */
const alone = new Set(['wheel', 'grand', 'unseal', 'quake', 'moon', 'thunder', 'star']);
/** What somebody does instead of a blow, and how long it takes. */
const instead: Record<string, number> = { dash: terms.dash.total, guard: 15 };

export class Tally {
  private counted?: Counted;
  private whole = false;
  /** How many rounds it has seen begin, and whether frames may be missing since the last one. */
  private rounds = 0;
  private cut = false;
  private last = 0;
  /** A round was being fought when it was heard of last. */
  private live = false;
  private readonly coming: Both = {};
  /** Another connection than before. Whoever is taken home after a match gets one too, and then nothing was missed. */
  miss() {
    if (this.live) this.whole = false;
    this.cut = true;
  }
  /** The blows of this match, if all of it was seen. */
  of({ id, rounds }: Pick<Outcome, 'id' | 'rounds'>) {
    return this.whole && this.counted?.id === id && this.rounds >= rounds.length ? this.counted : undefined;
  }
  take({ tick, duel, events }: Pick<Frame, 'tick' | 'duel' | 'events'>, me: Pose | undefined, foe: Pose | undefined) {
    if (!duel?.arena) {
      this.live = false;
      return;
    }
    if (this.counted?.id !== duel.id) {
      this.counted = { id: duel.id, mine: nothing(), theirs: nothing() };
      // Whoever comes back in the middle of it has not seen how it began.
      this.whole = duel.round === 1 && duel.count > 0;
      this.live = false;
      this.rounds = 0;
    } else if (this.cut || (this.live && tick - this.last > step)) this.whole = false;
    this.cut = false;
    if (!me || !foe) this.whole = false;
    else {
      const live = !duel.count && duel.left > 0 && me.hp > 0 && foe.hp > 0,
        under: Both = {};
      if (this.live) {
        const { mine, theirs } = this.coming;
        // Of a hit and of a parry the frame says whose they are: they belong to the one who was struck.
        const at = (remote: boolean) => events.filter((e) => !!e.remote === remote);
        if (duel.strokes) {
          under.mine = this.settleAll(this.counted.mine, mine, me, theirs, at(true), tick, duel.left > 0, live);
          under.theirs = this.settleAll(this.counted.theirs, theirs, foe, mine, at(false), tick, duel.left > 0, live);
        } else {
          this.settle(this.counted.mine, mine, me, theirs, at(true), tick, duel.left > 0);
          this.settle(this.counted.theirs, theirs, foe, mine, at(false), tick, duel.left > 0);
        }
      }
      this.live = live;
      if (this.live) this.rounds = duel.round ?? 1;
      this.coming.mine = this.live ? (strikeOf(me, tick) ?? under.mine) : undefined;
      this.coming.theirs = this.live ? (strikeOf(foe, tick) ?? under.theirs) : undefined;
    }
    this.last = tick;
  }
  /** A skill strikes more than once, and long after he has turned to something else. So everything that hits or is parried counts,
   * and only a blow that he strikes himself can be dodged: a beat of a circle in which nobody stands is none. One that carries him
   * along is given back as long as it may still meet somebody and the fight goes on. */
  private settleAll(blows: Blows, strike: Strike | undefined, by: Pose, answer: Strike | undefined, events: Frame['events'], tick: number, open: boolean, live: boolean) {
    const due = strike && strike.at <= tick ? strike : undefined;
    let met = false;
    for (const { type, skill, amount = 0 } of events) {
      if (type !== 'hit' && type !== 'parry') continue;
      const count = blows[skill ? 'second' : 'plain'];
      met ||= !!skill === due?.second && (!skill || skill === due.by || !alone.has(skill));
      if (type === 'parry') count.parried++;
      else {
        count.hit++;
        count.damage += amount;
      }
    }
    // Where a circle of the other one may have thrown him out of it, there is no blow of hers to go by.
    if (!due || met || !(due.under || (open && by.hp && !isDown(by.anim) && !given(due, by, answer)))) return;
    if (live && tick < due.at + (isWay(due.by) ? ways[due.by].to - ways[due.by].from : 0)) return { ...due, under: true as const };
    blows[due.second ? 'second' : 'plain'].dodged++;
  }
  private settle(blows: Blows, strike: Strike | undefined, by: Pose, answer: Strike | undefined, events: Frame['events'], tick: number, open: boolean) {
    if (!strike || strike.at > tick) return;
    const count = blows[strike.second ? 'second' : 'plain'],
      hit = events.find((e) => e.type === 'hit');
    if (hit) {
      count.hit++;
      count.damage += hit.amount ?? 0;
    } else if (events.some((e) => e.type === 'parry')) count.parried++;
    // When the time is up, what was still on its way never lands.
    else if (open && !given(strike, by, answer)) count.dodged++;
  }
}
/** The blow that somebody has begun. */
function strikeOf({ warn, anim }: Pose, tick: number): Strike | undefined {
  return warn > tick ? { at: warn, by: anim, second: !anim.startsWith('slash') } : undefined;
}
/** Whether a blow never came, because he did something else first or was thrown out of it. */
function given({ at }: Strike, by: Pose, answer?: Strike) {
  const { anim, until, hp } = by;
  if (Object.hasOwn(instead, anim)) return until - instead[anim] <= at;
  return (!hp || isDown(anim)) && !!answer && answer.at < at;
}
