import { randomUUID, randomInt } from 'node:crypto';
import { blocked } from '../../src/world/community';
import {
  allowed,
  court,
  expeditions,
  ticketFor,
  ticketHours,
  type Dungeon,
  type Ticket,
  type LobbyView,
  type Role,
} from '../../src/world/runs';
import type { Fighter } from '../../src/world/hits';
import { HZ, neutral, type Frame } from '../../src/world/protocol';
import { requireRule } from '../../src/world/rules';
import { distance, origin, offset } from '../../src/world/shore';
import { equip, type Zone } from '../../src/world/zone';
import { Encounter } from './encounter';
import type { Interest } from './interest';

type Actor = { p: Fighter; parked?: Fighter; interest: Interest; frozen: string };
type Queue = {
  kind: Dungeon;
  hard: boolean;
  step: number;
  members: string[];
  ready: Set<string>;
  end: number;
  search: boolean;
  language: string;
  roles: Map<string, Role>;
};
export class Rooms {
  private queues = new Map<string, Queue>();
  private rooms = new Set<Encounter>();
  private active = new Map<string, Encounter>();
  private disconnected = new Map<string, number>();
  private duty = new Map<string, Role>();
  constructor(
    private z: Zone,
    private actors: Map<string, Actor>,
    private notify: (id: string, msg: string) => void,
  ) {}
  get busy() {
    return this.rooms.size > 0 || this.queues.size > 0;
  }
  occupied(id: string) {
    return this.active.has(id) || this.queues.has(id);
  }
  zone(id: string) {
    return this.active.get(id)?.zone ?? this.z;
  }
  view(id: string, frame: Frame) {
    const q = this.queues.get(id);
    if (q) {
      const view: LobbyView = {
        kind: q.kind,
        step: q.step,
        hard: q.hard,
        names: q.members.map((i) => this.actors.get(i)?.p.name ?? 'Đã rời'),
        ready: q.members.map((i) => q.ready.has(i)),
        left: Math.max(0, Math.ceil((q.end - this.z.t) / HZ)),
        mine: q.members.indexOf(id),
        search: q.search,
        roles: q.members.map((i) => q.roles.get(i) ?? 'blade'),
        language: q.language,
      };
      frame.lobby = view;
    }
    const r = this.active.get(id);
    if (r) {
      frame.run = r.view();
      frame.run.role = this.duty.get(id);
      frame.dead = 0;
      frame.online = r.zone.people.size;
      frame.petHint = undefined;
    }
    return frame;
  }
  private compatible(ids: string[]) {
    return ids.every((i) =>
      ids.every((k) => {
        const a = this.actors.get(i),
          b = this.actors.get(k);
        return a && b && !blocked(a.p.hero, i, b.p.hero, k);
      }),
    );
  }
  private viable(id: string) {
    const c = this.actors.get(id);
    return (
      c &&
      c.p.session &&
      !c.parked &&
      !c.frozen &&
      !c.p.dead &&
      c.p.hp > 0 &&
      !c.p.trip &&
      !c.p.hero.journey?.wallet?.deal &&
      !c.p.walk &&
      c.p.combat <= this.z.t &&
      c.p.train <= this.z.t &&
      distance(c.p, origin) < 18
    );
  }
  private dequeue(id: string) {
    const q = this.queues.get(id);
    if (!q) return;
    this.queues.delete(id);
    q.members = q.members.filter((i) => id !== i);
    q.ready.delete(id);
    q.roles.delete(id);
    if (q.members.length && !q.search) {
      q.ready.clear();
      q.end = this.z.t + 30 * HZ;
    }
  }
  private launch(q: Queue) {
    const members = [...q.members],
      first = this.actors.get(members[0])!;
    const now = Date.now();
    const saved = ticketFor(first.p.hero, q.kind, now);
    // A win is recorded once for each ticket and stage. Somebody who has already won here on this ticket and comes back
    // to help would get nothing and stay at this door, so only a party that shares one ticket goes on with it.
    const shared = members.every((id) => ticketFor(this.actors.get(id)!.p.hero, q.kind, now)?.id === saved?.id);
    for (const id of members) {
      const c = this.actors.get(id),
        t = c && ticketFor(c.p.hero, q.kind, now);
      requireRule(
        c && this.viable(id) && !allowed(c.p.hero, q.kind) && (t?.step ?? 0) === q.step && (!t || t.hard === q.hard),
        'Cả đội cần ở bến, cùng ải và độ khó',
      );
    }
    requireRule(this.compatible(members), 'Không thể ghép nhóm này');
    const ticket: Ticket = {
      v: 1,
      kind: q.kind,
      hard: q.hard,
      step: q.step,
      seed: saved?.seed ?? randomInt(100000),
      id: (shared && saved?.id) || randomUUID(),
      members,
      // One ticket serves the whole party, so nobody may lose hours to a companion whose own is about to run out.
      expires: Math.max(
        ...members.map(
          (id) => ticketFor(this.actors.get(id)!.p.hero, q.kind, now)?.expires ?? now + ticketHours * 3600000,
        ),
      ),
    };
    const room = new Encounter(ticket, this.z.t);
    this.rooms.add(room);
    for (const [i, id] of members.entries()) {
      const c = this.actors.get(id)!,
        p = c.p;
      this.queues.delete(id);
      this.active.set(id, room);
      if (members.length > 1) this.duty.set(id, q.roles.get(id) ?? 'blade');
      p.input = neutral();
      p.mounted = false;
      p.walk = undefined;
      p.hitAt = 0;
      p.slashUntil = p.castUntil = -1;
      this.z.remove(id);
      c.parked = p;
      const a = room.zone.join(id, p.hero, offset(court, (i - (members.length - 1) / 2) * 0.32, 6));
      c.p = a;
      a.auto = p.auto;
      a.latency = p.latency;
      a.lastInput = this.z.t;
      c.interest.clear();
    }
    this.z.settlements.push({ grants: {}, passage: { ticket, won: false, earned: [] } });
  }
  action(id: string, arg: string, party: string[]) {
    const room = this.active.get(id),
      q = this.queues.get(id);
    if (arg === 'run:leave') {
      this.remove(id);
      return;
    }
    if (room) {
      if (arg === 'run:boat' || arg === 'run:bell') room.choose(this.actors.get(id)!.p, arg.slice(4));
      else this.notify(id, 'Đang trong phụ bản');
      return;
    }
    if (q) {
      if (arg === 'run:seal' && q.search && q.members[0] === id) {
        q.search = false;
        q.end = this.z.t + 30 * HZ;
        return;
      }
      const wish = /^run:role:(lead|blade|cover)$/.exec(arg);
      if (wish) {
        q.roles.set(id, wish[1] as Role);
        return;
      }
      requireRule(arg === 'run:ready' && !q.search, 'Đang tìm nhóm · Vui lòng đợi');
      q.ready.add(id);
      if (q.ready.size === q.members.length) this.launch(q);
      return;
    }
    const m = /^run:(kiln|palace):(0|1):(solo|party|seek):(lead|blade|cover):(vi|sign)$/.exec(arg);
    requireRule(m && this.z.area === 'shore', 'Hãy trở về Bến Đèn');
    const kind = m[1] as Dungeon,
      hard = m[2] === '1',
      mode = m[3],
      role = m[4] as Role,
      language = m[5],
      now = Date.now();
    const members = mode === 'party' ? [...party] : [id];
    requireRule(
      members[0] === id && members.length <= 4 && new Set(members).size === members.length,
      'Trưởng nhóm mời cả đội',
    );
    const step = ticketFor(this.actors.get(id)!.p.hero, kind, now)?.step ?? 0;
    for (const who of members) {
      const c = this.actors.get(who);
      requireRule(c && this.viable(who) && !this.occupied(who), 'Tập hợp tại Bến Đèn, ngoài giao tranh');
      const need = allowed(c.p.hero, kind);
      requireRule(!need, c.p.name + ' · ' + need);
      const t = ticketFor(c.p.hero, kind, now);
      requireRule((t?.step ?? 0) === step && (!t || t.hard === hard), 'Cần cùng điểm lưu và độ khó');
    }
    requireRule(this.compatible(members), 'Không thể ghép nhóm này');
    const search = mode === 'seek';
    const open = search
      ? [...this.queues.values()].filter(
          (x) =>
            x.search &&
            x.kind === kind &&
            x.step === step &&
            x.hard === hard &&
            x.language === language &&
            x.members.length < 4 &&
            this.compatible([...x.members, id]),
        )
      : [];
    // A group that still misses this role comes first. Nobody is turned away over a role.
    let group = open.find((x) => ![...x.roles.values()].includes(role)) ?? open[0];
    if (!group)
      group = {
        kind,
        hard,
        step,
        members: [],
        ready: new Set(),
        end: this.z.t + 30 * HZ,
        search,
        language,
        roles: new Map(),
      };
    group.members.push(...members);
    group.roles.set(id, role);
    for (const who of members) {
      this.queues.set(who, group);
      if (who !== id) this.notify(who, expeditions[kind].name + ' · Mở Đồng hành để xác nhận');
    }
    if (group.members.length === 4) {
      group.search = false;
      group.end = this.z.t + 30 * HZ;
    }
    if (mode === 'solo') this.launch(group);
  }
  remove(id: string) {
    this.dequeue(id);
    this.disconnected.delete(id);
    const room = this.active.get(id),
      c = this.actors.get(id);
    if (!room || !c?.parked) return;
    this.active.delete(id);
    this.duty.delete(id);
    room.zone.remove(id);
    const p = c.parked;
    p.session = c.p.session;
    p.latency = c.p.latency;
    p.auto = c.p.auto;
    equip(p, c.p.hero);
    p.lastInput = this.z.t;
    p.input = neutral();
    c.p = p;
    c.parked = undefined;
    this.z.people.set(id, p);
    c.interest.clear();
    if (!room.zone.people.size) this.rooms.delete(room);
  }
  step() {
    const t = this.z.t;
    for (const q of new Set(this.queues.values())) {
      for (const id of [...q.members]) if (!this.viable(id)) this.dequeue(id);
      if (t < q.end) continue;
      if (q.search && q.members.length >= 2) {
        q.search = false;
        q.end = t + 30 * HZ;
        continue;
      }
      const ready = new Set(q.ready);
      for (const id of [...q.members]) {
        if (ready.has(id)) continue;
        this.dequeue(id);
        this.notify(id, 'Hết thời gian chờ nhóm');
      }
      if (q.members.length) {
        q.search = true;
        q.ready.clear();
        q.end = t + 30 * HZ;
      }
    }
    for (const r of this.rooms) {
      const z = r.zone;
      for (const p of z.people.values()) {
        if (p.session) this.disconnected.delete(p.id);
        else {
          const since = this.disconnected.get(p.id) ?? t;
          this.disconnected.set(p.id, since);
          if (t - since >= 30 * HZ) this.remove(p.id);
        }
      }
      if (!z.people.size) continue;
      z.step();
      for (const id of z.urgent) this.z.urgent.add(id);
      // The checkpoint was valid at the door. From here on only the room's own clock counts.
      const expire = t >= r.deadline;
      const wipe = [...z.people.values()].every((p) => p.hp <= 0);
      if (!r.won && !expire && !wipe) continue;
      const earned = r.earned();
      if (r.won && !expire && earned.length)
        this.z.settlements.push({
          grants: {},
          passage: {
            ticket: { ...r.ticket, expires: Date.now() + ticketHours * 3600000 },
            won: true,
            earned,
            ending: r.ending,
            proof: r.proof(),
          },
        });
      for (const id of [...z.people.keys()]) {
        if (!r.won || expire || !earned.includes(id))
          this.notify(id, (expire ? 'Hết giờ' : wipe ? 'Cả đội đã gục' : 'Chưa đủ công') + ' · Thử lại từ điểm lưu');
        this.remove(id);
      }
    }
  }
  clearEvents() {
    for (const r of this.rooms) r.zone.events.length = 0;
  }
}
