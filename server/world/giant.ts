import { HZ } from '../../src/world/protocol';
import { court, rooted } from '../../src/world/runs';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { LordRoom, type Doorway, type Script } from './lordRoom';

const stamina = { vigour: 4800, company: 0.9, hardy: 1.5 };
/** Metres from where he stands between which a blow finds its place, ticks before it lands, and ticks for which what has
 * struck lies open. */
const palm = { from: 3, to: 12.4, reach: 2.4, waits: 56, harm: 16, open: 135 };
const dig = { from: 4, to: 24, reach: 2, waits: 60, harm: 16, open: 130 };
const clap = { from: 3.4, to: 10.6, length: 8.4, width: 2.6, waits: 66, harm: 18, open: 160 };
const gnaw = { from: 3, to: 6.8, reach: 2.2, waits: 50, harm: 18, open: 140 };
const sweep = { reach: 11.6, half: 0.8, waits: 66, again: 48, takes: 37, harm: 16, lies: 9.6, open: 140 };
const cage = { reach: 4.3, core: 1.1, gap: 0.62, closes: 93, harm: 16, calls: 72, tired: 230, bows: 5.3 };
/** In the hard difficulty the open hand closes once more, so long before it is drawn back. */
const shuts = { reach: 2.6, harm: 14, before: 62 };
/** Ticks for which a blow has just landed, and those in which what he has laid down is drawn back. */
const landed = 14,
  lifts = 26;
type Blow = 'palm' | 'dig' | 'sweep' | 'clap' | 'gnaw';
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Vạn Cốt. He never leaves his place, and nothing reaches him there: only the hand that has struck lies open, for as long
 * as it lies. */
export class GiantRoom extends LordRoom {
  private last?: Blow;
  constructor(...door: Doorway) {
    super('giant', rooted.home, stamina, 'giantWaits', ...door);
    this.lord.away = true;
  }
  protected *life(): Script {
    this.show('spawn', '', 100);
    yield* this.wait(100);
    for (let n = 1; ; n++) {
      if (!this.roused && this.lord.hp <= this.lord.max / 2) {
        this.roused = true;
        this.show('roar', '', 90, 'giantRoars');
        yield* this.wait(90);
        yield* this.prison();
      } else if (this.roused && n % 5 === 0) yield* this.prison();
      else yield* this.strikes();
    }
  }
  /** In a rage, and in company, one blow brings the next, and only the last of the two stays open. */
  private *strikes(): Script {
    const p = this.victim();
    if (!p) return yield;
    const blow = this.picks(p),
      twice = (this.roused || this.standing.length > 1) && (blow === 'palm' || blow === 'dig' || blow === 'sweep');
    if (blow === 'sweep') {
      const way = this.side();
      yield* this.sweeps(way, sweep.waits);
      if (twice) yield* this.sweeps(-way, sweep.again);
      return yield* this.lies('sweep', offset(rooted.turns, (twice ? -way : way) * sweep.half, sweep.lies), sweep.open);
    }
    if (twice) {
      yield* this.falls(blow, p);
      this.show('attack', blow, landed);
      yield* this.wait(landed);
    }
    const next = twice ? (this.victim() ?? p) : p,
      then = twice ? (distance(rooted.home, next) < palm.to ? 'palm' : 'dig') : blow;
    const at = yield* this.falls(then, next);
    yield* this.lies(then, at, { palm, dig, clap, gnaw }[then].open);
  }
  private picks(p: Point): Blow {
    const away = distance(rooted.home, p),
      swept = distance(rooted.turns, p) < sweep.reach && Math.abs(angle(toward(rooted.turns, p))) < sweep.half;
    const chances: [Blow, number][] = [
      // Out of his reach it falls short of whoever it is meant for, and lies there all the same.
      ['palm', away < palm.to + 1 || this.last === 'dig' ? 1.2 : 0],
      ['dig', away > 10.5 ? 1.5 : 0.6],
      ['sweep', swept ? 1.1 : 0],
      ['clap', away > clap.from && away < clap.to ? 0.9 : 0],
      ['gnaw', away < gnaw.to + gnaw.reach ? 1.4 : 0],
    ];
    const open = chances.filter(([blow]) => blow !== this.last);
    let left = this.chance() * open.reduce((sum, [, weight]) => sum + weight, 0);
    this.last = (open.find(([, weight]) => (left -= weight) < 0) ?? ['dig'])[0];
    return this.last;
  }
  /** Where he can reach that is nearest to somebody. */
  private near(p: Point, from: number, to: number): Point {
    const spot = offset(rooted.home, toward(rooted.home, p), Math.min(to, Math.max(from, distance(rooted.home, p)))),
      out = distance(spot, court);
    return out > 11 ? offset(court, toward(court, spot), 11) : spot;
  }
  /** Something comes down on somebody, or up under him. Gives the place where it lies then. */
  private *falls(blow: Exclude<Blow, 'sweep'>, p: Point): Generator<void, Point, void> {
    const { from, to, waits, harm, ...how } = { palm, dig, clap, gnaw }[blow],
      at = this.near(p, from, to);
    this.show('windup', blow, waits, ({ palm: 'giantPalm', dig: 'giantDig', clap: 'giantClap', gnaw: 'giantGnaw' } as const)[blow]);
    if ('width' in how) {
      // Straight across his way, so that there is one way out: to or fro.
      const face = toward(rooted.home, at) + Math.PI / 2;
      this.throw({ shape: 'lane', ...offset(at, face, -how.length / 2), face, reach: how.length, width: how.width }, harm, {
        ...{ wait: waits, firm: true, heavy: 'fall' },
      });
    } else this.throw({ shape: 'fan', ...at, face: 0, reach: how.reach }, harm, { wait: waits, ...(blow === 'dig' && { firm: true }) });
    yield* this.wait(waits);
    return at;
  }
  private *sweeps(way: number, waits: number): Script {
    this.show('windup', 'sweep', waits, 'giantSweep');
    const { reach, half, harm, takes } = sweep;
    this.throw({ shape: 'fan', ...rooted.turns, face: 0, reach, half }, harm, {
      ...{ wait: waits, run: way > 0 ? 'left' : 'right', runs: takes, heavy: 'stagger' },
    });
    yield* this.wait(waits);
    this.show('attack', 'sweep', takes);
    yield* this.wait(takes);
  }
  /** What has struck lies there, and is all there is of him to strike at. */
  private *lies(blow: Blow, at: Point, open: number): Script {
    const { lord } = this;
    Object.assign(lord, at);
    lord.away = false;
    if (blow !== 'sweep') {
      this.show('attack', blow, landed, blow === 'gnaw' ? 'giantBites' : 'giantOpen');
      yield* this.wait(landed);
    }
    this.show('recover', blow, open, blow === 'gnaw' ? 'giantBites' : 'giantOpen');
    if (this.ticket.hard && blow !== 'gnaw') {
      yield* this.wait(open - shuts.before);
      this.tip = 'giantShuts';
      this.throw({ shape: 'fan', ...at, face: 0, reach: shuts.reach }, shuts.harm);
      yield* this.wait(shuts.before);
    } else yield* this.wait(open);
    yield* this.back();
  }
  private *back(): Script {
    this.lord.away = true;
    this.show('move', '', lifts, 'giantWaits');
    yield* this.wait(lifts);
    Object.assign(this.lord, rooted.home);
  }
  /** The way out leads into the court, never against its edge. Its tip lies where the ribs meet, so the middle strikes as a
   * whole once they are there. */
  private shuts(p: Point) {
    const { reach, core, gap, closes, harm } = cage,
      at = { x: p.x, z: p.z },
      face = toward(p, court) + this.between(-1, 1) + Math.PI;
    this.throw({ shape: 'fan', ...at, face, reach, half: Math.PI - gap }, harm, { run: 'in', runs: closes, firm: true });
    this.throw({ shape: 'fan', ...at, face: 0, reach: core }, harm, { wait: HZ + Math.round(closes * (1 - core / reach)), firm: true });
  }
  /** Ribs come up around one after the other and close, each open on one side. Then he has nothing left. */
  private *prison(): Script {
    const { closes, calls, tired } = cage,
      count = this.ticket.hard ? 3 : 2,
      // One is gone before the next comes up, or its way out might lead into the ribs of the last.
      each = HZ + closes + 1;
    this.show('windup', 'art', calls, 'giantCalls');
    yield* this.wait(calls);
    this.show('attack', 'art', count * each, 'giantCage');
    for (let i = 0; i < count; i++) {
      const p = this.victim();
      if (p) this.shuts(p);
      yield* this.wait(each);
    }
    const p = this.standing[0] ?? court,
      aside = Math.max(-2, Math.min(2, (p.x - court.x) * 0.4)),
      { lord } = this;
    Object.assign(lord, { x: court.x + aside, z: rooted.home.z + cage.bows });
    lord.away = false;
    this.show('recover', 'art', tired, 'giantBows');
    yield* this.wait(tired);
    yield* this.back();
  }
}
