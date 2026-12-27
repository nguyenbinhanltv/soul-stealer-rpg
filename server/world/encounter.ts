import { court, expeditions, type Rune, type RunView, type Ticket } from '../../src/world/runs';
import { HZ } from '../../src/world/protocol';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { threatened, windup } from '../../src/world/telegraph';
import type { Hit, Fighter } from '../../src/world/hits';
import { Zone, type Mob, type Challenge } from '../../src/world/zone';

export function chamber(t: number, id: string) {
  const z = new Zone('shore', id);
  z.t = t;
  z.mobs.clear();
  return z;
}
const sigil = (label: string, x: number, z: number): Rune => ({ x: x + court.x, z: z + court.z, label, done: false });
const inside = (p: Point, r: Point) => distance(p, r) <= 1.9;
/** Ticks between the blows of the twins. A party shares them, and 40 is a little more than a guard needs to come back.
 * Alone it is nearer the pace of one guardian, or a few missed guards end a fight that the others forgive. */
const beats = { alone: 75, party: 40 };
const living = (p: Fighter) => p.session && !p.dead && p.hp > 0;
type Work = { beats: Set<number>; last: number; solved: boolean };
// A guardian shields itself again at these shares of its health, with the marks in another place each time.
const guards = [[2 / 3, 1 / 3], [2 / 3, 1 / 3], [2 / 3, 1 / 3], [], [1 / 2]];
// Set with scripts/verify/world-dungeons.mjs, so that repeating a dungeon never outpaces a hunt.
const vigour = [5300, 6900, 5200, 3200, 7700];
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
  private opened = false;
  private switchAt = 0;
  private lights = 0;
  private phase = 0;
  private litAt = 0;
  private turn = 0;
  private state = '';
  private lastGuide = '';
  ending?: string;
  constructor(
    readonly ticket: Ticket,
    t: number,
  ) {
    const z = (this.zone = chamber(t, ticket.id));
    z.challenge = this;
    const spec = expeditions[ticket.kind];
    this.start = t;
    this.deadline = t + Math.floor((spec.minutes * 60 * HZ) / spec.bosses.length);
    this.stage = ticket.kind === 'kiln' ? ticket.step : ticket.step + 2;
    this.boss = spec.bosses[ticket.step];
    const n = ticket.members.length;
    const max = Math.round(vigour[this.stage] * (1 + 0.9 * (n - 1)) * (ticket.hard ? 1.55 : 1));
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
  private reset() {
    const sign = (this.ticket.seed + this.phase) % 2 ? 1 : -1;
    const turned = this.phase % 2 === 1;
    const glyphs = [
      [sigil('Trụ than', this.phase ? 4 * sign : 0, 3)],
      turned ? [sigil('Van bắc', 0, -5), sigil('Van nam', 0, 5)] : [sigil('Van tây', -5, 2), sigil('Van đông', 5, 2)],
      [sigil('Thuyền', -4 * sign, turned ? -3 : 4), sigil('Neo', 4 * sign, turned ? 3 : 0)],
      turned ? [sigil('Đèn bắc', 0, -5), sigil('Đèn nam', 0, 6)] : [sigil('Đèn tây', -6, 1), sigil('Đèn đông', 6, 1)],
      [sigil('Nước', -4 * sign, 4), sigil('Lửa', 5 * sign, 1), sigil('Băng', 0, -4)],
    ];
    this.marks = glyphs[this.stage];
    this.lights = 0;
    this.litAt = 0;
    this.switchAt = 0;
    this.opened = false;
    this.state = [
      'Dụ cú nện trúng trụ than',
      'Chạm hai van trước khi tắt',
      'Chạm thuyền, tới neo rồi chém',
      'Thắp hai đèn rồi đỡ hoặc né',
      'Đi theo Nước → Lửa → Băng',
    ][this.stage];
  }
  private record(id: string, solved = false) {
    const t = this.zone.t;
    const w = this.credit.get(id) ?? { beats: new Set<number>(), last: 0, solved: false };
    w.beats.add(Math.floor((t - this.start) / (4 * HZ)));
    w.last = t;
    w.solved ||= solved;
    this.credit.set(id, w);
  }
  private expose() {
    this.opened = true;
    this.state = 'Lõi đã lộ · Tấn công';
    for (const r of this.marks) r.done = true;
    for (const p of this.zone.people.values()) if (living(p)) p.hp = Math.min(p.max, p.hp + (this.ticket.hard ? 10 : 32));
  }
  choose(p: Fighter, choice: string) {
    if (this.stage !== 4 || this.ending || this.lights < 3 || this.opened || !living(p)) return;
    if (!['boat', 'bell'].includes(choice)) return;
    this.ending = choice;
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
    if (this.stage === 3) this.alternate(z.t);
    for (const p of z.people.values()) if (distance(p, court) > 12) Object.assign(p, offset(court, toward(court, p), 12));
    if (this.won) return;
    if (this.stage === 3 && this.opened && z.t >= this.switchAt) {
      this.turn = 1 - this.turn;
      if (!this.enemies[this.turn].hp) this.turn = 1 - this.turn;
      this.switchAt = z.t + HZ * (this.ticket.members.length === 1 ? 10 : 7);
      this.state = 'Đánh ' + this.enemies[this.turn].name;
    }
    if (this.opened || !this.stage) return;
    if (this.litAt && z.t > this.litAt) this.reset();
    for (const p of z.people.values()) {
      if (!living(p)) continue;
      const i = this.marks.findIndex((r) => !r.done && inside(p, r));
      if (i === -1) continue;
      if ((this.stage === 2 || this.stage === 4) && i !== this.lights) continue;
      if (this.stage === 2 && i === 1 && !(p.handCut && p.hitAt === z.t)) continue;
      this.record(p.id, true);
      this.marks[i].done = true;
      this.lights++;
      this.lastGuide = p.id;
      this.litAt = z.t + HZ * (this.ticket.members.length === 1 ? 16 : 9);
      if (this.stage === 1 && this.lights === 2) this.expose();
      if (this.stage === 2) {
        if (i === 1) this.expose();
        else this.state = 'Chuông sáng · Đứng sát neo và chém';
      }
      if (this.stage === 3 && this.lights === 2) this.state = 'Đỡ hoặc lướt qua đòn báo đỏ';
      if (this.stage === 4) {
        this.state = ['', 'Tới Lửa', 'Tới Băng', 'Chọn giữ thuyền hoặc phá chuông'][this.lights];
        // The vow is made once. The second shield only asks for the three seals again.
        if (this.lights === 3 && this.ending) this.expose();
        else if (this.lights === 3) this.litAt = 0;
      }
    }
  }
  strike(m: Mob) {
    const z = this.zone;
    if (this.stage === 4) {
      for (const p of z.people.values()) {
        if (!living(p)) continue;
        const timed = p.anim === 'parry_1' && p.until > z.t && z.t - p.guard <= 22;
        const escaped = p.immune > z.t && p.endDash >= z.t - HZ / 4;
        if ((timed && threatened(m, p, true)) || (escaped && (m.target === p.id || threatened(m, p, true))))
          this.defended.add(p.id);
      }
    }
    if (this.opened) return;
    if (this.stage === 0 && threatened(m, this.marks[0], true)) {
      this.record(m.target, true);
      this.expose();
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
    if (!this.opened || !m.hp) return 0;
    if (this.stage === 3 && this.enemies[this.turn] !== m) return 0;
    let damage = 0;
    for (const hit of hits) {
      if (!living(hit.from) || this.zone.t - hit.from.lastActive > 15 * HZ) continue;
      damage += hit.power;
      this.record(hit.from.id);
    }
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
  earned() {
    return this.ticket.members.filter((id) => {
      const w = this.credit.get(id),
        p = this.zone.people.get(id);
      return w && p && (p.dead || this.zone.t - w.last <= 45 * HZ) && (w.solved || w.beats.size >= 2);
    });
  }
  view(): RunView {
    return {
      kind: this.ticket.kind,
      boss: this.boss,
      step: this.ticket.step,
      hint: this.state,
      seconds: Math.ceil(Math.max(0, this.deadline - this.zone.t) / HZ),
      marks: this.marks,
      shield: !this.opened,
      alive: [...this.zone.people.values()].filter(living).length,
      choice: (this.stage === 4 && this.lights === 3 && !this.opened) || undefined,
    };
  }
}
