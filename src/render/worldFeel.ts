/** What the flag `feel` makes of the blows of everybody in sight, see world/feel.ts for how they go and frames.ts for how much. */
import type { Heard, Marks } from '../world/frames';
import { aimOf, Blow, feltIn, heldBy, reaches, thrown, within, type Aim } from '../world/feel';
import { swung } from '../world/hand';
import { downs } from '../world/moves';
import { blowOf, HZ, type Effect, type Frame, type Pose } from '../world/protocol';
import { distance, type Point } from '../world/shore';

/** Frames before a blow lands in which its trace sets off. The blade, the fist and the brush are on their way by then. */
const TRACE = 4;
/** Somebody who has just kept his pose for one blow does not do so again for one of somebody else, for so many times as long. */
const RESTS = 3;
/** Seconds for which the region may still tell of a cut that has been shown, and for which a blade flies at the most. */
const ECHO = 0.5;
const FLIES = 1.3;
/** Metres that whoever is hit may be from where he was seen last. */
const NEAR = 0.9;

type Shake = NonNullable<Marks['shake']>;
/** What it needs of the view. */
export type Told = {
  /** A cut of somebody sets off. Its trace is drawn, and nothing is heard. */
  trace(e: Effect, whose: string): void;
  /** It has been broken off before that. */
  fails(whose: string): void;
  /** In so many seconds it lands. Told on every picture until it does. */
  lands(whose: string, seconds: number): void;
  /** It stands still in whoever it has met. */
  stops(whose: string, seconds: number): void;
  hear(e: Effect): void;
  shake(shake: Shake, face: number): void;
};
/** A move that somebody is in: which of the three cuts it is, and what has been told of its trace. */
type Use = { blow: Blow; cut: number; trace?: Effect };
type Struck = { until: number; rests: number; pose: string };
const poseOf = ({ anim, until }: Pose) => anim + '/' + until;

export class WorldFeel {
  private readonly uses = new Map<string, Use>();
  private readonly struck = new Map<string, Struck>();
  /** What the region has told of the skills that are on their way, by who uses them. */
  private readonly aimed = new Map<string, Aim[]>();
  /** Cuts that have been shown, and blades that fly. */
  private shown: { e: Effect; at: number }[] = [];
  private blades: { to: Point; at: number }[] = [];
  constructor(private readonly tell: Told) {}

  reset() {
    this.uses.clear();
    this.struck.clear();
    this.aimed.clear();
    this.shown = [];
    this.blades = [];
  }

  /** Somebody is gone. */
  forget(id: string) {
    this.uses.delete(id);
    this.struck.delete(id);
    this.aimed.delete(id);
  }

  /** Whom somebody can strike, as far as this page has to know. On the page of the one who is struck nothing stands still for it. */
  private foes(a: Pose, me: string, { duel }: Frame, all: readonly Pose[]) {
    const rival = !!duel?.opponents.includes(a.id);
    return all.filter((b) => {
      if (b.hp <= 0 || b.id === a.id || b.id === me) return false;
      if (b.kind !== 'ronin') return b.anim !== 'spawn';
      return !!duel && b.anim !== 'dash' && duel.opponents.includes(b.id) !== rival;
    });
  }

  /** For somebody who is drawn now, at this place: what `late` in worldActor.ts asks for. */
  follow(a: Pose, at: Point, me: string, frame: Frame, tick: number, all: readonly Pose[]) {
    return (progress: number, seconds: number, begins: boolean) => {
      const move = a.hp > 0 ? feltIn(a) : undefined;
      let use = this.uses.get(a.id),
        turns = false;
      if (use && (begins || use.blow.move !== move)) {
        // The region has the same cut in another form than his page.
        turns = this.breaks(a.id, use) && !!move && use.cut > 0 && use.cut === blowOf(a.anim);
        use = undefined;
      }
      if (!move) return 0;
      if (!use) this.uses.set(a.id, (use = { blow: new Blow(move), cut: blowOf(a.anim) }));
      // In a match the region says when it lands. Until then he takes longer than the table has it.
      const announced = a.warn > 0 && a.until > a.warn,
        pace = announced ? 1 : move.total / Math.max(1, seconds * HZ),
        now = announced ? move.startup + tick - a.warn : progress * move.total,
        { blow, cut } = use,
        before = blow.frame,
        own = a.id === me,
        remote = own ? undefined : true,
        { feel, marks } = move;
      const passes = (at: number) => before < at && now >= at && now < at + TRACE,
        lands = move.startup,
        left = (lands - now) / pace / HZ;
      if (feel.swing && !turns && passes(0)) this.hear(a, at, feel.swing, remote, frame);
      if (cut && passes(lands - TRACE)) {
        const e: Effect = { ...swung(a, at), remote, lands: Math.max(0, left) };
        if (remote && frame.duel?.opponents.includes(a.id)) e.hostile = true;
        use.trace = e;
        this.shown.push({ e, at: performance.now() / 1000 });
        this.tell.trace(e, a.id);
      } else if (use.trace && before < lands) this.tell.lands(a.id, left);
      const push = own && feel.push;
      if (push && passes(push.at)) this.tell.shake(push, a.face);
      return blow.to(now, pace, (nth) => {
        const met = this.meets(a, nth, at, me, frame, all);
        if (!met || !feel.holds[nth]) return met;
        if (cut) this.tell.stops(a.id, feel.holds[nth] / HZ);
        // The skills say themselves when they shake the view, but not a cut, and not a rush without the others.
        const { shake } = marks;
        if (own && shake?.at === marks.hits[nth] && (cut || a.anim === 'rush')) this.tell.shake(shake, a.face);
        return true;
      });
    };
  }

  /** He does something else now. Whether he had not struck yet. */
  private breaks(id: string, { blow, trace }: Use) {
    this.uses.delete(id);
    if (blow.frame >= blow.move.startup) return false;
    if (trace) {
      this.tell.fails(id);
      this.shown = this.shown.filter(({ e }) => e !== trace);
    }
    return true;
  }

  private meets(a: Pose, nth: number, at: Point, me: string, frame: Frame, all: readonly Pose[]) {
    const aims = (this.aimed.get(a.id) ?? []).filter(({ skill }) => skill === a.anim),
      reach = reaches(a, nth, at, aims[0]?.far);
    return this.foes(a, me, frame, all).some((b) => reach?.(b) || aims.some((aim) => aim.at && within(aim.at, b)));
  }

  private hear({ id, calling }: Pose, { x, z }: Point, heard: Heard, remote: true | undefined, { duel }: Frame) {
    this.tell.hear({ type: 'swing', x, z, by: calling === 'sword' ? undefined : calling, heard, remote, ...(duel?.opponents.includes(id) && { hostile: true as const }) });
  }

  /** What the region says goes on from here without the cuts that have been seen and heard already. */
  receive(frame: Frame, self: Pose, all: readonly Pose[]): Effect[] {
    const now = performance.now() / 1000,
      { events } = frame;
    this.shown = this.shown.filter(({ at }) => now - at < ECHO);
    this.blades = this.blades.filter(({ at }) => now - at < FLIES);
    const aims = new Map<string, Aim[]>();
    for (const e of events) {
      const aim = aimOf(e),
        who = e.remote ? e.actor : self.id;
      // One that is for two circles has a word for each of them.
      if (aim && who) aims.set(who, [...(aims.get(who) ?? []), aim]);
      if (e.type === 'cast' && e.to && !e.by) this.blades.push({ to: e.to, at: now });
    }
    for (const [who, list] of aims) this.aimed.set(who, list);
    for (const e of events) if (e.type === 'hit' && (frame.duel || !e.hurt)) this.keep(e, frame, self, all, now);
    // His own third cut has something low under it, once it has met somebody. A rival whom he hits is told of as hurt.
    const met = (e: Effect) => e.type === 'hit' && !!e.amount && (e.hurt ? !!e.remote && !!e.hostile : !e.remote),
      { low } = feltIn({ calling: self.calling, anim: 'slash_3' })!.feel;
    if (low && events.some((e) => e.type === 'swing' && !e.remote && e.amount === 3) && events.some(met)) this.tell.hear({ type: 'swing', x: self.x, z: self.z, heard: low });
    // Only that somebody came to it straight out of a dash is news.
    return events.flatMap((e) => (e.type !== 'swing' || !this.told(e) ? [e] : e.chained ? [{ ...e, told: 'echo' as const }] : []));
  }

  /** Whether this cut has been shown. Each of them is told once. */
  private told(e: Effect) {
    const nth = this.shown.findIndex(({ e: seen }) => seen.amount === e.amount && seen.by === e.by && !seen.remote === !e.remote && (!e.remote || distance(seen, e) < 2));
    return nth >= 0 && !!this.shown.splice(nth, 1);
  }

  /** Whoever has been hit here keeps his pose. */
  private keep(hit: Effect, frame: Frame, self: Pose, all: readonly Pose[], now: number) {
    let body: Pose | undefined,
      least = NEAR;
    for (const b of all) {
      const d = distance(b, hit);
      if (b.hp <= 0 || b.kind === 'gate' || d >= least || (b.kind === 'ronin' && !frame.duel)) continue;
      body = b;
      least = d;
    }
    // Nothing stands still for him on whose page he is hit himself.
    if (!body || body.id === self.id) return;
    const holds = heldBy(hit, frame.events) ?? this.flown(hit),
      last = this.struck.get(body.id);
    if (!holds || (hit.remote && last && now < last.rests)) return;
    const seconds = holds / HZ;
    this.struck.set(body.id, { until: now + seconds, rests: now + seconds * (1 + RESTS), pose: poseOf(body) });
  }
  private flown(hit: Point) {
    const nth = this.blades.findIndex(({ to }) => distance(to, hit) < 3);
    return nth >= 0 && this.blades.splice(nth, 1) ? thrown : 0;
  }

  /** Whether he keeps the pose he was struck in. Whoever is about to strike never does, and as soon as he does something else that is seen. */
  still(a: Pose, tick: number) {
    const held = this.struck.get(a.id);
    return !!held && a.hp > 0 && a.warn <= tick && held.pose === poseOf(a) && performance.now() / 1000 < held.until;
  }
}

/** When whoever falls touches the ground, each time once. */
export class Falls {
  private readonly down = new Map<string, number>();
  forget(id: string) {
    this.down.delete(id);
  }
  /** Asked for on every picture of him while he falls. */
  touches({ id, until, hp }: Pose, tick: number) {
    const at = until - downs.fall.total + downs.fall.touches;
    if (tick < at || this.down.get(id) === until) return false;
    this.down.set(id, until);
    // Whoever comes into sight lying there fell a while ago.
    return hp > 0 && tick < at + TRACE;
  }
}
