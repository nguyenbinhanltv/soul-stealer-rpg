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
/** Seconds after the press in which the region's word on his own move is still about that one. His page waits a good deal less for it,
 * and over a bad line has shown all of the move by itself before it comes. */
const ANSWERS = 0.6;
/** Metres that whoever is hit may be from where he was seen last, and whoever strikes. */
const NEAR = 0.9;
const FAR = 2;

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
type Use = {
  blow: Blow;
  cut: number;
  trace?: Effect;
  /** In a match: the tick for which the region has announced the blow. It says so only until then. */
  strikes?: number;
  /** The region was first to say that it has landed. */
  told?: boolean;
  /** And what it says of that has come. */
  echoed?: boolean;
  /** His own page has shown all of it already. */
  over?: boolean;
};
type Struck = { until: number; rests: number; pose: string };
const poseOf = ({ anim, until }: Pose) => anim + '/' + until;
/** Whether this is the same cut of the same person, as far as the region says who has struck. */
const alike = (a: Effect, b: Effect) => a.amount === b.amount && a.by === b.by && !a.remote === !b.remote && (!a.remote || distance(a, b) < FAR);

export class WorldFeel {
  private readonly uses = new Map<string, Use>();
  private readonly struck = new Map<string, Struck>();
  /** What the region has told of the skills that are on their way, by who uses them. */
  private readonly aimed = new Map<string, Aim[]>();
  /** Cuts that have been shown, and blades that fly. */
  private shown: { e: Effect; at: number }[] = [];
  private blades: { to: Point; at: number }[] = [];
  /** Cuts that the region has told of before anybody was seen in them. */
  private early: { e: Effect; at: number }[] = [];
  /** The last move that his own page has begun by itself. */
  private mine?: { use: Use; name: string | number; at: number };
  constructor(private readonly tell: Told) {}

  reset() {
    this.uses.clear();
    this.struck.clear();
    this.aimed.clear();
    this.shown = [];
    this.blades = [];
    this.early = [];
    this.mine = undefined;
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
      // In a match the region says when it lands. What his own page takes him to do by itself strikes nobody there.
      const announced = a.warn > 0 && a.until > a.warn;
      if (frame.duel && !announced && use?.strikes === undefined) return 0;
      if (!use) this.uses.set(a.id, (use = this.begin(a, at, move, me, tick, all)));
      if (announced && (use.strikes === undefined || tick < use.strikes)) use.strikes = a.warn;
      const { blow, cut, strikes, told, over } = use,
        { feel, marks, startup, total } = move,
        // Until an announced blow lands he takes longer than the table has it, and from then on what is left of his time.
        pace = strikes === undefined ? total / Math.max(1, seconds * HZ) : tick < strikes ? 1 : (total - startup) / Math.max(1, a.until - strikes),
        now = strikes === undefined ? progress * total : startup + (tick - strikes) * pace,
        before = blow.frame,
        own = a.id === me,
        remote = own ? undefined : true;
      const passes = (at: number) => before < at && now >= at && now < at + TRACE,
        left = (startup - now) / pace / HZ;
      if (feel.swing && !turns && !told && !over && passes(0)) this.hear(a, at, feel.swing, remote, frame);
      if (cut && !told && !over && passes(startup - TRACE)) {
        const e: Effect = { ...swung(a, at, this.foes(a, me, frame, all)), remote, lands: Math.max(0, left) };
        if (remote && frame.duel?.opponents.includes(a.id)) e.hostile = true;
        use.trace = e;
        this.shown.push({ e, at: performance.now() / 1000 });
        this.tell.trace(e, a.id);
        // A picture that comes late shows it as it lands, and not as it was a while after.
      } else if (use.trace && !told && before < startup) this.tell.lands(a.id, Math.max(-1 / HZ, left));
      const push = own && !over && feel.push;
      if (push && passes(push.at)) this.tell.shake(push, a.face);
      return blow.to(now, pace, (nth) => {
        const met = !over && this.meets(a, nth, at, me, frame, all);
        if (!met || !feel.holds[nth]) return met;
        if (cut) this.tell.stops(a.id, feel.holds[nth] / HZ);
        // The skills say themselves when they shake the view, but not a cut, and not a rush without the others.
        const { shake } = marks;
        if (own && shake?.at === marks.hits[nth] && (cut || a.anim === 'rush')) this.tell.shake(shake, a.face);
        return true;
      });
    };
  }

  /** He is seen in this move for the first time. */
  private begin(a: Pose, at: Point, move: Use['blow']['move'], me: string, tick: number, all: readonly Pose[]): Use {
    const now = performance.now() / 1000,
      own = a.id === me,
      cut = blowOf(a.anim),
      name = cut || a.anim,
      // His page runs ahead as long as he is not shown as the region has him.
      ahead = own && !all.includes(a),
      use: Use = { blow: new Blow(move), cut };
    // The word on this one can only have come if it has landed by now.
    if (cut && !ahead && a.until - tick <= move.total - move.startup) {
      const nth = this.early.findIndex(({ e }) => alike(e, { ...swung(a, at), remote: !own }));
      if (nth >= 0) {
        this.early.splice(nth, 1);
        use.told = use.echoed = true;
      }
    }
    if (ahead) this.mine = { use, name, at: now };
    else if (own) {
      const { mine } = this;
      this.mine = undefined;
      if (mine?.name === name && now - mine.at < ANSWERS) {
        use.over = true;
        // The word on its landing takes as long as this one did.
        const { trace, echoed } = mine.use;
        if (echoed) use.echoed = true;
        else if (trace) this.shown = [...this.shown.filter(({ e }) => e !== trace), { e: trace, at: now }];
      }
    }
    return use;
  }

  /** He does something else now. Whether he had not struck yet. */
  private breaks(id: string, use: Use) {
    const { blow, trace, told } = use;
    this.uses.delete(id);
    if (blow.frame >= blow.move.startup) return false;
    if (this.mine?.use === use) this.mine = undefined;
    if (trace && !told) {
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
    this.early = this.early.filter(({ at }) => now - at < ECHO);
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
    return events.flatMap((e) => (e.type !== 'swing' || !this.told(e, self, all, now) ? [e] : e.chained ? [{ ...e, told: 'echo' as const }] : []));
  }

  /** Whether this cut has been shown, or is now. Each of them is told once. */
  private told(e: Effect, self: Pose, all: readonly Pose[], now: number) {
    const nth = this.shown.findIndex(({ e: seen }) => alike(seen, e));
    if (nth >= 0) {
      const [{ e: seen }] = this.shown.splice(nth, 1);
      for (const use of [...this.uses.values(), this.mine?.use]) if (use?.trace === seen) use.echoed = true;
      return true;
    }
    // He is on his way with it, and his picture is late. It lands with the hit, and he has been heard to swing.
    const by = all.find((b) => {
        const use = b.kind === 'ronin' && (b.id === self.id) === !e.remote && this.uses.get(b.id);
        return use && !use.echoed && use.cut === e.amount && alike({ ...swung(b, b), remote: e.remote }, e);
      }),
      use = by && this.uses.get(by.id);
    if (!use) {
      this.early.push({ e, at: now });
      return false;
    }
    use.echoed = true;
    if (!use.trace && !use.over) {
      use.trace = e;
      use.told = true;
      this.tell.trace({ ...e, lands: 0 }, by.id);
    }
    return true;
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
