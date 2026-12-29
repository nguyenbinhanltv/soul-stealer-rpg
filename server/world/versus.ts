import { randomUUID } from 'node:crypto';
import { blocked, canHoldLamp, reachable, social } from '../../src/world/community';
import { readyToFight, ringCenter, ringRadius, type Banner, type Side } from '../../src/world/versus';
import { HZ, neutral, type Frame } from '../../src/world/protocol';
import { distance, origin, offset } from '../../src/world/shore';
import { requireRule, type Family } from '../../src/world/build';
import { enabled } from '../../src/world/journey';
import type { Fighter } from '../../src/world/hits';
import { clearArt, type Zone } from '../../src/world/zone';
import type { Interest } from './interest';
import { Spar, type Entrant } from './spar';
type Seat = { p: Fighter; parked?: Fighter; interest: Interest; frozen: string };
type Arms = { blade: Family; touch?: boolean };
type Offer = Arms & { from: string; until: number };
type Choice = Arms & { key: string; until: number };
/** A substitute who stands ready at the dock. */
type Bench = Arms & { match: Spar; side: Side };
export class Versus {
  private fights = new Set<Spar>();
  private active = new Map<string, Spar>();
  private offers = new Map<string, Offer>();
  private flags = new Map<string, Choice>();
  private last = new Map<string, number>();
  private disconnects = new Map<string, number>();
  private bench = new Map<string, Bench>();
  constructor(
    private world: Zone,
    private seats: Map<string, Seat>,
    private tell: (id: string, note: string) => void,
    private busyElsewhere: (id: string) => boolean = () => false,
  ) {}
  playing(id: string) {
    return this.active.has(id);
  }
  get busy() {
    return this.fights.size > 0;
  }
  zone(id: string) {
    return this.active.get(id)?.z;
  }
  private free(id: string, war = false) {
    const a = this.seats.get(id),
      p = a?.p,
      guild = war && p && social(p.hero)?.guild,
      now = Date.now();
    return !!(
      a &&
      p &&
      p.session &&
      !a.frozen &&
      !this.busyElsewhere(id) &&
      !a.parked &&
      !p.dead &&
      p.hp > 0 &&
      !p.trip &&
      !p.walk &&
      !p.mounted &&
      p.combat <= this.world.t &&
      p.train <= this.world.t &&
      readyToFight(p.hero, now) &&
      (war
        ? guild && canHoldLamp(guild, now) && this.world.area === 'shore' && distance(p, origin) < 14
        : this.world.area === 'lake' && distance(p, ringCenter) <= ringRadius)
    );
  }
  /** The war this one may come into, if it is on. */
  private reserve(id: string): [Spar, Side] | undefined {
    for (const r of this.fights) {
      const side = r.banner?.subs?.indexOf(id) ?? -1;
      if (side >= 0 && !r.relief(side as Side)) return [r, side as Side];
    }
  }
  private onBench(id: string, b: Bench) {
    return this.free(id, true) && social(this.seats.get(id)!.p.hero)?.guild?.id === b.match.banner!.guilds[b.side];
  }
  /** The bench is swept once a tick. Whoever stands on it may have borrowed a set or gone offline since then. */
  private ready(r: Spar, side: Side) {
    return [...this.bench].find(([id, b]) => b.match === r && b.side === side && this.onBench(id, b))?.[0];
  }
  view(id: string, f: Frame) {
    const duel = this.active.get(id);
    if (duel) {
      f.duel = duel.view(id);
      const next = f.duel.rest && !duel.relief(f.duel.side) && this.ready(duel, f.duel.side);
      if (next) f.duel.rest!.bench = this.seats.get(next)?.p.name;
      f.dead = 0;
      f.combat = true;
      f.petHint = undefined;
      f.online = duel.fighters.size;
      return f;
    }
    const p = this.seats.get(id)?.p;
    if (!p?.hero.journey?.record || !p.hero.journey.active || !p.hero.journey.features.includes('pvp')) return f;
    const invite = this.offers.get(id),
      name = invite && this.seats.get(invite.from)?.p.name;
    const out = [...this.offers.entries()].find(([, o]) => o.from === id);
    const banner = p.hero.journey.record.banner,
      sub = this.reserve(id)?.[0];
    if (sub && sub.z.t < sub.pause!.until)
      f.challenge = {
        peers: [],
        sub: { ready: this.bench.has(id), left: Math.max(0, Math.ceil((sub.pause!.from - sub.z.t) / HZ)) },
      };
    else if ((this.world.area === 'lake' && distance(p, ringCenter) < 18) || banner) {
      const missing = banner?.squads.flat().filter((i) => this.flags.get(i)?.key !== banner.id) ?? [],
        here = missing.filter((i) => this.seats.get(i)?.p.session);
      f.challenge = {
        from: name && invite ? { id: invite.from, name } : undefined,
        out: out ? this.seats.get(out[0])?.p.name : undefined,
        flag: this.flags.has(id),
        ready: banner ? banner.squads.flat().length - missing.length : undefined,
        waiting: banner ? here.map((i) => this.seats.get(i)!.p.name) : undefined,
        away: banner ? missing.length - here.length : undefined,
        peers:
          this.world.area === 'lake'
            ? [...this.seats.entries()]
                .filter(([who, b]) => who !== id && this.free(who) && reachable(p.hero, id, b.p.hero, who))
                .map(([id, c]) => ({ id, name: c.p.name }))
            : [],
      };
    }
    return f;
  }
  private clear(id: string) {
    this.flags.delete(id);
    this.offers.delete(id);
    this.bench.delete(id);
    for (const [i, o] of this.offers) if (o.from === id) this.offers.delete(i);
  }
  remove(id: string) {
    this.clear(id);
    this.last.delete(id);
    const duel = this.active.get(id);
    if (duel) this.lose(duel, id);
  }
  /** Somebody is gone for good. The match goes on only if a substitute may still take the place. */
  private lose(r: Spar, id: string) {
    const side = r.fighters.get(id)!.side;
    r.lose(id);
    if (r.aborted || r.result) return this.finish(r);
    this.release(r, id, side);
    for (const mate of [...r.fighters].filter(([, a]) => a.side === side).map(([who]) => who))
      this.tell(mate, 'Đội thiếu một người · Người thay vào khi nghỉ giữa hiệp');
    const sub = r.banner!.subs![side]!;
    if (this.seats.has(sub)) this.tell(sub, 'Đội bạn thiếu người · Mở Tranh đèn để đứng chờ vào thay');
  }
  /** The region stops, for a new release or with the feature switched off. Nobody loses or wins by that. */
  close() {
    for (const r of [...this.fights]) {
      r.aborted = true;
      this.finish(r, true);
    }
  }
  action(id: string, arg: string, party: string[]) {
    const duel = this.active.get(id);
    if (arg === 'vs:leave') {
      if (duel) {
        duel.retire(id);
        this.finish(duel);
      } else this.clear(id);
      return;
    }
    if (arg === 'vs:yield') {
      const side = duel?.fighters.get(id)?.side,
        next = duel?.resting && this.ready(duel, side!);
      const done = next && this.relieve(duel!, side!, next, id);
      requireRule(done, 'Chỉ nhường chỗ khi nghỉ giữa hiệp và có người chờ thay');
      return;
    }
    requireRule(!duel, 'Đang giao đấu');
    const t = this.world.t,
      waits = arg.startsWith('vs:sub:'),
      war = waits || arg.startsWith('vs:war:');
    requireRule(
      this.free(id, war),
      war ? 'Tập hợp tại Bến Đèn' : 'Cần tài khoản đã liên kết, ở trong bãi, xuống thú và hết bảo hộ',
    );
    const order = /^vs:(open|war|sub|invite|accept):(slash|crush|pierce)(?::([a-f0-9-]{1,36}))?(?::(touch|desk))?$/;
    const m = order.exec(arg);
    requireRule(m, 'Chọn họ kiếm');
    const p = this.seats.get(id)!.p,
      arms: Arms = { blade: m[2] as Family, touch: m[4] ? m[4] === 'touch' : undefined };
    if (waits) {
      const [match, side] = this.reserve(id) ?? [];
      requireRule(match && match.z.t < match.pause!.until, 'Trận chưa mở hoặc đã qua giờ thay người');
      requireRule(
        p.hero.journey!.friends?.guild?.id === match.banner!.guilds[side!] && !this.quarrel(match, id),
        'Không thể vào trận này',
      );
      this.clear(id);
      this.bench.set(id, { match, side: side!, ...arms });
      return;
    }
    if (war) {
      const w = p.hero.journey!.record!.banner;
      requireRule(
        w && w.squads.flat().length === 4 && w.confirmed && Date.now() >= w.at && Date.now() < w.at + 90000,
        'Chờ giờ hẹn và đủ cả hai đội',
      );
      const ids = w.squads.flat();
      this.flags.set(id, { key: w.id, until: t + 90 * HZ, ...arms });
      if (ids.every((i) => this.flags.get(i)?.key === w.id)) {
        requireRule(
          ids.every((i, k) => {
            const h = this.seats.get(i)?.p.hero;
            return (
              h &&
              this.free(i, true) &&
              h.journey?.record?.banner?.id === w.id &&
              h.journey.friends?.guild?.id === w.guilds[k < 2 ? 0 : 1]
            );
          }),
          'Chưa đủ đội hình',
        );
        this.start(
          ids,
          ids.map((i) => this.flags.get(i)!),
          w,
        );
      }
      return;
    }
    // Closing invitations stops new ones. It does not stop an answer to one's own invitation or flag.
    const compatible = (who: string, open = false) => {
      const b = this.seats.get(who)?.p;
      return !!(
        b &&
        !party.includes(who) &&
        this.free(who) &&
        (open ? !blocked(p.hero, id, b.hero, who) : reachable(p.hero, id, b.hero, who))
      );
    };
    if (m[1] === 'open') {
      this.clear(id);
      const rival = [...this.flags.keys()].find((k) => this.flags.get(k)?.key === 'open' && compatible(k, true));
      if (!rival) this.flags.set(id, { key: 'open', ...arms, until: t + 60 * HZ });
      else this.start([id, rival], [arms, this.flags.get(rival)!]);
      return;
    }
    const who = m[3];
    requireRule(!who || !party.includes(who), 'Cùng tổ không thể tỉ thí · Rời nhóm trước');
    requireRule(who && who !== id && compatible(who, m[1] === 'accept'), 'Không thể giao đấu với người này');
    if (m[1] === 'accept') {
      const o = this.offers.get(id);
      requireRule(o && o.from === who && o.until > t, 'Lời mời đã hết');
      this.start([who, id], [o, arms]);
    } else {
      requireRule(
        !this.offers.has(who) && t - (this.last.get(id) ?? -10000) >= 10 * HZ,
        'Đã có lời mời hoặc cần chờ 10 giây',
      );
      this.clear(id);
      this.offers.set(who, { from: id, until: t + 30 * HZ, ...arms });
      this.last.set(id, t);
      this.tell(who, p.name + ' mời tranh đèn · Mở Đồng hành');
    }
  }
  /** Somebody of the world on the way into a match. */
  private entrant(id: string, { blade, touch }: Arms): Entrant {
    const { name, calling, weapon, auto } = this.seats.get(id)!.p;
    return { id, name, blade, touch, calling, weapon, auto, session: true };
  }
  private start(ids: string[], arms: Arms[], w?: Banner) {
    const match = new Spar(
      w?.id ?? randomUUID(),
      ids.map((id, i) => this.entrant(id, arms[i])),
      this.world.t,
      w,
      this.world.areaPreview,
      ids.every((id) => enabled(this.seats.get(id)!.p.hero, 'falls')),
    );
    this.fights.add(match);
    for (const id of ids) this.sit(match, id);
    for (const id of w?.subs ?? [])
      if (id && this.seats.has(id)) this.tell(id, 'Trận giữ đèn đã mở · Mở Tranh đèn để đứng chờ vào thay');
  }
  /** Takes somebody out of the world and into the match. */
  private sit(match: Spar, id: string) {
    const a = this.seats.get(id)!;
    this.clear(id);
    this.active.set(id, match);
    this.world.remove(id);
    a.parked = a.p;
    a.parked.input = neutral();
    clearArt(a.parked);
    a.p = match.z.people.get(id)!;
    a.p.latency = a.parked.latency;
    a.interest.clear();
    if (!match.banner) this.world.spectators.set(id, a.p);
  }
  /** Gives the place in the world back. */
  private release(r: Spar, id: string, side: Side, home = false) {
    this.active.delete(id);
    this.world.spectators.delete(id);
    this.disconnects.delete(id);
    const a = this.seats.get(id);
    if (!a?.parked) return;
    const p = a.parked;
    p.session = a.p.session;
    p.auto = a.p.auto;
    p.latency = a.p.latency;
    a.p = p;
    a.parked = undefined;
    a.interest.clear();
    const angle = side ? 1.57 : -1.57;
    if (home) Object.assign(p, offset(origin, angle, 2));
    else if (!r.banner) Object.assign(p, offset(ringCenter, angle, 14));
    p.immune = this.world.t + 10 * HZ;
    p.input = neutral();
    p.hitAt = 0;
    p.slashUntil = p.castUntil = -1;
    this.world.people.set(id, p);
  }
  private quarrel(r: Spar, id: string) {
    const h = this.seats.get(id)?.p.hero;
    return [...r.fighters.keys()].some((who) => {
      const b = this.seats.get(who)?.parked?.hero;
      return !h || !b || blocked(h, id, b, who);
    });
  }
  /** Brings the substitute in, for an empty place or for `out`. */
  private relieve(r: Spar, side: Side, id: string, out?: string) {
    const { p } = this.seats.get(id)!;
    if (this.quarrel(r, id) || !r.relieve(this.entrant(id, this.bench.get(id)!), side, out)) return false;
    if (out && !r.fighters.has(out)) {
      this.release(r, out, side);
      this.tell(out, 'Đã nhường chỗ cho ' + p.name);
    }
    this.sit(r, id);
    for (const who of r.fighters.keys()) this.tell(who, p.name + ' vào sân');
    return true;
  }
  private finish(r: Spar, home = false) {
    if (!this.fights.delete(r)) return;
    if (r.result && !r.aborted) this.world.settlements.push({ grants: {}, match: r.result });
    for (const [id, b] of this.bench) if (b.match === r) this.bench.delete(id);
    for (const [id, { side }] of r.fighters) {
      this.release(r, id, side, home);
      if (r.aborted) this.tell(id, 'Trận đã hủy · Không tính kết quả');
    }
  }
  /** During the break: an empty place at once, that of somebody without a connection at its very end. */
  private fill(r: Spar) {
    for (const side of [0, 1] as const) {
      const next = this.ready(r, side);
      if (!next || r.relief(side)) continue;
      const away = [...r.fighters].find(([id, a]) => a.side === side && !this.seats.get(id)?.p.session)?.[0];
      if (r.vacant(side) || (r.closing && away)) this.relieve(r, side, next, r.vacant(side) ? undefined : away);
    }
  }
  clearEvents() {
    for (const r of this.fights) r.z.events.length = 0;
  }
  step() {
    for (const [id, f] of this.flags) if (f.until <= this.world.t || !this.free(id, f.key !== 'open')) this.clear(id);
    for (const [id, o] of this.offers)
      if (
        o.until <= this.world.t ||
        !this.free(id) ||
        !this.free(o.from) ||
        blocked(this.seats.get(o.from)!.p.hero, o.from, this.seats.get(id)!.p.hero, id)
      )
        this.offers.delete(id);
    for (const [id, b] of this.bench) if (!this.onBench(id, b)) this.clear(id);
    for (const r of [...this.fights]) {
      const ids = [...r.fighters.keys()];
      let home = false;
      // Look at both sides before adjudicating. When blocks arrive together there is no unique conceding player.
      const blockers = ids.filter((id) => {
        const h = this.seats.get(id)?.parked?.hero;
        return h && social(h)?.blocks.some((p) => ids.includes(p.id));
      });
      if (blockers.length === 1) r.retire(blockers[0]);
      else if (blockers.length > 1) r.aborted = true;
      for (const id of ids) {
        if (r.aborted || r.result) break;
        const c = this.seats.get(id),
          h = c?.parked?.hero;
        if (!c || !h || !readyToFight(h, Date.now())) {
          r.aborted = true;
          // Switched off in the middle of the match.
          home = !!h && !enabled(h, 'pvp');
          break;
        }
        if (c.p.session) this.disconnects.delete(id);
        else {
          const start = this.disconnects.get(id) ?? this.world.t;
          this.disconnects.set(id, start);
          if (this.world.t - start >= 30 * HZ) {
            this.lose(r, id);
            break;
          }
        }
      }
      r.step();
      for (const id of r.z.urgent) this.world.urgent.add(id);
      if (r.aborted || r.result) this.finish(r, home);
      else if (r.resting) this.fill(r);
    }
  }
}
