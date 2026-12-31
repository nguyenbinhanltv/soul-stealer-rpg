import { current, resolveHero, type Family, type Hero, type Weapon } from './build';
import { callingOf, craftsmen, type Calling } from './callings';
import { fresh, switchOf, type Own } from './crafts/craft';
import { HZ, neutral, type Kind, type Pose } from './protocol';
import { enabled } from './journey';
import { wornRelics } from './relics';
import type { Reason } from './skills';
import type { Slot } from '../slots';
import { origin, type Point } from './shore';
import { say, textOf, thing, type PlainCode } from './say';
import { isLord } from './lords';

export function actor(id: string, kind: Kind, pos: Point, hp: number): Pose {
  return {
    id,
    kind,
    x: pos.x,
    z: pos.z,
    hp,
    max: hp,
    name: textOf(isLord(kind) ? say(`lords.${kind}`) : thing(kind)),
    face: 0,
    anim: 'idle',
    until: 0,
    style: '',
    warn: 0,
    radius: 0,
  };
}
/** A blow of Song Kình still on its way. */
/** `closes`: it is not the first blow of its rush. */
type Palm = { at: number; began: number; closes: boolean; family: Family; target: string; power: number; tier: number; reply: string; replyAt: number };
/** All the skills of his calling. They need the four slots. */
export const craftFor = (h: Hero): Own | undefined => (enabled(h, 'skills') && enabled(h, switchOf[callingOf(h)]) ? fresh(enabled(h, 'skills_still')) : undefined);
export const player = (id: string, h: Hero, pos: Point = origin) => {
  const stats = resolveHero(h);
  return {
    ...actor(id, 'ronin', pos, stats.max),
    name: h.name,
    style: h.style,
    calling: callingOf(h),
    weapon: current(h).weapon as Weapon,
    hero: h,
    stats,
    worn: wornRelics(h),
    poise: stats.poise,
    recoverAt: 0,
    mounted: false,
    travelMark: '',
    petTicks: 0,
    trip: undefined as import('./expedition').Trip | undefined,
    walk: undefined as import('./navigation').Walk | undefined,
    input: neutral(),
    lastInput: -1000,
    lastActive: -1000,
    intentX: 0,
    intentZ: 0,
    lastSlash: -1000,
    free: 0,
    latency: 0,
    dash: 0,
    endDash: -100,
    /** Another dash may follow the last one before `dash`, with the robe that allows it. It gets him out of a blow and opens
     * nothing: no third cut comes out of it and no breath after a dodge. `slipped` says that the last one was such a dash. */
    spare: false,
    slipped: false,
    /** Until when no other blow takes health after a perfect guard, with the jade for it. It still breaks off what he does. */
    turned: 0,
    /** The robe of bones has kept him on his feet, and does so again once he has been in full health. */
    kept: false,
    /** From when on the robe of the embers may once more carry a cut through a blow. */
    glows: 0,
    /** Who drew blood last, how much of it a blow brings back and until when, with the jade that does so. */
    owed: undefined as { to: string; back: number; until: number } | undefined,
    cast: 0,
    noTargetUntil: -1,
    rebated: 0,
    lastRebate: -1,
    combo: 0,
    comboUntil: 0,
    /** The part of a point that the realm has added to past blows and rounding has kept back. */
    odd: 0,
    guard: -1000,
    focus: false,
    immune: 0,
    /** Until when nothing throws him down or shakes him, after something has. */
    steady: 0,
    /** Until when enemies cannot touch him after a match. The first thing he does to them ends it. */
    truce: 0,
    still: 0,
    cool: 0,
    slashUntil: -1,
    castUntil: -1,
    /** Whose turn it is until `castUntil`. Undefined for whoever has only the one button. */
    asked: undefined as Slot | undefined,
    /** Four slots with the rules that came with them: see `Zone.refuse` and `Zone.breakOff`. */
    skilled: enabled(h, 'skills'),
    /** What belongs to the rest of the skills of his calling. Missing while he has only the first of them. */
    craft: craftFor(h),
    /** When the skills beside the first one are ready again. That one has `cast`. */
    rests: {} as Partial<Record<Slot, number>>,
    /** What he has begun and has not done anything yet. */
    doing: undefined as { skill: string; slot: Slot; began: number; until: number } | undefined,
    refused: undefined as { slot: Slot; why: Reason; until: number } | undefined,
    rushEnd: -1,
    rushFace: 0,
    rushSpeed: 0,
    palms: [] as Palm[],
    auto: true,
    souls: 0,
    prayer: 0,
    blessing: 0,
    nextBlessing: 0,
    dead: 0,
    fallen: undefined as PlainCode | undefined,
    lessonUntil: 0,
    combat: 0,
    hitAt: 0,
    power: 0,
    /** The same cut without the realm's share. */
    plain: 0,
    branch: false,
    home: true,
    session: true,
    train: 0,
    greetAt: 0,
    attackFace: 0,
    artState: {
      ward: undefined as import('./arts').Ward | undefined,
      turn: -1,
      angle: 0,
      target: '',
      chase: -1,
      cut: '',
      hits: 0,
      since: -1,
      camp: -1,
      kills: 0,
    },
    handCut: false,
    lightStep: false,
    riposteAt: -1000,
    riposteId: '',
    crossing: false,
  };
};
export type Fighter = ReturnType<typeof player>;
/** Lets somebody with a borrowed set fight in their own way, with the health and poise that go with it. */
export function lend(p: Fighter, calling: Calling) {
  const from = craftsmen[p.calling],
    to = craftsmen[calling];
  p.calling = calling;
  p.stats = { ...p.stats, max: p.stats.max + to.health - from.health, poise: p.stats.poise + to.poise - from.poise };
  p.hp = p.max = p.stats.max;
  p.poise = p.stats.poise;
}
export type Hit = {
  hand?: true;
  heavy?: boolean;
  automatic?: import('./expedition').Stamp;
  from: Fighter;
  power: number;
  family?: Family;
  support?: boolean;
  /** The skill it belongs to, if that is one of those behind `Fighter.craft`. */
  own?: string;
  /** What he wears has a part in it, also where it is a blow of one of the three systems. */
  geared?: true;
  /** The tick on which he has begun that skill. */
  began?: number;
};
type ActionCredit = { last: number; damage: number; defended: boolean; family?: Family };
export type Contribution = ActionCredit & { automatic?: import('./expedition').Stamp; recent?: ActionCredit[] };
export type Marks = {
  last: number;
  beats: number[];
  families: Partial<Record<Family, number>>;
  progress?: { beat: number; layer: number; damage: number };
};
export type Payout = 'gate' | 'late';
export const participationWindow = 45 * HZ;
export function recordBeat(marks: Record<string, Marks>, id: string, t: number, family?: Family, start = 0) {
  const mark = (marks[id] ??= { last: t, beats: [], families: {} });
  const beat = Math.floor((t - start) / (10 * HZ));
  if (!mark.beats.includes(beat)) mark.beats.push(beat);
  mark.last = t;
  if (family) mark.families[family] = (mark.families[family] ?? 0) + 1;
}
/** Share actual damage on a simultaneous hit. Small strikes add up only within one layer and encounter beat. */
export function gateDamage(
  marks: Record<string, Marks>,
  id: string,
  t: number,
  start: number,
  layer: number,
  hp: number,
  damage: number,
  cracked: boolean,
  family?: Family,
) {
  const beat = Math.floor((t - start) / (10 * HZ));
  const mark = (marks[id] ??= { last: 0, beats: [], families: {} });
  if (mark.progress?.beat !== beat || mark.progress.layer !== layer) mark.progress = { beat, layer, damage: 0 };
  mark.progress.damage += damage;
  if (cracked || mark.progress.damage >= hp * 0.005) recordBeat(marks, id, t, family, start);
}
export function gateRank(mark: Marks | undefined, t: number): Payout | undefined {
  if (!mark || mark.last < t - participationWindow || !mark.beats.length) return;
  return mark.beats.length >= 3 ? 'gate' : 'late';
}
/** Keep the actual last 15 seconds. A new chip hit must not renew credit for an old interrupt. */
export function recentCredit(c: Contribution, t: number) {
  const cutoff = t - 15 * HZ;
  if (!c.recent) {
    // Older saved regions have only the latest aggregate and its timestamp.
    c.recent = c.last >= cutoff ? [{ last: c.last, damage: c.damage, defended: c.defended, family: c.family }] : [];
  }
  if (!c.recent.length || c.recent[0].last < cutoff) {
    c.recent = c.recent.filter((m) => m.last >= cutoff);
    c.damage = 0;
    c.defended = false;
    c.family = undefined;
    for (const m of c.recent) {
      c.damage += m.damage;
      c.defended ||= m.defended;
      c.family ??= m.family;
    }
  }
  return c;
}

/** Resolve against one pre-hit state. Neither iteration order nor the killing blow owns the reward. */
export function resolveHits(hp: number, hits: Hit[], credits: Record<string, Contribution>, t: number) {
  let damage = 0;
  for (const { from, power, family, support, automatic } of hits) {
    damage += power;
    if (from.lastActive < t - 15 * HZ || from.dead) continue;
    const id = from.id;
    const c: Contribution = credits[id] ? recentCredit(credits[id], t) : { last: t, damage: 0, defended: false };
    (c.recent ??= []).push({ last: t, damage: power, defended: !!support, family });
    c.last = t;
    c.damage += power;
    c.defended ||= !!support;
    c.family ??= family;
    if (automatic) c.automatic = automatic;
    credits[id] = c;
  }
  return Math.min(hp, damage);
}
