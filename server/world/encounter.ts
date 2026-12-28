import { court, expeditions, stageOf, type Rune, type RunView, type Ticket } from '../../src/world/runs';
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
const question = 'Chọn giữ thuyền hoặc phá chuông';
/** Work is counted in windows of ten seconds, as at the Demon Gate. docs/mmorpg/expansion-balance.md, section 3. */
const span = 10 * HZ;
const living = (p: Fighter) => p.session && !p.dead && p.hp > 0;
type Work = { beats: Set<number>; last: number; solved: boolean };
// A guardian shields itself again at these shares of its health, with the marks in another place each time.
const guards = [[2 / 3, 1 / 3], [2 / 3, 1 / 3], [2 / 3, 1 / 3], [], [1 / 2]];
// Set with scripts/verify/world-dungeons.mjs, so that repeating a dungeon never outpaces a hunt.
const vigour = [5300, 6900, 5200, 3200, 7700];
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
    const max = Math.round(vigour[this.stage] * (1 + 0.9 * (n - 1)) * (ticket.hard ? hardy[this.stage] : 1));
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
      [sigil('Thuyền', -4 * sign, turned ? -3 : 4), sigil('Neo', 4 * sign, turned ? 3 : 0)],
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
    this.state = [
      hard ? 'Dụ cú nện trúng cả hai trụ' : 'Dụ cú nện trúng trụ than',
      '',
      hard ? 'Bắt thuyền trôi, tới neo rồi chém' : 'Chạm thuyền, tới neo rồi chém',
      'Thắp hai đèn rồi đỡ hoặc né',
      back ? 'Đi ngược Băng → Lửa → Nước' : 'Đi theo Nước → Lửa → Băng',
    ][this.stage];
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
    this.state = 'Lõi đã lộ · Tấn công';
    for (const r of this.marks) r.done = true;
    for (const p of this.zone.people.values()) if (living(p)) p.hp = Math.min(p.max, p.hp + (this.ticket.hard ? 10 : 32));
  }
  /** The answer is written down for whoever owns the checkpoint, so a helper only gives one when nobody else stands. */
  private asked(id: string) {
    if (this.stage !== 4 || this.ending || this.lights < 3 || this.opened) return false;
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
    if (this.stage === 3) this.alternate(z.t);
    for (const p of z.people.values()) if (distance(p, court) > 12) Object.assign(p, offset(court, toward(court, p), 12));
    if (this.won) return;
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
      const { x, z: y } = offset(court, z.t * 0.005, 5);
      Object.assign(this.marks[0], { x: Math.round(x * 100) / 100, z: Math.round(y * 100) / 100 });
    }
    for (const p of z.people.values()) {
      if (!living(p)) continue;
      const i = this.marks.findIndex((r) => !r.done && inside(p, r));
      if (i === -1) continue;
      // In company one valve is left for a blow of the guardian. Alone they are all closed by hand.
      if (this.stage === 1 && !this.alone && !this.lured && this.lights === this.marks.length - 1) continue;
      if ((this.stage === 2 || this.stage === 4) && i !== this.lights) continue;
      if (this.stage === 2 && i === 1 && !(p.handCut && p.hitAt === z.t)) continue;
      this.light(i, p.id);
      if (this.stage === 1 && this.lights === this.marks.length) this.expose();
      if (this.stage === 2) {
        if (i === 1) this.expose();
        else this.state = 'Chuông sáng · Đứng sát neo và chém';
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
    for (const p of z.people.values()) {
      if (!living(p)) continue;
      const timed = p.anim === 'parry_1' && p.until > z.t && z.t - p.guard <= 22;
      const escaped = p.immune > z.t && p.endDash >= z.t - HZ / 4;
      if (!(timed && threatened(m, p, true)) && !(escaped && (m.target === p.id || threatened(m, p, true)))) continue;
      this.record(p.id);
      if (this.stage === 4) this.defended.add(p.id);
    }
    if (this.opened) return;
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
      hint = this.stage === 1 && !this.opened ? this.valves : this.state;
    return {
      kind: this.ticket.kind,
      boss: this.boss,
      step: this.ticket.step,
      hint: hint === question && !choice && this.guests.includes(id) ? 'Chờ người giữ điểm lưu chọn' : hint,
      seconds: Math.ceil(Math.max(0, this.deadline - this.zone.t) / HZ),
      marks: this.marks,
      shield: !this.opened,
      alive: [...this.zone.people.values()].filter(living).length,
      choice: choice || undefined,
    };
  }
}
