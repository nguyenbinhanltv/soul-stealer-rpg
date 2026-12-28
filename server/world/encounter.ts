import { PLAYER } from '../../src/game/config';
import {
  boatMark,
  court,
  covers,
  expeditions,
  flow,
  notice,
  stageOf,
  type Ground,
  type Rune,
  type RunView,
  type Ticket,
} from '../../src/world/runs';
import { answered, weight } from '../../src/world/progression';
import { HZ } from '../../src/world/protocol';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { threatened, windup } from '../../src/world/telegraph';
import type { Hit, Fighter } from '../../src/world/hits';
import { Zone, type Mob, type Challenge } from '../../src/world/zone';

export function chamber(t: number, id: string, areaPreview = false) {
  const z = new Zone('shore', id, areaPreview);
  z.t = t;
  z.mobs.clear();
  return z;
}
const sigil = (label: string, x: number, z: number): Rune => ({ x: x + court.x, z: z + court.z, label, done: false });
const inside = (p: Point, r: Point) => distance(p, r) <= 1.9;
/** Ticks between the blows of the twins. A party shares them, and 40 is a little more than a guard needs to come back.
 * Alone it is nearer the pace of one guardian, or a few missed guards end a fight that the others forgive. */
const beats = { alone: 75, party: 40 };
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
  fire = { reach: 1.8, lies: 2.5 * HZ, burn: 4, every: 40 },
  ice = { reach: 2.4, lies: 4 * HZ, slip: 0.6, grip: 0.06 };
const short = (n: number) => Math.round(n * 100) / 100;
/** Work is counted in windows of ten seconds, as at the Demon Gate. docs/mmorpg/expansion-balance.md, section 3. */
const span = 10 * HZ;
const living = (p: Fighter) => p.session && !p.dead && p.hp > 0;
type Work = { beats: Set<number>; last: number; solved: boolean };
// A guardian shields itself again at these shares of its health, with the marks in another place each time.
const guards = [[2 / 3, 1 / 3], [2 / 3, 1 / 3], [2 / 3, 1 / 3], [], [1 / 2]];
// Set with scripts/verify/world-dungeons.mjs, so that repeating a dungeon never outpaces a hunt.
const vigour = [5300, 6900, 5080, 3200, 7700];
/** What each companion adds to that. The bell parts a party, so its keeper takes a little less for it. */
const company = [0.9, 0.9, 0.9, 0.9, 0.86];
// Each guardian of the hard difficulty also has a rule of its own, `perils` in src/world/runs.ts.
const hardy = [1.4, 1.52, 1.55, 1.52, 1.55];
// Rooms have their own actors, projectiles and contribution ledger. The public shore never advances their enemies.
export class Encounter implements Challenge {
  readonly zone: Zone;
  readonly enemies: Mob[] = [];
  readonly start: number;
  readonly deadline: number;
  readonly stage: number;
  readonly boss: string;
  readonly credit = new Map<string, Work>();
  private marks: Rune[] = [];
  private hits = new Map<string, number>();
  private defended = new Set<string>();
  private shieldAt = new Map<string, number>();
  hurt(id: string) {
    this.hits.set(id, (this.hits.get(id) ?? 0) + 1);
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
    const glyphs = [
      hard ? pillars : [sigil('Trụ than', this.phase ? 4 * sign : 0, 3)],
      valves.slice(0, hard ? 3 : 2),
      [sigil(boatMark, -4 * sign, turned ? -3 : 4), sigil('Neo', 4 * sign, turned ? 3 : 0)],
      turned ? [sigil('Đèn bắc', 0, -5), sigil('Đèn nam', 0, 6)] : [sigil('Đèn tây', -6, 1), sigil('Đèn đông', 6, 1)],
      [sigil('Nước', -4 * sign, 4), sigil('Lửa', 5 * sign, 1), sigil('Băng', 0, -4)],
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
      hard ? 'Dụ cú nện trúng cả hai trụ' : 'Dụ cú nện trúng trụ than',
      '',
      hard ? 'Bắt thuyền trôi rồi dẫn tới neo' : 'Chạm thuyền rồi dẫn tới neo',
      'Thắp hai đèn rồi đỡ hoặc né',
      back ? 'Đi ngược Băng, Lửa, Nước' : 'Đi theo Nước, Lửa, Băng',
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
  /** Fire wears down and never fells. It breaks no guard and no cut, and gives no moment of safety either. */
  private scorch(p: Fighter) {
    const taken = Math.min(p.hp - 1, fire.burn);
    if (p.immune > this.zone.t || taken <= 0) return;
    p.hp -= taken;
    this.hurt(p.id);
    this.zone.emit('hit', p, taken);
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
        else if ((t - g.lands) % fire.every === 0) this.scorch(p);
      }
      if (this.stage === 4) this.slide(p, icy);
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
  private record(id: string, solved = false) {
    const t = this.zone.t,
      p = this.zone.people.get(id);
    // Somebody left standing on a mark or in front of the guardian is waiting, not helping.
    if (!p || t - p.lastActive > 15 * HZ) return;
    const w = this.credit.get(id) ?? { beats: new Set<number>(), last: 0, solved: false };
    w.beats.add(Math.floor((t - this.start) / span));
    w.last = t;
    w.solved ||= solved;
    this.credit.set(id, w);
  }
  private light(i: number, id: string) {
    this.record(id, true);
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
    this.state = 'Lõi đã lộ · Tấn công';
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
    this.record(p.id, true);
    this.expose();
  }
  /** One guard turns one blow. Two blows on the same beat could only be survived by leaving,
   * so whichever twin has not started yet waits until the other blow has landed and the guard is ready again. */
  private alternate(t: number) {
    const [a, b] = this.enemies,
      beat = this.ticket.members.length === 1 ? beats.alone : beats.party;
    if (!a.hp || !b.hp) return;
    // Only one of them may begin on any tick, taking turns so that neither waits for a twin that is still walking.
    const held = this.enemies[t % 2];
    held.next = Math.max(held.next, t + 1);
    for (const [m, other] of [
      [a, b],
      [b, a],
    ]) {
      if (m.warn || !other.warn) continue;
      const lands = Math.max(t, m.next) + windup(m.kind);
      if (lands < other.warn + beat) m.next = other.warn + beat - windup(m.kind);
    }
  }
  step(z: Zone) {
    if (!this.met && z.people.size) this.meet();
    if (this.stage === 3) this.alternate(z.t);
    for (const p of z.people.values()) if (distance(p, court) > 12) Object.assign(p, offset(court, toward(court, p), 12));
    if (this.won) return;
    if (this.stage === 2 || this.stage === 4) this.underfoot();
    if (this.stage === 3 && this.opened && z.t >= this.switchAt) {
      this.turn = 1 - this.turn;
      if (!this.enemies[this.turn].hp) this.turn = 1 - this.turn;
      const pace = turns[this.ticket.hard ? 'hard' : 'story'];
      this.switchAt = z.t + HZ * (this.ticket.members.length === 1 ? pace.alone : pace.party);
      this.state = 'Đánh ' + this.enemies[this.turn].name;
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
      if (this.stage === 3 && this.lights === 2) this.state = 'Đỡ hoặc lướt qua đòn báo đỏ';
      if (this.stage === 4) {
        const next = this.marks[this.lights];
        this.state = next ? 'Tới ' + next.label : question;
        // The vow is made once. The second shield only asks for the three seals again.
        if (this.lights === 3 && this.ending) this.expose();
        else if (this.lights === 3) this.litAt = 0;
      }
    }
  }
  strike(m: Mob) {
    const z = this.zone;
    let turned = false;
    for (const p of z.people.values()) {
      if (!living(p)) continue;
      const timed = p.anim === 'parry_1' && p.until > z.t && z.t - p.guard <= 22;
      const escaped = p.immune > z.t && p.endDash >= z.t - HZ / 4;
      if (!(timed && threatened(m, p, true)) && !(escaped && (m.target === p.id || threatened(m, p, true)))) continue;
      this.record(p.id);
      turned ||= timed;
      if (this.stage === 4) this.defended.add(p.id);
    }
    // Nobody has to read a sign while the two answers wait on the screen.
    if (this.stage === 4 && !this.undecided && ++this.blows % toll === 0) this.answer(m);
    if (this.opened) return;
    if (this.stage === 2 && this.lights === 1 && !turned && threatened(m, this.boat, true)) {
      this.marks[0].done = false;
      this.lights = this.litAt = 0;
      this.moor(this.berth);
      this.state = 'Thuyền bị đánh bật · Chạm lại, đỡ cú nện hoặc dẫn vòng';
    }
    if (!this.stage || (this.stage === 1 && !this.alone && !this.lured)) {
      const i = this.marks.findIndex((r) => !r.done && threatened(m, r, true));
      if (i >= 0) {
        this.lured = true;
        this.light(i, m.target);
        if (this.lights === this.marks.length) this.expose();
        else if (!this.stage) this.state = 'Dụ cú nện trúng ' + this.marks.find((r) => !r.done)!.label;
      }
    }
    if (this.stage === 3 && this.lights >= 2) {
      const p = z.people.get(m.target);
      if (
        p &&
        living(p) &&
        (p.anim === 'parry_1' || (p.immune > z.t && p.endDash >= z.t - HZ / 4) || !threatened(m, p, true))
      ) {
        this.record(p.id, true);
        this.record(this.lastGuide, true);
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
      if (!living(hit.from) || this.zone.t - hit.from.lastActive > 15 * HZ) continue;
      if (shield) {
        // One answer for two systems or blades arriving close together. The two palms are ten ticks apart.
        const key = m.id + '/' + hit.from.id;
        if (this.zone.t - (this.shieldAt.get(key) ?? -Infinity) < 10) continue;
        this.shieldAt.set(key, this.zone.t);
        this.zone.emit('shield', m, undefined, undefined, undefined, hit.from.id);
        continue;
      }
      damage += hit.power;
      this.record(hit.from.id);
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
  /** Two windows with a solved mechanic among them, or three in ten of all there were. A single touch at the start is
   * neither. Whoever fell is measured up to that moment only and keeps what was done before. */
  earned() {
    const { t } = this.zone,
      windows = (until: number) => Math.floor((until - this.start) / span) + 1;
    return this.ticket.members.filter((id) => {
      const w = this.credit.get(id),
        p = this.zone.people.get(id);
      if (!w || !p || (!p.dead && t - w.last > 45 * HZ)) return false;
      const share = w.solved ? 2 : Math.max(2, Math.ceil(0.3 * windows(p.dead ? p.dead - 8 * HZ : t)));
      return w.beats.size >= Math.min(share, windows(t));
    });
  }
  view(id = ''): RunView {
    const choice = this.asked(id),
      hint = this.stage === 1 && !this.opened ? this.valves : choice && this.state === question ? options : this.state;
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
