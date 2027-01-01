import { numbers, numbersOf, own, withArts, type Numbers } from '../../src/world/bouts';
import { current, strength, type Family, type Hero, type Weapon } from '../../src/world/build';
import { callingOf, craftsmen, type Calling } from '../../src/world/callings';
import { blocked, social } from '../../src/world/community';
import { out, quake, spans, ward, type Opener } from '../../src/world/crafts/fist';
import { full, grand, reach as hold, star } from '../../src/world/crafts/seal';
import { flash, heat, moon, pass, skills as swords, wheel } from '../../src/world/crafts/sword';
import type { Fighter } from '../../src/world/hits';
import { nextBlow, touches, type Stroke } from '../../src/world/lords';
import { HZ, key, neutral, slotKeys } from '../../src/world/protocol';
import { beyond, distance, offset, pt, toward } from '../../src/world/shore';
import { drawnAt, threatened } from '../../src/world/telegraph';
import { corner, ringRadius, rival, wearing, weighed, type Corner, type Level } from '../../src/world/versus';
import type { Arms } from './referee';
import type { Ring } from './ring';
import type { Entrant, Spar } from './spar';

/** What he will do about a blow, and in which tick. */
type Plan = { at: number; what: 'guard' | 'dash' | 'ward' };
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
  private plan?: Plan;
  /** Every blow that he has seen where all skills are allowed, by the tick in which it strikes: from when on he acts on it, and
   * what he will do if it finds him. */
  private readonly noted = new Map<number, { from: number; plan?: Plan }>();
  /** Since when he could see that the other one is open. */
  private opening = 0;
  /** The wheel of the other one that he has seen last, and from when on he wants nothing but to get out of it. */
  private wheel = 0;
  private flees = 0;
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
  /** The way he goes if he would like to go this one. Nobody walks into the rope: along it instead. */
  private within(r: Spar, to: number) {
    const { x, z } = offset(this.p, to, 0.8);
    if (!beyond(pt(x, z), r.center, ringRadius - 1)) return to;
    const out = toward(r.center, this.p);
    return out + (Math.sin(to - out) >= 0 ? 1.75 : -1.75);
  }
  /** What he does against a blow that he sees coming, if anything. Nobody guards or dashes to the tick. */
  private answer(lands: number): Plan | undefined {
    const { hand, roll } = this,
      x = roll(),
      noise = Math.round((roll() + roll() + roll() - 1.5) * 1.6 * hand.off);
    if (x < hand.guards) return { at: lands - 6 + noise, what: 'guard' };
    if (x < hand.guards + hand.dashes) return { at: lands - 7 + noise, what: 'dash' };
    // A ward needs less of an eye for the moment than a guard, so he reaches for it as often again.
    const stands = this.p.calling === 'fist' && (this.p.rests.e ?? 0) <= lands - 30 && x < 2 * hand.guards + hand.dashes;
    return stands ? { at: lands - 22 + noise, what: 'ward' } : undefined;
  }
  /** Whether he is in the wheel of the other one and wants to be out of it. Not everybody thinks of that. */
  private caught(t: number, d: number) {
    const { roll, hand } = this,
      turning = this.foe.craft!.wheel;
    if (!turning) return false;
    if (turning.began !== this.wheel) {
      this.wheel = turning.began;
      this.flees = roll() < 3 * hand.dashes ? t + this.about(hand.sees) : Infinity;
    }
    return t >= this.flees && d <= wheel.reach + 0.6;
  }
  /** The shortest way out of where it will strike. */
  private outOf(s: Stroke) {
    const { p, foe, turn } = this,
      d = distance(s, p),
      off = Math.sin(toward(s, p) - s.face);
    // The blades follow him to the side, and a blow of the hand opens too wide for that.
    if (s.shape === 'lane' && s.width! > 1) return s.face + ((Math.abs(off * d) > 0.05 ? Math.sign(off) : turn) * Math.PI) / 2;
    const shortest = d > 0.1 ? toward(s, p) : toward(foe, p) + turn;
    if (!p.craft?.still || p.calling !== 'fist' || s.shape !== 'fan' || s.half) return shortest;
    // Somebody who has to walk up to the other one leaves a circle on that side, if it is not much farther.
    const ahead = toward(p, foe),
      side = toward(p, s) - ahead,
      way = d * Math.cos(side) + Math.sqrt(Math.max(0, s.reach ** 2 - (d * Math.sin(side)) ** 2));
    return way <= s.reach - d + 2 ? ahead : shortest;
  }
  /** Presses what this one presses in the tick that is about to be played. */
  act(r: Spar) {
    const { p, foe, own, hand, roll } = this,
      t = r.z.t + 1,
      d = distance(p, foe);
    p.input = neutral();
    p.lastInput = r.z.t;
    if (t <= r.begins) return;
    if (r.arts) return this.fight(r, r.arts, t, d);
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
    const alarmed = foe.warn > t && t - (foe.warn - 40) >= this.sees;
    let to = 0;
    if (alarmed && !p.warn && threatened(foe, p, true)) {
      // Whoever sees it walks out, straight away from a blow and by the shortest way out of a line or a circle.
      const heavy = foe.anim !== 'slash_1';
      if (heavy && foe.calling === 'seal') {
        const c = drawnAt(foe);
        to = distance(c, p) > 0.1 ? toward(c, p) : toward(foe, p) + this.turn;
      } else if (heavy && foe.calling === 'fist') to = foe.face + (this.turn * Math.PI) / 2;
      else to = toward(foe, p);
    } else {
      const rests = p.cast - t > 0.6 * HZ,
        want = rests ? this.keeps : Math.min(this.keeps, own.far - this.waits - 0.5);
      if (Math.abs(d - want) > 0.4) to = d > want ? toward(p, foe) : toward(foe, p);
      else {
        if (roll() < 0.02) this.turn *= -1;
        to = toward(p, foe) + (this.turn * Math.PI) / 2;
      }
    }
    let x = Math.sin(to),
      z = Math.cos(to);
    // Nobody walks into the rope: along it instead.
    if (beyond(pt(p.x + x * 0.8, p.z + z * 0.8), r.center, ringRadius - 1)) {
      const out = toward(r.center, p),
        turn = Math.sin(to - out) >= 0 ? 1 : -1;
      to = out + turn * 1.75;
      x = Math.sin(to);
      z = Math.cos(to);
    }
    p.input.x = x;
    p.input.z = z;
    if (this.plan && t >= this.plan.at) {
      if (this.plan.what === 'guard') p.input.keys = key.slash;
      else if (t >= p.dash && threatened(foe, p, true)) {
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
  /** The same where both have all their skills, and see every blow of the other one on the ground. */
  private fight(r: Spar, ring: Ring, t: number, d: number) {
    const { p, foe, hand, roll, noted } = this,
      coming = r.coming(r.fighters.get(p.id)!),
      craft = p.craft!;
    for (const { lands, from } of coming) if (!noted.has(lands)) noted.set(lands, { from: from + this.about(hand.sees), plan: this.answer(lands) });
    // One that runs over the ground is still seen after it has struck.
    if (noted.size > 40) for (const lands of noted.keys()) if (lands < t - 2 * HZ) noted.delete(lands);
    const seen = coming.filter((s) => t >= noted.get(s.lands)!.from),
      finds = coming.filter((s) => touches(s, p)).sort((a, b) => a.lands - b.lands),
      at = finds.find((s) => seen.includes(s)),
      // He thinks of the first one that finds him. One that goes past him needs no answer.
      due = finds.map((s) => noted.get(s.lands)!).find(({ plan }) => plan),
      plan = due?.plan,
      raised = craft.ward;
    let to: number, still = false;
    if (at && !p.warn && !raised) to = this.outOf(at);
    else {
      const want = this.wants(t);
      if (raised) to = toward(p, foe);
      else if (Math.abs(d - want) > 0.4) to = d > want ? toward(p, foe) : toward(foe, p);
      else {
        if (roll() < 0.02) this.turn *= -1;
        to = toward(p, foe) + (this.turn * Math.PI) / 2;
      }
      // Nobody walks into what he sees on the ground.
      const next = offset(p, this.within(r, to), 0.5);
      still = !raised && !p.warn && seen.some((s) => !touches(s, p) && touches(s, next));
    }
    to = this.within(r, to);
    if (!still) Object.assign(p.input, { x: Math.sin(to), z: Math.cos(to) });
    const caught = this.caught(t, d);
    if (caught && t >= p.dash && !p.warn && d <= wheel.reach) {
      p.input.keys = key.dash;
      return;
    }
    if (plan && t >= plan.at) {
      due!.plan = undefined;
      if (plan.what === 'guard') p.input.keys = raised ? 0 : key.slash;
      else if (plan.what === 'ward') {
        // It stops what comes from where he looks.
        if (!p.warn) Object.assign(p.input, { x: Math.sin(toward(p, foe)), z: Math.cos(toward(p, foe)), keys: slotKeys.e });
      } else if (t >= p.dash) {
        p.input.keys = key.dash;
        if (distance(offset(p, to, 4), r.center) > ringRadius - 0.5) to = toward(p, r.center);
        Object.assign(p.input, { x: Math.sin(to), z: Math.cos(to) });
      }
      return;
    }
    if (p.warn || p.until > t || plan || caught || t < this.ready) return;
    const keys = this.chooses(ring, t, d);
    if (!keys && this.closes(t, d, seen)) Object.assign(p.input, { x: Math.sin(toward(p, foe)), z: Math.cos(toward(p, foe)), keys: key.dash });
    else if (!keys || (keys === key.slash && (nextBlow(coming, p, t)?.warn ?? Infinity) - t <= 13)) return;
    else p.input.keys = keys;
    this.ready = t + Math.round(4 + roll() * hand.sees);
    this.loosen();
  }
  /** Nothing carries a fist fighter to the other one any more, so he comes nearer with a dash as soon as he has a blow for it, through
   * whatever he sees if it ends behind that. */
  private closes(t: number, d: number, seen: readonly Stroke[]) {
    const { p, foe, own, late } = this;
    if (!p.craft!.still || p.calling !== 'fist' || d < own.far + 0.5 || t < Math.max(p.dash, p.cast) + late) return false;
    const ends = offset(p, toward(p, foe), 3.5);
    return !seen.some((s) => touches(s, ends));
  }
  /** How far from the other one he would like to stand now. */
  private wants(t: number) {
    const { p, foe, own } = this,
      { craft } = p,
      rests = p.cast - t > 0.6 * HZ,
      { link, blows, wheel: turning, heat: warm } = craft!;
    if (foe.craft!.wheel) return Math.max(this.keeps, wheel.reach + 1);
    if (turning) return wheel.reach - 1.2;
    if (link) return Math.min(this.keeps, spans[ends[link.by]] - 0.6);
    if (p.calling === 'fist' && blows >= full) return quake.reach - 0.7;
    if (p.calling === 'sword' && warm >= heat.ready) return Math.min(this.keeps, wheel.reach);
    return rests ? this.keeps : Math.min(this.keeps, own.far - this.waits - 0.5);
  }
  /** The button he would press now. */
  private chooses(ring: Ring, t: number, d: number): number {
    const { p, foe, own, waits } = this,
      { q, e, r, f } = slotKeys,
      { heat: warm, wheel: turning, blows, link, ward: raised, charge, circles, still, moon: hung } = p.craft!,
      rested = (slot: 'q' | 'e' | 'r') => t >= (p.rests[slot] ?? 0) + this.late,
      near = waits / 4 + 0.3;
    this.opening = ring.openFor(foe) ? this.opening || t : 0;
    if (p.calling === 'sword') {
      // He has turned the blow himself, so he knows, and does nothing else before he has cut.
      if (this.opening && d <= flash.reach - near) return t - this.opening >= this.sees / 2 ? f : 0;
      // What he has left out there he lets go of as soon as it will take him, and he has to notice that as well.
      if (hung && !hung.shuts && t - hung.began >= swords.moon.startup + this.sees / 2 && distance(hung.at, foe) <= moon.shut - near / 2) return q;
      if (warm >= heat.ready && !turning && d <= wheel.reach + 0.5 - near) return r;
    }
    if (p.calling === 'fist') {
      if (raised) return raised.notches && !raised.over && d <= out.reach[raised.notches] - near ? e : 0;
      if (link && d <= spans[ends[link.by]] - near) return f;
      if (blows >= full && d <= quake.reach - near) return r;
    }
    if (p.calling === 'seal') {
      const [lies] = circles.filter((c) => distance(c, p) <= hold);
      if (lies) {
        const off = distance(lies, foe);
        if (charge >= full && lies.radius < grand.radius && off <= grand.radius - 0.5 - near) return r;
        if (off <= lies.radius - 0.4 - near && lies.left > 2) return f;
        if (!still && rested('q') && d <= 3 && off > lies.radius + 0.5) return q;
      }
    }
    // Whoever stands behind a ward is waited for.
    const stands = foe.craft!.ward;
    if (stands && !stands.over && t - stands.began >= this.sees && t - stands.began < ward.match - 20) return 0;
    if (t >= p.cast + this.late && d <= own.far - waits - 0.3 && !turning) return key.cast;
    if (p.calling === 'sword' && !hung && rested('q') && d <= (still ? moon.far : pass.length) - near) return q;
    if (p.calling === 'seal' && still && rested('q') && d <= star.far - near) return q;
    return d <= own.near - waits / 4 - 0.6 ? key.slash : 0;
  }
}
/** What follows each of the skills that open Liên Hoàn. */
const ends: Record<Opener, 'chain_thrust' | 'chain_push' | 'chain_whirl'> = { rush: 'chain_thrust', ward_out: 'chain_push', quake: 'chain_whirl' };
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
    ...{ id, name: h.name, blade, touch, calling: callingOf(hero), body: h.body, weapon: weapon as Weapon },
    numbers: numbersOf(hero, even),
    corner: corner(id, hero, blade, even),
  };
}
/** The same with all four skills of the calling. `still`: its Q is the one that keeps his feet where they are. */
export function armed({ corner: own, ...g }: Fielded, still = false): Fielded {
  const numbers = withArts(g.numbers, own.calling, still);
  return { ...g, numbers, arts: true, still, corner: { ...own, arts: true, ...(still && { still }), numbers: weighed(numbers, g.blade) } };
}
/** The shadow of this fighter in the set they wear. Nothing of it says whose it is unless they lend their name. */
export function shadowOf(h: Hero, named = !!social(h)?.shade): Fielded {
  const gear = fielded(shadowId, h, { blade: current(h).pair[0] }),
    name = named ? h.name : '';
  return { ...gear, name: 'Bóng' + (named ? ' · ' + name : ''), corner: { ...gear.corner, name } };
}
/** What a machine fights with that takes the place of a stranger: whatever makes this fighter strong, in the hands of any
 * calling. So it is exactly as strong, wears nobody's gear and needs nobody to be there. */
export function machineFor(h: Hero, calling: Calling, blade: Family, even = false): Fielded {
  const has = own(h),
    max = (has.max * craftsmen[calling].health) / craftsmen[callingOf(h)].health,
    fights = numbers(calling, even ? undefined : { ...has, max });
  return {
    ...{ id: shadowId, name: 'Máy', blade, calling, weapon: current(h).weapon as Weapon, numbers: fights },
    corner: { ...rival(shadowId, h), name: '', calling, numbers: weighed(fights, blade) },
  };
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
