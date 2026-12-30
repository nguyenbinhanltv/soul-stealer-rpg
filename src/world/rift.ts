/** A rift: for one minute the light goes down over a camp of the open field and more foes stand up there than the camp
 * has. Each of them fills a bar, and the bar is what comes next: full, everybody who had a hand in it gets it at once.
 * No door, no party. The region keeps the one rift it may have, and the page draws it from `RiftView`. */
import type { Family, Hero, Reward } from './build';
import type { Fighter } from './hits';
import { HZ } from './protocol';
import { brings, joined, say, spot, type Saying } from './say';
import { camps, distance, nearer, winterCamps, type Point } from './shore';
import type { Mob, Zone } from './zone';

const sec = (n: number) => n * HZ;
/** How long one lasts, and how long after it began the next one may begin. */
export const lasts = sec(60),
  every = sec(600);
/** How far from the middle of the camp its line runs, in metres. All of its places lie within. */
export const edge = 12;
/** Whoever is this near counts among those the bar is made for, and is told how it stands. */
const about = 24;
/** Ticks that a foe stays down, before the two seconds that every foe takes to stand up. */
const down = sec(1.5);
/** As after any other fall, `campRespawn` in zone.ts. */
const rest = sec(75);
/** How long the page still says how it went. */
const told = sec(6);

/** What the bar brings, one after the other. Set with `scripts/verify/world-balance.mjs --rifts`. */
export const prizes: readonly { xp?: number; ash?: number }[] = [{ xp: 4 }, { ash: 2 }, { xp: 6 }, { ash: 3 }, { xp: 8 }];
/** How many foes each of them takes from one fighter alone. */
const alone = [8, 10, 12, 14, 16];
/** Every further fighter makes it so much longer, up to as many as the places of a camp can feed. */
const each = 0.7,
  most = 4;
export const needed = (step: number, people: number) => Math.round(alone[step] * (1 + each * (Math.min(most, Math.max(1, people)) - 1)));
/** Of the eight places that a crowd opens anyway, so many stand open. Nobody alone has to take all of them on. */
export const reserves = (people: number) => Math.min(8, 2 * people);
/** Of how many foes of a bar somebody needs a share to be paid with the others: a tenth, and never more than two, for in a
 * crowd many have a hand in each. */
export const due = (need: number) => Math.min(2, Math.ceil(need / 10));

/** One that is open. It is saved with the region, and nothing is while there is none. */
export type Open = {
  camp: number;
  began: number;
  step: number;
  felled: number;
  need: number;
  /** Who has earned a share of how many foes of this bar, with the family of their last blow. */
  hands: Record<string, { foes: number; family?: Family }>;
  /** How many prizes everybody has. */
  got: Record<string, number>;
  /** When it closed. */
  over?: number;
};
/** What a page is told. Whoever is far away only knows where it is and how long it lasts. */
export type RiftView = { camp: number; left: number } | (RiftNear & { camp: number; left: number });
export type RiftNear = { step: number; felled: number; need: number; got: number };

const sites = (z: Pick<Zone, 'area'>) => (z.area === 'shore' ? camps : winterCamps);
export const placeOf = (area: Zone['area'], camp: number): Point => (area === 'shore' ? camps : winterCamps)[camp];
/** Somebody who fights himself. A hunt that goes on by itself neither calls a rift nor gets anything from one. */
const fights = (p: Fighter, t: number) => p.session && !p.dead && p.hp > 0 && !p.trip && p.lastActive >= t - sec(15);
/** The same number for the same region and tick, so that a rift can be told again. */
function draw(seed: string, n: number) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) % n;
}

export class Rift {
  constructor(
    /** From this tick on the next one opens, as soon as somebody fights at a camp. */
    public next: number,
    public now?: Open,
  ) {}
  /** After a start the next one waits as long as ever. */
  static from(t: number, now?: Open) {
    return new Rift((now?.began ?? t) + every, now);
  }
  /** The camp that has one now. */
  get camp() {
    const { now } = this;
    return now && !now.over ? now.camp : undefined;
  }
  step(z: Zone) {
    const { now } = this,
      { t } = z;
    if (now?.over) {
      if (t >= now.over + told) this.now = undefined;
    } else if (now) {
      if (t >= now.began + lasts) this.close(z, now);
      else if (t % 15 === 0) this.raise(z, now);
    } else if (t % HZ === 0 && t >= this.next && !['calling', 'fight'].includes(z.gate.phase)) this.open(z);
  }
  private crowd(z: Zone, camp: number) {
    let n = 0;
    for (const p of z.people.values()) if (fights(p, z.t) && nearer(p, sites(z)[camp], about)) n++;
    return n;
  }
  /** It opens where somebody is fighting, so that nobody has to run for it, and the server draws which of these camps. */
  private open(z: Zone) {
    const { t } = z;
    const busy = sites(z).flatMap((c, i) =>
      [...z.people.values()].some((p) => fights(p, t) && p.combat > t && nearer(p, c, edge)) ? [i] : [],
    );
    if (!busy.length) return;
    const camp = busy[draw(z.epoch + '/' + t, busy.length)];
    this.next = t + every;
    this.now = { camp, began: t, step: 0, felled: 0, need: needed(0, this.crowd(z, camp)), hands: {}, got: {} };
    this.raise(z, this.now);
  }
  /** Whether this foe has its place at the camp of the rift, while that is open. */
  has(z: Zone, m: Mob) {
    const { camp } = this;
    return camp !== undefined && !m.child && !m.circle && (m.extras ? m.reserveFor === camp : nearer(m.home, sites(z)[camp], 8));
  }
  private foes(z: Zone) {
    return [...z.mobs.values()].filter((m) => this.has(z, m));
  }
  /** Whoever lies there stands up again soon, and nobody hides any more. */
  private raise(z: Zone, { camp, began }: Open) {
    const { t } = z;
    z.openReserves(camp, sites(z)[camp], reserves(this.crowd(z, camp)));
    for (const m of this.foes(z)) {
      if (z.grounds?.waiting(m)) m.awake = true;
      if (!m.hp && m.respawn > t) m.respawn = Math.min(m.respawn, t === began ? t : t + down);
    }
  }
  /** Whether this foe is there only because of the rift. Such a one leaves nothing by itself, or a crowd could fell foes
   * without end. What stood in the camp before pays as ever, and both fill the bar. */
  private raised(m: Mob, now: Open) {
    return m.born >= now.began;
  }
  /** A foe has fallen. True if the bar is all there is for it. */
  fell(z: Zone, m: Mob) {
    const { now } = this,
      { t } = z;
    if (!now || !this.has(z, m)) return false;
    const raised = this.raised(m, now);
    let some = false;
    for (const [id, c] of Object.entries(m.credit)) {
      const p = z.people.get(id);
      if (!p || c.automatic || !z.earned(m, p, c)) continue;
      const hand = (now.hands[id] ??= { foes: 0 });
      hand.foes++;
      hand.family = c.family ?? hand.family;
      some = true;
      if (raised) z.reap(m, p);
    }
    if (raised) m.respawn = t + down;
    if (some && ++now.felled >= now.need) this.pay(z, now);
    return raised;
  }
  /** To all who did enough for this bar and are still in the region, also on the ground. What they have stays theirs. */
  private pay(z: Zone, now: Open) {
    const grants: Record<string, Reward> = {},
      // The tick names it. A number would begin again after a release that does not know rifts, and that name is paid.
      source = z.epoch + '/' + z.area + '/rift/' + now.began + '/' + now.step;
    for (const [id, { foes, family }] of Object.entries(now.hands)) {
      if (!z.people.has(id) || foes < due(now.need)) continue;
      grants[id] = { source, kind: 'rift', prize: now.step, ...(family && { family }) };
      now.got[id] = (now.got[id] ?? 0) + 1;
    }
    if (Object.keys(grants).length) z.settlements.push({ grants });
    now.hands = {};
    now.felled = 0;
    if (++now.step === prizes.length) return this.close(z, now);
    now.need = needed(now.step, this.crowd(z, now.camp));
  }
  /** The light comes back, and what the rift has raised goes with it. */
  private close(z: Zone, now: Open) {
    const raised = this.foes(z).filter((m) => this.raised(m, now));
    now.over = z.t;
    for (const m of raised) {
      if (z.visible(m)) z.emit('death', m, z.areaPreview ? Number(m.id.slice(1)) : undefined);
      Object.assign(m, { hp: 0, warn: 0, target: '', credit: {}, respawn: z.t + rest });
    }
  }
  view({ area, t }: Zone, p: Fighter): RiftView | undefined {
    const { now } = this;
    if (!now) return;
    const { camp, step, felled, need } = now,
      got = now.got[p.id] ?? 0,
      left = now.over ? 0 : Math.ceil((now.began + lasts - t) / HZ);
    return { camp, left, ...((got > 0 || distance(p, placeOf(area, camp)) <= about) && { step, felled, need, got }) };
  }
}

/** What is said to all as it opens. The camps of the ice lake have no names. */
export const opens = (area: Zone['area'], camp: number): Saying =>
  area === 'shore' ? say('rift.opens', { place: spot(area, 'camp' + camp) }) : say('rift.opensLake');
/** What a prize brings, on the bar and in the receipt. */
export function prizeSaid(step: number): Saying[] {
  const { xp, ash } = prizes[step];
  return joined(!!xp && say('receipts.gain', { xp }), !!ash && brings(say('receipts.ash', { ash }), { ash }));
}
/** The bar of a rift is full. A point of tu vi stands for a foe felled, so the blade grows as with one. */
export function rifted(h: Hero, r: Reward): Saying[] {
  const step = r.prize ?? 0,
    { xp = 0, ash = 0 } = prizes[step];
  h.xp += xp;
  h.ash += ash;
  if (r.family) h.mastery[r.family] += xp;
  return joined(say('rift.prize', { n: step + 1, all: prizes.length }), prizeSaid(step));
}
