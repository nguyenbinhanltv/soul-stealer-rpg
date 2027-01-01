import { randomUUID } from 'node:crypto';
import { freshHero, requireRule, type Hero } from '../../src/world/build';
import { fresh } from '../../src/world/crafts/craft';
import { lend, player, type Fighter } from '../../src/world/hits';
import type { Calling } from '../../src/world/callings';
import { enabled } from '../../src/world/journey';
import { frameData } from '../../src/world/moves';
import { HZ, neutral, key, type Frame } from '../../src/world/protocol';
import { distance, places, offset, toward } from '../../src/world/shore';
import {
  author,
  lessonFor,
  validBeat,
  validLesson,
  type Beat,
  type Lesson,
  type Training,
} from '../../src/world/teaching';
import { applyShown, closed, wantsShown } from '../../src/world/arts';
import { say, textOf, thing, type Said } from '../../src/world/say';
import { clearArt, Zone, type Mob } from '../../src/world/zone';
import { depthFor } from './depth';
import { Scene, sceneFor, type Entry } from './scenes';
import type { Interest } from './interest';
type Seat = { p: Fighter; parked?: Fighter; interest: Interest };
const home = offset(places.dummy, 0, 1.8);
const eighth = Math.PI / 4;
/** Each of the two written hints has its own way: across the blow, or cut after cut without a pause. */
const giang: Required<Beat>[] = [
  { guard: 3, dash: 2, far: 18, side: 0, cast: 0, cuts: [9, 9, 9] },
  { guard: 3, dash: 2, far: 18, side: 6, cast: 0, cuts: [0, 0, 0] },
];
export class Practice {
  readonly z: Zone;
  readonly dummy: Mob;
  /** Whose view it is. In a demonstration this swordsman only watches and walks around. */
  readonly p: Fighter;
  /** Who solves the lesson. */
  readonly actor: Fighter;
  readonly end: number;
  private again = 0;
  /** The forms to do, one after the other. */
  private readonly order: number[];
  private place = 0;
  stepIndex: number;
  response = 0;
  progress = 0;
  /** What the server saw of an own attempt. In a demonstration, the timing that is shown. */
  readonly beat: Beat;
  constructor(
    readonly lesson: Lesson,
    pupil: Fighter,
    readonly start: number,
    readonly demo = false,
    /** The one whose timing a demonstration shows, if it is not thầy Giang's. */
    readonly by?: string,
    areaPreview = false,
  ) {
    const z = (this.z = new Zone('shore', randomUUID(), areaPreview));
    z.t = start;
    for (const [k, m] of z.mobs) if (m.kind !== 'dummy') z.mobs.delete(k);
    this.dummy = [...z.mobs.values()][0];
    this.order = lesson.form === 3 ? (lesson.order ?? [0, 1, 2]) : [lesson.form];
    this.stepIndex = this.order[0];
    this.end = start + HZ * (lesson.form === 3 ? 150 : 60);
    const p = (this.p = z.join(pupil.id, freshHero(pupil.name, undefined, pupil.hero.body), demo ? offset(places.dummy, 0.7, 4.6) : home));
    p.latency = pupil.latency;
    this.actor = demo ? z.join('giang', freshHero(by ?? textOf(thing('giang'))), home) : p;
    // Teacher and pupil strike in the way the pupil has to learn.
    for (const a of z.people.values()) lend(a, pupil.calling);
    this.beat = demo ? { ...giang[lesson.tip === 1 ? 1 : 0], ...(by === undefined ? {} : lesson.beat) } : {};
    Object.assign(this.actor, this.spot(this.stepIndex));
    this.actor.train = this.end;
    for (const a of z.people.values()) {
      a.auto = false;
      a.session = true;
      a.face = Math.PI + (a === this.actor ? 0 : 0.7);
    }
  }
  /** The form has just been done once and is about to be shown again. */
  get shown() {
    return this.again > 0;
  }
  view(): Training {
    return {
      id: this.z.epoch,
      step: this.stepIndex,
      form: this.lesson.form,
      demo: this.demo || undefined,
      by: this.by,
      left: Math.max(0, Math.ceil((this.end - this.z.t) / HZ)),
      response: this.response > this.z.t,
      progress: this.progress,
    };
  }
  private spot(step: number) {
    return this.demo && step === 1 ? offset(places.dummy, 0, this.beat.far! / 10) : home;
  }
  private reset(place: number) {
    const { z, actor: p, dummy } = this,
      step = this.order[place];
    this.response = 0;
    this.progress = 0;
    this.place = place;
    this.stepIndex = step;
    Object.assign(p, this.spot(step));
    p.face = Math.PI;
    p.dash = p.cast = p.cool = p.endDash = p.immune = z.t;
    // A blow that had begun belongs to the form before.
    Object.assign(dummy, { warn: 0, anim: 'idle', until: z.t, next: z.t + HZ });
  }
  /** The teacher plays by the same rules and the same keys. Only the moment is known in advance. */
  private teach() {
    const { z, actor: p, dummy } = this,
      { guard, dash, side, cast, cuts } = this.beat as Required<Beat>,
      // Keys pressed now count from the next tick on.
      next = z.t + 1,
      wait = dummy.warn - next;
    p.input = neutral();
    p.lastInput = z.t;
    if (this.again) return;
    if (this.stepIndex === 1) {
      if (!this.response) {
        const angle = toward(p, dummy) + side * eighth;
        if (dummy.warn && wait === dash) p.input = { x: Math.sin(angle), z: Math.cos(angle), keys: key.dash };
      } else if (this.response - 4 * HZ + cast <= next && p.cast <= z.t && p.endDash <= z.t) p.input.keys = key.cast;
    } else if (this.response) {
      if (p.until + cuts[Math.min(2, this.progress)] <= next) p.input.keys = key.slash;
    } else if (dummy.warn && wait === guard) p.input.keys = key.slash;
  }
  /** Note the timing of an own attempt from what the rules made of it, not from the keys. */
  private note(before: { x: number; z: number; until: number; hitAt: number }) {
    const { z, actor: p, dummy, beat } = this;
    if (p.endDash === z.t + frameData[p.calling].dash.total) {
      beat.far = Math.round(distance(before, dummy) * 10);
      beat.side = (Math.round((p.face - toward(before, dummy)) / eighth) + 16) % 8;
    }
    if (p.anim.startsWith('slash') && p.hitAt > z.t && p.hitAt !== before.hitAt)
      (beat.cuts ??= [0, 0, 0])[p.combo - 1] = z.t - before.until;
  }
  step() {
    const { z, actor: p, dummy } = this,
      from = z.events.length;
    this.p.input.keys &= this.demo ? 0 : ~key.auto;
    if (this.demo) this.teach();
    const before = { x: p.x, z: p.z, until: p.until, hitAt: p.hitAt };
    z.step();
    if (!this.demo) this.note(before);
    if (this.again) {
      // Leave the last blow on screen for a moment, then show it once more from the start.
      if (z.t >= this.again) {
        this.again = 0;
        this.reset(0);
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
    if (!this.demo && guard) this.beat.guard = z.t - p.guard;
    if (!this.demo && dodge) this.beat.dash = z.t - p.endDash + frameData[p.calling].dash.total;
    let solved = false;
    if (this.stepIndex === 0) solved = guard;
    if (this.stepIndex === 1) {
      if (dodge) this.response = z.t + 4 * HZ;
      // Only a volley or a rush begun after the dodge can complete the second form.
      if (this.response && events.some((e) => e.type === 'cast' || e.type === 'rush')) {
        if (!this.demo) this.beat.cast = z.t - this.response + 4 * HZ;
        this.progress = 1;
      }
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
    if (this.place === this.order.length - 1) {
      if (!this.demo) return true;
      this.again = z.t + 2 * HZ;
      dummy.warn = 0;
      dummy.next = this.again + HZ;
      return false;
    }
    this.reset(this.place + 1);
    return false;
  }
}
/** Play a beat once with nobody watching. One that misses is never shown under somebody's name. */
export function solves(lesson: Lesson, beat = lesson.beat, calling: Calling = 'sword') {
  if (!validBeat(lesson.form, beat)) return false;
  const pupil = player('watch', freshHero(''));
  lend(pupil, calling);
  const r = new Practice({ ...lesson, beat }, pupil, 0, true, '');
  while (!r.shown && r.z.t - r.start < 20 * HZ) {
    const { stepIndex, response, dummy } = r,
      due = dummy.warn;
    r.step();
    if (r.shown || r.stepIndex !== stepIndex) continue;
    // Each form has to come off at the first blow. It fails when that lands unanswered or the answer runs out.
    if (response ? r.response !== response : due && !dummy.warn && !r.response) return false;
  }
  return r.shown;
}
/** Everybody who practises with a borrowed set: the forms of thầy Giang and the scenes of the arts. */
export class Dojo {
  private sessions = new Map<string, Practice | Scene>();
  constructor(
    readonly zone: Zone,
    private seats: Map<string, Seat>,
    private notify: (id: string, said: Said) => void,
  ) {}
  get busy() {
    return this.sessions.size > 0;
  }
  active(id: string) {
    return this.sessions.get(id);
  }
  /** '0' to '3', or 'letter' for the lesson somebody sent. 'show:' in front asks the teacher to go first,
   * and 'show:reply' the pupil who answered. */
  start(id: string, choice: string) {
    const h = this.seats.get(id)!.p.hero,
      scene = sceneFor(choice) ?? depthFor(choice, h);
    if (scene) return this.enter(id, scene);
    const show = /^show:(?:([0-3]):([01])|(letter|reply|(?:own|answer):[0-2]{3}))$/.exec(choice);
    const lesson = lessonFor(h, show?.[1] ?? show?.[3] ?? choice),
      by = show?.[3] && lesson.beat && author(h, show[3]);
    this.begin(id, show?.[2] ? { ...lesson, tip: +show[2] } : lesson, !!show, by);
  }
  /** The pupil has seen enough and takes the sword. */
  take(id: string) {
    const r = this.active(id);
    requireRule(r instanceof Practice && r.demo, 'refusals.noModel');
    this.stop(id);
    this.begin(id, r.lesson, false);
  }
  /** What a scene offers beside fighting, such as setting the ward. */
  act(id: string, what: string) {
    const r = this.active(id);
    requireRule(r instanceof Scene, 'refusals.noLoan');
    requireRule(r.view().scene!.acts.some(([cmd]) => cmd === 'study:do:' + what), 'refusals.notNow');
    r.act(what);
  }
  private enter(id: string, { art, step, why = (h) => closed(h, art, step), open }: Entry) {
    const { p } = this.seats.get(id)!,
      refused = why(p.hero);
    requireRule(!refused, refused);
    // Thợ Lâm teaches the ward at his forge.
    this.free(id, art === 'ward' && distance(p, places.forge) <= 12);
    const calling = enabled(p.hero, 'classes') ? p.calling : undefined,
      scene = open(
        { id, name: p.name, latency: p.latency, auto: p.auto, calling, body: p.hero.body, areaPreview: this.zone.areaPreview },
        this.zone.t,
      );
    this.borrow(id, Object.assign(scene, { why }));
  }
  private free(id: string, here = false) {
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
        (here || distance(p, places.dummy) <= 3),
      'refusals.dummyInPeace',
    );
  }
  private begin(id: string, lesson: Lesson, demo: boolean, by?: string) {
    this.free(id);
    const { p } = this.seats.get(id)!;
    // The rules may have changed since the letter was written.
    if (by !== undefined && !solves(lesson, lesson.beat, p.calling)) {
      this.notify(id, say('lessons.timingUnfit', { who: by }));
      by = undefined;
    }
    this.borrow(id, new Practice(lesson, p, this.zone.t, demo, by, this.zone.areaPreview));
  }
  private borrow(id: string, r: Practice | Scene) {
    const a = this.seats.get(id)!,
      p = a.p;
    this.sessions.set(id, r);
    this.zone.remove(id);
    clearArt(p);
    p.train = 0;
    p.input = neutral();
    p.hitAt = 0;
    p.castUntil = p.slashUntil = -1;
    a.parked = p;
    a.p = r.p;
    // What is borrowed knows no feature, but the keys are his own.
    a.p.skilled = p.skilled;
    a.p.craft = p.craft && fresh(p.craft.still);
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
      if (r instanceof Scene) {
        this.play(id, r, h);
        continue;
      }
      if (!h || !validLesson(h, r.lesson) || !r.p.session || r.z.t >= r.end || distance(r.p, places.dummy) > 8) {
        this.stop(id);
        this.notify(id, r.demo ? say('lessons.demoOver', { who: r.by ?? thing('giang') }) : say('lessons.loanBack'));
        continue;
      }
      if (r.step()) {
        this.zone.settlements.push({
          grants: {},
          practice: {
            id,
            lesson: r.lesson,
            attempt: r.z.epoch,
            ticks: r.z.t - r.start,
            beat: solves(r.lesson, r.beat, r.p.calling) ? r.beat : undefined,
          },
        });
        this.stop(id);
      } else if (r.z.urgent.has(id)) this.zone.urgent.add(id);
    }
  }
  private play(id: string, r: Scene, h?: Hero) {
    // A switch that goes off closes the lesson as well.
    if (!h || !r.p.session || r.why(h) || r.late || r.left) {
      this.stop(id);
      return this.notify(id, say('lessons.loanBack'));
    }
    const solved = r.advance();
    for (const line of r.told.splice(0)) this.notify(id, line);
    if (r.z.urgent.has(id)) this.zone.urgent.add(id);
    if (solved === undefined) return;
    this.stop(id);
    const shown = r.shown(solved);
    if (shown && wantsShown(h, shown)) this.zone.settlements.push({ grants: {}, shown });
    else if (solved) this.notify(id, shown?.walk ? applyShown(structuredClone(h), shown) : r.parting);
  }
  clearEvents() {
    for (const r of this.sessions.values()) r.z.events.length = 0;
  }
}
