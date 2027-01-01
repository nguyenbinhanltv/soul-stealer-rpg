/**
 * How a blow is felt, with the flag `feel` of the page. Nobody's clock stops for it: he who strikes and whoever is struck only keep
 * their pose for a few frames, wherever they go meanwhile, and are back in step right after. How long, and what is heard and pushed,
 * stands with each move, see `Feel` in frames.ts. The region knows nothing of any of this.
 */
import { SLASH } from '../game/config';
import { current, type Hero } from './build';
import { array, moves, stroke } from './callings';
import { chain, out, quake, thunder } from './crafts/fist';
import { grand, shines, stages as seals, star } from './crafts/seal';
import { flash, moon, myriad, pass, stages as swords, wheel } from './crafts/sword';
import type { Feel } from './frames';
import { enabled } from './journey';
import { combos, frameData, moveOf, type Live } from './moves';
import type { Effect, Kind, Pose } from './protocol';
import { distance, toward, type Point } from './shore';

type Felt = Live & { feel: Feel };
/** The move somebody is seen in, if it has something to be felt by. */
export function feltIn(a: Pick<Pose, 'calling' | 'anim'>): Felt | undefined {
  const move = moveOf(a);
  return move?.feel && (move as Felt);
}

export type Form = '' | 'n' | 'w';
/** Which form Đột phá II gives his third cut, as the pose has it that the region shows him in. An art may turn it once more. */
export const formOf = (h: Hero): Form => (!enabled(h, 'classes') || !h.owned.includes('form') ? '' : current(h).sweep ? 'w' : 'n');

/** Frames before a blow in which he hurries to where the weapon meets somebody, and after one that met nobody until he is in step. */
const NEARS = 3;
const EASES = 4;
/** A blow that is longer ago than this when he is first seen in it is none any more. */
const LATE = 3;

/** One use of a move, as it is seen. Frames are those of the move, and those that are shown those of its clip. */
export class Blow {
  /** The last one it has come to. */
  frame = -Infinity;
  private shown = 0;
  /** How many of its blows have landed. */
  private landed = 0;
  /** Since when he keeps which pose, for how long, and the frame in which he is in step again. */
  private stop?: { from: number; until: number; shown: number; even: number };
  constructor(readonly move: Felt) {}

  /** Goes on to this frame, `pace` of which pass in a tick, and says how many he is seen ahead of it, or behind if it is less than
   * none. `meets` is told of each blow as it lands, and answers whether somebody is there. */
  to(frame: number, pace = 1, meets: (nth: number) => boolean = () => false) {
    const { feel, marks, total } = this.move,
      { hits } = marks;
    if (this.frame === -Infinity) this.landed = hits.filter((at) => at < frame - LATE).length;
    for (; hits[this.landed] <= frame; this.landed++) {
      const nth = this.landed,
        from = hits[nth],
        holds = meets(nth) && !feel.flies ? feel.holds[nth] * pace : 0,
        until = from + holds,
        shown = Math.max(this.shown, nth ? from : (feel.meets ?? from)),
        behind = until - shown;
      // At one and a half times the speed, or at twice of it if the next blow or the end is near.
      this.stop = { from, until, shown, even: behind > 0 ? Math.min(until + 2 * behind, Math.max(until + behind, hits[nth + 1] ?? total)) : until + EASES };
    }
    this.frame = frame;
    this.shown = this.at(frame);
    return this.shown - frame;
  }

  private at(frame: number) {
    const { stop } = this,
      { feel, startup } = this.move;
    if (stop && frame < stop.even) return stop.shown + (stop.even - stop.shown) * Math.max(0, (frame - stop.until) / (stop.even - stop.until));
    if (stop || feel.meets === undefined) return frame;
    return frame + (feel.meets - startup) * Math.max(0, 1 - (startup - frame) / NEARS);
  }
}

type Body = Point & { kind?: Kind };
/** The same bodies as in crafts/common.ts. */
const bodyOf = ({ kind }: Body) => (kind === 'gate' ? 1.6 : 0);
const before = (at: Point, face: number, reach: number, half: number) => (p: Body) =>
  distance(at, p) <= reach + bodyOf(p) && (distance(at, p) < 0.3 || Math.cos(toward(at, p) - face) >= Math.cos(half));
/** On a line that begins so many metres behind him and ends so many ahead of him. */
const beside = (at: Point, face: number, behind: number, ahead: number, half: number) => (p: Body) => {
  const body = bodyOf(p) || (p.kind === 'warden' ? 0.8 : 0.35),
    off = toward(at, p) - face,
    along = distance(at, p) * Math.cos(off);
  return along > -behind - body && along < ahead + body && Math.abs(distance(at, p) * Math.sin(off)) < half + body;
};

/**
 * Whom the blow of this number meets, by the numbers the region goes by. His own page asks before the region can say so, and holds
 * his pose by the answer, but nothing else: a hit is only seen, heard and counted when the region tells of it. `far`: how far this
 * one goes, if that is known. Nothing for a skill whose place he does not strike himself, see `aimOf`.
 */
export function reaches({ anim, calling = 'sword', face }: Pick<Pose, 'anim' | 'calling' | 'face'>, nth: number, at: Point, far?: number) {
  const { reach, thrust } = moves[calling],
    front = (metres: number, half: number) => before(at, face, metres, half);
  switch (anim) {
    case 'slash_1':
    case 'slash_2':
    case 'slash_3':
    case 'rush':
      return front(reach, SLASH.halfAngle);
    case 'slash_3n':
      return calling === 'seal' ? beside(at, face, 0, thrust, stroke.half) : front(thrust, 0.65);
    case 'slash_3w':
      return front(reach, calling === 'seal' ? SLASH.halfAngle : Math.PI);
    case 'thrust':
      return beside(at, face, pass.length, 0, pass.half);
    case 'issen':
      return beside(at, face, flash.reach + flash.beyond, 0, flash.half);
    case 'ward_out': {
      const metres = far ?? out.reach[1];
      return front(metres, out.half[Math.max(0, out.reach.findLastIndex((r) => r <= metres + 0.01))]);
    }
    case 'thunder':
      return beside(at, face, 0, thunder.reach, thunder.half);
    case 'quake':
      return front(quake.reach, Math.PI);
    case 'chain_thrust':
    case 'chain_push':
    case 'chain_whirl':
      if (nth < 2) return front(chain.blow.reach, chain.blow.half);
      if (anim === 'chain_thrust') return beside(at, face, 0, chain.thrust.reach, chain.thrust.half);
      return anim === 'chain_push' ? front(chain.push.reach, chain.push.half) : front(chain.whirl.reach, Math.PI);
  }
}

/** Where a skill lands that is not struck with his own hand, and how far one goes that may go farther, as the region told it. */
export type Aim = { skill: string; far?: number; at?: Point & { radius: number } };
export function aimOf({ type, by, skill = '', amount, to, x, z, radius = array.radius }: Effect): Aim | undefined {
  if (type === 'cast' && by === 'seal') return to && { skill: 'inscribe', at: { x: to.x, z: to.z, radius } };
  if (type !== 'act') return;
  // It goes on after its prey until it falls.
  if (skill === 'myriad') return to && { skill, at: { x: to.x, z: to.z, radius: myriad.radius } };
  if (amount) return;
  if (skill === 'ward_out') return to && { skill, far: distance({ x, z }, to) };
  return skill === 'grand' || skill === 'unseal' ? { skill, at: { x, z, radius: skill === 'grand' ? grand.radius : radius } } : undefined;
}
export const within = ({ x, z, radius }: Point & { radius: number }, p: Body) => distance({ x, z }, p) <= radius + bodyOf(p);

const { sword, fist, seal } = frameData;
/** Metres that whoever is struck may have gone between two words of the region. */
const SLACK = 0.6;
/** For how many frames the blow that this event tells of holds whoever stands there, or nothing if it does not reach him. */
function told(e: Effect, p: Point): number | undefined {
  const { amount = 0, by = 'sword', skill, to = e, radius = 0 } = e,
    near = (at: Point, metres: number, frames: number) => (distance(at, p) <= metres + SLACK ? frames : undefined),
    far = distance(e, to);
  if (e.type === 'swing') {
    const [hold] = (combos[by][amount - 1] ?? combos[by][0]).feel!.holds;
    // Hers may burst around the one it was written on.
    return by === 'seal' && e.form === 'wide' ? near(to, stroke.broad, hold) : near(e, far + 0.2, hold);
  }
  if (e.type === 'palm') return near(to, 1, fist.rush.feel.holds[e.chained ? 1 : 0]);
  if (e.type === 'pulse') return near(e, radius || 3, e.chained ? seal.inscribe.feel.holds[0] : 0);
  if (e.type !== 'act') return;
  const s = swords;
  switch (skill) {
    case 'thrust':
      return amount === s.thrust.meets ? near(e, 0.3, sword.thrust.feel.holds[1]) : undefined;
    case 'issen':
      return amount === s.issen.opens ? near(e, far + 1, sword.issen.feel.holds[0]) : undefined;
    case 'wheel':
      return amount === s.wheel.flies ? near(e, wheel.out, sword.wheel.feel.holds[0]) : undefined;
    case 'myriad':
      return amount === s.myriad.falls ? near(to, myriad.radius, sword.myriad.feel.holds.at(-1)!) : undefined;
    case 'moon':
      if (amount === s.moon.opens) return near(e, moon.wide, sword.moon.feel.holds[0]);
      return amount === s.moon.shuts ? near(e, moon.shut, sword.moon_shut.feel.holds[0]) : undefined;
    case 'star':
      return amount === shines.falls ? near(e, star.radius, seal.star.feel.holds[0]) : undefined;
    case 'thunder':
      return amount === 1 ? near(e, far, fist.thunder.feel.holds[0]) : amount === 2 ? near(e, thunder.radius, fist.thunder.feel.holds[0]) : undefined;
    case 'ward_out':
      return amount === 1 ? near(e, far, fist.ward_out.feel.holds[0]) : undefined;
    case 'quake':
      return amount === 1 || amount === 6 ? near(e, amount === 1 ? quake.reach : quake.again, fist.quake.feel.holds[0]) : undefined;
    case 'chain_thrust':
    case 'chain_push':
    case 'chain_whirl':
      return amount ? near(e, far, fist[skill].feel.holds[amount - 1]) : undefined;
    case 'grand':
      return amount === seals.grand.strikes ? near(e, grand.radius, seal.grand.feel.holds[0]) : undefined;
    case 'unseal':
      return amount === seals.unseal.bursts ? near(e, radius, seal.unseal.feel.holds[0]) : undefined;
  }
}
/** For how many frames somebody keeps his pose who is hit here, by the heaviest blow among what the region tells with it. Nothing if
 * there is none: then it was a blade on its way, or something nobody holds still for. */
export function heldBy(hit: Point, events: readonly Effect[]): number | undefined {
  const all = events.map((e) => told(e, hit)).filter((n) => n !== undefined);
  return all.length ? Math.max(...all) : undefined;
}
/** Whether a cut is drawn in layers, see worldBlows.ts: those of the player himself. */
export const layered = (e: Effect | undefined) => e?.type === 'swing' && !!e.amount && !e.remote && !e.hostile;
/** Whether a cut that the region tells of has struck whoever is hit here. */
function struck(cut: Effect, hit: Point) {
  const { by, form, to = cut } = cut;
  // A stroke of the brush ends on whoever it was written on. The others go out in front.
  if (by === 'seal' && !form) return distance(to, hit) < SLACK;
  return told(cut, hit) !== undefined && (form === 'wide' || distance(cut, hit) < SLACK || Math.cos(toward(cut, hit) - toward(cut, to)) > Math.cos(SLASH.halfAngle) - 0.1);
}
/** Whether the viewer himself has struck here. In a duel his rival is told of as hurt, and as somebody else's. */
export const met = (e: Effect) => e.type === 'hit' && !!e.amount && (e.hurt ? !!e.remote && !!e.hostile : !e.remote);
/** The same events, and with each hit of the viewer's own the cut it comes from. The region does not say so, but it tells of both at once.
 * `rivals`: with those on the other player in a duel, too. */
export function withCuts(events: readonly Effect[], rivals = true): Effect[] {
  const cuts = events.filter((e) => e.type === 'swing' && !e.remote && e.to),
    // Skills come after those: whoever stands close is within reach of nearly any of them.
    skills = events.filter((e) => (e.type === 'act' || e.type === 'palm' || e.type === 'pulse') && !e.remote);
  return events.map((e) => {
    const cut = met(e) && (rivals || !e.hurt) ? (cuts.find((c) => struck(c, e)) ?? skills.find((s) => told(s, e) !== undefined)) : undefined;
    return cut ? { ...e, cut } : e;
  });
}
/** That of a blade that was thrown a while ago. */
export const thrown = sword.cast.feel.holds[0];
