import { PLAYER } from '../../src/game/config';
import {
  court,
  covers,
  flow,
  notice,
  type Ground,
  type Mark,
  type Rune,
  type Fight,
  type RunView,
  type Ticket,
} from '../../src/world/runs';
import { lordSaid } from '../../src/world/relics';
import { HZ } from '../../src/world/protocol';
import { listed, say, textOf, type Said, type Saying } from '../../src/world/say';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import type { LordKind } from '../../src/world/lords';
import type { Hit, Fighter } from '../../src/world/hits';
import type { Mob, Zone } from '../../src/world/zone';
import { idle, living } from './effort';
import { fire, scorch } from './floor';
import { Trial, type Stamina } from './trial';
import { alternate } from './twins';

/** A mark on the floor, with what it is called. */
type Sigil = Rune & { said: Saying };
function sigil(name: Mark, x: number, z: number): Sigil {
  const said = say(`dungeons.${name}`);
  return { x: x + court.x, z: z + court.z, label: textOf(said), said, done: false };
}
const inside = (p: Point, r: Point) => distance(p, r) <= 1.9;
/** Seconds before the twins trade the shield. */
const turns = { story: { alone: 10, party: 7 }, hard: { alone: 6, party: 5 } };
/** The lanes of the ferryman. While his core is open the water rests between two pairs of them. */
const lanes = { runs: 8 * HZ, rests: 5 * HZ, width: 2.8, apart: 1.7 };
/** How fast the boat comes after whoever leads it, how far behind it stays, and how near the anchor it has to be. */
const rope = { speed: 5.2, behind: 1.4, moored: 3.4 };
/** The bell answers every second blow of its keeper. The sign comes with that blow and lands before the next one is
 * announced, so nobody has to read both at once. */
const toll = 2;
const water = { reach: 6, width: 3, runs: HZ / 2 },
  ice = { reach: 2.4, lies: 4 * HZ, slip: 0.6, grip: 0.06 };
const short = (n: number) => Math.round(n * 100) / 100;
/** The five who are fought by their marks. The lords of the Tower have rooms of their own. */
type Guarded = Exclude<Fight, LordKind>;
/** Where each guardian stands apart from the others. */
type Trait = Stamina & {
  /** Shields itself again at these shares of its health, with the marks in another place each time. */
  guards: number[];
};
const traits: Record<Guarded, Trait> = {
  keeper: { guards: [2 / 3, 1 / 3], vigour: 5300, company: 0.9, hardy: 1.4 },
  shade: { guards: [2 / 3, 1 / 3], vigour: 6900, company: 0.9, hardy: 1.52 },
  ferryman: { guards: [2 / 3, 1 / 3], vigour: 5080, company: 0.9, hardy: 1.55 },
  twins: { guards: [], vigour: 3200, company: 0.9, hardy: 1.52 },
  // The bell parts a party, so its keeper takes a little less for each of them.
  bell: { guards: [1 / 2], vigour: 7700, company: 0.86, hardy: 1.55 },
};
export class Encounter extends Trial {
  declare readonly fight: Guarded;
  private marks: Sigil[] = [];
  private shieldAt = new Map<string, number>();
  /** Never more than a handful: each entry goes when its time is over. */
  private ground: Ground[] = [];
  private boat: Point = court;
  private berth: Point = court;
  private guide = '';
  private shifts = 0;
  private pours = 0;
  private blows = 0;
  private tolls = 0;
  /** Where everybody stood after the last tick and which way their feet were going. */
  private readonly feet = new Map<string, Point & { vx: number; vz: number }>();
  private opened = false;
  private switchAt = 0;
  private lights = 0;
  private lured = false;
  private phase = 0;
  private litAt = 0;
  private turn = 0;
  /** What is asked for now. */
  private state: Said = [];
  private readonly names: Record<string, Saying> = {};
  private lastGuide = '';
  constructor(
    ticket: Ticket,
    t: number,
    guests: string[] = [],
    areaPreview = false,
  ) {
    super(ticket, t, guests, areaPreview);
    const max = this.stamina(traits[this.fight]);
    const twin = this.fight === 'twins';
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const enemy = this.zone.spawn(this.fight === 'keeper' || i === 1 ? 'brute' : 'warden', {
        x: court.x + (twin ? (i ? 4 : -4) : 0),
        z: court.z - 1.5,
      });
      enemy.max = enemy.hp = max;
      this.names[enemy.id] = twin ? say(i ? 'dungeons.eastGuard' : 'dungeons.westGuard') : lordSaid(this.fight);
      enemy.name = textOf(this.names[enemy.id]);
      enemy.next = t + HZ * 3;
      this.enemies.push(enemy);
    }
    this.reset();
  }
  private reset() {
    const sign = (this.ticket.seed + this.phase) % 2 ? 1 : -1;
    const turned = this.phase % 2 === 1,
      { hard } = this.ticket;
    const pillars = turned
      ? [sigil('northPillar', 0, -4), sigil('southPillar', 0, 4)]
      : [sigil('westPillar', -4, 2), sigil('eastPillar', 4, 2)];
    const valves = turned
      ? [sigil('northValve', 0, -5), sigil('southValve', 0, 5), sigil('eastValve', 6, 0)]
      : [sigil('westValve', -5, 2), sigil('eastValve', 5, 2), sigil('northValve', 0, -5)];
    const glyphs: Record<Guarded, Sigil[]> = {
      keeper: hard ? pillars : [sigil('coalPillar', this.phase ? 4 * sign : 0, 3)],
      shade: valves.slice(0, hard ? 3 : 2),
      ferryman: [sigil('boat', -4 * sign, turned ? -3 : 4), sigil('anchor', 4 * sign, turned ? 3 : 0)],
      twins: turned
        ? [sigil('northLamp', 0, -5), sigil('southLamp', 0, 6)]
        : [sigil('westLamp', -6, 1), sigil('eastLamp', 6, 1)],
      bell: [sigil('water', -4 * sign, 4), sigil('fire', 5 * sign, 1), sigil('ice', 0, -4)],
    };
    this.marks = glyphs[this.fight];
    // The bell calls its three blows back the other way.
    const back = this.fight === 'bell' && hard && turned;
    if (back) this.marks.reverse();
    this.lights = 0;
    this.lured = false;
    this.litAt = 0;
    this.switchAt = 0;
    this.opened = false;
    if (this.fight === 'ferryman') {
      this.ground = [];
      this.shifts = this.phase;
      this.pours = 0;
      this.berth = { ...this.marks[0] };
      this.moor(this.berth);
    }
    const orders: Record<Guarded, Said> = {
      keeper: say(hard ? 'dungeons.poundBoth' : 'dungeons.poundCoal'),
      // Said anew on every tick, see `valves`.
      shade: [],
      ferryman: say(hard ? 'dungeons.catchBoat' : 'dungeons.touchBoat'),
      twins: say('dungeons.lightBoth'),
      bell: say(back ? 'dungeons.sealsBack' : 'dungeons.sealsOn'),
    };
    this.state = orders[this.fight];
  }
  private moor({ x, z }: Point) {
    this.boat = { x, z };
    Object.assign(this.marks[0], { x: short(x), z: short(z) });
  }
  private get moored() {
    return distance(this.boat, this.marks[1]) < rope.moored;
  }
  /** Two lanes side by side between the boat and the anchor, one there and one back. Each time they trade places. */
  private pour() {
    const { berth } = this,
      anchor = this.marks[1],
      there = toward(berth, anchor),
      side = this.shifts++ % 2 ? lanes.apart : -lanes.apart,
      lands = this.zone.t + notice({}),
      ends = lands + lanes.runs;
    this.pours = this.opened ? ends + lanes.rests : ends;
    this.ground = [0, Math.PI].map((turn) => {
      const face = there + turn,
        // A quarter turn to the right of each direction, so the two never lie on each other.
        at = offset(offset(turn ? anchor : berth, face, -2), face + Math.PI / 2, side);
      return {
        ...{ kind: 'water', x: short(at.x), z: short(at.z), face: short(face) },
        ...{ reach: short(distance(berth, anchor) + 4), width: lanes.width, lands, ends },
      };
    });
  }
  /** The boat comes after whoever untied it, sooner with the water than against it. Somebody beside it takes over
   * when that one has fallen or left it behind. */
  private tow() {
    const { t, people } = this.zone;
    let { boat } = this;
    for (const g of this.ground) if (t >= g.lands && covers(g, boat)) boat = offset(boat, g.face, flow(g) / HZ);
    let guide = people.get(this.guide);
    if (guide && !living(guide)) guide = undefined;
    if (!guide || distance(guide, boat) > 6)
      guide = [...people.values()].find((p) => living(p) && inside(p, boat)) ?? guide;
    if (guide) {
      this.guide = guide.id;
      const gap = distance(boat, guide) - rope.behind;
      if (gap > 0) boat = offset(boat, toward(boat, guide), Math.min(gap, rope.speed / HZ));
    }
    if (distance(boat, court) > 12) boat = offset(court, toward(court, boat), 12);
    this.moor(boat);
    this.state = say(this.moored ? 'craft.bellBright' : 'dungeons.leadBoat');
  }
  /** The bell calls water, fire and ice back in turn, each under somebody who is in the fight. In company two of them
   * come at once and part the party. Alone one follows the other. */
  private answer(m: Mob) {
    const people = [...this.zone.people.values()].filter(living),
      first = people.find((p) => p.id === m.target) ?? people[0];
    if (!first) return;
    const kinds: Ground['kind'][] = ['water', 'fire', 'ice'];
    if (this.ticket.hard && this.phase % 2) kinds.reverse();
    const far = people.reduce((a, b) => (distance(b, first) > distance(a, first) ? b : a), first);
    for (const [i, p] of (far === first ? [first] : [first, far]).entries())
      this.ground.push(this.sign(kinds[(this.tolls + i) % kinds.length], p, m));
    this.tolls++;
  }
  private sign(kind: Ground['kind'], p: Point, m: Point): Ground {
    const lands = this.zone.t + notice({ blow: true });
    if (kind === 'water') {
      // Away from the guardian, and so never into its next blow.
      const face = toward(m, p),
        at = offset(p, face, -2),
        { reach, width, runs } = water;
      const lane = { kind, x: short(at.x), z: short(at.z), face: short(face), reach, width };
      return { ...lane, lands, ends: lands + runs, blow: true };
    }
    const { reach, lies } = kind === 'fire' ? fire : ice,
      ends = lands + (kind === 'fire' && this.ending === 'bell' ? lies / 2 : lies);
    return { kind, x: short(p.x), z: short(p.z), face: 0, reach, lands, ends, blow: true };
  }
  /** What each answer is worth in this fight: a firm stand on water and ice, or fire that goes out sooner. */
  private get footing() {
    return this.ending === 'boat' ? 0.5 : 1;
  }
  /** Moves somebody with the water or over the ice. Whatever is about to strike comes first: nobody is moved into a
   * blow that is announced, nearer to one, or into fire. */
  private carry(p: Fighter, to: Point) {
    if (distance(to, court) > 12) return;
    for (const m of this.enemies)
      if (m.warn && threatened(m, to, true) && (!threatened(m, p, true) || distance(m, to) < distance(m, p))) return;
    if (this.ground.some((g) => g.kind === 'fire' && covers(g, to) && !covers(g, p))) return;
    p.x = to.x;
    p.z = to.z;
  }
  /** Water takes everybody along who does not wear the jade of the flood dragon. */
  private drift(p: Fighter, to: Point) {
    if (p.worn.jade !== 'tide') this.carry(p, to);
  }
  /** On ice the feet go on for a moment the way they went. */
  private slide(p: Fighter, icy: boolean) {
    const f = this.feet.get(p.id) ?? { x: p.x, z: p.z, vx: 0, vz: 0 },
      x = p.x - f.x,
      z = p.z - f.z,
      speed = Math.hypot(f.vx, f.vz);
    if (icy && speed > 0.001) {
      const ahead = Math.max(0, (x * f.vx + z * f.vz) / speed),
        slip = ((speed - ahead) * ice.slip * this.footing) / speed;
      if (slip > 0) this.carry(p, { x: p.x + f.vx * slip, z: p.z + f.vz * slip });
    }
    // A dash slides no farther than a run.
    const step = Math.min(1, PLAYER.speed / HZ / Math.max(0.001, Math.hypot(x, z)));
    f.vx += (x * step - f.vx) * ice.grip;
    f.vz += (z * step - f.vz) * ice.grip;
    f.x = p.x;
    f.z = p.z;
    this.feet.set(p.id, f);
  }
  /** What the floor does on this tick. */
  private underfoot() {
    const { t, people } = this.zone;
    this.ground = this.ground.filter((g) => t < g.ends);
    if (this.fight === 'ferryman' && !this.ground.length && t >= this.pours) this.pour();
    for (const p of people.values()) {
      if (!living(p)) continue;
      let icy = false;
      for (const g of this.ground) {
        if (t < g.lands || !covers(g, p)) continue;
        if (g.kind === 'ice') icy = true;
        else if (g.kind === 'water') this.drift(p, offset(p, g.face, (flow(g) * this.footing) / HZ));
        else if ((t - g.lands) % fire.every === 0 && scorch(this.zone, p)) this.hurt(p.id);
      }
      if (this.fight === 'bell') this.slide(p, icy && p.worn.jade !== 'tide');
    }
  }
  /** Who may close which valve changes when somebody falls, so this line is never stored. */
  private get valves(): Saying {
    const left = this.marks.filter((r) => !r.done),
      [mark, other] = left.map((r) => r.said);
    if (this.alone) return say(this.ticket.hard ? 'dungeons.threeValves' : 'dungeons.twoValves');
    if (this.lured) return other ? say('dungeons.touchTwo', { mark, other }) : say('dungeons.touch', { mark });
    if (!other) return say('dungeons.lure', { mark });
    return say(left.length > 2 ? 'dungeons.touchTwoLure' : 'dungeons.touchOne');
  }
  private light(i: number, id: string) {
    this.effort.record(id, true);
    this.marks[i].done = true;
    this.lights++;
    this.lastGuide = id;
    this.litAt = this.zone.t + HZ * (this.alone ? 16 : 9);
  }
  private expose() {
    this.opened = true;
    // The water of the ferryman comes to rest for a while. What the bell has called stays.
    if (this.fight === 'ferryman') {
      this.ground = [];
      this.pours = this.zone.t + lanes.rests;
    }
    this.state = say('dungeons.coreOpen');
    for (const r of this.marks) r.done = true;
    for (const p of this.zone.people.values()) if (living(p)) p.hp = Math.min(p.max, p.hp + (this.ticket.hard ? 10 : 32));
  }
  private get undecided() {
    return this.fight === 'bell' && !this.ending && this.lights === 3 && !this.opened;
  }
  /** The answer is written down for whoever owns the checkpoint, so a helper only gives one when nobody else stands. */
  private asked(id: string) {
    if (!this.undecided) return false;
    const owns = (who: string) => !this.guests.includes(who);
    return owns(id) || ![...this.zone.people.values()].some((p) => living(p) && owns(p.id));
  }
  choose(p: Fighter, choice: string) {
    if (!this.asked(p.id) || !living(p)) return;
    if (!['boat', 'bell'].includes(choice)) return;
    this.ending = choice;
    p.lastActive = this.zone.t;
    this.effort.record(p.id, true);
    this.expose();
  }
  protected override before(z: Zone) {
    if (this.fight === 'twins') alternate(this.enemies, z.t, this.ticket.members.length === 1);
  }
  protected play(z: Zone) {
    if (this.fight === 'ferryman' || this.fight === 'bell') this.underfoot();
    if (this.fight === 'twins' && this.opened && z.t >= this.switchAt) {
      this.turn = 1 - this.turn;
      if (!this.enemies[this.turn].hp) this.turn = 1 - this.turn;
      const pace = turns[this.ticket.hard ? 'hard' : 'story'];
      this.switchAt = z.t + HZ * (this.ticket.members.length === 1 ? pace.alone : pace.party);
      this.state = say('dungeons.strike', { who: this.names[this.enemies[this.turn].id] });
    }
    if (this.opened || this.fight === 'keeper') return;
    if (this.litAt && z.t > this.litAt) this.reset();
    if (this.fight === 'ferryman' && this.ticket.hard && !this.lights) {
      this.moor(offset(court, z.t * 0.005, 5));
    }
    if (this.fight === 'ferryman' && this.lights === 1) this.tow();
    for (const p of z.people.values()) {
      if (!living(p)) continue;
      const i = this.marks.findIndex((r) => !r.done && inside(p, r));
      if (i === -1) continue;
      // In company one valve is left for a blow of the guardian. Alone they are all closed by hand.
      if (this.fight === 'shade' && !this.alone && !this.lured && this.lights === this.marks.length - 1) continue;
      if ((this.fight === 'ferryman' || this.fight === 'bell') && i !== this.lights) continue;
      if (this.fight === 'ferryman' && i === 1 && !(this.moored && p.handCut && p.hitAt === z.t)) continue;
      this.light(i, p.id);
      if (this.fight === 'shade' && this.lights === this.marks.length) this.expose();
      if (this.fight === 'ferryman') {
        if (i === 1) this.expose();
        else {
          this.guide = p.id;
          this.tow();
        }
      }
      if (this.fight === 'twins' && this.lights === 2) this.state = say('dungeons.answerRed');
      if (this.fight === 'bell') {
        const next = this.marks[this.lights];
        this.state = next ? say('dungeons.next', { mark: next.said }) : say('dungeons.question');
        // The vow is made once. The second shield only asks for the three seals again.
        if (this.lights === 3 && this.ending) this.expose();
        else if (this.lights === 3) this.litAt = 0;
      }
    }
  }
  strike(m: Mob) {
    const z = this.zone,
      met = this.effort.met(m),
      turned = met.some((p) => p.guarded);
    if (this.fight === 'bell') for (const { id } of met) this.defended.add(id);
    // Nobody has to read a sign while the two answers wait on the screen.
    if (this.fight === 'bell' && !this.undecided && ++this.blows % toll === 0) this.answer(m);
    if (this.opened) return;
    if (this.fight === 'ferryman' && this.lights === 1 && !turned && threatened(m, this.boat, true)) {
      this.marks[0].done = false;
      this.lights = this.litAt = 0;
      this.moor(this.berth);
      this.state = say('dungeons.boatStruck');
    }
    if (this.fight === 'keeper' || (this.fight === 'shade' && !this.alone && !this.lured)) {
      const i = this.marks.findIndex((r) => !r.done && threatened(m, r, true));
      if (i >= 0) {
        this.lured = true;
        this.light(i, m.target);
        if (this.lights === this.marks.length) this.expose();
        else if (this.fight === 'keeper') this.state = say('dungeons.poundLeft', { mark: this.marks.find((r) => !r.done)!.said });
      }
    }
    if (this.fight === 'twins' && this.lights >= 2) {
      const p = z.people.get(m.target);
      if (
        p &&
        living(p) &&
        (p.anim === 'parry_1' || p.anim === 'ward_hit' || (p.immune > z.t && p.endDash >= z.t - HZ / 4) || !threatened(m, p, true))
      ) {
        this.effort.record(p.id, true);
        this.effort.record(this.lastGuide, true);
        this.expose();
      }
    }
  }
  damage(m: Mob, hits: Hit[]) {
    if (!m.hp) return 0;
    const shield = !this.opened || (this.fight === 'twins' && this.enemies[this.turn] !== m);
    if (shield && !this.zone.areaPreview) return 0;
    let damage = 0;
    for (const hit of hits) {
      if (!living(hit.from) || idle(hit.from, this.zone.t)) continue;
      if (shield) {
        // One answer for two systems or blades arriving close together. The two palms are ten ticks apart.
        const key = m.id + '/' + hit.from.id;
        if (this.zone.t - (this.shieldAt.get(key) ?? -Infinity) < 10) continue;
        this.shieldAt.set(key, this.zone.t);
        this.zone.emit('shield', m, undefined, undefined, undefined, hit.from.id);
        continue;
      }
      damage += hit.power;
      this.effort.record(hit.from.id);
    }
    if (shield) return 0;
    const floor = Math.floor(m.max * (traits[this.fight].guards[this.phase] ?? 0));
    const dealt = Math.min(m.hp - floor, damage);
    // The last of the twins has to be uncovered with the lanterns once more.
    const widowed = this.fight === 'twins' && !this.phase && m.hp <= damage;
    if (widowed) this.turn = 1 - this.turn;
    if (widowed || (floor && m.hp - damage <= floor)) {
      this.phase++;
      this.reset();
    }
    return dealt;
  }
  view(id = ''): RunView {
    const choice = this.asked(id),
      waits = this.undecided && this.guests.includes(id),
      asked = choice ? say('dungeons.options') : waits ? say('dungeons.waitChoice') : this.state,
      hint = this.fight === 'shade' && !this.opened ? this.valves : asked;
    return {
      kind: this.ticket.kind,
      boss: this.boss,
      step: this.ticket.step,
      hint: textOf(hint),
      seconds: Math.ceil(Math.max(0, this.deadline - this.zone.t) / HZ),
      marks: this.marks,
      said: { hint: [...listed(hint)], foes: this.names },
      ground: this.ground.length ? this.ground : undefined,
      shield: !this.opened,
      alive: [...this.zone.people.values()].filter(living).length,
      choice: choice || undefined,
    };
  }
}
