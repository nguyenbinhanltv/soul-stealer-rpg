import { journeyCommand } from '../../src/world/journey';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';
import { blocked } from '../../src/world/community';
import { requireRule, resolveHero, RuleError, type Area } from '../../src/world/build';
import { boarding, marks, origin, distance } from '../../src/world/shore';
import { type Reply, type Request } from '../../src/world/protocol';
import { firstLook, parseLook } from '../../src/world/pages';
import { later, parseRoad, type Road } from '../../src/world/road';
import { standing } from '../../src/world/voice';
import { localRegion, unavailable, type OpenRegion, type RegionPort } from './host';
import { mutation, type Action, type RegionEvent, type Seat } from './region';
import { heard } from './calls';
import { Parties } from './party';
import { RegionalLoad } from './load';
import { seatsFor } from './lanternWars';
import { Timing, clockMs } from './timing';
import { lookEvery } from './accounts';
import type { Account, Crossing, Receipt, WorldStore } from './store';

function send(ws: WebSocket, msg: Reply) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}
class Client {
  epoch: string = randomUUID();
  /** The session its page still holds until it answers in this one. A welcome can be lost on the way. */
  before?: string;
  /** A second welcome can overtake the answer to the first on the same connection. */
  intermediate?: string;
  ws?: WebSocket;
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
  renew({ hero, message }: Receipt) {
    if (hero.journey && later(this.account.hero.journey?.road, hero.journey.road))
      hero.journey.road = this.account.hero.journey!.road;
    this.account.hero = hero;
    this.account.receipt = message;
    this.max = resolveHero(hero).max;
  }
  note(message: string, refused?: true) {
    this.send({ op: 'notice', message, ...(refused && { refused }) });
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
    const { hero, receipt } = this.account;
    this.send({ op: 'welcome', epoch: this.epoch, me: this.id, hero, receipt, at: Date.now() });
    this.nonce = Date.now();
    this.send({ op: 'ping', nonce: this.nonce });
  }
}

const areas: Area[] = ['shore', 'lake'];
export class WorldGame {
  readonly regions: Partial<Record<Area, RegionPort>> = {};
  readonly players = new Map<string, Client>();
  readonly parties = new Parties();
  readonly restarts = { shore: 0, lake: 0 };
  readonly frameDelay: number[] = [];
  readonly receiptDelay = new Timing();
  readonly dispatchDelay = new Timing();
  readonly load = { shore: new RegionalLoad(), lake: new RegionalLoad() };
  private delay = { shore: 0, lake: 0 };
  private frames = 0;
  private reserved = { shore: 0, lake: 0 };
  private trips = new Set<Promise<void>>();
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
  ) {
    if (!Number.isSafeInteger(limit) || limit <= 0) throw Error('Invalid WORLD_LIMIT');
    // A misspelled or empty entry disables the whole list. Only the gateway reads this setting.
    const names = areaPreview.split(',').map((s) => s.trim());
    this.preview = names.every((s): s is Area => areas.some((a) => a === s)) ? names : [];
  }
  async open() {
    await Promise.all(areas.map((a) => this.launch(a)));
  }
  private async launch(area: Area) {
    const saved = await this.db.restore(area);
    const legacy = area === 'shore' && !saved ? await this.db.restoreGate() : null;
    if (this.quitting) return;
    const port = await this.start(
      { area, limit: this.limit, saved, legacy, ...(this.preview.includes(area) && { areaPreview: true }) },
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
    if (this.paused) port.send({ op: 'pause', value: true });
    if (this.load[area].limited) port.send({ op: 'limit', value: true });
    const seats: Seat[] = [];
    for (const c of this.players.values())
      if (c.area === area) {
        c.welcome();
        c.note('Đã kết nối lại với vùng');
        seats.push(c.seat());
      }
    if (seats.length) port.send({ op: 'join', seats });
  }
  private async recover(area: Area) {
    delete this.regions[area];
    if (this.quitting) return;
    this.restarts[area]++;
    for (const c of this.players.values())
      if (c.area === area) {
        // Whatever match it held is gone, and the guild war of it has to end now.
        c.duel = false;
        c.note('Vùng đang khôi phục…');
      }
    // Settle any uncertain ownership before constructing the replacement's roster.
    await Promise.allSettled([...this.trips]);
    await this.launch(area);
  }
  private population(area: Area) {
    let n = this.reserved[area];
    for (const c of this.players.values()) if (c.area === area) n++;
    return n;
  }
  /** Whether these may come in without taking the place of somebody who is signed for a guild war that is near. */
  private spare(area: Area, ids: string[]) {
    if (area !== 'shore') return true;
    const { starters, subs } = seatsFor(this.db.wars ?? [], Date.now());
    const missing = (list: string[]) =>
      list.filter((id) => !ids.includes(id) && this.players.get(id)?.area !== area).length;
    // Whoever begins it comes first, then the substitutes, then everybody else.
    const kept = ids.every((id) => starters.includes(id))
      ? 0
      : missing(starters) + (ids.every((id) => starters.includes(id) || subs.includes(id)) ? 0 : missing(subs));
    return !kept || this.population(area) + ids.length + kept <= this.limit;
  }
  private atDock() {
    const live: import('./exchange').Presence = {};
    for (const [id, c] of this.players) {
      const p = c.account.place;
      if (c.ws && !c.moving && c.area === 'shore' && p.hp > 0 && distance(p, origin) < 14)
        live[id] = { epoch: c.epoch, x: p.x, z: p.z };
    }
    return live;
  }
  /** Tells whoever is here what the store has booked for them. */
  apply(r: Receipt) {
    const c = this.players.get(r.id);
    if (!c || c.account.hero.version > r.hero.version) return;
    c.renew(r);
    this.regions[c.area]?.send({ op: 'update', id: c.id, hero: r.hero });
    c.send({ op: 'hero', hero: r.hero, message: r.message });
  }
  private receive(area: Area, m: RegionEvent) {
    const port = this.regions[area];
    if (!port) return;
    if (m.op === 'persist') {
      for (const [id, place] of m.positions) {
        const c = this.players.get(id);
        if (c && c.area === area && c.owner === place.owner) c.account.place = place;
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
        if (!c || c.area !== area || c.owner !== u.place.owner || c.epoch !== u.epoch || c.moving) continue;
        c.account.place = u.place;
        c.max = u.max;
        c.duel = !!u.duel;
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
    const c = this.players.get(m.id);
    if (!c || c.area !== area) return;
    if (m.op === 'notice') c.note(m.message, m.refused);
    else if (m.owner === c.owner && m.request.epoch === c.epoch) {
      const d = m.request,
        by = c.account.session;
      if (m.hall && d.arg.startsWith('hall:')) {
        const epoch = c.epoch,
          read = /^hall:read(?::|$)(.*)$/su.exec(d.arg);
        if (read) {
          const look = parseLook(c.look, read[1]);
          if (!look) return c.note('Trang sổ không hợp lệ', true);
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
          .then(({ rows, view, message }) => {
            for (const row of rows) this.apply(row);
            // A block that has been saved also ends the party when its owner reconnected meanwhile.
            if (d.arg.startsWith('hall:safe:block:')) this.parties.block(c.id, d.arg.slice(16));
            // A repeated request is answered from the log and tells nobody again.
            if (rows.length && d.arg.startsWith('hall:market:trade:start:')) this.offer(c, d.arg.slice(24));
            if (c.epoch !== epoch) return;
            if (view) c.send({ op: 'hall', view });
            if (!rows.length && message) c.note(message);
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
          return member?.ws && member.area === area && !member.moving && m.atShrine?.includes(id);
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
    c.note(from.account.hero.name + ' mời trao đổi · Mở Đồng hành, Chợ bến');
    const { epoch } = c,
      live = this.atDock(),
      within = (radius: number) =>
        [...this.players.values()]
          .filter((o) => o !== c && o.ws && o.area === c.area && distance(o.account.place, c.account.place) <= radius)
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
    if (e instanceof RuleError) c.note(e.message, true);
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
    this.regions[c.area]?.send({ op: 'presence', id, epoch: c.epoch, connected: false });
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
  join(ws: WebSocket, account: Account, take: boolean, resume: string) {
    const { id, place } = account;
    let c = this.players.get(id);
    if (this.quitting || this.paused || !this.regions[c?.area ?? place.area]) return ws.close(1012);
    const back = c && resume && (resume === c.epoch || (!c.seq && (resume === c.before || resume === c.intermediate)));
    if (c?.ws && !take && !back) {
      send(ws, { op: 'blocked', message: 'Kiếm sĩ đang chơi ở tab khác.' });
      ws.close(4001);
      return;
    }
    const fresh = !c;
    if (!c) {
      const room = this.population(place.area) < this.limit;
      if (this.load[place.area].limited || !room || !this.spare(place.area, [id])) {
        const kept = room && !this.load[place.area].limited;
        const message = kept ? 'Bến đang giữ chỗ cho trận giữ đèn. Thử lại sau ít phút.' : 'Vùng đã đầy. Thử lại sau.';
        send(ws, { op: 'blocked', message });
        ws.close(4002);
        return;
      }
      c = new Client(account);
      this.players.set(id, c);
    }
    const client = c;
    c.ws?.close(4003, 'Another session');
    c.ws = ws;
    c.account.device = account.device;
    c.account.expires = account.expires;
    c.account.session = account.session;
    if (account.hero.linked && !c.account.hero.linked) {
      c.account.hero.linked = true;
      this.regions[c.area]?.send({ op: 'update', id, hero: c.account.hero });
    }
    c.last = Date.now();
    c.gone = 0;
    c.welcome(back && !take ? resume : '');
    const port = this.regions[c.area]!;
    if (fresh) port.send({ op: 'join', seats: [c.seat()] });
    else port.send({ op: 'presence', id, epoch: c.epoch, connected: true });
    this.parties.add(id, {
      send: (msg) => {
        client.send(msg);
        const call = heard(client, msg);
        if (call) this.regions[client.area]?.send(call);
        if (client.ally && msg.op === 'team' && !msg.members.some((m) => m.id === client.ally)) {
          client.ally = '';
          this.regions[client.area]?.send({ op: 'part', id });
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
        boat: boarding(
          client.account.place,
          client.area,
          client.account.hero.quests.includes('ferry'),
          (client.account.place.until?.combat ?? 0) > Date.now(),
        ),
      }),
      locked: () => client.moving || client.duel,
    });
    this.parties.update();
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
      const target = this.regions[client.area];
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
          const d = data.data;
          if (
            !d ||
            !Number.isFinite(d.x) ||
            !Number.isFinite(d.z) ||
            Math.abs(d.x) > 1 ||
            Math.abs(d.z) > 1 ||
            !Number.isInteger(d.keys) ||
            d.keys < 0 ||
            d.keys > 15
          )
            return;
          target.send({ op: 'input', id, seq: data.seq, data: { x: d.x, z: d.z, keys: d.keys } });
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
            if (client.actions === 4) client.note('Thao tác quá nhanh. Đợi một giây rồi thử lại.', true);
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
        this.regions[client.area]?.send({ op: 'presence', id, epoch: client.epoch, connected: false });
      }
    });
  }
  private action(c: Client, d: Action, port: RegionPort) {
    const { arg } = d;
    c.ally = arg.startsWith('walk:ally:') ? arg.slice(10) : '';
    if (arg.startsWith('team:') || arg === 'travel') port.send({ op: 'action', id: c.id, request: { ...d, arg: 'halt' } });
    if (arg.startsWith('team:')) this.parties.action(c.id, arg.slice(5));
    else if (arg === 'travel') {
      const move = this.travel(c, port);
      this.trips.add(move);
      move.catch((e) => this.error(c, e)).finally(() => this.trips.delete(move));
    } else
      port.send({
        op: 'action',
        id: c.id,
        request: d,
        ...(/^(run|vs|walk:ally):/.test(arg) ? { party: this.parties.ids(c.id) } : {}),
      });
  }
  private async travel(leader: Client, source: RegionPort) {
    const from = leader.area,
      to = from === 'shore' ? 'lake' : 'shore',
      dest = this.regions[to];
    if (!dest) throw unavailable();
    const ids = this.parties.ids(leader.id);
    requireRule(ids[0] === leader.id, 'Trưởng nhóm sẽ đưa cả nhóm sang');
    const party = ids.map((id) => this.players.get(id)!);
    requireRule(
      party.every((c) => c.ws && !c.moving && c.area === from),
      'Mọi thành viên cần đủ ba đèn và ở cạnh thuyền',
    );
    requireRule(!this.load[to].limited && this.population(to) + party.length <= this.limit, 'Không đủ chỗ cho nhóm');
    requireRule(this.spare(to, ids), 'Bến đang giữ chỗ cho trận giữ đèn. Thử lại sau ít phút.');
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
        c.note('Đã sang ' + marks(to).dock.label);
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
      for (const r of Object.values(this.regions)) r.send({ op: 'pause', value: this.paused });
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
          this.regions[c.area]?.send({ op: 'remove', id });
          this.db.save([[id, place.hp > 0 ? { ...place, ...origin } : place]]).catch(this.fail);
          this.parties.remove(id);
          this.players.delete(id);
        }
      } else if (now - c.last > 15000 || c.ws.bufferedAmount > 512 * 1024) c.ws.terminate();
      else if (ping) {
        c.nonce = now;
        c.send({ op: 'ping', nonce: now });
      }
    }
    if (now - this.lastUpdate >= 1000) {
      this.lastUpdate = now;
      for (const area of areas) {
        const port = this.regions[area],
          pressure = this.load[area];
        if (!port?.stats) continue;
        const previous = pressure.limited;
        if (pressure.observe(now, port.stats.cpu, port.stats.tickP95, this.delay[area]) !== previous)
          port.send({ op: 'limit', value: pressure.limited });
        this.delay[area] = 0;
      }
      this.parties.update();
    }
  }
  async stop() {
    this.quitting = true;
    for (const c of this.players.values()) {
      c.ws?.close(1012);
      c.ws = undefined;
    }
    await Promise.allSettled([...this.trips]);
    const ports = Object.values(this.regions);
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
