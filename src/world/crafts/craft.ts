/** What every calling has of its own, joined. Each has a table (sword.ts, fist.ts, seal.ts), which the page reads too, and rules for
 * the region (swordRules.ts, fistRules.ts, sealRules.ts). Nothing in one of them knows of another calling. */
import type { Slot } from '../../slots';
import type { Calling } from '../callings';
import type { Move } from '../frames';
import type { Feature } from '../journey';
import type { Area } from '../build';
import type { Frame } from '../protocol';
import { ringCenter, ringRadius, type Point } from '../shore';
import * as fist from './fist';
import * as seal from './seal';
import * as sword from './sword';

/** Why a skill does nothing. `blades`: they are busy in the wheel, and `held`: his arms are, behind a ward. Of a circle: `away`, it
 * lies too far off, `shut`, there is no way to it, and `beats`, too few of them have struck anybody. */
export type Reason = 'rest' | 'far' | 'blades' | 'held' | 'away' | 'shut' | 'beats' | NonNullable<Move['needs']>;
/** All that somebody may have, whatever he fights as. Without the feature of his calling he has none of it. */
export type Own = ReturnType<typeof sword.fresh> & ReturnType<typeof fist.fresh> & ReturnType<typeof seal.fresh> & {
  /** His Q is the one that keeps his feet where they are. In a match both of them have it, or neither. */
  still?: boolean;
};
export const fresh = (still = false): Own => ({ ...sword.fresh(), ...fist.fresh(), ...seal.fresh(), ...(still && { still }) });
/** And what his page is told of it. That it is told anything means that he has all his skills. */
export type Seen = Partial<sword.Seen & fist.Seen & seal.Seen & { still: boolean }>;
/** Where one can walk: in this area, over its water in winter if the ice bears him, and in a match not beyond the rope. */
export type Ground = readonly [area: Area, winter: boolean, iceOpen: boolean, rope?: Point & { radius: number }];
/** The same of what a page is told. The rope is the end of it only where both have all their skills. */
export const groundOf = ({ area, winter, iceOpen, duel }: Pick<Frame, 'area' | 'winter' | 'iceOpen' | 'duel'>): Ground =>
  duel?.strokes ? [area, winter, true, { ...ringCenter, radius: ringRadius }] : [area, winter, iceOpen];
/** `open`: somebody whose stance is broken is near enough. `place`: where he stands. */
export type Needs = { craft?: Own | Seen; open?: boolean; place?: { at: Point; ground: Ground } };

export const tables = { sword, fist, seal } as const;
/** Behind this a calling has more than the one skill it has always had. */
export const switchOf = { sword: 'skills_sword', fist: 'skills_fist', seal: 'skills_seal' } as const satisfies Record<Calling, Feature>;

export const turnOf = (calling: Calling, slot: Slot, craft: Own | Seen): string | undefined => tables[calling].turn(slot, craft);
/** How fast he walks because of what he keeps up meanwhile. */
export const gaitOf = (calling: Calling, craft?: Own | Seen): number => (craft ? tables[calling].gait(craft) : 1);
export const lackOf = (calling: Calling, id: string, has: Needs): Reason | undefined => tables[calling].lacks(id, has);
