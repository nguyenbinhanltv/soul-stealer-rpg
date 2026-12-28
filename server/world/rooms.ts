import { randomUUID, randomInt } from 'node:crypto';
import { blocked } from '../../src/world/community';
import {
  allowed,
  court,
  expeditions,
  isNext,
  again,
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
import { clearArt, equip, type Zone } from '../../src/world/zone';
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
  /** Made by somebody looking for strangers. A party that was called together never becomes a search. */
  open: boolean;
  language: string;
  roles: Map<string, Role>;
  since: Map<string, number>;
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
  /** Everybody else who came through the door on this ticket, also those who have left since. */
  mates(id: string) {
    return this.active.get(id)?.ticket.members.filter((i) => i !== id);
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
        waited: q.search && q.members.length < 2 ? Math.floor((this.z.t - q.since.get(id)!) / HZ) : undefined,
        roles: q.members.map((i) => q.roles.get(i) ?? 'blade'),
        language: q.language,
        apart: this.apart(q, id) || undefined,
      };
      frame.lobby = view;
    }
    const r = this.active.get(id);
    if (r) {
      frame.run = r.view(id);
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
  /** Whether strangers who use the other kind of signals search for the same stage. */
  private apart(q: Queue, id: string) {
    return (
      q.search &&
      [...this.queues.values()].some(
        (x) =>
          x.search &&
          x.kind === q.kind &&
          x.step === q.step &&
          x.hard === q.hard &&
          x.language !== q.language &&
          x.members.length < 4 &&
          this.compatible([...x.members, id]),
      )
    );
  }
  /** Members whose own next stage this is. */
  private owners(q: Queue, now: number) {
    return q.members.filter((id) => isNext(this.actors.get(id)!.p.hero, q, now));
  }
  /** Only somebody at the dock with nothing going on may give a checkpoint up. */
  idle(id: string) {
    return this.z.area === 'shore' && !this.occupied(id) && this.viable(id);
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
    q.since.delete(id);
    if (q.members.length && !q.search) {
      q.ready.clear();
      q.end = this.z.t + 30 * HZ;
    }
  }
  private vote(q: Queue) {
    q.search = false;
    q.end = this.z.t + 30 * HZ;
    for (const id of q.members) this.notify(id, expeditions[q.kind].name + ' · Mở Đồng hành để xác nhận');
  }
  private launch(q: Queue) {
    const members = [...q.members],
      now = Date.now();
    for (const id of members) {
      const c = this.actors.get(id);
      requireRule(c && this.viable(id) && !allowed(c.p.hero, q.kind), 'Cả đội cần ở Bến Đèn, ngoài giao tranh');
    }
    requireRule(this.compatible(members), 'Không thể ghép nhóm này');
    const owners = this.owners(q, now),
      held = (id: string) => ticketFor(this.actors.get(id)!.p.hero, q.kind, now);
    requireRule(owners.length, 'Người giữ điểm lưu đã rời');
    const saved = held(owners[0]);
    // A win is recorded once for each ticket and stage. Somebody who has already won here on this ticket and comes back
    // to help would get nothing and stay at this door, so only a party that shares one ticket goes on with it.
    const shared = owners.length === members.length && members.every((id) => held(id)?.id === saved?.id);
    const ticket: Ticket = {
      v: 1,
      kind: q.kind,
      hard: q.hard,
      step: q.step,
      seed: saved?.seed ?? randomInt(100000),
      id: (shared && saved?.id) || randomUUID(),
      members,
      // One ticket serves the whole party, so nobody may lose hours to a companion whose own is about to run out.
      expires: Math.max(...owners.map((id) => held(id)?.expires ?? now + ticketHours * 3600000)),
    };
    const guests = members.filter((id) => !owners.includes(id));
    const room = new Encounter(ticket, this.z.t, guests, this.z.areaPreview);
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
      clearArt(p);
      this.z.remove(id);
      c.parked = p;
      const a = room.zone.join(id, p.hero, offset(court, (i - (members.length - 1) / 2) * 0.32, 6));
      c.p = a;
      a.auto = p.auto;
      a.latency = p.latency;
      a.lastInput = this.z.t;
      c.interest.clear();
    }
    this.z.settlements.push({ grants: {}, passage: { ticket, won: false, earned: [], guests } });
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
      if (arg === 'run:seal' && q.search && q.members[0] === id) return this.vote(q);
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
    const saved = ticketFor(this.actors.get(id)!.p.hero, kind, now),
      step = saved?.step ?? 0;
    requireRule(!saved || saved.hard === hard, 'Điểm lưu ở độ khó khác');
    for (const who of members) {
      const c = this.actors.get(who);
      requireRule(c && this.viable(who) && !this.occupied(who), 'Tập hợp tại Bến Đèn, ngoài giao tranh');
      const need = allowed(c.p.hero, kind);
      requireRule(!need, c.p.name + ' · ' + need);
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
        open: search,
        language,
        roles: new Map(),
        since: new Map(),
      };
    group.members.push(...members);
    group.roles.set(id, role);
    for (const who of members) {
      this.queues.set(who, group);
      group.since.set(who, this.z.t);
      if (who !== id) this.notify(who, expeditions[kind].name + ' · Mở Đồng hành để xác nhận');
    }
    if (search && group.members.length === 4) this.vote(group);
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
      for (const id of [...q.members])
        if (!this.viable(id)) {
          this.dequeue(id);
          this.notify(id, 'Đã rời hàng chờ · Hãy đợi ở Bến Đèn, ngoài giao tranh');
        }
      // Two who no longer want to meet would each be ready and never set off. Whoever came later waits elsewhere.
      for (const [i, id] of [...q.members].entries())
        if (i && !this.compatible(q.members.slice(0, q.members.indexOf(id) + 1))) {
          this.dequeue(id);
          this.notify(id, 'Đã rời hàng chờ · Không thể ghép nhóm này');
        }
      // Helpers alone have nowhere to go on from.
      if (!this.owners(q, Date.now()).length)
        for (const id of [...q.members]) {
          this.dequeue(id);
          this.notify(id, 'Người giữ điểm lưu đã rời · Đã giải tán nhóm chờ');
        }
      // The half minute is for company to gather and then to vote. A seeker alone waits for as long as it takes.
      if (q.search && q.members.length < 2) q.end = t + 30 * HZ;
      if (t < q.end) continue;
      if (q.search) {
        this.vote(q);
        continue;
      }
      const late = q.members.filter((id) => !q.ready.has(id));
      const names = late.map((id) => this.actors.get(id)!.p.name).join(', ');
      for (const id of late) {
        this.dequeue(id);
        this.notify(id, 'Hết thời gian chờ nhóm');
      }
      q.search = q.open;
      q.ready.clear();
      q.end = t + 30 * HZ;
      if (!names) continue;
      for (const id of q.members)
        this.notify(id, names + ' chưa sẵn sàng · ' + (q.open ? 'Tìm thêm người' : 'Mở Đồng hành để xác nhận lại'));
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
            guests: r.guests,
            ending: r.ending,
            proof: r.proof(),
          },
        });
      for (const id of [...z.people.keys()]) {
        if (!r.won || expire || !earned.includes(id))
          this.notify(id, (expire ? 'Hết giờ' : wipe ? 'Cả đội đã gục' : 'Chưa đủ công') + ' · ' + again(r.ticket, r.guests.includes(id)));
        this.remove(id);
      }
    }
  }
  clearEvents() {
    for (const r of this.rooms) r.zone.events.length = 0;
  }
}
