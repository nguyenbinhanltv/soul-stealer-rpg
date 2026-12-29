import { PLAYER } from '../../src/game/config';
import type { Area } from '../../src/world/build';
import {
  again,
  boatMark,
  court,
  covers,
  expeditions,
  fightAt,
  fights,
  flow,
  notice,
  ticketHours,
  type Fight,
  type Ground,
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

export function chamber(t: number, id: string, areaPreview = false, area: Area = 'shore') {
  const z = new Zone(area, id, areaPreview);
  z.t = t;
  z.mobs.clear();
  return z;
}
const sigil = (label: string, x: number, z: number): Rune => ({ x: x + court.x, z: z + court.z, label, done: false });
const inside = (p: Point, r: Point) => distance(p, r) <= 1.9;
/** Seconds before the twins trade the shield. */
const turns = { story: { alone: 10, party: 7 }, hard: { alone: 6, party: 5 } };
const question = 'Chọn giữ thuyền hoặc phá chuông',
  options = 'Chọn: giữ thuyền vững chân, phá chuông lửa mau tắt';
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
/** Where each guardian stands apart from the others. */
type Trait = {
  /** Shields itself again at these shares of its health, with the marks in another place each time. */
  guards: number[];
  /** Health against one fighter. Set with scripts/verify/world-dungeons.mjs, so that repeating a dungeon never outpaces a
   * hunt. */
  vigour: number;
  /** What each companion adds to that. The bell parts a party, so its keeper takes a little less for it. */
  company: number;
  /** Health in the hard difficulty, in which each also has a rule of its own, `perils` in src/world/runs.ts. */
  hardy: number;
};
const traits: Record<Fight, Trait> = {
  keeper: { guards: [2 / 3, 1 / 3], vigour: 5300, company: 0.9, hardy: 1.4 },
  shade: { guards: [2 / 3, 1 / 3], vigour: 6900, company: 0.9, hardy: 1.52 },
  ferryman: { guards: [2 / 3, 1 / 3], vigour: 5080, company: 0.9, hardy: 1.55 },
  twins: { guards: [], vigour: 3200, company: 0.9, hardy: 1.52 },
  bell: { guards: [1 / 2], vigour: 7700, company: 0.86, hardy: 1.55 },
};
// Rooms have their own actors, projectiles and contribution ledger. The public shore never advances their enemies.
export class Encounter implements Challenge, Room {
  readonly zone: Zone;
  readonly enemies: Mob[] = [];
  readonly start: number;
  readonly deadline: number;
  readonly fight: Fight;
  readonly boss: string;
  private readonly effort: Effort;
  private marks: Rune[] = [];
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
  private state = '';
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
    this.deadline = t + Math.floor((spec.minutes * 60 * HZ) / spec.fights.length);
    this.fight = fightAt(ticket.kind, ticket.step);
    this.boss = fights[this.fight];
    const n = ticket.members.length,
      { vigour, company, hardy } = traits[this.fight];
    const share = 1 + company * (n - 1),
      max = Math.round(vigour * share * (ticket.hard ? hardy : 1));
    const twin = this.fight === 'twins';
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const enemy = z.spawn(this.fight === 'keeper' || i === 1 ? 'brute' : 'warden', {
        x: court.x + (twin ? (i ? 4 : -4) : 0),
        z: court.z - 1.5,
      });
      enemy.max = enemy.hp = max;
      enemy.name = twin ? (i ? 'Hộ đăng đông' : 'Hộ đăng tây') : this.boss;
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
      ? [sigil('Trụ bắc', 0, -4), sigil('Trụ nam', 0, 4)]
      : [sigil('Trụ tây', -4, 2), sigil('Trụ đông', 4, 2)];
    const valves = turned
      ? [sigil('Van bắc', 0, -5), sigil('Van nam', 0, 5), sigil('Van đông', 6, 0)]
      : [sigil('Van tây', -5, 2), sigil('Van đông', 5, 2), sigil('Van bắc', 0, -5)];
    const glyphs: Record<Fight, Rune[]> = {
      keeper: hard ? pillars : [sigil('Trụ than', this.phase ? 4 * sign : 0, 3)],
      shade: valves.slice(0, hard ? 3 : 2),
      ferryman: [sigil(boatMark, -4 * sign, turned ? -3 : 4), sigil('Neo', 4 * sign, turned ? 3 : 0)],
      twins: turned
        ? [sigil('Đèn bắc', 0, -5), sigil('Đèn nam', 0, 6)]
        : [sigil('Đèn tây', -6, 1), sigil('Đèn đông', 6, 1)],
      bell: [sigil('Nước', -4 * sign, 4), sigil('Lửa', 5 * sign, 1), sigil('Băng', 0, -4)],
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
    const orders: Record<Fight, string> = {
      keeper: hard ? 'Dụ cú nện trúng cả hai trụ' : 'Dụ cú nện trúng trụ than',
      // Said anew on every tick, see `valves`.
      shade: '',
      ferryman: hard ? 'Bắt thuyền trôi rồi dẫn tới neo' : 'Chạm thuyền rồi dẫn tới neo',
      twins: 'Thắp hai đèn rồi đỡ hoặc né',
      bell: back ? 'Đi ngược Băng, Lửa, Nước' : 'Đi theo Nước, Lửa, Băng',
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
    this.state = this.moored ? 'Chuông sáng · Đứng sát neo và chém' : 'Dẫn thuyền tới neo, tránh cú nện';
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
    if (this.fight === 'ferryman' && !this.ground.length && t >= this.pours) this.pour();
    for (const p of people.values()) {
      if (!living(p)) continue;
      let icy = false;
      for (const g of this.ground) {
        if (t < g.lands || !covers(g, p)) continue;
        if (g.kind === 'ice') icy = true;
        else if (g.kind === 'water') this.carry(p, offset(p, g.face, (flow(g) * this.footing) / HZ));
        else if ((t - g.lands) % fire.every === 0 && scorch(this.zone, p)) this.hurt(p.id);
      }
      if (this.fight === 'bell') this.slide(p, icy);
    }
  }
  /** Who may close which valve changes when somebody falls, so this line is never stored. */
  private get valves() {
    const left = this.marks.filter((r) => !r.done).map((r) => r.label);
    if (this.alone) return 'Chạm ' + (this.ticket.hard ? 'ba' : 'hai') + ' van trước khi tắt';
    if (this.lured) return 'Chạm ' + left.join(' và ');
    if (left.length === 1) return 'Dụ đòn trúng ' + left[0];
    return 'Chạm ' + (left.length > 2 ? 'hai' : 'một') + ' van · Dụ đòn trúng van còn lại';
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
    this.state = 'Lõi đã lộ · Tấn công';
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
  step(z: Zone) {
    if (!this.met && z.people.size) this.meet();
    if (this.fight === 'twins') alternate(this.enemies, z.t, this.ticket.members.length === 1);
    for (const p of z.people.values()) if (distance(p, court) > 12) Object.assign(p, offset(court, toward(court, p), 12));
    if (this.won) return;
    if (this.fight === 'ferryman' || this.fight === 'bell') this.underfoot();
    if (this.fight === 'twins' && this.opened && z.t >= this.switchAt) {
      this.turn = 1 - this.turn;
      if (!this.enemies[this.turn].hp) this.turn = 1 - this.turn;
      const pace = turns[this.ticket.hard ? 'hard' : 'story'];
      this.switchAt = z.t + HZ * (this.ticket.members.length === 1 ? pace.alone : pace.party);
      this.state = 'Đánh ' + this.enemies[this.turn].name;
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
      if (this.fight === 'twins' && this.lights === 2) this.state = 'Đỡ hoặc lướt qua đòn báo đỏ';
      if (this.fight === 'bell') {
        const next = this.marks[this.lights];
        this.state = next ? 'Tới ' + next.label : question;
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
      this.state = 'Thuyền bị đánh bật · Chạm lại, đỡ cú nện hoặc dẫn vòng';
    }
    if (this.fight === 'keeper' || (this.fight === 'shade' && !this.alone && !this.lured)) {
      const i = this.marks.findIndex((r) => !r.done && threatened(m, r, true));
      if (i >= 0) {
        this.lured = true;
        this.light(i, m.target);
        if (this.lights === this.marks.length) this.expose();
        else if (this.fight === 'keeper') this.state = 'Dụ cú nện trúng ' + this.marks.find((r) => !r.done)!.label;
      }
    }
    if (this.fight === 'twins' && this.lights >= 2) {
      const p = z.people.get(m.target);
      if (
        p &&
        living(p) &&
        (p.anim === 'parry_1' || (p.immune > z.t && p.endDash >= z.t - HZ / 4) || !threatened(m, p, true))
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
    if (how === 'left' || this.paid.includes(id)) return '';
    const why = { late: 'Hết giờ', fallen: 'Cả đội đã gục', won: 'Chưa đủ công' }[how];
    return why + ' · ' + again(this.ticket, this.guests.includes(id));
  }
  earned() {
    return this.effort.earned(this.ticket.members);
  }
  view(id = ''): RunView {
    const choice = this.asked(id),
      hint = this.fight === 'shade' && !this.opened ? this.valves : choice && this.state === question ? options : this.state;
    return {
      kind: this.ticket.kind,
      boss: this.boss,
      step: this.ticket.step,
      hint: hint === question && !choice && this.guests.includes(id) ? 'Chờ người giữ điểm lưu chọn' : hint,
      seconds: Math.ceil(Math.max(0, this.deadline - this.zone.t) / HZ),
      marks: this.marks,
      ground: this.ground.length ? this.ground : undefined,
      shield: !this.opened,
      alive: [...this.zone.people.values()].filter(living).length,
      choice: choice || undefined,
    };
  }
}
