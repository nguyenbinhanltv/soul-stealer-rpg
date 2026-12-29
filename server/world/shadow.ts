import { numbersOf, type Numbers } from '../../src/world/bouts';
import { current, strength, type Hero, type Weapon } from '../../src/world/build';
import { callingOf } from '../../src/world/callings';
import { blocked, social } from '../../src/world/community';
import type { Fighter } from '../../src/world/hits';
import { HZ, key, neutral } from '../../src/world/protocol';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { drawnAt, threatened } from '../../src/world/telegraph';
import { corner, ringRadius, wearing, type Corner, type Level } from '../../src/world/versus';
import type { Arms } from './referee';
import type { Entrant, Spar } from './spar';

/** How somebody plays. Every number is a guess at people, so only how the callings compare means anything. */
export type Hand = {
  /** Ticks until he acts on what he sees. */
  sees: number;
  /** How often he answers a blow with a guard or a dash, and by how many ticks his guard is off. */
  guards: number;
  dashes: number;
  off: number;
  /** Metres he likes to keep while his second button rests. */
  keeps: number;
  /** How uneven he is. By this share he reacts sooner or later to each blow and keeps more or less distance after each of his
   * own. Up to four times that share of a metre he comes nearer than he must before he presses a button, and of his own
   * reaction he is late to notice that the second one has rested. Without it he is a clock, and two clocks fall into step:
   * then a hundredth in the table of a calling, which nobody would notice, decides who wins, and two of the same calling press
   * the same button in the same tick, pass each other every time and end at nothing to nothing. */
  varies?: number;
};
export const hands: Record<Level, Omit<Hand, 'keeps'>> = {
  new: { sees: 24, guards: 0.12, dashes: 0.1, off: 7 },
  used: { sees: 17, guards: 0.3, dashes: 0.2, off: 4 },
  good: { sees: 13, guards: 0.45, dashes: 0.3, off: 2.5 },
};
/** The distances somebody can keep: within reach of a blow, just out of it, and within reach of the second button only. */
export const distances = [1.7, 4.5, 8.5];
/** How uneven the players of the arena are, see `Hand`. */
export const uneven = 0.25;
/** The hand of a shadow for one round. The next one it may play from another distance. */
export const handOf = (level: Level, roll: () => number): Hand => ({
  ...hands[level],
  keeps: distances[Math.floor(roll() * distances.length)],
  varies: uneven,
});

/** Plays one side of a match, with the same buttons as a player and no more than one can see. The matches that the numbers of
 * the callings were found with are played by two of these, see tests/world/duels.ts. */
export class Mind {
  private seen = 0;
  private plan?: { at: number; what: 'guard' | 'dash' };
  private turn: number;
  private ready = 0;
  private sees: number;
  private keeps: number;
  private waits = 0;
  private late = 0;
  constructor(
    private readonly p: Fighter,
    private readonly foe: Fighter,
    private readonly own: Pick<Numbers, 'far' | 'near'>,
    private readonly hand: Hand,
    private readonly roll: () => number,
  ) {
    this.turn = roll() < 0.5 ? 1 : -1;
    this.sees = hand.sees;
    this.keeps = hand.keeps;
  }
  /** Nothing is rolled for somebody who plays like a clock. */
  private about(n: number) {
    const { varies } = this.hand;
    return varies ? n * (1 + varies * (2 * this.roll() - 1)) : n;
  }
  loosen() {
    const { varies, keeps, sees } = this.hand;
    if (!varies) return;
    this.keeps = this.about(keeps);
    this.waits = 4 * varies * this.roll();
    this.late = Math.round(4 * varies * this.roll() * sees);
  }
  /** Presses what this one presses in the tick that is about to be played. */
  act(r: Spar) {
    const { p, foe, own, hand, roll } = this,
      t = r.z.t + 1,
      d = distance(p, foe);
    p.input = neutral();
    p.lastInput = r.z.t;
    if (t <= r.begins) return;
    if (foe.warn > t && foe.warn !== this.seen) {
      this.seen = foe.warn;
      this.sees = this.about(hand.sees);
      const x = roll(),
        noise = (roll() + roll() + roll() - 1.5) * 1.6 * hand.off;
      this.plan =
        x < hand.guards
          ? { at: foe.warn - 6 + Math.round(noise), what: 'guard' }
          : x < hand.guards + hand.dashes
            ? { at: foe.warn - 7 + Math.round(noise), what: 'dash' }
            : undefined;
    }
    const alarmed = foe.warn > t && t - (foe.warn - 40) >= this.sees,
      close = threatened(foe, p, true);
    let to = 0,
      go = false;
    if (alarmed && close && !p.warn) {
      // Whoever sees it walks out, straight away from a blow and by the shortest way out of a line or a circle.
      go = true;
      const heavy = foe.anim !== 'slash_1';
      if (heavy && foe.calling === 'seal') {
        const c = drawnAt(foe);
        to = distance(c, p) > 0.1 ? toward(c, p) : toward(foe, p) + this.turn;
      } else if (heavy && foe.calling === 'fist') to = foe.face + (this.turn * Math.PI) / 2;
      else to = toward(foe, p);
    } else {
      const rests = p.cast - t > 0.6 * HZ,
        want = rests ? this.keeps : Math.min(this.keeps, own.far - this.waits - 0.5);
      go = Math.abs(d - want) > 0.4;
      to = d > want ? toward(p, foe) : toward(foe, p);
      if (!go && roll() < 0.02) this.turn *= -1;
      if (!go) {
        go = true;
        to = toward(p, foe) + (this.turn * Math.PI) / 2;
      }
    }
    // Nobody walks into the rope: along it instead.
    const next: Point = offset(p, to, 0.8);
    if (distance(next, r.center) > ringRadius - 1) {
      const out = toward(r.center, p),
        turn = Math.sin(to - out) >= 0 ? 1 : -1;
      to = out + turn * 1.75;
    }
    if (go) Object.assign(p.input, { x: Math.sin(to), z: Math.cos(to) });
    if (this.plan && t >= this.plan.at) {
      if (this.plan.what === 'guard') p.input.keys = key.slash;
      else if (close && t >= p.dash) {
        p.input.keys = key.dash;
        if (distance(offset(p, to, 4), r.center) > ringRadius - 0.5) {
          const back = toward(p, r.center);
          Object.assign(p.input, { x: Math.sin(back), z: Math.cos(back) });
        }
      }
      this.plan = undefined;
      return;
    }
    if (p.warn || p.until > t || this.plan) return;
    // The button of a blow is also the one of a guard. Only those who meant to guard get one.
    if (foe.warn >= t && foe.warn - t <= 13) return;
    // Out of a blow he needs a moment to begin his own.
    if (t < this.ready) return;
    const pause = () => {
      this.ready = t + Math.round(4 + roll() * hand.sees);
      this.loosen();
    };
    if (t >= p.cast + this.late && d <= own.far - this.waits - 0.3) {
      p.input.keys = key.cast;
      pause();
    } else if (d <= own.near - this.waits / 4 - 0.6) {
      p.input.keys = key.slash;
      pause();
    }
  }
}

/** What somebody brings into a round: everything the match itself goes by, and how it is shown to both. */
export type Fielded = Omit<Entrant, 'auto' | 'session' | 'numbers'> & { numbers: Numbers; corner: Corner };
/** The one of a match who is nobody. */
export const shadowId = 'shade';
/** What a fighter takes into a round with one of their sets. The kind of blade is chosen for the set they came with, and
 * with any other one goes its own first blade. */
export function fielded(id: string, h: Hero, { blade: chosen, touch }: Arms, even = false, set = h.active): Fielded {
  const hero = wearing(h, set),
    { pair, weapon } = current(hero),
    blade = set === h.active ? chosen : pair[0];
  return {
    ...{ id, name: h.name, blade, touch, calling: callingOf(hero), weapon: weapon as Weapon },
    numbers: numbersOf(hero, even),
    corner: corner(id, hero, blade, even),
  };
}
/** The shadow of this fighter in the set they wear. Nothing of it says whose it is unless they lend their name. */
export function shadowOf(h: Hero, named = !!social(h)?.shade): Fielded {
  const gear = fielded(shadowId, h, { blade: current(h).pair[0] }),
    name = named ? h.name : '';
  return { ...gear, name: 'Bóng' + (named ? ' · ' + name : ''), corner: { ...gear.corner, name } };
}
/** Out of these the one who is nearest in strength, if there is any whose shadow may be fought. Whoever has blocked somebody
 * does not want to meet them in this way either. */
export function nearest(id: string, h: Hero, others: { id: string; hero: Hero }[]): Hero | undefined {
  const { total } = strength(h);
  const near = others
    .filter((o) => o.id !== id && o.hero.journey?.active && !blocked(h, id, o.hero, o.id))
    .map(({ hero }) => ({ hero, apart: Math.abs(strength(hero).total - total) }));
  return near.sort((a, b) => a.apart - b.apart)[0]?.hero;
}
