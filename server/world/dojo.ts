import { randomUUID } from 'node:crypto';
import { freshHero, requireRule } from '../../src/world/build';
import type { Fighter } from '../../src/world/hits';
import { HZ, neutral, key, type Frame } from '../../src/world/protocol';
import { distance, places, offset } from '../../src/world/shore';
import { lessonFor, validLesson, type Lesson, type Training } from '../../src/world/teaching';
import { Zone, type Mob } from '../../src/world/zone';
import type { Interest } from './interest';
type Seat = { p: Fighter; parked?: Fighter; interest: Interest };
const home = offset(places.dummy, 0, 1.8);
export class Practice {
  readonly z: Zone;
  readonly dummy: Mob;
  /** Whose view it is. In a demonstration this swordsman only watches and walks around. */
  readonly p: Fighter;
  /** Who solves the lesson. */
  readonly actor: Fighter;
  readonly end: number;
  private again = 0;
  stepIndex: number;
  response = 0;
  progress = 0;
  constructor(
    readonly lesson: Lesson,
    pupil: Fighter,
    readonly start: number,
    readonly demo = false,
  ) {
    const z = (this.z = new Zone('shore', randomUUID()));
    z.t = start;
    for (const [k, m] of z.mobs) if (m.kind !== 'dummy') z.mobs.delete(k);
    this.dummy = [...z.mobs.values()][0];
    this.stepIndex = lesson.form === 3 ? 0 : lesson.form;
    this.end = start + HZ * (lesson.form === 3 ? 150 : 60);
    const p = (this.p = z.join(pupil.id, freshHero(pupil.name), demo ? offset(places.dummy, 0.7, 4.6) : home));
    p.latency = pupil.latency;
    this.actor = demo ? z.join('giang', freshHero('Thầy Giang'), home) : p;
    this.actor.train = this.end;
    for (const a of z.people.values()) {
      a.auto = false;
      a.session = true;
      a.face = Math.PI + (a === this.actor ? 0 : 0.7);
    }
  }
  view(): Training {
    return {
      id: this.z.epoch,
      step: this.stepIndex,
      form: this.lesson.form,
      demo: this.demo || undefined,
      left: Math.max(0, Math.ceil((this.end - this.z.t) / HZ)),
      response: this.response > this.z.t,
      progress: this.progress,
    };
  }
  private reset(step: number) {
    const { z, actor: p, dummy } = this;
    this.response = 0;
    this.progress = 0;
    this.stepIndex = step;
    Object.assign(p, home);
    p.face = Math.PI;
    p.dash = p.cast = p.cool = p.endDash = p.immune = z.t;
    dummy.next = z.t + HZ;
  }
  /** The teacher plays by the same rules and the same keys. Only the moment is known in advance.
   * Each of the two written hints has its own way: across the blow, or cut after cut without a pause. */
  private teach() {
    const { z, actor: p, dummy } = this,
      wait = dummy.warn - z.t,
      second = this.lesson.tip === 1;
    p.input = neutral();
    p.lastInput = z.t;
    if (this.again) return;
    if (this.stepIndex === 1) {
      if (wait === 3) p.input = { x: second ? 1 : 0, z: 0, keys: key.dash };
      else if (this.response && p.cast <= z.t && p.endDash <= z.t) p.input.keys = key.cast;
    } else if (this.response) {
      if (p.until + (second ? 0 : 9) <= z.t + 1) p.input.keys = key.slash;
    } else if (wait === 4) p.input.keys = key.slash;
  }
  step() {
    const { z, actor: p, dummy } = this,
      from = z.events.length;
    this.p.input.keys &= this.demo ? 0 : ~key.auto;
    if (this.demo) this.teach();
    z.step();
    if (this.again) {
      // Leave the last blow on screen for a moment, then show it once more from the start.
      if (z.t >= this.again) {
        this.again = 0;
        this.reset(this.lesson.form === 3 ? 0 : this.lesson.form);
      }
      return false;
    }
    if (this.response <= z.t) {
      this.response = 0;
      this.progress = 0;
    }
    const events = z.events.slice(from),
      guard = events.some((e) => e.type === 'parry' && e.amount === 1),
      dodge = events.some((e) => e.type === 'parry' && e.amount === undefined);
    const hits = z.hits.get(dummy) ?? [];
    let solved = false;
    if (this.stepIndex === 0) solved = guard;
    if (this.stepIndex === 1) {
      if (dodge) this.response = z.t + 4 * HZ;
      // Only a volley launched after the dodge can complete the second form.
      if (this.response && events.some((e) => e.type === 'cast')) this.progress = 1;
      if (this.progress && hits.some((h) => h.family)) solved = true;
    }
    if (this.stepIndex === 2) {
      if (guard) {
        this.response = z.t + 4 * HZ;
        this.progress = 0;
        p.comboUntil = 0;
      }
      const swing = events.find((e) => e.type === 'swing');
      if (this.response && swing && p.handCut && hits.some((h) => !h.family)) {
        this.progress = swing.amount === this.progress + 1 ? this.progress + 1 : swing.amount === 1 ? 1 : 0;
        solved = this.progress === 3;
      }
    }
    if (!solved) return false;
    if (this.lesson.form !== 3 || this.stepIndex === 2) {
      if (!this.demo) return true;
      this.again = z.t + 2 * HZ;
      dummy.warn = 0;
      dummy.next = this.again + HZ;
      return false;
    }
    this.reset(this.stepIndex + 1);
    return false;
  }
}
export class Dojo {
  private sessions = new Map<string, Practice>();
  constructor(
    readonly zone: Zone,
    private seats: Map<string, Seat>,
    private notify: (id: string, text: string) => void,
  ) {}
  get busy() {
    return this.sessions.size > 0;
  }
  active(id: string) {
    return this.sessions.get(id);
  }
  /** '0' to '3', or 'letter' for the lesson somebody sent. 'show:' in front asks the teacher to go first. */
  start(id: string, choice: string) {
    const show = /^show:(?:([0-3]):([01])|(letter))$/.exec(choice);
    const lesson = lessonFor(this.seats.get(id)!.p.hero, show?.[1] ?? show?.[3] ?? choice);
    this.begin(id, show?.[2] ? { ...lesson, tip: +show[2] } : lesson, !!show);
  }
  /** The pupil has seen enough and takes the sword. */
  take(id: string) {
    const r = this.active(id);
    requireRule(r?.demo, 'Chưa có bài mẫu');
    this.stop(id);
    this.begin(id, r.lesson, false);
  }
  private begin(id: string, lesson: Lesson, demo: boolean) {
    const a = this.seats.get(id)!,
      p = a.p;
    requireRule(
      !a.parked &&
        p.session &&
        !p.dead &&
        p.hp > 0 &&
        !p.trip &&
        !p.mounted &&
        !p.hero.journey?.wallet?.deal &&
        p.combat <= this.zone.t &&
        this.zone.area === 'shore' &&
        distance(p, places.dummy) <= 3,
      'Đến hình nhân ở Bến Đèn, xuống thú và thoát giao tranh',
    );
    const r = new Practice(lesson, p, this.zone.t, demo);
    this.sessions.set(id, r);
    this.zone.remove(id);
    p.train = 0;
    p.input = neutral();
    p.hitAt = 0;
    p.castUntil = p.slashUntil = -1;
    a.parked = p;
    a.p = r.p;
    a.interest.clear();
  }
  stop(id: string) {
    if (!this.sessions.delete(id)) return;
    const a = this.seats.get(id);
    if (!a?.parked) return;
    const p = a.parked;
    p.session = a.p.session;
    p.latency = a.p.latency;
    a.p = p;
    a.parked = undefined;
    this.zone.people.set(id, p);
    a.interest.clear();
  }
  view(id: string, f: Frame) {
    const r = this.active(id);
    if (r) {
      f.practice = r.view();
      f.combat = true;
      f.online = 1;
    }
    return f;
  }
  step() {
    for (const [id, r] of this.sessions) {
      const h = this.seats.get(id)?.parked?.hero;
      if (!h || !validLesson(h, r.lesson) || !r.p.session || r.z.t >= r.end || distance(r.p, places.dummy) > 8) {
        this.stop(id);
        this.notify(id, r.demo ? 'Thầy Giang đã diễn xong · Tới lượt bạn' : 'Đã trả bộ mượn · Có thể tập lại');
        continue;
      }
      if (r.step()) {
        this.zone.settlements.push({
          grants: {},
          practice: { id, lesson: r.lesson, attempt: r.z.epoch, ticks: r.z.t - r.start },
        });
        this.stop(id);
      } else if (r.z.urgent.has(id)) this.zone.urgent.add(id);
    }
  }
  clearEvents() {
    for (const r of this.sessions.values()) r.z.events.length = 0;
  }
}
