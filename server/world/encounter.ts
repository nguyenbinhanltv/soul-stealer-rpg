import { PLAYER } from '../../src/game/config';
import type { Area } from '../../src/world/build';
import {
  again,
  court,
  covers,
  expeditions,
  flow,
  notice,
  stageOf,
  ticketHours,
  type Ground,
  type Mark,
  type Rune,
  type RunView,
  type Ticket,
} from '../../src/world/runs';
import { answered, weight } from '../../src/world/progression';
import { HZ } from '../../src/world/protocol';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import type { Hit, Fighter } from '../../src/world/hits';
import { Zone, type Mob, type Challenge } from '../../src/world/zone';
import { Effort, idle, living } from './effort';
import { fire, scorch } from './floor';
import type { Ending, Room } from './rooms';
import { alternate } from './twins';
import { listed, numbered, say, textOf, type Said, type Saying } from '../../src/world/say';

export function chamber(t: number, id: string, areaPreview = false, area: Area = 'shore') {
  const z = new Zone(area, id, areaPreview);
  z.t = t;
  z.mobs.clear();
  return z;
}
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
// A guardian shields itself again at these shares of its health, with the marks in another place each time.
const guards = [[2 / 3, 1 / 3], [2 / 3, 1 / 3], [2 / 3, 1 / 3], [], [1 / 2]];
// Set with scripts/verify/world-dungeons.mjs, so that repeating a dungeon never outpaces a hunt.
const vigour = [5300, 6900, 5080, 3200, 7700];
/** What each companion adds to that. The bell parts a party, so its keeper takes a little less for it. */
const company = [0.9, 0.9, 0.9, 0.9, 0.86];
// Each guardian of the hard difficulty also has a rule of its own, `perils` in src/world/runs.ts.
const hardy = [1.4, 1.52, 1.55, 1.52, 1.55];
// Rooms have their own actors, projectiles and contribution ledger. The public shore never advances their enemies.
export class Encounter implements Challenge, Room {
  readonly zone: Zone;
  readonly enemies: Mob[] = [];
  readonly start: number;
  readonly deadline: number;
  readonly stage: number;
  readonly boss: string;
  private readonly effort: Effort;
  private marks: Sigil[] = [];
  private hits = new Map<string, number>();
  private defended = new Set<string>();
  private shieldAt = new Map<string, number>();
  hurt(id: string) {
    this.hits.set(id, (this.hits.get(id) ?? 0) + 1);
  }
  get credit() {
    return this.effort.credit;
  }
  proof() {
    return Object.fromEntries(
      this.earned().map((id) => [
        id,
        {
          hits: this.hits.get(id) ?? 0,
          ticks: this.zone.t - this.start,
          solved: !!this.credit.get(id)?.solved,
          defended: this.defended.has(id),
        },
      ]),
    );
  }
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
  private met = false;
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
  ending?: string;
  private paid: string[] = [];
  constructor(
    readonly ticket: Ticket,
    t: number,
    readonly guests: string[] = [],
    areaPreview = false,
  ) {
    const z = (this.zone = chamber(t, ticket.id, areaPreview));
    z.challenge = this;
    const spec = expeditions[ticket.kind];
    this.start = t;
    this.effort = new Effort(z, t);
    this.deadline = t + Math.floor((spec.minutes * 60 * HZ) / spec.bosses.length);
    this.stage = stageOf(ticket.kind, ticket.step);
    this.boss = spec.bosses[ticket.step];
    const n = ticket.members.length;
    const share = 1 + company[this.stage] * (n - 1),
      max = Math.round(vigour[this.stage] * share * (ticket.hard ? hardy[this.stage] : 1));
    const twin = this.stage === 3;
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const enemy = z.spawn(this.stage === 0 || i === 1 ? 'brute' : 'warden', {
        x: court.x + (twin ? (i ? 4 : -4) : 0),
        z: court.z - 1.5,
      });
      enemy.max = enemy.hp = max;
      this.names[enemy.id] = twin ? say(i ? 'dungeons.eastGuard' : 'dungeons.westGuard') : numbered('lord', this.stage);
      enemy.name = textOf(this.names[enemy.id]);
      enemy.next = t + HZ * 3;
      this.enemies.push(enemy);
    }
    this.reset();
  }
  /** Everybody has come in before the first tick. From then on the guardian is as strong as the realms he meets. */
  private meet() {
    this.met = true;
    const party = [...this.zone.people.values()],
      power = party.reduce((sum, p) => sum + weight(p.hero).power, 0) / party.length;
    if (power) for (const m of this.enemies) m.max = m.hp = Math.round(m.max * (1 + (power * answered) / 100));
  }
  /** Also true for whoever is left when the companions have fallen or gone, so no fight waits for a second one. */
  private get alone() {
    return [...this.zone.people.values()].filter(living).length < 2;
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
    const glyphs = [
      hard ? pillars : [sigil('coalPillar', this.phase ? 4 * sign : 0, 3)],
      valves.slice(0, hard ? 3 : 2),
      [sigil('boat', -4 * sign, turned ? -3 : 4), sigil('anchor', 4 * sign, turned ? 3 : 0)],
      turned
        ? [sigil('northLamp', 0, -5), sigil('southLamp', 0, 6)]
        : [sigil('westLamp', -6, 1), sigil('eastLamp', 6, 1)],
      [sigil('water', -4 * sign, 4), sigil('fire', 5 * sign, 1), sigil('ice', 0, -4)],
    ];
    this.marks = glyphs[this.stage];
    // The bell calls its three blows back the other way.
    const back = this.stage === 4 && hard && turned;
    if (back) this.marks.reverse();
    this.lights = 0;
    this.lured = false;
    this.litAt = 0;
    this.switchAt = 0;
    this.opened = false;
    if (this.stage === 2) {
      this.ground = [];
      this.shifts = this.phase;
      this.pours = 0;
      this.berth = { ...this.marks[0] };
      this.moor(this.berth);
    }
    this.state = [
      say(hard ? 'dungeons.poundBoth' : 'dungeons.poundCoal'),
      // Said anew on every tick, see `valves`.
      [],
      say(hard ? 'dungeons.catchBoat' : 'dungeons.touchBoat'),
      say('dungeons.lightBoth'),
      say(back ? 'dungeons.sealsBack' : 'dungeons.sealsOn'),
    ][this.stage];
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
    if (this.stage === 2 && !this.ground.length && t >= this.pours) this.pour();
    for (const p of people.values()) {
      if (!living(p)) continue;
      let icy = false;
      for (const g of this.ground) {
        if (t < g.lands || !covers(g, p)) continue;
        if (g.kind === 'ice') icy = true;
        else if (g.kind === 'water') this.carry(p, offset(p, g.face, (flow(g) * this.footing) / HZ));
        else if ((t - g.lands) % fire.every === 0 && scorch(this.zone, p)) this.hurt(p.id);
      }
      if (this.stage === 4) this.slide(p, icy);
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
    if (this.stage === 2) {
      this.ground = [];
      this.pours = this.zone.t + lanes.rests;
    }
    this.state = say('dungeons.coreOpen');
    for (const r of this.marks) r.done = true;
    for (const p of this.zone.people.values()) if (living(p)) p.hp = Math.min(p.max, p.hp + (this.ticket.hard ? 10 : 32));
  }
  private get undecided() {
    return this.stage === 4 && !this.ending && this.lights === 3 && !this.opened;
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
  step(z: Zone) {
    if (!this.met && z.people.size) this.meet();
    if (this.stage === 3) alternate(this.enemies, z.t, this.ticket.members.length === 1);
    for (const p of z.people.values()) if (distance(p, court) > 12) Object.assign(p, offset(court, toward(court, p), 12));
    if (this.won) return;
    if (this.stage === 2 || this.stage === 4) this.underfoot();
    if (this.stage === 3 && this.opened && z.t >= this.switchAt) {
      this.turn = 1 - this.turn;
      if (!this.enemies[this.turn].hp) this.turn = 1 - this.turn;
      const pace = turns[this.ticket.hard ? 'hard' : 'story'];
      this.switchAt = z.t + HZ * (this.ticket.members.length === 1 ? pace.alone : pace.party);
      this.state = say('dungeons.strike', { who: this.names[this.enemies[this.turn].id] });
    }
    if (this.opened || !this.stage) return;
    if (this.litAt && z.t > this.litAt) this.reset();
    if (this.stage === 2 && this.ticket.hard && !this.lights) {
      this.moor(offset(court, z.t * 0.005, 5));
    }
    if (this.stage === 2 && this.lights === 1) this.tow();
    for (const p of z.people.values()) {
      if (!living(p)) continue;
      const i = this.marks.findIndex((r) => !r.done && inside(p, r));
      if (i === -1) continue;
      // In company one valve is left for a blow of the guardian. Alone they are all closed by hand.
      if (this.stage === 1 && !this.alone && !this.lured && this.lights === this.marks.length - 1) continue;
      if ((this.stage === 2 || this.stage === 4) && i !== this.lights) continue;
      if (this.stage === 2 && i === 1 && !(this.moored && p.handCut && p.hitAt === z.t)) continue;
      this.light(i, p.id);
      if (this.stage === 1 && this.lights === this.marks.length) this.expose();
      if (this.stage === 2) {
        if (i === 1) this.expose();
        else {
          this.guide = p.id;
          this.tow();
        }
      }
      if (this.stage === 3 && this.lights === 2) this.state = say('dungeons.answerRed');
      if (this.stage === 4) {
        const next = this.marks[this.lights];
        this.state = next ? say('dungeons.next', { mark: next.said }) : say('dungeons.question');
        // The vow is made once. The second shield only asks for the three seals again.
        if (this.lights === 3 && this.ending) this.expose();
        else if (this.lights === 3) this.litAt = 0;
      }
    }
  }
  chief(m: Mob) {
    return this.enemies.includes(m);
  }
  strike(m: Mob) {
    const z = this.zone,
      met = this.effort.met(m),
      turned = met.some((p) => p.guarded);
    if (this.stage === 4) for (const { id } of met) this.defended.add(id);
    // Nobody has to read a sign while the two answers wait on the screen.
    if (this.stage === 4 && !this.undecided && ++this.blows % toll === 0) this.answer(m);
    if (this.opened) return;
    if (this.stage === 2 && this.lights === 1 && !turned && threatened(m, this.boat, true)) {
      this.marks[0].done = false;
      this.lights = this.litAt = 0;
      this.moor(this.berth);
      this.state = say('dungeons.boatStruck');
    }
    if (!this.stage || (this.stage === 1 && !this.alone && !this.lured)) {
      const i = this.marks.findIndex((r) => !r.done && threatened(m, r, true));
      if (i >= 0) {
        this.lured = true;
        this.light(i, m.target);
        if (this.lights === this.marks.length) this.expose();
        else if (!this.stage) this.state = say('dungeons.poundLeft', { mark: this.marks.find((r) => !r.done)!.said });
      }
    }
    if (this.stage === 3 && this.lights >= 2) {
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
    const shield = !this.opened || (this.stage === 3 && this.enemies[this.turn] !== m);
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
    const floor = Math.floor(m.max * (guards[this.stage][this.phase] ?? 0));
    const dealt = Math.min(m.hp - floor, damage);
    // The last of the twins has to be uncovered with the lanterns once more.
    const widowed = this.stage === 3 && !this.phase && m.hp <= damage;
    if (widowed) this.turn = 1 - this.turn;
    if (widowed || (floor && m.hp - damage <= floor)) {
      this.phase++;
      this.reset();
    }
    return dealt;
  }
  get won() {
    return this.enemies.every((m) => m.hp <= 0);
  }
  get kind() {
    return this.ticket.kind;
  }
  get members() {
    return this.ticket.members;
  }
  door(i: number) {
    return offset(court, (i - (this.members.length - 1) / 2) * 0.32, 6);
  }
  settle(late: boolean) {
    if (!this.won || late) return;
    this.paid = this.earned();
    if (!this.paid.length) return;
    return {
      passage: {
        ticket: { ...this.ticket, expires: Date.now() + ticketHours * 3600000 },
        won: true,
        earned: this.paid,
        guests: this.guests,
        ending: this.ending,
        proof: this.proof(),
      },
    };
  }
  farewell(id: string, how: Ending) {
    if (how === 'left' || this.paid.includes(id)) return [];
    const why = ({ late: 'tidings.runLate', fallen: 'tidings.runFallen', won: 'receipts.notEnough' } as const)[how];
    return [say(why), again(this.ticket, this.guests.includes(id))];
  }
  earned() {
    return this.effort.earned(this.ticket.members);
  }
  view(id = ''): RunView {
    const choice = this.asked(id),
      waits = this.undecided && this.guests.includes(id),
      asked = choice ? say('dungeons.options') : waits ? say('dungeons.waitChoice') : this.state,
      hint = this.stage === 1 && !this.opened ? this.valves : asked;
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
