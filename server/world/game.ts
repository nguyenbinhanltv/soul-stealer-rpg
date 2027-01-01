import { enabled, journeyCommand, spokenTo } from '../../src/world/journey';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';
import { blocked } from '../../src/world/community';
import type { FriendsView } from '../../src/world/versus';
import { requireRule, resolveHero, RuleError, strength, type Area, type Hero } from '../../src/world/build';
import { boarding, marks, origin, distance } from '../../src/world/shore';
import { mostKeys, type Reply, type Request, type Spoken } from '../../src/world/protocol';
import { firstLook, parseLook } from '../../src/world/pages';
import type { Ladder } from '../../src/world/ranks';
import { later, parseRoad, type Road } from '../../src/world/road';
import { standing } from '../../src/world/voice';
import { localRegion, unavailable, type OpenArena, type OpenRegion, type RegionPort } from './host';
import { mutation, type Action, type Pact, type RegionEvent, type Seat } from './region';
import { heard } from './calls';
import { Friends, type Present } from './friends';
import { Parties } from './party';
import { Budget } from './limits';
import { RegionalLoad } from './load';
import { seatsFor } from './lanternWars';
import { Timing, clockMs } from './timing';
import { lookEvery } from './accounts';
import type { Account, Crossing, Positions, Receipt, WorldStore } from './store';
import { type Said, say, spoken, spot } from '../../src/world/say';

function send(ws: WebSocket, msg: Reply) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}
/** Where somebody is simulated: in a region, or in the arena, which is none. */
type Place = Area | 'arena';
class Client {
  /** In the arena. The place in the world is the one they will come back to, and nobody keeps it free. */
  arena = false;
  /** How long the companion had been out when they went in, and the souls and the blessing they had. */
  ride?: Positions[number][2];
  load?: Positions[number][3];
  /** They have fought in there and not been back since. It is worth one truce, however many matches it were. */
  truce = false;
  epoch: string = randomUUID();
  /** The session its page still holds until it answers in this one. A welcome can be lost on the way. */
  before?: string;
  /** A second welcome can overtake the answer to the first on the same connection. */
  intermediate?: string;
  ws?: WebSocket;
  /** Whom this page was told last that it can ask for a match. */
  friends = '';
  /** Whom the arena was told last that they are in a party with. */
  band = '';
  goal = 'shrine';
  /** The party member this swordsman was last sent after. */
  ally = '';
  look = firstLook;
  gone = 0;
  last = Date.now();
  nonce = 0;
  seq = 0;
  inputs = 0;
  actions = 0;
  syncs = 0;
  period = 0;
  moving = false;
  duel = false;
  /** On a run, or waiting for one. */
  engaged = false;
  skipping = false;
  max: number;
  /** What this swordsman takes along and is not saved yet with the session that chose it, and when it was saved last. */
  private road?: [Road, string?];
  private kept = 0;
  constructor(public account: Account) {
    this.max = resolveHero(account.hero).max;
  }
  get id() {
    return this.account.id;
  }
  get area() {
    return this.account.place.area;
  }
  get where(): Place {
    return this.arena ? 'arena' : this.area;
  }
  get owner() {
    return this.account.place.owner;
  }
  seat(): Seat {
    const { session: _, ...account } = this.account;
    return { ...account, epoch: this.epoch, connected: !!this.ws };
  }
  send(msg: Reply) {
    if (this.ws) send(this.ws, msg);
  }
  /** The next device reads it at once. The database follows at most once in five seconds. */
  carry(line: string, now: number) {
    const { journey } = this.account.hero,
      road = journey?.active ? parseRoad(line, now) : undefined;
    if (!road || !later(road, journey!.road)) return;
    journey!.road = road;
    this.road = this.account.session ? [road, this.account.session] : [road];
  }
  unsaved(now: number, last = false) {
    const { road } = this;
    if (!road || (!last && now - this.kept < 5000)) return;
    this.road = undefined;
    this.kept = now;
    return road;
  }
  /** A receipt was read from the database, which may not know the last change yet. */
  renew({ hero, message, said }: Receipt) {
    if (hero.journey && later(this.account.hero.journey?.road, hero.journey.road))
      hero.journey.road = this.account.hero.journey!.road;
    this.account.hero = hero;
    Object.assign(this.account, { receipt: message, said });
    this.max = resolveHero(hero).max;
  }
  note(said: Said, refused?: true) {
    this.pass(spoken(said), refused);
  }
  pass({ message, said }: Spoken, refused?: true) {
    this.send({ op: 'notice', message, ...(said && { said }), ...(refused && { refused }) });
  }
  welcome(resumed?: string) {
    if (resumed !== undefined) {
      // A replacement socket may use only the session it actually proved.
      this.before = resumed || undefined;
      this.intermediate = undefined;
    } else if (this.seq) {
      this.before = this.epoch;
      this.intermediate = undefined;
    } else this.intermediate = this.epoch;
    this.epoch = randomUUID();
    this.seq = 0;
    this.skipping = false;
    this.friends = this.band = '';
    const { hero, receipt, said, arenaOnly } = this.account;
    this.send({
      op: 'welcome',
      epoch: this.epoch,
      me: this.id,
      hero,
      receipt,
      ...(said && { said }),
      at: Date.now(),
      ...(arenaOnly && { arenaOnly }),
    });
    this.nonce = Date.now();
    this.send({ op: 'ping', nonce: this.nonce });
  }
}

const areas: Area[] = ['shore', 'lake'];
/** The arena is only for whoever can be found again, because its results stay. */
const admitted = (h: Hero) => h.linked && enabled(h, 'arena');
/** So many people for each match that can go on at once. Half of them wait or look for somebody. */
const crowd = 4;
/** How often somebody may go into the arena in a minute. Every way in is one out as well, and moves them between processes
 * and into the database. */
const entrances = 6;
export class WorldGame {
  readonly regions: Partial<Record<Area, RegionPort>> = {};
  /** The arena runs in a process of its own beside the regions, if it is open at all. */
  arena?: RegionPort;
  /** How many look for a match in there, by what both would fight with. */
  waiting: Record<Ladder, number> = { own: 0, even: 0 };
  readonly players = new Map<string, Client>();
  readonly parties = new Parties();
  private readonly friends = new Friends(
    (id) => this.present(this.players.get(id)),
    () => this.playing(),
  );
  readonly restarts: Record<Area, number> & { arena?: number };
  readonly frameDelay: number[] = [];
  readonly receiptDelay = new Timing();
  readonly dispatchDelay = new Timing();
  readonly load = { shore: new RegionalLoad(), lake: new RegionalLoad(), arena: new RegionalLoad() };
  private delay = { shore: 0, lake: 0, arena: 0 };
  private frames = 0;
  private reserved = { shore: 0, lake: 0, arena: 0 };
  private trips = new Set<Promise<void>>();
  private entered = new Budget(entrances);
  private quitting = false;
  private paused = false;
  get ready() {
    return !this.quitting && !this.paused && areas.every((area) => !!this.regions[area]);
  }
  private lastUpdate = 0;
  private lastPing = 0;
  private looked = Date.now();
  private lastTick = Date.now();
  private overdueWrite?: number;
  private maintained = 0;
  private readonly preview: Area[];
  constructor(
    readonly db: WorldStore,
    readonly fail: (e: unknown) => void,
    readonly limit = 20,
    private start: OpenRegion = localRegion,
    areaPreview = '',
    /** How many matches the arena holds at once. Without it there is none, and the ring at Băng Hồ is all there is. */
    readonly rooms?: { limit: number; start: OpenArena },
    /** How many hunts one region holds at once. */
    readonly hunts?: number,
  ) {
    if (!Number.isSafeInteger(limit) || limit <= 0) throw Error('Invalid WORLD_LIMIT');
    if (rooms && (!Number.isSafeInteger(rooms.limit) || rooms.limit <= 0)) throw Error('Invalid WORLD_ARENA_LIMIT');
    this.restarts = { shore: 0, lake: 0, ...(rooms && { arena: 0 }) };
    // A misspelled or empty entry disables the whole list. Only the gateway reads this setting.
    const names = areaPreview.split(',').map((s) => s.trim());
    this.preview = names.every((s): s is Area => areas.some((a) => a === s)) ? names : [];
  }
  /** Everything that runs beside this process. */
  get ports() {
    return [...Object.values(this.regions), ...(this.arena ? [this.arena] : [])];
  }
  private port(place: Place) {
    return place === 'arena' ? this.arena : this.regions[place];
  }
  async open() {
    await Promise.all([...areas.map((a) => this.launch(a)), this.rooms && this.launchArena()]);
  }
  private async launchArena() {
    const { limit, start } = this.rooms!;
    // It is the ice lake, so it looks like that one.
    const port = await start(
      { area: 'arena', limit, ...(this.preview.includes('lake') && { areaPreview: true }) },
      (event) => this.receive('arena', event),
      () => {
        this.recover('arena').catch(this.fail);
      },
    );
    if (this.quitting) return port.dispose();
    this.arena = port;
    this.begin('arena', port);
  }
  private async launch(area: Area) {
    const saved = await this.db.restore(area);
    const legacy = area === 'shore' && !saved ? await this.db.restoreGate() : null;
    if (this.quitting) return;
    const port = await this.start(
      {
        area,
        limit: this.limit,
        saved,
        legacy,
        ...(this.preview.includes(area) && { areaPreview: true }),
        ...(this.rooms && { arena: true }),
        ...(this.hunts && { hunts: this.hunts }),
        ...(this.db.rifts && { rift: true as const }),
      },
      (event) => this.receive(area, event),
      () => {
        this.recover(area).catch(this.fail);
      },
    );
    if (this.quitting) {
      port.dispose();
      return;
    }
    this.regions[area] = port;
    this.begin(area, port);
  }
  /** Seats everybody who is there according to the gateway, which knows it also after a crash. */
  private begin(place: Place, port: RegionPort) {
    if (this.paused) port.send({ op: 'pause', value: true });
    if (this.load[place].limited) port.send({ op: 'limit', value: true });
    const seats: Seat[] = [];
    for (const c of this.players.values())
      if (c.where === place) {
        c.welcome();
        c.note(say(place === 'arena' ? 'tidings.arenaBack' : 'tidings.regionBack'));
        seats.push(c.seat());
      }
    if (seats.length) port.send({ op: 'join', seats });
  }
  private async recover(place: Place) {
    if (place === 'arena') [this.arena, this.waiting] = [undefined, { own: 0, even: 0 }];
    else delete this.regions[place];
    if (this.quitting) return;
    this.restarts[place] = (this.restarts[place] ?? 0) + 1;
    for (const c of this.players.values())
      if (c.where === place) {
        if (c.arena && c.duel) c.note(say('tidings.matchOff'));
        // Whatever match it held is gone, and the guild war of it has to end now.
        c.duel = c.engaged = false;
        c.note(say(place === 'arena' ? 'tidings.arenaRests' : 'tidings.regionRests'));
      }
    // Settle any uncertain ownership before constructing the replacement's roster.
    await Promise.allSettled([...this.trips]);
    await (place === 'arena' ? this.launchArena() : this.launch(place));
  }
  private population(place: Place) {
    let n = this.reserved[place];
    for (const c of this.players.values()) if (c.where === place) n++;
    return n;
  }
  private full(place: Place, more = 1) {
    const limit = place === 'arena' ? crowd * (this.rooms?.limit ?? 0) : this.limit;
    return this.load[place].limited || this.population(place) + more > limit;
  }
  /** Whether these may come in without taking the place of somebody who is signed for a guild war that is near. */
  private spare(area: Area, ids: string[]) {
    if (area !== 'shore') return true;
    const { starters, subs } = seatsFor(this.db.wars ?? [], Date.now());
    const missing = (list: string[]) =>
      list.filter((id) => !ids.includes(id) && this.players.get(id)?.where !== area).length;
    // Whoever begins it comes first, then the substitutes, then everybody else.
    const kept = ids.every((id) => starters.includes(id))
      ? 0
      : missing(starters) + (ids.every((id) => starters.includes(id) || subs.includes(id)) ? 0 : missing(subs));
    return !kept || this.population(area) + ids.length + kept <= this.limit;
  }
  private present(c?: Client): Present | undefined {
    if (!c || !admitted(c.account.hero)) return;
    const { id, arena, duel, engaged, moving, ws } = c;
    return { id, arena, duel, engaged, hero: c.account.hero, here: !!ws && !moving, party: this.parties.ids(id) };
  }
  private *playing() {
    for (const c of this.players.values()) {
      const p = this.present(c);
      if (p) yield p;
    }
  }
  /** Whom somebody could ask who has no page of the world open. The lobby shows them. */
  known({ id, hero }: Account) {
    const me = { id, hero, party: this.parties.ids(id), here: true, arena: false, duel: false, engaged: false };
    return { might: strength(hero).total, friends: this.arena && admitted(hero) ? this.friends.view(me).friends : [] };
  }
  /** Tells the arena whom somebody is in a party with, if that has changed. A party can still come about while both look for
   * an opponent. */
  private band(c: Client, party: string[]) {
    const told = party.join();
    if (told === c.band) return;
    c.band = told;
    this.arena?.send({ op: 'party', id: c.id, party });
  }
  /** Tells everybody who of their friends they can ask, if that has changed. */
  private introduce() {
    if (!this.rooms) return;
    this.friends.sweep();
    for (const c of this.players.values()) {
      const me = c.ws && !c.moving && this.present(c);
      if (!me) continue;
      const view: FriendsView = this.friends.view(me),
        told = JSON.stringify(view);
      // A page that was never told anything knows nobody.
      if (told === (c.friends || '{"friends":[]}')) continue;
      c.friends = told;
      c.send({ op: 'friends', view });
    }
  }
  private atDock() {
    const live: import('./exchange').Presence = {};
    for (const [id, c] of this.players) {
      const p = c.account.place;
      if (c.ws && !c.moving && c.where === 'shore' && p.hp > 0 && distance(p, origin) < 14)
        live[id] = { epoch: c.epoch, x: p.x, z: p.z };
    }
    return live;
  }
  /** Tells whoever is here what the store has booked for them. */
  apply(r: Receipt) {
    const c = this.players.get(r.id);
    if (!c || c.account.hero.version > r.hero.version) return;
    c.renew(r);
    this.port(c.where)?.send({ op: 'update', id: c.id, hero: r.hero });
    c.send({ op: 'hero', hero: r.hero, message: r.message, ...(r.said && { said: r.said }) });
  }
  private receive(area: Place, m: RegionEvent) {
    const port = this.port(area);
    if (!port) return;
    if (m.op === 'result') {
      for (const { id } of m.match.members) {
        const c = this.players.get(id);
        if (!c?.arena) continue;
        // From here on the result is certain, whatever happens to the arena.
        c.duel = false;
        c.truce ||= !!m.fought;
      }
      this.db
        .persist([{ grants: {}, match: m.match }], 0, [])
        .then((rows) => {
          for (const r of rows) {
            this.apply(r);
            this.receiptDelay.record(clockMs() - m.at);
          }
          port.send({ op: 'settled' });
        })
        .catch(this.fail);
      return;
    }
    if (m.op === 'pact') {
      const party = m.ids.map((id) => this.players.get(id));
      if (party.every((c) => !!c)) this.move(party, this.enter(party, m.pact));
      return;
    }
    if (m.op === 'persist') {
      for (const [id, place] of m.positions) {
        const c = this.players.get(id);
        if (c && c.where === area && c.owner === place.owner) c.account.place = place;
      }
      this.db
        .persist(m.events, m.tick, m.positions, m.state)
        .then((rows) => {
          for (const r of rows) {
            this.apply(r);
            this.receiptDelay.record(clockMs() - m.at);
          }
          if (m.blocking) port.send({ op: 'settled' });
        })
        .catch(this.fail);
      return;
    }
    if (m.op === 'frames') {
      const lag = Math.max(0, clockMs() - m.at);
      this.frameDelay[this.frames++ % 900] = lag;
      this.delay[area] = Math.max(this.delay[area], lag);
      for (const u of m.updates) {
        const c = this.players.get(u.id);
        if (!c || c.where !== area || c.epoch !== u.epoch || c.moving) continue;
        if (u.place) {
          if (c.owner !== u.place.owner) continue;
          c.account.place = u.place;
          c.max = u.max;
        }
        c.duel = !!u.duel;
        c.engaged = !!u.engaged;
        const ws = c.ws;
        if (!ws || ws.readyState !== WebSocket.OPEN || !u.payload) continue;
        if (ws.bufferedAmount > 512 * 1024) {
          ws.terminate();
          continue;
        }
        if (ws.bufferedAmount > 64000) {
          c.skipping = true;
          continue;
        }
        if (c.skipping) {
          port.send({ op: 'sync', id: c.id });
          c.skipping = false;
          continue;
        }
        ws.send(u.payload);
        this.dispatchDelay.record(clockMs() - m.at);
      }
      return;
    }
    if (m.op === 'waiting') {
      this.waiting = m.waiting;
      return;
    }
    // Also of somebody who has gone altogether since then.
    if (m.op === 'desert') {
      const { id, match, opponent, calling, of } = m;
      this.db
        .desert(match, id, opponent, calling, of)
        .then((standings) => port.send({ op: 'standing', id, standings }))
        .catch(this.fail);
      return;
    }
    const c = this.players.get(m.id);
    if (!c || c.where !== area) return;
    if (m.op === 'notice') c.pass(m, m.refused);
    else if (m.op === 'arena') c.send({ op: 'arena', view: m.view });
    else if (m.op === 'home') this.move([c], this.exit(c), m.again);
    else if (m.op === 'standing')
      this.db
        .standings(c.id)
        .then((standings) => port.send({ op: 'standing', id: c.id, standings }))
        .catch(this.fail);
    else if (m.op === 'shade')
      this.db
        .shade(c.id, c.account.hero)
        .then((shade) => port.send({ op: 'shade', id: c.id, shade }))
        .catch(this.fail);
    else if (m.owner === c.owner && m.request.epoch === c.epoch) {
      const d = m.request,
        by = c.account.session;
      if (m.hall && d.arg.startsWith('hall:')) {
        const epoch = c.epoch,
          read = /^hall:read(?::|$)(.*)$/su.exec(d.arg);
        if (read) {
          const look = parseLook(c.look, read[1]);
          if (!look) return c.note(say('gate.badPage'), true);
          c.look = look;
        }
        this.db
          .hall({
            ...m.hall,
            live: this.atDock(),
            id: c.id,
            device: c.account.device,
            by,
            key: d.id,
            cmd: read ? 'read' : d.arg.slice(5),
            look: c.look,
            version: d.version,
          })
          .then(({ rows, view, message, said }) => {
            for (const row of rows) this.apply(row);
            // A block that has been saved also ends the party when its owner reconnected meanwhile.
            if (d.arg.startsWith('hall:safe:block:')) this.parties.block(c.id, d.arg.slice(16));
            // A repeated request is answered from the log and tells nobody again.
            if (rows.length && d.arg.startsWith('hall:market:trade:start:')) this.offer(c, d.arg.slice(24));
            if (c.epoch !== epoch) return;
            if (view) c.send({ op: 'hall', view });
            if (!rows.length && message) c.pass({ message, said });
          })
          .catch((e) => this.error(c, e));
        return;
      }
      if (d.arg === 'shrine' && m.quest && m.guide) {
        this.db
          .guided(c.id, d.id, d.version, m.quest, m.guide, by)
          .then((rows) => rows.forEach((r) => this.apply(r)))
          .catch((e) => this.error(c, e));
        return;
      }
      if (d.arg === 'lake' && area === 'lake' && m.quest) {
        const guides = this.parties.ids(c.id).filter((id) => {
          const member = this.players.get(id);
          return member?.ws && member.where === area && !member.moving && m.atShrine?.includes(id);
        });
        this.db
          .ringBell(c.id, d.id, d.version, m.quest, guides, by)
          .then((rows) => rows.forEach((r) => this.apply(r)))
          .catch((e) => this.error(c, e));
        return;
      }
      this.db
        .command(
          c.id,
          d.id,
          d.arg,
          d.version,
          m.site ? (h) => journeyCommand(h, m.site!, d.arg.slice(5), Date.now()) : mutation(d.arg, m.quest),
          by,
        )
        .then((r) => this.apply(r))
        .catch((e) => this.error(c, e));
    }
  }
  /** A trade invitation changes nothing in the hero of the one invited, so they are told and shown the book here. */
  private offer(from: Client, id: string) {
    const c = this.players.get(id);
    if (!c?.ws || c.moving || c.account.hero.journey?.friends?.muted.includes(from.id)) return;
    if (blocked(from.account.hero, from.id, c.account.hero, id)) return;
    c.note(say('tidings.dealAsked', { who: from.account.hero.name }));
    const { epoch } = c,
      live = this.atDock(),
      within = (radius: number) =>
        [...this.players.values()]
          .filter((o) => o !== c && o.ws && o.where === c.where && distance(o.account.place, c.account.place) <= radius)
          .map((o) => o.id);
    this.db
      .hall({
        id,
        key: randomUUID(),
        cmd: 'read',
        version: 0,
        device: c.account.device,
        by: c.account.session,
        look: c.look,
        live,
        dock: Object.keys(live),
        near: within(32),
        close: within(5).filter((other) => live[other]),
      })
      .then(({ view }) => {
        if (view && c.epoch === epoch) c.send({ op: 'hall', view });
      })
      .catch((e) => this.error(c, e));
  }
  private error(c: Client, e: unknown) {
    if (e instanceof RuleError) c.note(e.said, true);
    else this.fail(e);
  }
  /** `why` is read by the page. */
  revoke(id: string, device?: string, why = 'Session ended') {
    const c = this.players.get(id);
    if (!c || (device && c.account.device !== device)) return;
    const ws = c.ws;
    c.ws = undefined;
    c.gone = Date.now();
    c.epoch = randomUUID();
    c.before = c.intermediate = undefined;
    this.port(c.where)?.send({ op: 'presence', id, epoch: c.epoch, connected: false });
    ws?.close(4004, why);
  }
  /** A session can end without this process: by the order of the operator, or because its time was over. Whoever plays on
   * with one is put out, and what they ordered last is not carried out any more. */
  private async endSessions() {
    const playing = [...this.players.values()].filter((c) => c.ws && c.account.session);
    if (!playing.length) return;
    const over = new Map((await this.db.over(playing.map((c) => c.account.session!))).map((s) => [s.session, s.moved]));
    for (const c of playing) {
      // They may have come back with another one while the database was asked.
      const moved = over.get(c.account.session!);
      if (c.ws && moved !== undefined) this.revoke(c.id, undefined, moved ? 'Account moved' : undefined);
    }
  }
  /** The page of this one speaks another version than the server does with this fighter. */
  outdated(ws: WebSocket) {
    send(ws, { op: 'blocked', ...spoken(say('gate.outdated')) });
    ws.close(4002);
  }
  /** `arena` asks for the arena instead of the world. Somebody new goes straight there and is in no region at all. */
  join(ws: WebSocket, account: Account, take: boolean, resume: string, arena = false) {
    const { id, place } = account;
    let c = this.players.get(id);
    const asked = arena && !!this.rooms,
      where: Place = c?.where ?? (asked ? 'arena' : place.area);
    if (this.quitting || this.paused || !this.port(where)) return ws.close(1012);
    const back = c && resume && (resume === c.epoch || (!c.seq && (resume === c.before || resume === c.intermediate)));
    if (c?.ws && !take && !back) {
      send(ws, { op: 'blocked', ...spoken(say('gate.otherTab')) });
      ws.close(4001);
      return;
    }
    const fresh = !c;
    if (!c) {
      const closed = this.shut(where, account);
      if (closed) {
        send(ws, { op: 'blocked', ...spoken(say(closed)) });
        ws.close(4002);
        return;
      }
      c = new Client(account);
      c.arena = asked;
      this.players.set(id, c);
    }
    const client = c;
    c.ws?.close(4003, 'Another session');
    c.ws = ws;
    c.account.device = account.device;
    c.account.expires = account.expires;
    c.account.session = account.session;
    c.account.arenaOnly = account.arenaOnly;
    if (account.hero.linked && !c.account.hero.linked) {
      c.account.hero.linked = true;
      this.port(c.where)?.send({ op: 'update', id, hero: c.account.hero });
    }
    c.last = Date.now();
    c.gone = 0;
    c.welcome(back && !take ? resume : '');
    const port = this.port(c.where)!;
    if (fresh) port.send({ op: 'join', seats: [c.seat()] });
    else port.send({ op: 'presence', id, epoch: c.epoch, connected: true });
    this.parties.add(id, {
      send: (msg) => {
        client.send(msg);
        const call = heard(client, msg);
        if (call) this.port(client.where)?.send(call);
        if (msg.op === 'team' && client.arena) this.band(client, msg.members.map((m) => m.id));
        if (client.ally && msg.op === 'team' && !msg.members.some((m) => m.id === client.ally)) {
          client.ally = '';
          this.port(client.where)?.send({ op: 'part', id });
        }
      },
      safety: () => client.account.hero.journey?.friends,
      info: () => ({
        id,
        name: client.account.hero.name,
        x: client.account.place.x,
        z: client.account.place.z,
        area: client.area,
        hp: client.account.place.hp,
        max: client.max,
        goal: client.goal,
        craft: standing(client.account.hero),
        online: !!client.ws,
        // Whoever is in the arena stands beside no boat, wherever they will come back to.
        ...(client.arena
          ? { arena: true }
          : {
              boat: boarding(
                client.account.place,
                client.area,
                client.account.hero.quests.includes('ferry'),
                (client.account.place.until?.combat ?? 0) > Date.now(),
              ),
            }),
      }),
      locked: () => client.moving || client.duel,
    });
    this.parties.update();
    // Whoever comes back within half a minute is still where they were. A page that resumes wants just that, and one that
    // is new says where it wants to go.
    if (!fresh && !back && this.rooms && asked !== client.arena && !client.moving && !client.duel)
      this.move([client], asked ? this.enter([client]) : this.exit(client));
    ws.on('message', (raw) => {
      if (ws !== client.ws || ws.readyState !== WebSocket.OPEN || this.quitting) return;
      // Counted before it is read, or messages that lead nowhere would be free.
      const now = Date.now();
      if (now - client.period >= 1000) {
        client.period = now;
        client.inputs = client.actions = client.syncs = 0;
      }
      if (++client.inputs > 65) return ws.terminate();
      let data: Request;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        ws.close(1007);
        return;
      }
      if (!data || data.epoch !== client.epoch || !Number.isSafeInteger(data.seq) || data.seq <= client.seq) return;
      client.seq = data.seq;
      client.before = client.intermediate = undefined;
      client.last = now;
      const target = this.port(client.where);
      if (data.op === 'pong') {
        if (client.nonce && data.nonce === client.nonce) {
          target?.send({ op: 'latency', id, ticks: Math.max(0, Math.min(6, (now - client.nonce) * 0.03)) });
          client.nonce = 0;
        }
      } else if (data.op === 'leave') {
        ws.close(1000);
        client.gone = now - 30000;
      } else if (target && !client.moving && !this.paused) {
        if (data.op === 'sync') {
          if (++client.syncs <= 3) target.send({ op: 'sync', id });
        } else if (data.op === 'input') {
          const d = data.data,
            most = mostKeys(spokenTo(client.account.hero)),
            { held = 0 } = d ?? {};
          if (
            !d ||
            !Number.isFinite(d.x) ||
            !Number.isFinite(d.z) ||
            Math.abs(d.x) > 1 ||
            Math.abs(d.z) > 1 ||
            !Number.isInteger(d.keys) ||
            d.keys < 0 ||
            d.keys > most.keys ||
            !Number.isInteger(held) ||
            held < 0 ||
            held > most.held
          )
            return;
          target.send({ op: 'input', id, seq: data.seq, data: { x: d.x, z: d.z, keys: d.keys, ...(held && { held }) } });
        } else if (data.op === 'action') {
          if (
            typeof data.id !== 'string' ||
            !/^[a-z0-9-]{1,50}$/i.test(data.id) ||
            typeof data.arg !== 'string' ||
            data.arg.length > 80 ||
            // PostgreSQL stores neither, and an error from the database stops the world for everybody.
            /[\p{Cc}\p{Cs}]/u.test(data.arg) ||
            !Number.isSafeInteger(data.version)
          )
            return;
          // The quest tracker updates this hint automatically after an interaction.
          // It is subject to the input cap but never dispatched as a game command.
          if (data.arg.startsWith('goal:')) {
            const goal = data.arg.slice(5);
            if (goal.startsWith('road:')) client.carry(data.arg, now);
            else if (Object.hasOwn(marks(client.area), goal)) client.goal = goal;
            return;
          }
          const reading = /^hall:read(:|$)/.test(data.arg);
          if (reading) {
            if (++client.syncs > 3) return;
          }
          if (data.arg !== 'halt' && !reading && ++client.actions > 3) {
            if (client.actions === 4) client.note(say('gate.tooFast'), true);
            return;
          }
          try {
            this.action(client, data, target);
          } catch (e) {
            this.error(client, e);
          }
        }
      }
    });
    ws.once('close', () => {
      if (client.ws === ws) {
        client.ws = undefined;
        client.gone ||= client.last;
        this.port(client.where)?.send({ op: 'presence', id, epoch: client.epoch, connected: false });
      }
    });
  }
  /** Somebody who could only be in the arena has shown an invitation. */
  invited(id: string) {
    const c = this.players.get(id);
    if (c) c.account.arenaOnly = null;
  }
  /** Why nobody more can come in there, if that is so. */
  private shut(where: Place, { id, hero, arenaOnly }: Account) {
    if (where === 'arena') {
      if (!admitted(hero)) return 'gate.arenaNeedsAccount';
      return this.full(where) ? 'gate.arenaFull' : undefined;
    }
    // By what is written down of this one, whether the arena takes anybody in like that today or not.
    if (arenaOnly) return 'gate.arenaOnly';
    if (this.full(where)) return 'gate.regionFull';
    return this.spare(where, [id]) ? undefined : 'gate.regionReserved';
  }
  private action(c: Client, d: Action, port: RegionPort) {
    const { arg } = d;
    c.ally = arg.startsWith('walk:ally:') ? arg.slice(10) : '';
    if (arg.startsWith('team:') || arg === 'travel') port.send({ op: 'action', id: c.id, request: { ...d, arg: 'halt' } });
    if (arg.startsWith('team:')) this.parties.action(c.id, arg.slice(5));
    else if (arg === 'travel') {
      requireRule(!c.arena, 'refusals.leaveArena');
      this.move([c], this.travel(c, port));
    } else if (arg === 'tower:enter') this.move([c], this.climb(c, port));
    else if (this.rooms && (arg === 'arena:enter' || arg === 'arena:leave')) {
      const going = arg === 'arena:enter';
      // Pressed twice, the second time has nothing left to do.
      if (going !== c.arena) this.move([c], going ? this.enter([c]) : this.exit(c));
    } else if (this.rooms && arg.startsWith('arena:')) this.befriend(c, arg.slice(6));
    else
      port.send({
        op: 'action',
        id: c.id,
        request: d,
        ...(/^(run|vs|walk:ally):/.test(arg) ? { party: this.parties.ids(c.id) } : {}),
      });
  }
  /** An order about an invitation between two friends. */
  private befriend(c: Client, arg: string) {
    const me = this.present(c);
    requireRule(me, 'gate.arenaNeedsAccount');
    const done = this.friends.action(me, arg);
    if (done && 'tell' in done) this.players.get(done.tell)?.note(done.said);
    else if (done) {
      const party = done.ids.map((id) => this.players.get(id)!);
      this.move(party, this.enter(party, done.pact));
    }
    this.introduce();
  }
  /** While somebody is between two places, neither a crash nor the end of the server overtakes it. `quiet` is a way that is
   * tried once more without anybody asking, so a refusal is no news. */
  private move(party: Client[], trip: Promise<void>, quiet = false) {
    this.trips.add(trip);
    trip
      .catch((e) => {
        if (!(e instanceof RuleError)) return this.fail(e);
        if (!quiet) for (const c of party) c.note(e.said, true);
      })
      .finally(() => this.trips.delete(trip));
  }
  /** Out of the region and into the arena, alone or as two who have agreed. The region forgets them, so their place there is
   * free for others, and the spot is kept for the way back. Two friends can come from different places, and one of them can
   * be in there already. */
  private async enter(pair: Client[], pact?: Pact) {
    const { arena } = this,
      party = pair.filter((c) => !c.arena),
      from = [...new Set(party.map((c) => c.area))];
    if (!arena || !from.every((area) => this.regions[area])) throw unavailable();
    requireRule(pair.every((c) => c.ws && !c.moving), 'refusals.crossing');
    requireRule(party.every((c) => admitted(c.account.hero)), 'gate.arenaNeedsAccount');
    requireRule(!party.length || !this.full('arena', party.length), 'gate.arenaFull');
    requireRule(party.every((c) => !this.entered.spent(c.id)), 'gate.arenaTooOften');
    const ticket = randomUUID(),
      gone: Client[] = [];
    let all = false;
    this.reserved.arena += party.length;
    for (const c of party) c.moving = true;
    try {
      if (pact) await arena.ask({ op: 'book', ticket, ids: pair.filter((c) => c.arena).map((c) => c.id) });
      for (const area of from) {
        const ids = party.filter((c) => c.area === area).map((c) => c.id);
        const seats = await this.regions[area]!.ask({ op: 'depart', ids, named: !!pact });
        for (const [id, place, ride, load] of seats) {
          const c = this.players.get(id)!;
          c.account.place = place;
          c.ride = ride;
          c.load = load;
          // Only a way that led somewhere counts. A refusal is no more than an answer to an order like any other.
          this.entered.take(id);
          gone.push(c);
        }
        this.db.save(seats.map(([id, place]) => [id, place])).catch(this.fail);
      }
      all = true;
    } finally {
      if (!all && pact) arena.send({ op: 'release', ticket, committed: false });
      this.reserved.arena -= party.length;
      for (const c of party) c.moving = false;
      for (const c of gone) {
        c.arena = true;
        c.duel = false;
        c.ally = '';
        c.welcome();
        if (!pact) c.note(say('tidings.arenaEntered'));
      }
      // If it has just stopped, its successor seats them, and there is no match to go on with.
      if (all || gone.length)
        this.arena?.send({ op: 'join', seats: gone.map((c) => c.seat()), ticket, ...(all && pact && { pact }) });
      // The other one could not come from another region, so the first goes back at once.
      if (!all) for (const c of gone) this.move([c], this.exit(c));
      this.parties.update();
    }
  }
  /** Back to where they stood in the world. If there is no place left, they are told and stay in the arena. */
  private async exit(c: Client) {
    const { arena } = this,
      { area } = c;
    if (!arena || !this.regions[area]) throw unavailable();
    requireRule(!c.moving, 'refusals.crossing');
    const closed = this.shut(area, c.account);
    requireRule(!closed, closed);
    this.reserved[area]++;
    c.moving = true;
    try {
      await arena.ask({ op: 'depart', ids: [c.id] });
      c.arena = c.duel = false;
      c.welcome();
      c.note(say('tidings.arenaLeft'));
    } finally {
      this.reserved[area]--;
      c.moving = false;
    }
    const back = { ride: c.ride, load: c.load, ...(c.truce && { truce: true as const }) };
    this.regions[area]?.send({ op: 'join', seats: [{ ...c.seat(), back }] });
    c.ride = c.load = undefined;
    c.truce = false;
    this.parties.update();
  }
  /** Through the gate into the Tower, which needs no server. Their place in the region is free from here on, like that of
   * somebody who has been away for long, but the spot at the gate is kept, and there they stand when they join again. */
  private async climb(c: Client, port: RegionPort) {
    requireRule(enabled(c.account.hero, 'tower_gate'), 'towerGate.closed');
    requireRule(!c.arena, 'refusals.leaveArena');
    requireRule(!c.moving, 'refusals.crossing');
    // Alone, as the Tower is. Nobody loses a party without having been told.
    requireRule(this.parties.ids(c.id).length === 1, 'towerGate.party');
    c.moving = true;
    try {
      const seats = await port.ask({ op: 'depart', ids: [c.id], tower: true });
      // Before anybody can join as them again.
      await this.db.save(seats.map(([id, place]) => [id, place]));
      const road = c.unsaved(Date.now(), true);
      if (road) this.db.keepRoad(c.id, ...road).catch(this.fail);
      c.send({ op: 'tower' });
      c.ws?.close(1000);
      c.ws = undefined;
      this.forget(c.id);
    } finally {
      c.moving = false;
    }
  }
  private forget(id: string) {
    this.parties.remove(id);
    this.friends.forget(id);
    this.players.delete(id);
  }
  private async travel(leader: Client, source: RegionPort) {
    const from = leader.area,
      to = from === 'shore' ? 'lake' : 'shore',
      dest = this.regions[to];
    if (!dest) throw unavailable();
    const ids = this.parties.ids(leader.id);
    requireRule(ids[0] === leader.id, 'dealings.leaderTakes');
    const party = ids.map((id) => this.players.get(id)!);
    requireRule(
      party.every((c) => c.ws && !c.moving && c.where === from),
      'refusals.boatNear',
    );
    requireRule(!this.full(to, party.length), 'refusals.noRoom');
    requireRule(this.spare(to, ids), 'gate.regionReserved');
    const ticket = randomUUID(),
      expires = Date.now() + 15000;
    this.reserved[to] += party.length;
    for (const c of party) c.moving = true;
    let reserved = false,
      committed = false;
    try {
      const seats = await source.ask({ op: 'freeze', ids, ticket });
      const trip: Crossing = { ticket, expires, from, to, seats };
      for (const [id, place] of seats) this.players.get(id)!.account.place = place;
      const saved = await this.db.reserve(trip);
      reserved = true;
      let failure: unknown;
      try {
        await dest.ask({ op: 'stage', trip, accounts: saved });
        if (Date.now() >= expires || this.regions[from] !== source || this.regions[to] !== dest) throw unavailable();
        await this.db.transfer(ticket);
      } catch (e) {
        failure = e;
      }
      // Never infer the owner from IPC success or failure. Read the committed row first.
      const accounts = await this.db.resolveCrossing(ticket);
      if (!accounts) throw failure ?? unavailable();
      if (!party.every((c) => accounts.some((a) => a.id === c.id && a.place.area === to && a.place.owner === c.owner + 1)))
        throw Error('Invalid crossing ownership');
      committed = true;
      source.send({ op: 'release', ticket, committed });
      for (const c of party) {
        const { device, expires, session } = c.account;
        c.account = { ...accounts.find((a) => a.id === c.id)!, device, expires, session };
        c.goal = to === 'lake' ? 'shrine' : 'boss';
        c.welcome();
        c.note(say('tidings.arrived', { place: spot(to, 'dock') }));
      }
      this.regions[to]?.send({ op: 'join', ticket, seats: party.map((c) => c.seat()) });
      this.parties.update();
    } finally {
      if (!committed) {
        source.send({ op: 'release', ticket, committed: false });
        if (reserved) dest.send({ op: 'release', ticket, committed: false });
      }
      this.reserved[to] -= party.length;
      for (const c of party) c.moving = false;
    }
  }
  tick() {
    const now = Date.now();
    const stalled = now - this.lastTick > 3000;
    this.lastTick = now;
    const lag = this.db.pending ? now - this.db.oldest : 0;
    if (lag > 10000) {
      // On wake-up the timer can run before a queued PostgreSQL answer.
      // Pause simulation now and give this write exactly one tick to settle.
      if (!stalled || this.overdueWrite === this.db.oldest) {
        this.fail(Error('Write timeout'));
        return;
      }
      this.overdueWrite = this.db.oldest;
    } else this.overdueWrite = undefined;
    if (lag > 2000 !== this.paused) {
      this.paused = lag > 2000;
      for (const r of this.ports) r.send({ op: 'pause', value: this.paused });
      for (const c of this.players.values()) c.send({ op: 'saving', active: this.paused });
    }
    const ping = now - this.lastPing >= 5000;
    if (ping) this.lastPing = now;
    if (!this.quitting && !this.paused && now - this.maintained >= 5000 && this.db.maintain) {
      this.maintained = now;
      this.db
        .maintain(
          this.atDock(),
          [...this.players.values()].filter((c) => c.duel).map((c) => c.id),
        )
        .then((rows) => {
          for (const row of rows) this.apply(row);
        })
        .catch(this.fail);
    }
    if (!this.quitting && !this.paused && now - this.looked >= lookEvery * 1000) {
      this.looked = now;
      this.endSessions().catch(this.fail);
    }
    for (const [id, c] of this.players) {
      if (c.ws && c.account.expires && now >= c.account.expires) this.revoke(id);
      const leaving = !c.ws && c.gone && now - c.gone >= 30000 && !c.moving,
        road = c.unsaved(now, !!leaving);
      if (road) this.db.keepRoad(id, ...road).catch(this.fail);
      if (!c.ws) {
        if (leaving) {
          const place = c.account.place;
          this.port(c.where)?.send({ op: 'remove', id });
          this.db.save([[id, place.hp > 0 ? { ...place, ...origin } : place]]).catch(this.fail);
          this.forget(id);
        }
      } else if (now - c.last > 15000 || c.ws.bufferedAmount > 512 * 1024) c.ws.terminate();
      else if (ping) {
        c.nonce = now;
        c.send({ op: 'ping', nonce: now });
      }
    }
    if (now - this.lastUpdate >= 1000) {
      this.lastUpdate = now;
      for (const area of [...areas, 'arena'] as const) {
        const port = this.port(area),
          pressure = this.load[area];
        if (!port?.stats) continue;
        const previous = pressure.limited;
        if (pressure.observe(now, port.stats.cpu, port.stats.tickP95, this.delay[area]) !== previous)
          port.send({ op: 'limit', value: pressure.limited });
        this.delay[area] = 0;
      }
      this.parties.update();
      this.introduce();
    }
  }
  async stop() {
    this.quitting = true;
    for (const c of this.players.values()) {
      c.ws?.close(1012);
      c.ws = undefined;
    }
    await Promise.allSettled([...this.trips]);
    const { ports } = this;
    // One region that cannot answer must not cost the other one its last checkpoint.
    const flushed = await Promise.allSettled(ports.map((port) => port.ask({ op: 'flush' })));
    for (const port of ports) port.dispose();
    for (const [id, c] of this.players) {
      const road = c.unsaved(0, true);
      if (road) this.db.keepRoad(id, ...road).catch(this.fail);
    }
    await this.db.close();
    const lost = flushed.find((r) => r.status === 'rejected');
    if (lost) throw lost.reason;
  }
}
