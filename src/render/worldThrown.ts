/**
 * The swords of Phi Kiếm in a match. Everybody sees such a blow being wound up there, and the region tells of the sword only in the tick
 * in which it strikes. So it sets off here before that, by as much as it needs for its way, and its master lets go of it just then.
 *
 * Nothing of this says that it strikes. What is seen of that, and heard, waits for the word of the region.
 */
import type { Family } from '../world/build';
import { HZ, type Effect, type Frame, type Pose } from '../world/protocol';
import { distance, toward, type Point } from '../world/shore';
import { flightOf } from './worldFlights';

/** Seconds of its way that have to be left. Somebody who is seen later than that gets his sword with the word of the region. */
const LEAST = 0.07;
/** Ticks by which the page may be wrong about the time: a pose that ends so shortly before the blow has not been broken off. */
const LOOSE = 3;
/** Metres between where somebody threw and where he is seen. */
const NEAR = 2;
/** What a rival carries until it has been seen. Every sword of his is red, only its shape can be another one. */
const USUAL: Family = 'slash';

export type Throws = {
  /** One sets off. It arrives in so many seconds, where `e.to` is by then. */
  throws(e: Effect & { to: Point }, seconds: number): void;
  /** Its master has been stopped. */
  fails(e: Effect): void;
};
type Flying = { e: Effect & { to: Point }; at: string; leaves: number; strikes: number };

const throwing = ({ hp, calling = 'sword', anim, warn }: Pose) => hp > 0 && calling === 'sword' && anim === 'cast' && warn > 0;
const turned = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

export class Thrown {
  private readonly flying = new Map<string, Flying>();
  private readonly carries = new Map<string, Family>();
  constructor(private readonly tell: Throws) {}

  reset() {
    this.flying.clear();
    this.carries.clear();
  }

  /** Somebody is gone. */
  forget(id: string) {
    this.flying.delete(id);
  }

  /** For everybody who is drawn in a match: how he is to be shown. `where` says at which place somebody is drawn. */
  follow(a: Pose, me: string, { duel }: Frame, tick: number, all: readonly Pose[], where: (b: Pose) => Point): Pose {
    const f = this.flying.get(a.id);
    if (!duel || !throwing(a) || (f && f.strikes !== a.warn)) {
      if (!f) return a;
      this.flying.delete(a.id);
      if (tick < f.strikes - LOOSE) this.tell.fails(f.e);
      if (!throwing(a)) return a;
    }
    if (f?.strikes === a.warn) {
      const b = all.find(({ id }) => id === f.at);
      // It keeps to whom it was thrown at. Whoever dashes gets out of its way.
      if (b && b.hp > 0 && b.anim !== 'dash' && tick < f.strikes) Object.assign(f.e.to, flat(where(b)));
      return { ...a, warn: f.leaves };
    }
    const from = flat(where(a)),
      b = this.target(a, from, duel!, all, where);
    if (!b || a.warn <= tick) return a;
    const rival = duel!.opponents.includes(a.id),
      family = a.id === me ? duel!.blade : (this.carries.get(a.id) ?? USUAL),
      to = flat(where(b)),
      left = (a.warn - tick) / HZ,
      takes = flightOf(family, distance(from, to));
    if (left > takes || left < LEAST) return left < LEAST ? a : { ...a, warn: a.warn - takes * HZ };
    const e = { type: 'cast' as const, ...from, to, family, amount: 1, told: 'ahead' as const, ...(a.id !== me && { remote: true, actor: a.id }), ...(rival && { hostile: true as const }) };
    this.flying.set(a.id, { e, at: b.id, leaves: tick, strikes: a.warn });
    this.tell.throws(e, left);
    return { ...a, warn: tick };
  }

  /** What the region says goes on from here, and of a sword that is in the air already it says that it has struck. `all`: everybody as
   * this word of it has them. */
  receive({ duel, events }: Frame, me: string, all: readonly Pose[]): Effect[] {
    if (!duel) return events;
    return events.map((e) => {
      if (e.type !== 'cast' || e.by) return e;
      const id = e.remote ? this.thrower(e, duel, me, all) : me;
      if (!id) return e;
      if (e.family) this.carries.set(id, e.family);
      return this.flying.delete(id) ? { ...e, told: 'echo' as const } : e;
    });
  }

  /** The region does not name him, but whoever stands where it was thrown from on that side is the one. */
  private thrower(e: Effect, { opponents }: NonNullable<Frame['duel']>, me: string, all: readonly Pose[]) {
    let who: string | undefined,
      least = NEAR;
    for (const a of all) {
      const far = distance(a, e);
      if (a.kind === 'ronin' && a.id !== me && opponents.includes(a.id) === !!e.hostile && far < least) [who, least] = [a.id, far];
    }
    return who;
  }

  /** The region throws it at whoever is nearest, and turns him that way. */
  private target(a: Pose, from: Point, { opponents }: NonNullable<Frame['duel']>, all: readonly Pose[], where: (b: Pose) => Point) {
    const rival = opponents.includes(a.id);
    let best: Pose | undefined,
      least = Infinity;
    for (const b of all) {
      if (b.kind !== 'ronin' || b.hp <= 0 || b.id === a.id || opponents.includes(b.id) === rival) continue;
      const at = where(b),
        far = turned(toward(from, at) - a.face) * 4 + distance(from, at);
      if (far < least) [best, least] = [b, far];
    }
    return best;
  }
}

const flat = ({ x, z }: Point) => ({ x, z });
