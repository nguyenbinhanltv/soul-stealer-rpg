import { families, requireRule, RuleError, type Family, type Hero } from '../../src/world/build';
import { callingOf, callings, type Calling } from '../../src/world/callings';
import { blocked, reachable } from '../../src/world/community';
import type { Fighter } from '../../src/world/hits';
import { classFor, enabled, levelled, picksClass, setsIn } from '../../src/world/journey';
import { HZ, neutral, type Frame } from '../../src/world/protocol';
import { cultivation, foremost, ladderFlag, ladderOf, ladders, running, titleIn, type Ladder, type Standings } from '../../src/world/ranks';
import {
  best,
  kindOf,
  levels,
  mayFight,
  readyToFight,
  ringCenter,
  rival,
  searching,
  type ArenaView,
  type Kind,
  type Level,
  type Outcome,
  type Rival,
  type Search,
} from '../../src/world/versus';
import { encodeFrame } from '../../src/world/wire';
import { equip, Zone } from '../../src/world/zone';
import { Room, type Contestant } from './arenaRoom';
import { Challenges } from './challenges';
import { Interest } from './interest';
import { evenFor, Queue, reach, type Wait } from './queue';
import { parseOrder, referee, type Arms } from './referee';
import type { Action, Instruction, Pact, Question, RegionEvent, Runtime, Seat, Update } from './region';
import { machineFor, shadowId, shadowOf, type Fielded } from './shadow';
import { clockMs } from './timing';
import { type Said, say, spoken } from '../../src/world/say';

export type ArenaBoot = { area: 'arena'; limit: number; areaPreview?: true };
/** Seconds a room waits for whoever is on the way into it. */
const held = 15;
/** Seconds between two shadows that one player asks for. Each is looked up in the database. */
const conjures = 10;
/** After so many seconds it is looked up again where somebody stands, because a term can be begun or ended at any time. */
const renews = 60;
/** So many of those who are there are named to each other, the nearest in strength. */
const listed = 12;
const shadeOrder = /^vs:shade:(slash|crush|pierce):(new|used|good)(?::(touch|desk))?$/;
const machineOrder = /^vs:machine:(slash|crush|pierce)(?::(even)(?::(sword|fist|seal))?)?(?::(touch|desk))?$/;
/** After so many matches with real people somebody is no beginner any more, and a machine begins a step higher. */
const beginner = 3;
const pick = <T>(of: readonly T[]) => of[Math.floor(Math.random() * of.length)];

/** Somebody in the arena. Between two matches they stand alone on an ice lake of their own. */
class Guest {
  readonly id: string;
  readonly interest = new Interest();
  hero: Hero;
  epoch: string;
  session: boolean;
  seq = 0;
  hall!: Zone;
  /** The one that stands in the hall. A round of a match has another. */
  body!: Fighter;
  room?: Room;
  /** The ticket of a room that is kept for them while their opponent is on the way. */
  held?: string;
  last?: Outcome;
  /** The gear of the shadow that they are offered, when it was asked for, and how they want to fight it as soon as it is here. */
  shade?: Fielded;
  conjured = -Infinity;
  wish?: { arms: Arms; level: Level };
  /** How well the next machine plays, by its place in `levels`: one step better after each that they have beaten, and one worse
   * after each that has beaten them. */
  grade: number;
  /** The result of the last match is still being written. */
  owed = false;
  /** Whom they are in a party with, themselves among them. */
  party: string[] = [];
  /** Where they stand on each ladder that is open to them, and since when that is known. Unknown until the gateway has answered,
   * and again from the end of every match that changes it. */
  standings?: Standings;
  heard = 0;
  /** So many answers about that are still to come. */
  asked = 0;
  /** What the page was told last about everything around the fights. */
  told = '';
  constructor(
    seat: Seat,
    /** Came through the ring of Băng Hồ and goes back there after the match. */
    public visiting: boolean,
  ) {
    this.id = seat.id;
    this.hero = seat.hero;
    this.epoch = seat.epoch;
    this.session = seat.connected;
    this.owner = seat.place.owner;
    this.auto = seat.place.auto ?? true;
    this.grade = (seat.hero.journey?.record?.count ?? 0) < beginner ? 0 : 1;
  }
  readonly owner: number;
  auto: boolean;
  latency = 0;
  get zone() {
    return this.room?.bout.z ?? this.hall;
  }
  get p() {
    return this.room?.bout.z.people.get(this.id) ?? this.body;
  }
}

/** The matches that need no place in a region. It writes nothing but results, so when it stops, all it holds is void. */
export class Arena implements Runtime {
  private t = 0;
  private guests = new Map<string, Guest>();
  private rooms = new Set<Room>();
  private booked = new Map<string, number>();
  private asking = new Challenges();
  private readonly queue = new Queue(
    (id) => this.seeker(this.guests.get(id)),
    (a, b) => {
      const [x, y] = [a, b].map((id) => this.guests.get(id)!);
      return !blocked(x.hero, a, y.hero, b);
    },
  );
  private away = new Map<string, number>();
  /** Whose result is on its way to the database, in the order the answers will come. */
  private writing: [string, string][] = [];
  private paused = false;
  private stopped = false;
  /** Somebody came, went, asked or began since everybody was told. */
  private stirred = false;
  /** How many looked for a match when the gateway was told last. */
  private seekers: Record<Ladder, number> = { own: 0, even: 0 };
  private readonly cards = new WeakMap<Hero, Rival>();
  private readonly bests = new WeakMap<Hero, number>();
  constructor(
    private readonly boot: ArenaBoot,
    private readonly emit: (event: RegionEvent) => void,
  ) {}
  get clock() {
    return this.t;
  }
  get population() {
    return this.guests.size;
  }
  /** Rooms in use, with those that are kept for somebody on the way. */
  get taken() {
    return this.rooms.size + this.booked.size;
  }
  match(id: string) {
    return this.guests.get(id)?.room?.bout;
  }
  ask(q: Question) {
    if (q.op === 'flush') {
      for (const room of [...this.rooms]) {
        room.bout.aborted = true;
        this.close(room);
      }
      this.stopped = true;
      return [];
    }
    requireRule(!this.stopped && !this.paused, 'refusals.saving');
    if (q.op === 'book') {
      const kept = (q.ids ?? []).map((id) => this.guests.get(id));
      requireRule(kept.every((g) => this.free(g)), 'refusals.duelOther');
      requireRule(this.taken < this.boot.limit, 'refusals.arenasFull');
      this.booked.set(q.ticket, this.t + held * HZ);
      for (const g of kept) g!.held = q.ticket;
      this.stirred = true;
    } else if (q.op === 'depart') {
      for (const id of q.ids) {
        const g = this.guests.get(id);
        requireRule(!g?.room, 'refusals.fighting');
        requireRule(!g?.owed, 'refusals.resultPending');
        requireRule(!g?.held, 'refusals.otherOnTheWay');
      }
      for (const id of q.ids) this.remove(id);
    } else throw Error('Nobody crosses the lake from here');
    return [];
  }
  handle(m: Instruction) {
    if (m.op === 'join') return this.join(m.seats, m.ticket, m.pact);
    if (m.op === 'pause') {
      this.paused = m.value;
      if (m.value) for (const g of this.guests.values()) g.p.input = neutral();
      return;
    }
    // The gateway lets nobody in while the machine is short of time. There is nothing here to leave out.
    if (m.op === 'limit') return;
    if (m.op === 'settled') return this.settled();
    if (m.op === 'release') return this.release(m.ticket);
    const g = this.guests.get(m.id);
    if (!g) return;
    if (m.op === 'remove') this.remove(m.id);
    else if (m.op === 'presence') {
      g.epoch = m.epoch;
      g.seq = 0;
      g.interest.clear();
      g.told = '';
      g.session = g.p.session = m.connected;
      g.p.input = neutral();
      this.stirred = true;
    } else if (m.op === 'update') this.update(g, m.hero);
    else if (m.op === 'sync') g.interest.clear();
    else if (m.op === 'latency') g.latency = g.p.latency = m.ticks;
    else if (m.op === 'shade') this.conjure(g, m.shade);
    else if (m.op === 'party') this.queue.joined(g.id, (g.party = m.party));
    else if (m.op === 'standing') {
      if (g.asked) g.asked--;
      // The last answer is the one from after everything. While a result is being written none of them knows of it.
      if (g.asked || g.owed) return;
      g.standings = m.standings;
      g.heard = this.t;
      this.stirred = true;
    }
    else if (this.stopped || this.paused || !g.session) return;
    else if (m.op === 'input') {
      const { x, z, keys } = m.data;
      g.p.input = { x, z, keys: g.p.input.keys | keys };
      g.p.lastInput = this.t;
      g.seq = m.seq;
    } else if (m.op === 'action' && m.request.epoch === g.epoch) {
      try {
        this.action(g, m.request, m.party);
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        this.tell(g.id, e.said, true);
      }
    }
  }
  private tell(id: string, said: Said, refused?: true) {
    this.emit({ op: 'notice', id, ...spoken(said), ...(refused && { refused }) });
  }
  private release(ticket: string) {
    this.booked.delete(ticket);
    for (const g of this.guests.values()) if (g.held === ticket) g.held = undefined;
    this.stirred = true;
  }
  private join(seats: Seat[], ticket?: string, pact?: Pact) {
    if (ticket) this.release(ticket);
    const guests = seats.map((seat) => {
      const g = new Guest(seat, !!pact);
      this.guests.set(g.id, g);
      this.rest(g);
      this.rank(g);
      return g;
    });
    this.stirred = true;
    if (!pact) return;
    // One of the two can have been in here all the time.
    const pair = pact.ids ? pact.ids.map((id) => this.guests.get(id)) : guests,
      [a, b] = pair;
    if (a && this.fits(a, b, true)) return this.start([a, b], pact.arms, pact.even);
    for (const g of pair) {
      if (!g) continue;
      this.tell(g.id, say('tidings.matchOff'));
      this.home(g);
    }
  }
  /** Asks where they stand now. Until the answer is here they cannot look for a match for the place. */
  private rank(g: Guest) {
    g.standings = undefined;
    this.consult(g);
  }
  private consult(g: Guest) {
    if (!g.hero.linked || !ladders.some((of) => enabled(g.hero, ladderFlag[of]))) return;
    g.asked++;
    this.emit({ op: 'standing', id: g.id });
  }
  /** Looks up again what may have changed without them, and keeps the old answer until the new one is here. */
  private renew(g: Guest) {
    const { standings, heard, asked, owed } = g;
    if (!standings || asked || owed) return;
    const over = Object.values(standings).some((s) => s.ends && !running(s, Date.now()));
    if (this.t - heard >= renews * HZ || over) this.consult(g);
  }
  /** Why they may not look for a match for a place on this ladder, if anything is in the way. With equal numbers nothing has to
   * be earned before. */
  private barred({ hero, standings }: Guest, of: Ladder): Said | undefined {
    const standing = standings?.[of];
    if (!enabled(hero, ladderFlag[of])) return say('refusals.rankedOff');
    if (of === 'own' && hero.xp < cultivation) return say('refusals.rankedNeeds', { xp: cultivation });
    if (!standing) return say('refusals.rankedReading');
    const now = Date.now(),
      rests = (standing.until ?? 0) - now;
    if (!running(standing, now)) return say('refusals.rankedClosed');
    if (rests > 0) return say('refusals.rankedRests', { n: Math.ceil(rests / 60_000) });
  }
  /** The same for a search, which may be for both. */
  private hurdle(g: Guest, { even, both }: Pick<Wait, 'even' | 'both'>) {
    for (const of of ladders) {
      const why = (both || of === ladderOf({ even })) && this.barred(g, of);
      if (why) return why;
    }
  }
  private admit(g: Guest, wanted: Pick<Wait, 'even' | 'both'>) {
    if (!g.standings && !g.asked && !g.owed) this.consult(g);
    const why = this.hurdle(g, wanted);
    requireRule(!why, why);
  }
  /** Nothing of a match is left when it is over: a fresh body on a lake with nobody else on it. */
  private rest(g: Guest) {
    const z = (g.hall = new Zone('lake', 'hall', this.boot.areaPreview));
    z.mobs.clear();
    z.t = this.t;
    // Here everybody has only the first skill of his calling, also while he waits.
    g.body = Object.assign(z.join(g.id, g.hero, ringCenter), { craft: undefined, session: g.session, latency: g.latency, auto: g.auto });
    g.interest.clear();
  }
  private update(g: Guest, hero: Hero) {
    if (g.hero.version > hero.version || (g.hero.version === hero.version && g.hero.linked === hero.linked)) return;
    g.hero = hero;
    // Whoever is fighting goes on with what they came with.
    if (!g.room) {
      equip(g.p, hero);
      g.p.craft = undefined;
    }
    this.stirred = true;
  }
  private remove(id: string) {
    const g = this.guests.get(id);
    if (!g) return;
    this.asking.forget(id);
    this.queue.stop(id);
    this.quit(g);
    this.away.delete(id);
    this.guests.delete(id);
    this.stirred = true;
  }
  /** Brings somebody back to the ring. The gateway knows where they stood, and whether there is a way now. While there is
   * none, because the world is being saved or their place is taken, they are a guest like any other and it is tried again. */
  private home(g: Guest, again?: true) {
    if (!g.visiting) return;
    // How the match went is told before they go. In here nobody can tell them any more, and the next round of news may come
    // too late.
    this.inform(g);
    this.emit({ op: 'home', id: g.id, ...(again && { again }) });
  }
  private free(g?: Guest): g is Guest {
    return !!g && !g.room && this.fit(g);
  }
  private fit(g: Guest) {
    return g.session && !g.owed && !g.held && readyToFight(g.hero, Date.now(), 'arena');
  }
  /** Somebody who looks for an opponent, as the queue sees them. Whoever fights a shadow or a machine meanwhile
   * can be called away. */
  private seeker(g?: Guest) {
    if (!g || !mayFight(g.hero, Date.now(), 'arena')) return;
    // Whoever does not play for a place is alike.
    const places = this.queue.waits.get(g.id)?.ranked ? g.standings : undefined;
    return {
      rating: places?.own?.rating ?? 0,
      fair: places?.even?.rating ?? 0,
      might: this.best(g),
      session: g.session,
      ready: this.fit(g) && (!g.room || !!g.room.terms.shade),
      busy: !!g.room,
    };
  }
  /** Leaves the room, if there is one. */
  private quit({ id, room }: Guest) {
    if (!room) return;
    room.retire(id);
    this.close(room);
  }
  /** `asked` is for whoever has asked first. A closed door does not stop the answer to one's own request. */
  private fits(a: Guest, b: Guest | undefined, asked = false, party: string[] = []): b is Guest {
    if (!b || a === b || party.includes(b.id) || !this.free(a) || !this.free(b)) return false;
    return asked ? !blocked(a.hero, a.id, b.hero, b.id) : reachable(a.hero, a.id, b.hero, b.id);
  }
  private action(g: Guest, d: Action, party: string[] = []) {
    const { arg } = d,
      { id } = g;
    if (arg === 'halt') return;
    // Trouble with somebody can be named on the spot, also in the middle of a match. A block then gives the match away.
    if (/^hall:(read(:|$)|safe:)/.test(arg)) {
      const near = [...this.guests.keys()].filter((who) => who !== id);
      this.emit({ op: 'command', id, request: d, owner: g.owner, hall: { dock: [], near, close: [], about: [id, ...near] } });
      return;
    }
    requireRule(arg.startsWith('vs:'), 'refusals.leaveArena');
    this.stirred = true;
    if (arg === 'vs:leave') {
      if (g.room) this.quit(g);
      else {
        this.asking.clear(id);
        this.queue.stop(id);
      }
      return;
    }
    // Nothing but the invitations, in either direction. A search goes on.
    if (arg === 'vs:decline') return this.asking.clear(id);
    if (arg.startsWith('vs:set:')) return this.dress(g, arg.slice(7));
    if (arg === 'vs:wide:yes' || arg === 'vs:wide:no') {
      requireRule(this.queue.answer(id, arg.endsWith('yes')), 'refusals.offerOver');
      return;
    }
    requireRule(!g.room, 'refusals.fighting');
    requireRule(!g.held, 'refusals.otherOnTheWay');
    // Whoever still rests from the last match can look for the next one, and is not brought into it before that is over.
    requireRule(mayFight(g.hero, Date.now(), 'arena'), 'refusals.matchNeeds');
    // Whoever looks for another match in here is not taken out of it any more.
    g.visiting = false;
    if (arg.startsWith('vs:shade:')) return this.challengeShadow(g, arg);
    if (arg.startsWith('vs:machine:')) return this.challengeMachine(g, arg, party);
    const { what, who, even, ranked, both, arms } = parseOrder(arg);
    requireRule(what !== 'war' && what !== 'sub', 'refusals.gatherAtDock');
    requireRule(!ranked || what === 'open', 'refusals.rankedSearch');
    if (what === 'open') {
      if (ranked) this.admit(g, { even, ...(both && { both }) });
      this.asking.clear(id);
      this.queue.seek(id, { arms, even, party, ...(ranked && { ranked }), ...(ranked && both && { both }) }, this.t);
      return;
    }
      requireRule(this.free(g), 'refusals.stillRests');
      requireRule(!who || !party.includes(who), 'refusals.duelParty');
      const other = who ? this.guests.get(who) : undefined,
        agreed = what === 'accept' || this.asking.crossed(id, who, even, this.t);
      requireRule(this.fits(g, other, agreed), 'refusals.duelOther');
      if (agreed) {
      const offer = this.asking.accept(id, other.id, this.t);
      this.start([other, g], [offer, arms], offer.even);
      return;
    }
    this.asking.invite(id, other.id, arms, even, this.t);
    this.tell(other.id, say(even ? 'tidings.challengedEven' : 'tidings.challenged', { who: g.hero.name }));
  }
  /** Another set for the round after this pause. The other one does not see it before the round has begun. */
  private dress({ id, hero, room }: Guest, set: string) {
    requireRule(room?.resting, 'refusals.setInBreak');
    requireRule(/^\d$/.test(set) && +set < setsIn(hero, room.terms.even), 'refusals.setClosed');
    room.dress(id, +set);
  }
  private start([a, b]: [Guest, Guest], arms: [Arms, Arms], even: boolean, waits?: [Wait, Wait]) {
    const shadows = [a, b].filter((g) => g.room).length;
    requireRule(this.taken - shadows < this.boot.limit, 'refusals.arenasFull');
    for (const g of [a, b]) this.quit(g);
    const ranked = waits?.every((w) => w.ranked);
    this.open([this.contestant(a, arms[0], even), this.contestant(b, arms[1], even)], {
      ...(even && { even }),
      ...(ranked && { ranked }),
      ...(waits && { waits }),
    });
    for (const g of [a, b]) {
      this.asking.clear(g.id);
      this.queue.stop(g.id);
    }
  }
  private contestant(g: Guest, arms: Arms, even = false): Contestant {
    const { id, auto, session, standings } = g;
    return { id, hero: this.fields(g, arms, even), arms, auto, session, title: titleIn(standings, even) };
  }
  /** Whoever goes into the room for them. With equal numbers it is not the fighter they have made of themselves, and need not be
   * one of the same class either. */
  private fields({ hero }: Guest, { calling }: Arms, even: boolean) {
    return even && enabled(hero, 'arena_even') ? levelled(hero, classFor(hero, calling)) : hero;
  }
  private open(sides: [Contestant, Contestant], terms: Room['terms']) {
    const room = new Room(sides, this.t, { ...terms, ...(this.boot.areaPreview && { areaPreview: true }) });
    this.rooms.add(room);
    for (const id of room.ids) {
      const g = this.guests.get(id);
      if (!g) continue;
      this.away.delete(id);
      g.room = room;
      g.last = undefined;
      this.enter(g);
    }
    this.stirred = true;
  }
  /** A round has been laid out, and in it a new body for everybody. */
  private enter(g: Guest) {
    g.p.latency = g.latency;
    g.interest.clear();
  }
  private challengeShadow(g: Guest, arg: string) {
    const m = shadeOrder.exec(arg);
    requireRule(m, 'refusals.chooseArms');
    this.admitShadow(g);
    const wish = { arms: { blade: m[1] as Family, touch: m[3] ? m[3] === 'touch' : undefined }, level: m[2] as Level };
    if (g.shade) return this.fightShadow(g, g.shade, wish);
    requireRule(this.callShadow(g), 'refusals.shadowWaits');
    g.wish = wish;
  }
  private admitShadow(g: Guest) {
    requireRule(!g.owed, 'refusals.resultPending');
    requireRule(this.taken < this.boot.limit, 'refusals.arenasFull');
    requireRule(this.spare, 'refusals.shadowsFull');
  }
  /** Another one right after the last. They are looking for somebody real again while they fight it, as they were before. Whoever
   * looks for a match for a place goes on with that and loses no time that they have waited. */
  private challengeMachine(g: Guest, arg: string, party: string[]) {
    const m = machineOrder.exec(arg);
    requireRule(m, 'refusals.chooseArms');
    this.admitShadow(g);
    const arms: Arms = { blade: m[1] as Family, touch: m[4] ? m[4] === 'touch' : undefined, ...(m[3] && { calling: m[3] as Calling }) };
    if (!this.queue.waits.get(g.id)?.ranked) this.queue.seek(g.id, { arms, even: !!m[2], party }, this.t);
    this.fightMachine(g, { arms, even: !!m[2] });
  }
  /** Nobody has come, so a machine does. The search goes on behind the match, and ends with it unless it is for a place. */
  private fightMachine(g: Guest, { arms, even }: Pick<Wait, 'arms' | 'even'>) {
    const calling = pick(enabled(g.hero, 'classes') ? callings : [callingOf(g.hero)]),
      gear = machineFor(this.fields(g, arms, even), calling, pick(families), even);
    this.asking.clear(g.id);
    this.open([this.contestant(g, arms, even), { id: shadowId, arms: gear, auto: false, session: true, gear }], {
      ...{ shade: levels[g.grade], machine: true },
      ...(even && { even }),
    });
  }
  /** Whether there is a room for another shadow or machine. Half of them stay for two who want to fight each other. */
  private get spare() {
    const shadows = [...this.rooms].filter((room) => room.terms.shade).length;
    return this.taken < this.boot.limit && shadows < Math.ceil(this.boot.limit / 2);
  }
  private callShadow(g: Guest) {
    if (this.t - g.conjured < conjures * HZ) return false;
    g.conjured = this.t;
    this.emit({ op: 'shade', id: g.id });
    return true;
  }
  /** The gateway has found somebody. As long as there is nobody else in the whole world, it is one's own shadow. */
  private conjure(g: Guest, gear = shadowOf(g.hero, false)) {
    g.shade = gear;
    this.stirred = true;
    const { wish } = g;
    g.wish = undefined;
    if (wish && !g.room && !g.held && !g.owed && this.spare) this.fightShadow(g, gear, wish);
  }
  private fightShadow(g: Guest, gear: Fielded, { arms, level }: NonNullable<Guest['wish']>) {
    // The next one is somebody else's.
    g.shade = undefined;
    this.asking.clear(g.id);
    this.open([this.contestant(g, arms), { id: shadowId, arms: gear, auto: false, session: true, gear }], { shade: level });
  }
  private close(room: Room) {
    if (!this.rooms.delete(room)) return;
    const { shade, machine, waits, ranked } = room.terms,
      match = shade ? undefined : room.result(),
      last = room.outcome(),
      deserter = ranked && !match && !room.begun ? room.quitter : undefined;
    if (match) {
      this.writing.push(room.ids);
      this.emit({ op: 'result', at: clockMs(), match, ...(room.fought && { fought: true }) });
    }
    if (deserter) {
      const g = this.guests.get(deserter);
      // The answer comes with where they stand after this.
      if (g) [g.standings, g.asked] = [undefined, g.asked + 1];
      const side = room.ids.indexOf(deserter);
      this.emit({
        ...{ op: 'desert', id: deserter, match: room.id, opponent: room.ids[1 - side] },
        calling: room.pairing.sides[side].calling,
        of: ladderOf(room.pairing),
      });
    }
    for (const [i, id] of room.ids.entries()) {
      const g = this.guests.get(id);
      if (!g) continue;
      g.room = undefined;
      g.owed = !!match;
      // From here on it is not true any more, and whoever has left could look for the next match with it.
      if (match && ranked) g.standings = undefined;
      g.last = last;
      this.rest(g);
      if (machine) {
        // They read how it went, and nothing pulls them out of that. Another search is another press. A match for a place is
        // what somebody has waited for, and comes whenever there is one.
        if (!this.queue.waits.get(id)?.ranked) this.queue.stop(id);
        if (last && !last.forfeited && last.winner !== null)
          g.grade = Math.min(levels.length - 1, Math.max(0, g.grade + (last.winner ? -1 : 1)));
      }
      if (match || (shade && (last || room.quitter))) continue;
      // The other one was gone before it began. That costs nobody the time they have waited.
      if (waits && !room.begun && room.quitter !== id) {
        this.queue.resume(id, { ...waits[i], party: g.party });
        this.tell(id, say('tidings.otherLeft'));
        continue;
      }
      this.tell(id, say('tidings.matchOff'));
      this.home(g);
    }
    if (waits) this.queue.refuse(...room.ids);
    this.stirred = true;
  }
  /** The oldest result is written. Only now may both begin another match or leave. */
  private settled() {
    for (const id of this.writing.shift() ?? []) {
      const g = this.guests.get(id);
      if (!g?.owed) continue;
      g.owed = false;
      if (g.last?.ranked || !g.standings) this.rank(g);
      this.home(g);
    }
    this.stirred = true;
  }
  /** `even`: what a match with them would be fought with, where that is known. */
  private card(g: Guest, even?: boolean): Rival {
    let card = this.cards.get(g.hero);
    if (!card) this.cards.set(g.hero, (card = rival(g.id, g.hero)));
    const title = even === undefined ? foremost(g.standings ?? {}) : titleIn(g.standings, even);
    return title ? { ...card, title } : card;
  }
  private best({ hero }: Guest) {
    let might = this.bests.get(hero);
    if (might === undefined) this.bests.set(hero, (might = best(hero)));
    return might;
  }
  private search(g: Guest): Search | undefined {
    const wait = this.queue.waits.get(g.id);
    if (!wait) return;
    const offer = this.queue.offers.get(g.id),
      other = offer && this.guests.get(offer.who),
      shade = g.room ? undefined : g.shade?.corner;
    return {
      since: wait.since,
      ...(wait.even && { even: true }),
      ...((wait.even || wait.both) && picksClass(g.hero) && { calling: classFor(g.hero, wait.arms.calling) }),
      ...(wait.ranked && { ranked: true }),
      ...(wait.both && { both: true }),
      might: this.best(g),
      reach: reach(wait, this.t),
      ...(other && {
        wide: { ...this.card(other, false), might: this.best(other), until: offer.until, ...(offer.yes && { yes: true }) },
      }),
      ...(shade && { shade: { name: shade.name, calling: shade.calling, might: shade.might } }),
    };
  }
  /** Everybody who can be asked, the weakest first. */
  private crowd() {
    return [...this.guests.values()].filter((g) => this.free(g)).sort((a, b) => this.card(a).might - this.card(b).might);
  }
  /** The nearest to one of them, on either side. */
  private peers(g: Guest, crowd: Guest[]) {
    const at = crowd.indexOf(g),
      near: Guest[] = [],
      far = (i: number) => (crowd[i] ? Math.abs(this.card(crowd[i]).might - this.card(g).might) : Infinity);
    for (let [low, high] = [at - 1, at + 1]; at >= 0 && near.length < listed && (crowd[low] || crowd[high]); ) {
      const b = crowd[far(low) <= far(high) ? low-- : high++];
      if (reachable(g.hero, g.id, b.hero, b.id)) near.push(b);
    }
    return near.map((b) => this.card(b));
  }
  /** How many others look for each kind of match. */
  private looking(g: Guest) {
    const counts: Partial<Record<Kind, number>> = {};
    for (const [id, { even, ranked, both }] of this.queue.waits)
      if (id !== g.id)
        for (const kind of both ? (['ranked', 'fair'] as const) : [kindOf({ even, ranked })]) counts[kind] = (counts[kind] ?? 0) + 1;
    return counts;
  }
  private view(g: Guest, crowd: Guest[]): ArenaView {
    const rooms = { on: this.taken, limit: this.boot.limit },
      search = this.search(g),
      others = this.queue.waits.size - (search ? 1 : 0),
      { own, even: fair } = g.standings ?? {},
      about = {
        rooms,
        ...(search && { search }),
        ...(others && { others, waiting: this.looking(g) }),
        ...(own && { standing: own }),
        ...(fair && { fair }),
      };
    if (g.room) {
      const { pairing, rounds, sets, ids } = g.room;
      return { peers: [], ...about, match: { ...pairing, rounds, set: sets[ids.indexOf(g.id)] } };
    }
    const offer = this.asking.offers.get(g.id),
      from = offer && this.guests.get(offer.from),
      out = this.asking.asked(g.id);
    return {
      peers: this.peers(g, crowd),
      ...(from && { from: { ...this.card(from, !!offer.even), ...(offer.even && { even: true, calling: classFor(from.hero, offer.calling) }) } }),
      ...(out && {
        out: { name: this.guests.get(out)!.hero.name, ...(this.asking.offers.get(out)!.even && { even: true }) },
      }),
      ...about,
      ...(g.last && { last: { ...g.last, ...(g.visiting && { home: true as const }) } }),
    };
  }
  private inform(g: Guest, crowd = this.crowd()) {
    if (!g.session) return;
    const view = this.view(g, crowd),
      told = JSON.stringify(view);
    if (told === g.told) return;
    g.told = told;
    this.emit({ op: 'arena', id: g.id, view });
  }
  /** The clocks change who is free without anybody doing anything, so it is looked over once a second as well. */
  private announce() {
    if (!this.stirred && this.t % HZ) return;
    this.stirred = false;
    const crowd = this.crowd();
    for (const g of this.guests.values()) this.inform(g, crowd);
  }
  private sweep() {
    const { t } = this;
    for (const [ticket, until] of this.booked) if (until <= t) this.release(ticket);
    for (const [id, o] of this.asking.offers) {
      const from = this.guests.get(o.from),
        to = this.guests.get(id);
      if (o.until <= t || !from || !to || !this.fits(from, to, true)) {
        this.asking.offers.delete(id);
        this.stirred = true;
      }
    }
  }
  /** Brings together who looks for somebody, four times a second. */
  private pair() {
    const { t, queue } = this;
    if (t % (HZ / 4) || !queue.waits.size) return;
    const asked = queue.offers.size;
    for (const id of queue.sweep(t)) {
      this.tell(id, say('tidings.seekStopped'));
      this.stirred = true;
    }
    // What was in order when the search began need not be now: the term can have ended meanwhile.
    for (const [id, wait] of [...queue.waits]) {
      const why = wait.ranked && this.hurdle(this.guests.get(id)!, wait);
      if (!why) continue;
      queue.stop(id);
      this.tell(id, why, true);
      this.stirred = true;
    }
    for (const ids of queue.match(t)) {
      const [a, b] = ids.map((id) => this.guests.get(id)!),
        waits = ids.map((id) => queue.waits.get(id)!) as [Wait, Wait];
      // With every room taken they go on waiting, and nobody loses their turn.
      if (this.taken - [a, b].filter((g) => g.room).length >= this.boot.limit) continue;
      this.start([a, b], [waits[0].arms, waits[1].arms], !!evenFor(...waits), waits);
    }
    if (queue.offers.size !== asked) this.stirred = true;
    // Whoever has waited longest is the first in this list too, and gets the last room.
    for (const [id, wait] of [...queue.waits]) {
      const g = this.guests.get(id)!,
        waited = t - wait.since;
      if (g.room || !g.session) continue;
      if (wait.ranked) {
        // A shadow has the gear of somebody real. Against equal numbers there is only the machine, for whoever asks for it.
        if (waited >= searching.shade * HZ && !wait.even && !g.shade) this.callShadow(g);
        continue;
      }
      // A question about somebody real is answered first.
      if (waited >= searching.machine * HZ && !queue.offers.has(id) && this.free(g) && this.spare) this.fightMachine(g, wait);
    }
  }
  /** Tells the gateway how many look for a match of either kind, for those who are not here yet, whenever that has changed. */
  private census() {
    const now = { own: 0, even: 0 };
    for (const { even, both } of this.queue.waits.values()) for (const of of both ? ladders : [ladderOf({ even })]) now[of]++;
    if (ladders.every((of) => now[of] === this.seekers[of])) return;
    this.seekers = now;
    this.emit({ op: 'waiting', waiting: now });
  }
  step() {
    if (this.paused || this.stopped) return;
    this.t++;
    this.sweep();
    this.pair();
    this.census();
    for (const g of this.guests.values()) {
      if (this.t % HZ === 0) this.renew(g);
      if (!g.room) {
        g.hall.step();
        g.hall.settlements.length = 0;
        if (this.t % HZ === 0 && !g.owed) this.home(g, true);
      }
    }
    for (const room of [...this.rooms]) {
      // What is decided is out of the hands of the referee.
      if (!room.bout.result) {
        const { shade } = room.terms;
        const { lost, blocker } = referee(
          room.bout,
          // A shadow is always there, and nobody can object to it.
          (id) => this.guests.get(id) ?? { hero: this.guests.get(room.ids[0])!.hero, session: true },
          this.away,
          (h) => (shade ? mayFight : readyToFight)(h, Date.now(), 'arena'),
        );
        // A block in the count is a way out like any other: whoever could go like that for nothing would only meet those they
        // like.
        const gone = blocker ?? lost;
        if (gone) room.retire(gone);
      }
      const { length } = room.rounds;
      if (room.step(this.t)) for (const id of room.ids) if (this.guests.has(id)) this.enter(this.guests.get(id)!);
      if (room.rounds.length !== length) this.stirred = true;
      if (room.over) this.close(room);
    }
    this.show();
  }
  private show() {
    const early = this.t % 4 !== 0,
      at = clockMs(),
      updates: Update[] = [];
    if (!early) this.announce();
    for (const g of this.guests.values()) {
      const { zone, id, p } = g;
      if (early && !zone.urgent.has(id)) continue;
      if (!g.session && this.t % HZ) continue;
      updates.push({
        id,
        epoch: g.epoch,
        max: p.max,
        duel: !!g.room || undefined,
        payload: g.session ? encodeFrame(this.frame(g, early)) : undefined,
      });
    }
    if (updates.length) this.emit({ op: 'frames', updates, at });
    if (early) return;
    for (const g of this.guests.values()) g.zone.events.length = 0;
  }
  private frame(g: Guest, early: boolean): Frame {
    // Nobody else's animals run along here, whatever the load is, and neither do one's own.
    const f = g.interest.frame(g.zone, g.p, g.seq, true, early, enabled(g.hero, 'skills'));
    f.arena = true;
    f.petHint = undefined;
    f.online = this.guests.size;
    if (g.room) {
      f.duel = g.room.view(g.id);
      f.dead = 0;
      f.combat = true;
    }
    return f;
  }
}
