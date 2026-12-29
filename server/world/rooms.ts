import { blocked } from '../../src/world/community';
import { crowded, type Grade } from '../../src/world/hunts';
import { ticketFor, type Dungeon, type Outing, type Role } from '../../src/world/runs';
import type { Fighter } from '../../src/world/hits';
import { HZ, neutral, type Frame } from '../../src/world/protocol';
import { requireRule } from '../../src/world/rules';
import { type Saying, type Word, say } from '../../src/world/say';
import { distance, origin, type Point } from '../../src/world/shore';
import { clearArt, equip, type Settlement, type Zone } from '../../src/world/zone';
import { dungeon, hunting, type Goal } from './goals';
import type { Interest } from './interest';

type Actor = { p: Fighter; parked?: Fighter; interest: Interest; frozen: string };
/** How somebody's time in a room is over: out of time, all fallen, gone by choice or cut off, or with everything won. */
export type Ending = 'late' | 'fallen' | 'left' | 'won';
/** A place of their own for the few who went through its door together. */
export interface Room {
  readonly kind: Outing['kind'];
  readonly zone: Zone;
  readonly members: readonly string[];
  readonly deadline: number;
  readonly won: boolean;
  /** Where each of them comes in. */
  door(i: number): Point;
  view(id: string): Outing;
  choose?(p: Fighter, choice: string): void;
  /** What has been won on this tick and has to be written down. Asked for once a tick. */
  settle(late: boolean): Partial<Settlement> | undefined;
  /** The last word to somebody, if there is one. */
  farewell(id: string, how: Ending): Saying[];
}
type Queue = {
  goal: Goal;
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
  private rooms = new Set<Room>();
  private active = new Map<string, Room>();
  private disconnected = new Map<string, number>();
  private duty = new Map<string, Role>();
  /** The region is short of time as it is. */
  pressed = false;
  constructor(
    private z: Zone,
    private actors: Map<string, Actor>,
    private notify: (id: string, msg: Word) => void,
    /** How many hunts may be under way at once. */
    private hunts: number,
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
    return this.active.get(id)?.members.filter((i) => i !== id);
  }
  view(id: string, frame: Frame) {
    const q = this.queues.get(id);
    if (q) {
      frame.lobby = {
        ...q.goal.shown,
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
    }
    const r = this.active.get(id);
    if (r) {
      const run = (frame.run = r.view(id));
      if (run.kind !== 'hunt') run.role = this.duty.get(id);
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
          x.goal.key === q.goal.key &&
          x.language !== q.language &&
          x.members.length < 4 &&
          this.compatible([...x.members, id]),
      )
    );
  }
  get hunting() {
    return [...this.rooms].filter((r) => r.kind === 'hunt').length;
  }
  /** The hunts have a limit of their own, so that they never take the time of the shore. Dungeons are not counted. */
  private full(goal: Goal) {
    return goal.shown.kind === 'hunt' && (this.pressed || this.hunting >= this.hunts);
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
    for (const id of q.members) this.notify(id, q.goal.prompt);
  }
  /** The last free room went while they were voting. All of them are told, and may try again. */
  private putOff(q: Queue) {
    q.ready.clear();
    q.end = this.z.t + 30 * HZ;
    for (const id of q.members) this.notify(id, crowded);
  }
  private launch(q: Queue) {
    const members = [...q.members],
      now = Date.now();
    for (const id of members) {
      const c = this.actors.get(id);
      requireRule(c && this.viable(id) && !q.goal.refusal(c.p.hero), 'Cả đội cần ở Bến Đèn, ngoài giao tranh');
    }
    requireRule(this.compatible(members), 'Không thể ghép nhóm này');
    if (this.full(q.goal)) return this.putOff(q);
    const party = members.map((id) => ({ id, hero: this.actors.get(id)!.p.hero })),
      { room, entry } = q.goal.open(party, this.z.t, this.z.areaPreview, now);
    this.rooms.add(room);
    for (const [i, id] of members.entries()) {
      const c = this.actors.get(id)!,
        p = c.p;
      this.queues.delete(id);
      this.active.set(id, room);
      if (members.length > 1 && q.goal.duties) this.duty.set(id, q.roles.get(id) ?? 'blade');
      p.input = neutral();
      p.mounted = false;
      p.walk = undefined;
      p.hitAt = 0;
      p.slashUntil = p.castUntil = -1;
      clearArt(p);
      this.z.remove(id);
      c.parked = p;
      const a = room.zone.join(id, p.hero, room.door(i));
      c.p = a;
      a.auto = p.auto;
      a.latency = p.latency;
      a.lastInput = this.z.t;
      c.interest.clear();
    }
    this.z.settlements.push({ grants: {}, ...entry });
  }
  action(id: string, arg: string, party: string[]) {
    const room = this.active.get(id),
      q = this.queues.get(id);
    if (arg === 'run:leave') {
      const word = room?.farewell(id, 'left');
      if (word?.length) this.notify(id, word);
      this.remove(id);
      return;
    }
    if (room) {
      if (room.choose && (arg === 'run:boat' || arg === 'run:bell')) room.choose(this.actors.get(id)!.p, arg.slice(4));
      else this.notify(id, room.kind === 'hunt' ? 'Đang trong ải săn' : 'Đang trong phụ bản');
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
    const m =
      /^run:(kiln|palace):(0|1):(solo|party|seek):(lead|blade|cover):(vi|sign)$/.exec(arg) ??
      /^run:(hunt):([012]):(solo|party|seek)$/.exec(arg);
    requireRule(m && this.z.area === 'shore', 'Hãy trở về Bến Đèn');
    const [, what, level, mode, role = 'blade', language = ''] = m as (string | undefined)[];
    const members = mode === 'party' ? [...party] : [id];
    requireRule(
      members[0] === id && members.length <= 4 && new Set(members).size === members.length,
      'Trưởng nhóm mời cả đội',
    );
    const goal = what === 'hunt' ? hunting(Number(level) as Grade) : this.dungeon(id, what as Dungeon, level === '1');
    requireRule(!this.full(goal), crowded);
    for (const who of members) {
      const c = this.actors.get(who);
      requireRule(c && this.viable(who) && !this.occupied(who), 'Tập hợp tại Bến Đèn, ngoài giao tranh');
      const why = goal.refusal(c.p.hero);
      requireRule(!why, why && say('refusals.mateRefused', { name: { id: who, name: c.p.name }, why }));
    }
    requireRule(this.compatible(members), 'Không thể ghép nhóm này');
    const search = mode === 'seek';
    const open = search
      ? [...this.queues.values()].filter(
          (x) =>
            x.search &&
            x.goal.key === goal.key &&
            x.language === language &&
            x.members.length < 4 &&
            this.compatible([...x.members, id]),
        )
      : [];
    // A group that still misses this role comes first. Nobody is turned away over a role.
    let group = open.find((x) => ![...x.roles.values()].includes(role as Role)) ?? open[0];
    if (!group)
      group = {
        goal,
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
    group.roles.set(id, role as Role);
    for (const who of members) {
      this.queues.set(who, group);
      group.since.set(who, this.z.t);
      if (who !== id) this.notify(who, goal.prompt);
    }
    if (search && group.members.length === 4) this.vote(group);
    if (mode === 'solo') this.launch(group);
  }
  /** The next stage of somebody in a dungeon, at the difficulty its checkpoint was won on. */
  private dungeon(id: string, kind: Dungeon, hard: boolean) {
    const saved = ticketFor(this.actors.get(id)!.p.hero, kind, Date.now());
    requireRule(!saved || saved.hard === hard, 'Điểm lưu ở độ khó khác');
    return dungeon(kind, saved?.step ?? 0, hard);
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
      if (!q.members.some((id) => q.goal.owns(this.actors.get(id)!.p.hero, Date.now())))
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
      const late = t >= r.deadline,
        due = r.settle(late);
      if (due) this.z.settlements.push({ grants: {}, ...due });
      // Asked after that: a stage cleared on this very tick has lifted whoever fell on it.
      const fallen = [...z.people.values()].every((p) => p.hp <= 0);
      if (!r.won && !late && !fallen) continue;
      for (const id of [...z.people.keys()]) {
        const word = r.farewell(id, late ? 'late' : fallen ? 'fallen' : 'won');
        if (word.length) this.notify(id, word);
        this.remove(id);
      }
    }
  }
  clearEvents() {
    for (const r of this.rooms) r.zone.events.length = 0;
  }
}
