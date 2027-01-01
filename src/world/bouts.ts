import { resolveHero, type Family, type Hero } from './build';
import { callingOf, craftsmen, type Calling } from './callings';
import { switchOf } from './crafts/craft';
import { enabled } from './journey';
import { frameData } from './moves';
import { HZ } from './protocol';

type Row = Record<'power' | 'reach' | 'near' | 'auto' | 'far' | 'stride' | 'force', number>;
type Arts = Record<'art' | 'gathers', number>;
/** In a war of the lamps only the calling counts, not what somebody has earned, and at the ring of Băng Hồ as long as the
 * arena is closed. What a blow takes and how far it reaches, how near the enemy has to be to begin one by hand and by itself,
 * from where on the second button can be used, what is left of the walking speed while either is on its way, and what that
 * button takes next to a swordsman's. The numbers were found by letting the players of `tests/world/duels.ts` fight, until no
 * calling came out ahead. */
export const bouts: Record<Calling, Row> = {
  sword: { power: 11, reach: 3.1, near: 3.6, auto: 2.6, far: 11, stride: 0.35, force: 1 },
  fist: { power: 14, reach: 2.4, near: 2.9, auto: 2, far: 8, stride: 0.5, force: 1.08 },
  seal: { power: 9, reach: 4.5, near: 5, auto: 4, far: 7.5, stride: 0.35, force: 1 },
};
/** The same in the arena, for a new fighter. There everybody brings what is their own on top of it, see `numbers`. How evenly
 * the callings fight with these is written down in docs/mmorpg/classes.md, and `scripts/verify/world-duels.mjs` measures it. */
export const arena: Record<Calling, Row> = {
  sword: { power: 10, reach: 3.1, near: 3.7, auto: 2.6, far: 9.5, stride: 0.25, force: 1 },
  fist: { power: 16, reach: 2.3, near: 3, auto: 2, far: 8.5, stride: 0.5, force: 1.08 },
  seal: { power: 8.5, reach: 4.4, near: 5.1, auto: 4, far: 7.25, stride: 0.25, force: 1.01 },
};
/** And where everybody in it has all four skills of his calling. `art` is what a blow of theirs is worth against what the table of
 * the skill says, counted in the blows of this one. Whatever lands gathers so many times as much for the greatest of them as in
 * the open, because a round has only a dozen blows. All three rows were found together, and belong together. */
export const skilled: Record<Calling, Row & Arts> = {
  sword: { power: 9.75, reach: 3, near: 3.6, auto: 2.6, far: 8.75, stride: 0.25, force: 0.81, art: 0.55, gathers: 2.25 },
  fist: { power: 11.75, reach: 2.3, near: 3, auto: 2, far: 9.25, stride: 0.5, force: 1.14, art: 0.4, gathers: 3.5 },
  seal: { power: 11, reach: 4.2, near: 4.9, auto: 4, far: 7.5, stride: 0.25, force: 0.84, art: 0.4, gathers: 4 },
};
/** And where the Q of everybody in it is the one that keeps his feet where they are, see `skills_still`. Nobody is carried to the other one
 * any more, so a fist fighter has to walk up to him, and that thunder goes no farther than `far`. These three rows were found together as
 * well. His thunder weighs more in them than his twin strike did and his plain blows less, the brush weighs more, and a flying sword and a
 * circle do not reach as far. */
export const stilled: typeof skilled = {
  sword: { power: 10.45, reach: 3, near: 3.95, auto: 2.6, far: 6.3, stride: 0.25, force: 0.98, art: 0.41, gathers: 1.6 },
  fist: { power: 8.2, reach: 2.3, near: 3.35, auto: 2, far: 4.35, stride: 0.425, force: 1.395, art: 0.315, gathers: 3.6 },
  seal: { power: 14.4, reach: 4.2, near: 4.9, auto: 4, far: 5.45, stride: 0.25, force: 0.69, art: 0.41, gathers: 4.35 },
};
/** The health of a new fighter of any calling in the arena, and that of everybody where nothing earned counts. */
export const vigor = { arena: 200, even: 300 } as const;
/** What an engraving does in a match, where its number from the open world does not fit. Out there `wide` belongs to a third
 * blow that sweeps, and here there is only the first one, so it is spread over all of them. `light` gives back so many ticks
 * of the rest of a dash that has taken somebody out of a blow. What it costs in health is already in the fighter's own. */
export const engraved = { wide: { reach: 1.03, power: 0.98 }, light: { refund: 9 } } as const;
/** What a match does not take from moves.ts, in ticks and alike for all: a dash that is shorter and rests much longer, the rest
 * of the second button, and what is left of any blow once it has landed. */
export const terms = {
  dash: { total: 11, immune: 15, cooldown: 3 * HZ },
  rest: 4 * HZ,
  recovery: 19,
} as const;
/** What the second button of a swordsman takes. */
export const grave: Record<Family, number> = { slash: 22, crush: 27, pierce: 24 };
/** Ticks for which a guard stands in a match. Before that it is a blow. */
export const guardTicks = 12;
/** Ticks before the blow at which it stops following its target: a rush sets off, a circle stays where it lies. */
export const settles = { fist: frameData.fist.rush.startup, seal: 26 } as const;
/** Metres to either side of a rush and ahead of where it ends, a little more than anybody walks after it has settled. */
export const lane = 1.6,
  palm = 2.7;

/** Everything a match has to know about the strength of one fighter. */
export type Numbers = Row & Partial<Arts> & {
  health: number;
  /** Ticks after a blow has landed. A warning is never shorter than anybody else's. */
  recovery: number;
  refund: number;
};
/** What somebody has earned, as far as a match counts it. The realm is already in the first two. Animals, blessings and
 * whatever is used up stay outside. */
export type Own = { max: number; power: number; tempo: number; wide?: boolean; light?: boolean };
export function own(h: Hero): Own {
  const { max, power, tempo, gear } = resolveHero(h);
  return { max, power, tempo, wide: gear.wide, light: gear.light };
}
/** What everybody of a calling fights with where nothing earned counts. */
export const uniform = (calling: Calling): Numbers => ({ ...bouts[calling], health: vigor.even, recovery: terms.recovery, refund: 0 });
/** What a fighter fights with in the arena. The server, the page and the players of `tests/world/duels.ts` all ask here.
 * Without anything of their own it is a new fighter, which is also what `Cân bằng` gives to both. */
export function numbers(calling: Calling, has: Own = { max: craftsmen[calling].health, power: 100, tempo: 100 }): Numbers {
  const row = arena[calling],
    share = has.power / 100;
  return {
    ...row,
    health: Math.round((vigor.arena * has.max) / craftsmen[calling].health),
    power: row.power * share * (has.wide ? engraved.wide.power : 1),
    force: row.force * share,
    reach: row.reach * (has.wide ? engraved.wide.reach : 1),
    recovery: Math.round((terms.recovery * 100) / has.tempo),
    refund: has.light ? engraved.light.refund : 0,
  };
}
export function numbersOf(h: Hero, even = false, arts = false, still = false) {
  const calling = callingOf(h),
    n = numbers(calling, even ? undefined : own(h));
  return arts ? withArts(n, calling, still) : n;
}
/** The same fighter with all four skills. */
export function withArts(n: Numbers, calling: Calling, still = false): Numbers {
  const from = arena[calling],
    to = (still ? stilled : skilled)[calling],
    share = (k: 'power' | 'reach' | 'force') => (n[k] * to[k]) / from[k];
  return { ...n, ...to, power: share('power'), reach: share('reach'), force: share('force') };
}
/** Whether he may fight with them in the arena. There it takes both. */
export function hasArts(h: Hero) {
  return (['arena_skills', 'falls', 'skills', switchOf[callingOf(h)]] as const).every((f) => enabled(h, f));
}
/** And whether his Q there is the one that keeps his feet where they are. That takes both as well. */
export const hasStill = (h: Hero) => hasArts(h) && enabled(h, 'skills_still');
/** What the second button takes with this blade. */
export const heavy = (n: Numbers, blade: Family) => grave[blade] * n.force;
