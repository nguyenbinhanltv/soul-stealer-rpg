import { freshHero, type Hero } from './build';
import type { BodyId } from './bodies';
import type { Calling } from './callings';
import { unlock } from './journey';
import type { Fighter } from './hits';
import { HZ, key, neutral, pack, type Frame, type Intent, type Reply } from './protocol';
import { lookOf } from './looks';
import { distance, offset, places, toward, type Point } from './shore';
import { apart } from './stage';
import { Zone, type Mob } from './zone';

/** Where they look on the stage, and how far each stands from his dummy. */
const facing = 0.95;
const stands: Record<Calling, number> = { sword: 1.9, fist: 1.55, seal: 2.3 };
/** Nobody walks out of the yard. */
const yard = 9;

/** A dummy and the real rules in the page alone, for somebody who has no fighter yet. Nothing of it reaches the server.
 * On the stage every calling strikes a dummy of its own; in the yard the player tries one of them. */
export class Rehearsal {
  readonly zone = new Zone('shore', 'rehearsal');
  readonly me: Fighter;
  readonly hero: Hero;
  private readonly cast: { p: Fighter; dummy: Mob; home: Point; next: number }[] = [];
  private owed = 0;
  private ack = 0;
  constructor(
    callings: readonly Calling[],
    private readonly tell: (msg: Reply) => void,
    readonly stage = callings.length > 1,
    body?: BodyId,
  ) {
    const { zone } = this;
    zone.mobs.clear();
    const middle: Point = { x: places.dummy.x, z: places.dummy.z };
    callings.forEach((calling, i) => {
      const h = freshHero(' ', calling, body);
      unlock(h, ['realm', 'classes'], 0);
      const home = this.stage ? { x: middle.x + (i - (callings.length - 1) / 2) * apart, z: middle.z } : offset(middle, 0, 2.1);
      const p = zone.join('try-' + calling, h, home);
      Object.assign(p, home);
      const dummy = zone.spawn('dummy', this.stage ? offset(home, facing, stands[calling]) : middle);
      p.face = toward(p, dummy);
      p.train = Infinity;
      p.auto = this.stage;
      this.cast.push({ p, dummy, home, next: HZ * (1.6 + 0.9 * i) });
    });
    // The flying blades are drawn for one fighter alone.
    this.me = (this.cast.find((c) => c.p.calling === 'sword') ?? this.cast[0]).p;
    this.hero = this.me.hero;
    this.tell({ op: 'welcome', me: this.me.id, epoch: '', hero: this.hero, receipt: '' });
    this.tell(this.frame());
  }
  handle(m: Intent, seq: number) {
    if (this.stage || m.op !== 'input') return;
    const { x, z, keys } = m.data;
    this.me.input = { x, z, keys: this.me.input.keys | keys };
    this.ack = seq;
  }
  advance(dt: number) {
    this.owed = Math.min(this.owed + dt * HZ, 6);
    let told = false;
    while (this.owed >= 1) {
      this.owed--;
      this.step();
      told = true;
      // The server sends every second step too.
      if (this.zone.t % 2 === 0) this.tell(this.frame());
    }
    return told;
  }
  private step() {
    const { zone } = this,
      { t } = zone;
    for (const c of this.cast) {
      const { p, dummy, home } = c;
      p.lastInput = t;
      p.train = t + HZ * 60;
      p.souls = 12;
      if (p.until <= t) p.hp = Math.min(p.max, p.hp + 1);
      if (this.stage) {
        // It never strikes back here, and whoever has rushed in walks back to his place.
        Object.assign(dummy, { next: t + HZ * 9, warn: 0 });
        const away = distance(p, home) > 0.25 && p.until <= t;
        p.input = away ? { ...towards(p, home), keys: 0 } : neutral();
        if (t >= c.next) {
          p.input.keys |= key.cast;
          c.next = t + HZ * 6;
        }
      }
    }
    zone.step();
    zone.settlements.length = 0;
    if (!this.stage && distance(this.me, places.dummy) > yard) Object.assign(this.me, offset(places.dummy, toward(places.dummy, this.me), yard));
  }
  private frame(): Frame {
    const { zone, me: p } = this,
      { t } = zone,
      actors = [...[...zone.people.values()].map((a) => pack(a, lookOf(a.hero))), ...[...zone.mobs.values()].map((a) => pack(a))];
    // Everybody on the stage is worth looking at.
    const events = zone.effectsFor(p).map(({ remote, ...e }) => (remote && !this.stage ? { ...e, remote } : e));
    zone.events.length = 0;
    return {
      op: 'frame',
      tick: t,
      full: true,
      ack: this.ack,
      area: 'shore',
      winter: false,
      iceOpen: false,
      camps: [],
      actors,
      slots: actors.map((_, i) => i),
      motion: [],
      removed: [],
      trees: [],
      events,
      poise: p.poise < p.stats.poise ? Math.round((100 * p.poise) / p.stats.poise) : undefined,
      gate: zone.gateInfo(p.id),
      auto: p.auto,
      dead: 0,
      combat: true,
      guard: p.focus,
      still: Math.max(0, p.still - t),
      dash: Math.max(0, p.dash - t),
      cast: Math.max(0, p.cast - t),
      souls: this.stage ? 0 : p.souls,
      shards: 0,
      held: true,
      online: 1,
    };
  }
}
const towards = (from: Point, to: Point) => {
  const face = toward(from, to);
  return { x: Math.sin(face), z: Math.cos(face) };
};
