import { randomUUID } from 'node:crypto';
import { requireRule, RuleError, type Hero } from '../../src/world/build';
import { numbersOf } from '../../src/world/bouts';
import { blocked, reachable } from '../../src/world/community';
import type { Fighter } from '../../src/world/hits';
import { enabled } from '../../src/world/journey';
import { HZ, neutral, type Frame } from '../../src/world/protocol';
import {
  corner,
  readyToFight,
  ringCenter,
  rival,
  type ArenaView,
  type Match,
  type Pairing,
  type Rival,
} from '../../src/world/versus';
import { encodeFrame } from '../../src/world/wire';
import { equip, Zone } from '../../src/world/zone';
import { Challenges } from './challenges';
import { Interest } from './interest';
import { parseOrder, referee, type Arms } from './referee';
import type { Action, Instruction, Pact, Question, RegionEvent, Runtime, Seat, Update } from './region';
import { Spar } from './spar';
import { clockMs } from './timing';

export type ArenaBoot = { area: 'arena'; limit: number; areaPreview?: true };
/** Seconds a room waits for two who are on their way from the ring. */
const held = 15;

/** A match has its room from the count to the result. What both brought and how the rounds went belong to the room, and a
 * `Spar` is one round of it. For now the first round decides. */
class Room {
  readonly id = randomUUID();
  readonly wins: [number, number] = [0, 0];
  round = 1;
  constructor(
    readonly ids: [string, string],
    readonly pairing: Pairing,
    readonly bout: Spar,
  ) {}
  get over() {
    return this.bout.aborted || !!this.bout.result;
  }
  /** What is written down, once the last round is over. */
  result(): Match | undefined {
    const { result, aborted } = this.bout,
      { even, sides } = this.pairing;
    if (aborted || !result) return;
    if (result.winner !== null) this.wins[result.winner]++;
    return { ...result, arena: true, ...(even && { even }), might: [sides[0].might, sides[1].might] };
  }
}

/** Somebody in the arena. Between two matches they stand alone on an ice lake of their own. */
class Guest {
  readonly id: string;
  readonly interest = new Interest();
  hero: Hero;
  epoch: string;
  session: boolean;
  seq = 0;
  hall!: Zone;
  p!: Fighter;
  room?: Room;
  /** The result of the last match is still being written. */
  owed = false;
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
  }
  readonly owner: number;
  auto: boolean;
  latency = 0;
  get zone() {
    return this.room?.bout.z ?? this.hall;
  }
}

/** The matches that need no place in a region. It writes nothing but results, so when it stops, all it holds is void. */
export class Arena implements Runtime {
  private t = 0;
  private guests = new Map<string, Guest>();
  private rooms = new Set<Room>();
  private booked = new Map<string, number>();
  private asking = new Challenges();
  private away = new Map<string, number>();
  /** Whose result is on its way to the database, in the order the answers will come. */
  private writing: [string, string][] = [];
  private paused = false;
  private stopped = false;
  /** Somebody came, went, asked or began since everybody was told. */
  private stirred = false;
  private readonly cards = new WeakMap<Hero, Rival>();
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
    requireRule(!this.stopped && !this.paused, 'Đang lưu thế giới, xin chờ');
    if (q.op === 'book') {
      requireRule(this.taken < this.boot.limit, 'Các sàn đấu đều đang có trận · Thử lại sau ít phút');
      this.booked.set(q.ticket, this.t + held * HZ);
      this.stirred = true;
    } else if (q.op === 'depart') {
      for (const id of q.ids) {
        const g = this.guests.get(id);
        requireRule(!g?.room, 'Đang giao đấu');
        requireRule(!g?.owed, 'Đang ghi kết quả, xin chờ');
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
    if (m.op === 'release') {
      this.booked.delete(m.ticket);
      this.stirred = true;
      return;
    }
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
        this.tell(g.id, e.message, true);
      }
    }
  }
  private tell(id: string, message: string, refused?: true) {
    this.emit({ op: 'notice', id, message, ...(refused && { refused }) });
  }
  private join(seats: Seat[], ticket?: string, pact?: Pact) {
    if (ticket) this.booked.delete(ticket);
    const guests = seats.map((seat) => {
      const g = new Guest(seat, !!pact);
      this.guests.set(g.id, g);
      this.rest(g);
      return g;
    });
    this.stirred = true;
    if (!pact) return;
    const [a, b] = guests;
    if (this.fits(a, b, true)) return this.start([a, b], pact.arms, pact.even);
    for (const g of guests) {
      this.tell(g.id, 'Trận đã hủy · Không tính kết quả');
      this.home(g);
    }
  }
  /** Nothing of a match is left when it is over: a fresh body on a lake with nobody else on it. */
  private rest(g: Guest) {
    const z = (g.hall = new Zone('lake', 'hall', this.boot.areaPreview));
    z.mobs.clear();
    z.t = this.t;
    g.p = z.join(g.id, g.hero, ringCenter);
    // Here everybody has only the first skill of his calling, also while he waits.
    g.p.craft = undefined;
    g.p.session = g.session;
    g.p.latency = g.latency;
    g.p.auto = g.auto;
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
    if (g.room) {
      g.room.bout.retire(id);
      this.close(g.room);
    }
    this.away.delete(id);
    this.guests.delete(id);
    this.stirred = true;
  }
  /** Brings somebody back to the ring. The gateway knows where they stood, and whether there is a way now. While there is
   * none, because the world is being saved or their place is taken, they are a guest like any other and it is tried again. */
  private home(g: Guest, again?: true) {
    if (g.visiting) this.emit({ op: 'home', id: g.id, ...(again && { again }) });
  }
  private free(g?: Guest): g is Guest {
    return !!g && g.session && !g.room && !g.owed && readyToFight(g.hero, Date.now(), 'arena');
  }
  /** `asked` is for whoever has asked first or has a flag up. A closed door does not stop the answer to one's own request. */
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
    requireRule(arg.startsWith('vs:'), 'Rời Võ Đài trước');
    if (arg === 'vs:leave') {
      if (g.room) {
        g.room.bout.retire(id);
        this.close(g.room);
      } else this.asking.clear(id);
      this.stirred = true;
      return;
    }
    requireRule(!g.room, 'Đang giao đấu');
    requireRule(this.free(g), 'Cần tài khoản đã liên kết và hết bảo hộ');
    const { what, who, even, arms } = parseOrder(arg);
    requireRule(what !== 'war' && what !== 'sub', 'Tập hợp tại Bến Đèn');
    this.stirred = true;
    // Whoever looks for another match in here is not taken out of it any more.
    g.visiting = false;
    if (what === 'open') {
      const met = this.asking.meet(id, even ? 'even' : 'own', arms, this.t, (other) =>
        this.fits(g, this.guests.get(other), true, party),
      );
      if (met) this.start([g, this.guests.get(met[0])!], [arms, met[1]], even);
      return;
    }
    requireRule(!who || !party.includes(who), 'Cùng tổ không thể tỉ thí · Rời nhóm trước');
    const other = who ? this.guests.get(who) : undefined;
    requireRule(this.fits(g, other, what === 'accept'), 'Không thể giao đấu với người này');
    if (what === 'accept') {
      const offer = this.asking.accept(id, other.id, this.t);
      this.start([other, g], [offer, arms], offer.even);
      return;
    }
    this.asking.invite(id, other.id, arms, even, this.t);
    this.tell(other.id, g.hero.name + ' mời giao đấu' + (even ? ' · Cân bằng' : ''));
  }
  private start([a, b]: [Guest, Guest], arms: [Arms, Arms], even: boolean) {
    requireRule(this.taken < this.boot.limit, 'Các sàn đấu đều đang có trận · Thử lại sau ít phút');
    const sides = [a, b] as const,
      id = randomUUID();
    const bout = new Spar(
      id,
      sides.map((g, i) => ({
        id: g.id,
        name: g.hero.name,
        blade: arms[i].blade,
        touch: arms[i].touch,
        calling: g.p.calling,
        weapon: g.p.weapon,
        auto: g.auto,
        session: g.session,
        numbers: numbersOf(g.hero, even),
        falls: enabled(g.hero, 'falls'),
      })),
      this.t,
      undefined,
      this.boot.areaPreview,
    );
    const room = new Room(
      [a.id, b.id],
      {
        id,
        ...(even && { even }),
        sides: [corner(a.id, a.hero, arms[0].blade, even), corner(b.id, b.hero, arms[1].blade, even)],
      },
      bout,
    );
    this.rooms.add(room);
    for (const g of sides) {
      this.asking.clear(g.id);
      this.away.delete(g.id);
      g.room = room;
      g.p = bout.z.people.get(g.id)!;
      g.p.latency = g.latency;
      g.interest.clear();
    }
    this.stirred = true;
  }
  private close(room: Room) {
    if (!this.rooms.delete(room)) return;
    const match = room.result();
    if (match) {
      this.writing.push(room.ids);
      this.emit({ op: 'result', at: clockMs(), match, ...(room.bout.fought && { fought: true }) });
    }
    for (const id of room.ids) {
      const g = this.guests.get(id);
      if (!g) continue;
      g.room = undefined;
      g.owed = !!match;
      this.rest(g);
      if (match) continue;
      this.tell(id, 'Trận đã hủy · Không tính kết quả');
      this.home(g);
    }
    this.stirred = true;
  }
  /** The oldest result is written. Only now may both begin another match or leave. */
  private settled() {
    for (const id of this.writing.shift() ?? []) {
      const g = this.guests.get(id);
      if (!g?.owed) continue;
      g.owed = false;
      this.home(g);
    }
    this.stirred = true;
  }
  private card(g: Guest) {
    let card = this.cards.get(g.hero);
    if (!card) this.cards.set(g.hero, (card = rival(g.id, g.hero)));
    return card;
  }
  /** The flag of this one, if it is up. It only ever meets another of the same kind. */
  private flag(id: string) {
    return this.asking.flags.get(id)?.key as ArenaView['flag'];
  }
  private shown(g: Guest) {
    const flag = this.flag(g.id);
    return flag ? { ...this.card(g), flag } : this.card(g);
  }
  private view(g: Guest): ArenaView {
    const rooms = { on: this.taken, limit: this.boot.limit };
    if (g.room) return { peers: [], rooms, match: g.room.pairing };
    const offer = this.asking.offers.get(g.id),
      from = offer && this.guests.get(offer.from),
      out = this.asking.asked(g.id),
      flag = this.flag(g.id);
    return {
      peers: this.free(g) ? [...this.guests.values()].filter((b) => this.fits(g, b)).map((b) => this.shown(b)) : [],
      ...(from && { from: { ...this.card(from), ...(offer.even && { even: true }) } }),
      ...(out && {
        out: { name: this.guests.get(out)!.hero.name, ...(this.asking.offers.get(out)!.even && { even: true }) },
      }),
      ...(flag && { flag }),
      rooms,
    };
  }
  /** The clocks change who is free without anybody doing anything, so it is looked over once a second as well. */
  private announce() {
    if (!this.stirred && this.t % HZ) return;
    this.stirred = false;
    for (const g of this.guests.values()) {
      if (!g.session) continue;
      const view = this.view(g),
        told = JSON.stringify(view);
      if (told === g.told) continue;
      g.told = told;
      this.emit({ op: 'arena', id: g.id, view });
    }
  }
  private sweep() {
    const { t } = this;
    for (const [ticket, until] of this.booked) if (until <= t) this.booked.delete(ticket);
    for (const [id, f] of this.asking.flags) {
      const free = this.free(this.guests.get(id));
      if (f.until > t && free) continue;
      this.lapse(id);
      if (free) this.tell(id, 'Cờ đã hạ · Chưa gặp đối thủ');
    }
    for (const [id, o] of this.asking.offers) {
      const from = this.guests.get(o.from),
        to = this.guests.get(id);
      if (o.until <= t || !from || !to || !this.fits(from, to, true)) {
        this.asking.offers.delete(id);
        this.stirred = true;
      }
    }
  }
  private lapse(id: string) {
    this.asking.clear(id);
    this.stirred = true;
  }
  step() {
    if (this.paused || this.stopped) return;
    this.t++;
    this.sweep();
    for (const g of this.guests.values())
      if (!g.room) {
        g.hall.step();
        g.hall.settlements.length = 0;
        if (this.t % HZ === 0 && !g.owed) this.home(g, true);
      }
    for (const room of [...this.rooms]) {
      const { bout } = room;
      const { lost } = referee(
        bout,
        (id) => this.guests.get(id),
        this.away,
        (h) => readyToFight(h, Date.now(), 'arena'),
      );
      if (lost) bout.retire(lost);
      bout.step();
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
      f.duel = g.room.bout.view(g.id);
      f.dead = 0;
      f.combat = true;
    }
    return f;
  }
}
