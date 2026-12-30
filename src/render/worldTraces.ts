/** The traces of cuts that are drawn before they land, with the flag `feel`: they are at their brightest in the frame of the hit, and
 * stand still for as long as the weapon does. */
import { HZ } from '../world/protocol';
import { takenBy, type Timed } from './vfx/pool';

type Lit = Timed & { power?: number };
/** `born` and `power`: as it was drawn. Whoever finds another birth has another trace before him, for the pieces are used again. */
type Piece = { piece: Lit; born: number; power?: number };
type Trace = { whose: string; own: boolean; lands: number; since: number; still?: readonly [from: number, until: number]; pieces: Piece[] };

/** How bright a trace is while the weapon is on its way, when it lands and after it, as shares of what it is without the flag. */
const LIGHT = { before: 0.55, lands: 1.3, after: 0.5 } as const;
/** Seconds in which it comes up to that, and in which most of the difference is gone again. */
const RISES = 2 / HZ;
const FALLS = 0.045;
/** Seconds after which nothing is left of any of them. */
const GONE = 0.8;

/** So many seconds after it has landed, or before that if it is less than none. */
export function shine(since: number) {
  const { before, lands, after } = LIGHT;
  return since < 0 ? before + (lands - before) * Math.max(0, 1 + since / RISES) ** 2 : after + (lands - after) * Math.exp(-since / FALLS);
}

export class Traces {
  private all: Trace[] = [];

  clear() {
    this.all = [];
  }
  /** How many of one kind of people have set off within the last few frames. */
  crowd(own: boolean, now: number) {
    return this.all.filter((t) => t.own === own && now - t.since < 4 / HZ).length;
  }
  /** Everything that this draws belongs to a cut that lands at `lands`. */
  add(whose: string, own: boolean, now: number, lands: number, draw: () => void) {
    const pieces = takenBy(draw).map((piece: Lit) => ({ piece, born: piece.born, power: piece.power }));
    this.all.push({ whose, own, lands, since: now, pieces });
  }
  /** The region has the last one of his land at another time than his page took it to. What is drawn of it goes along. */
  lands(whose: string, at: number) {
    const last = this.all.findLast((t) => t.whose === whose),
      by = last ? at - last.lands : 0;
    if (!last || Math.abs(by) < 0.5 / HZ) return;
    last.lands = at;
    for (const p of last.pieces) if (p.piece.born === p.born) p.piece.born = p.born += by;
  }
  /** The last one of his does not land. Nothing more is seen of it. */
  fails(whose: string, now: number) {
    const last = this.all.findLast((t) => t.whose === whose);
    if (!last) return;
    this.all.splice(this.all.indexOf(last), 1);
    for (const { piece, born } of last.pieces) if (piece.born === born) piece.born = now - piece.life;
  }
  /** The last one of his stays as it is `from` then on. */
  stop(whose: string, from: number, until: number) {
    const last = this.all.findLast((t) => t.whose === whose);
    if (last) last.still = [from, until];
  }
  draw(now: number, dt: number) {
    this.all = this.all.filter(({ since }) => now - since < GONE);
    for (const { pieces, lands, still: [from, until] = [0, 0] } of this.all)
      for (const p of pieces) {
        const { piece } = p;
        if (piece.born !== p.born) continue;
        if (now > from + 1e-6 && now < until + 1e-6 && p.born < now) piece.born = p.born += dt;
        if (p.power) piece.power = p.power * shine(now - lands);
      }
  }
}
