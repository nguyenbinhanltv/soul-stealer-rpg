import { HZ } from '../../src/world/protocol';
import type { Stroke, Tip } from '../../src/world/lords';
import { court } from '../../src/world/runs';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import type { Hit } from '../../src/world/hits';
import type { Mob } from '../../src/world/zone';
import { living } from './effort';
import { LordRoom, type Doorway, type Script } from './lordRoom';

const stamina = { vigour: 7000, company: 0.9, hardy: 1.5 };
/** She trots round somebody between these distances, in metres and metres a second. */
const trot = { near: 3.6, far: 5.4, pace: 4.6 };
const pounce = { most: 9, waits: 54, again: 44, flies: 20, lands: 10, reach: 2.1, harm: 16, rests: 78 };
/** Her tails come down one after the other, `every` so many ticks, from one side to the other. Whoever stands right beside her
 * is under none of them. */
const lash = { tails: 5, more: 2, spread: 0.36, from: 1.6, length: 7.4, width: 2, waits: 66, every: 13, harm: 16, rests: 100 };
const fires = { count: 4, more: 2, every: 16, from: 1, width: 1.2, speed: 13, harm: 14, rests: 80 };
/** Ticks for which she draws the mist about her, until it has cleared, for which they only sit there, and before each leap. */
const maze = { veils: 50, clears: 40, seeks: 210, again: 100, notice: 56, every: 32, flies: 20, out: 7.4, shy: 3.4, width: 1.7, harm: 18 };
const burst = { reach: 2, harm: 16 };
const found = 180,
  tired = 90;
type Den = { mob: Mob; leap?: Stroke; to?: Point; gone?: true };
type Blow = 'pounce' | 'lash' | 'fires';
/** The same distance from both, but somebody has to be there. */
const between = (a: Point, b: Point, part: number) => ({ x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part });
const inside = (p: Point, most = 11) => (distance(p, court) > most ? offset(court, toward(court, p), most) : { x: p.x, z: p.z });

/** Cửu Vĩ Hồ. Her tails fall in the order in which they light up, her fires go where somebody has stood, and out of the mist
 * she comes back several times over: only she herself is mirrored in the water, which is for the page to show. */
export class FoxRoom extends LordRoom {
  private last?: Blow;
  private way = 1;
  /** Everybody who sits in the mist, she herself among them, until the last of them has leapt. */
  private dens: Den[] = [];
  private known = false;
  /** When the mist last cleared. */
  private cleared = 0;
  /** Until when somebody has the fire of a shadow under his feet. */
  private readonly burning = new Map<string, number>();
  constructor(...door: Doorway) {
    super('fox', offset(court, Math.PI, 7), stamina, 'foxCircles', ...door);
    this.lord.face = 0;
  }
  protected *life(): Script {
    this.show('spawn', '', 90);
    this.lord.away = true;
    yield* this.wait(80);
    this.lord.away = false;
    yield* this.wait(10);
    for (let n = 1; ; n++) {
      if (!this.roused && this.lord.hp <= this.lord.max / 2) {
        this.roused = true;
        this.show('roar', '', 90, 'foxRoars');
        yield* this.wait(90);
        yield* this.hides();
        n = 0;
        continue;
      }
      yield* this.prowls(this.roused ? 34 : 56);
      if (n % (this.roused ? 3 : 4) === 0) yield* this.hides();
      else yield* this.strikes();
    }
  }
  private look(m: Mob, p: Point) {
    m.face = toward(m, p);
  }
  private *prowls(ticks: number): Script {
    const { lord } = this,
      p = this.victim();
    this.way = this.side();
    this.show('move', '', ticks, 'foxCircles');
    for (let i = 0; i < ticks; i++) {
      if (p) this.trots(this.standing.includes(p) ? p : (this.standing[0] ?? p));
      yield;
    }
    lord.anim = 'idle';
  }
  /** Round him, and closer or farther as it takes. She stays off the edge of the court. */
  private trots(p: Point, pace = trot.pace) {
    const { lord } = this,
      d = distance(lord, p),
      closer = d > trot.far ? 0.9 : d < trot.near ? -0.7 : 0;
    this.look(lord, p);
    Object.assign(lord, inside(offset(lord, lord.face + this.way * (Math.PI / 2 - closer), pace / HZ), 10.5));
  }
  private picks(p: Point): Blow {
    const away = distance(this.lord, p);
    const chances: [Blow, number][] = [
      ['pounce', away > 2.4 ? 1.2 : 0.6],
      ['lash', away < 7.5 ? 1.4 : 0],
      ['fires', away > 3 ? 1.3 : 0.4],
    ];
    const open = chances.filter(([blow]) => blow !== this.last);
    let left = this.chance() * open.reduce((sum, [, weight]) => sum + weight, 0);
    this.last = (open.find(([, weight]) => (left -= weight) < 0) ?? open[0])[0];
    return this.last;
  }
  private *strikes(): Script {
    const p = this.victim();
    if (!p) return yield;
    const blow = this.picks(p);
    if (blow === 'lash') return yield* this.lashes(p);
    if (blow === 'fires') return yield* this.burns(p);
    yield* this.springs(p);
  }
  /** Once more after the first time, and in a rage twice, at somebody else if there is anybody. */
  private *springs(first: Point): Script {
    const { lord } = this,
      times = this.roused ? 3 : 2;
    let p: Point | undefined = first;
    for (let i = 0; i < 80 && distance(lord, p) > pounce.most; i++) {
      this.trots(p, 7);
      yield;
    }
    for (let i = 0; i < times && p; i++) {
      const waits = i ? pounce.again : pounce.waits,
        from = { x: lord.x, z: lord.z },
        at = inside(p);
      this.look(lord, at);
      this.throw({ shape: 'fan', ...at, face: 0, reach: pounce.reach }, pounce.harm, { wait: waits, heavy: 'fall' });
      this.show('windup', 'pounce', waits - pounce.flies, 'foxCrouches');
      yield* this.wait(waits - pounce.flies);
      this.show('attack', 'pounce', pounce.flies);
      for (let n = 1; n <= pounce.flies; n++) {
        Object.assign(lord, between(from, at, n / pounce.flies));
        yield;
      }
      if (i === times - 1) break;
      this.show('recover', 'pounce', pounce.lands);
      yield* this.wait(pounce.lands);
      p = this.victim();
    }
    yield* this.pants('pounce', pounce.rests);
  }
  private *pants(act: string, ticks: number): Script {
    this.show('recover', act, ticks, 'foxOpen');
    yield* this.wait(ticks);
  }
  private *lashes(p: Point): Script {
    const { lord } = this,
      way = this.side(),
      count = lash.tails + (this.roused ? lash.more : 0);
    this.look(lord, p);
    for (let i = 0; i < count; i++) {
      const face = lord.face + way * (i - (count - 1) / 2) * lash.spread;
      this.throw({ shape: 'lane', ...offset(lord, face, lash.from), face, reach: lash.length, width: lash.width }, lash.harm, {
        ...{ wait: lash.waits + i * lash.every, firm: true, heavy: 'stagger' },
      });
    }
    this.show('windup', 'lash', lash.waits, 'foxLashes');
    yield* this.wait(lash.waits);
    const falls = (count - 1) * lash.every + 14;
    this.show('attack', 'lash', falls);
    yield* this.wait(falls);
    yield* this.pants('lash', lash.rests);
  }
  /** One after the other, each to where somebody stands as it is shown, so whoever keeps walking has them all behind him. */
  private *burns(first: Point): Script {
    const { lord } = this,
      count = fires.count + (this.roused ? fires.more : 0);
    this.show('windup', 'fires', HZ, 'foxFires');
    let p: Point | undefined = first,
      over = HZ;
    for (let t = 0; t <= over; t++) {
      if (t === HZ) this.show('attack', 'fires', over - HZ);
      if (p) this.look(lord, p);
      if (p && t % fires.every === 0 && t / fires.every < count) {
        const { face } = lord,
          start = offset(lord, face, fires.from),
          reach = this.toRim(start, face),
          runs = Math.max(12, Math.round((reach / fires.speed) * HZ));
        this.throw({ shape: 'lane', ...start, face, reach, width: fires.width }, fires.harm, { run: 'on', runs, firm: true });
        over = Math.max(over, t + HZ + 10);
        p = this.victim();
      }
      yield;
    }
    yield* this.pants('fires', fires.rests);
  }
  /** Metres from there to the edge of the court. */
  private toRim(from: Point, face: number, rim = 12) {
    const x = from.x - court.x,
      z = from.z - court.z,
      along = x * Math.sin(face) + z * Math.cos(face);
    return Math.max(1, Math.sqrt(Math.max(0, along * along + rim * rim - x * x - z * z)) - along);
  }

  // The maze
  private *hides(): Script {
    const { lord, ticket } = this;
    this.known = false;
    this.show('windup', 'maze', maze.veils, 'foxVeils');
    yield* this.wait(maze.veils - 12);
    lord.away = true;
    yield* this.wait(12);
    // In the hard difficulty the mist comes down a second time, and they change places.
    for (const seeks of ticket.hard ? [maze.again, maze.seeks] : [maze.seeks]) {
      this.sits();
      this.show('move', 'maze', maze.clears + seeks, 'foxHides');
      yield* this.wait(maze.clears);
      for (const { mob } of this.dens) mob.away = false;
      this.cleared = this.zone.t;
      for (let i = 0; i < seeks && !this.known; i++) {
        for (const { mob } of this.dens) this.look(mob, this.nearest(mob));
        yield;
      }
      if (this.known) return yield* this.reels();
    }
    yield* this.leaps();
    if (this.known) return yield* this.reels();
    this.scatter();
    yield* this.pants('maze', tired);
  }
  private nearest(m: Point): Point {
    return [...this.standing].sort((a, b) => distance(a, m) - distance(b, m))[0] ?? court;
  }
  /** So many of them round the court, in any order, and she is any one of them. Nobody sits in the south, with his back to
   * whoever looks on, or right beside somebody. */
  private sits() {
    const count = this.roused ? 5 : 3,
      places = this.shuffled([1, 2, 3, 4, 5, 6, 7].map((eighth) => offset(court, (eighth * Math.PI) / 4, maze.out))),
      room = (at: Point) => Math.min(maze.shy, ...this.standing.map((p) => distance(p, at))),
      free = places.sort((a, b) => room(b) - room(a)).slice(0, count),
      own = Math.min(count - 1, Math.floor(this.chance() * count));
    this.scatter();
    this.dens = free.map((at, i) => {
      const mob = i === own ? this.lord : this.shade(at);
      Object.assign(mob, at, { away: true, anim: 'sit', until: this.zone.t });
      this.look(mob, this.nearest(at));
      return { mob };
    });
  }
  /** Nothing about it is told apart from her but its number, by which the page knows whom to mirror. */
  private shade(at: Point) {
    const m = this.raise('fox', at);
    m.hp = this.lord.hp;
    m.max = this.lord.max;
    return m;
  }
  private shuffled<T>(all: T[]) {
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(this.chance() * (i + 1)));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  }
  /** Whoever is left leaps at somebody, one after the other, through him and as far as there is room. */
  private *leaps(): Script {
    const order = this.shuffled([...this.dens]);
    this.show('attack', 'maze', (order.length - 1) * maze.every + maze.notice + maze.flies, 'foxLeaps');
    for (let t = 0; t <= (order.length - 1) * maze.every + maze.notice + maze.flies; t++) {
      if (this.known) return;
      for (const [i, den] of order.entries()) this.leap(den, t - i * maze.every);
      yield;
    }
  }
  private leap(den: Den, t: number) {
    const { mob } = den,
      { t: now } = this.zone;
    if (den.gone || t < 0) return;
    if (t === 0) {
      const p = this.victim() ?? court;
      this.look(mob, p);
      const from = { x: mob.x, z: mob.z },
        reach = this.toRim(from, mob.face, 10.5);
      den.leap = this.throw({ shape: 'lane', ...from, face: mob.face, reach, width: maze.width }, maze.harm, {
        ...{ wait: maze.notice, heavy: 'fall', by: mob },
      });
      den.to = offset(from, mob.face, reach);
      Object.assign(mob, { anim: 'crouch', until: now + maze.notice });
    }
    const { leap, to } = den;
    if (!leap || !to || t < maze.notice) return;
    if (t === maze.notice) Object.assign(mob, { anim: 'leap', until: now + maze.flies });
    const part = Math.min(1, (t - maze.notice) / maze.flies);
    Object.assign(mob, between(leap, to, part));
    if (part < 1) return;
    den.gone = true;
    mob.anim = 'spent';
    if (mob !== this.lord) this.zone.mobs.delete(mob.id);
  }
  private *reels(): Script {
    const { lord } = this;
    this.scatter();
    this.show('recover', 'found', found, 'foxFound');
    lord.anim = 'idle';
    yield* this.wait(found);
  }
  /** The shadows are gone, and with them what they were about to do. */
  private scatter() {
    for (const { mob, leap } of this.dens) {
      if (leap && leap.lands > this.zone.t) this.wipe(leap);
      if (mob !== this.lord) this.zone.mobs.delete(mob.id);
    }
    this.dens = [];
    Object.assign(this.lord, { anim: 'idle', away: false });
  }
  /** One of them that has not leapt yet, so that somebody still has to tell which it is. */
  private unsure(m: Mob) {
    return this.dens.find(({ mob, gone, leap }) => mob === m && !gone && !(leap && leap.lands <= this.zone.t));
  }
  veiled(m: Mob) {
    return !!this.unsure(m);
  }
  /** Nothing throws a shadow down either, or he would know it by that. */
  override chief(m: Mob) {
    return super.chief(m) || this.dens.some(({ mob }) => mob === m);
  }
  /** Whether he has gone for this one. What he has begun before the mist cleared has not, be it a circle on the ground, a wheel or
   * a rain of swords. */
  private sought({ from, family, began }: Hit) {
    if (!living(from)) return false;
    if (began !== undefined) return began >= this.cleared;
    // The beat of a circle does not say when that was drawn.
    return !(family && this.zone.drawn(from.id).some((ring) => ring.began < this.cleared));
  }
  protected override tipOf(id = ''): Tip {
    return (this.burning.get(id) ?? 0) > this.zone.t ? 'foxBurns' : super.tipOf();
  }
  override damage(m: Mob, hits: Hit[]) {
    const den = this.unsure(m);
    // In the air a shadow is nothing to strike at, and whoever turns her own leap has wounded her but not found her.
    if (!den) return m === this.lord ? super.damage(m, hits) : 0;
    const by = hits.filter((h) => this.sought(h));
    if (m.away || !by.length) return 0;
    if (m === this.lord) {
      this.known = true;
      for (const { from } of by) this.solved(from.id);
      return super.damage(m, by);
    }
    // Fire is all there is to a shadow, and it goes for whoever has cut it open, from however far.
    den.gone = true;
    if (den.leap && den.leap.lands > this.zone.t) this.wipe(den.leap);
    this.zone.mobs.delete(m.id);
    for (const p of new Set(by.map((h) => h.from))) {
      this.effort.record(p.id);
      const { lands } = this.throw({ shape: 'fan', x: p.x, z: p.z, face: 0, reach: burst.reach }, burst.harm, { firm: true });
      this.burning.set(p.id, lands);
    }
    return 0;
  }
}
