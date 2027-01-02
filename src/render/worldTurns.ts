/**
 * The plain blows of a match. The region knows one of them there, and each is as strong as the one before, so it calls all of them the
 * first. Blows that follow each other are shown from one side and then from the other, or three of them would look like one.
 *
 * The last and heavy one of a chain is never shown, because nobody strikes harder with it here.
 */
import type { Effect, Frame, Pose } from '../world/protocol';
import { distance } from '../world/shore';

/** Ticks between two blows that belong together, from landing to landing. */
const TOGETHER = 100;
/** Ticks by which the word on a blow may be off. His own page winds it up before the region does, and both are about the same one. */
const LOOSE = 20;
/** Metres between where somebody struck and where he is seen. */
const NEAR = 2;

type Turn = { strikes: number; until: number; second: boolean };

export class Turns {
  private readonly of = new Map<string, Turn>();

  reset() {
    this.of.clear();
  }
  /** Somebody is gone. */
  forget(id: string) {
    this.of.delete(id);
  }

  /** How somebody in a match is to be shown. */
  shown(a: Pose, tick: number): Pose {
    if (a.kind !== 'ronin' || a.anim !== 'slash_1') return a;
    const turn = this.of.get(a.id);
    if (a.warn > 0) {
      const same = turn && Math.abs(a.warn - turn.strikes) <= LOOSE;
      this.of.set(a.id, { strikes: a.warn, until: a.until, second: same ? turn.second : this.next(turn, a.warn) });
    }
    return this.known(a, tick);
  }
  /** The same without taking note of him. Nobody who has never been shown strikes a second one. */
  known(a: Pose, tick: number): Pose {
    if (a.kind !== 'ronin' || a.anim !== 'slash_1') return a;
    const turn = this.of.get(a.id);
    // One without a time to strike is over, or one that his own page begins. That is the next one already.
    const second = turn && Math.abs(a.until - turn.until) <= LOOSE ? turn.second : this.next(turn, a.warn || tick);
    return second ? { ...a, anim: 'slash_2' } : a;
  }
  private next(turn: Turn | undefined, at: number) {
    return !!turn && !turn.second && at - turn.strikes < TOGETHER;
  }

  /** The same for what the region says of the blows. */
  receive({ events, tick }: Frame, me: string, all: readonly Pose[]): Effect[] {
    return events.map((e) => {
      if (e.type !== 'swing' || e.amount !== 1 || e.form) return e;
      const turn = this.of.get((e.remote ? this.striker(e, me, all) : me) ?? '');
      return turn?.second && Math.abs(tick - turn.strikes) <= LOOSE ? { ...e, amount: 2 } : e;
    });
  }
  /** The region does not name him, but he stands where the blow came from. */
  private striker(e: Effect, me: string, all: readonly Pose[]) {
    let who: string | undefined,
      least = NEAR;
    for (const a of all) {
      const far = distance(a, e);
      if (a.kind === 'ronin' && a.id !== me && (a.calling ?? 'sword') === (e.by ?? 'sword') && far < least) [who, least] = [a.id, far];
    }
    return who;
  }
}
