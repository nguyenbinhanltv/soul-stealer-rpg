import { randomUUID } from 'node:crypto';
import { blocked, reachable, social } from '../../src/world/community';
import { readyToFight, ringCenter, ringRadius, type Banner } from '../../src/world/versus';
import { HZ, neutral, type Frame } from '../../src/world/protocol';
import { distance, origin, offset } from '../../src/world/shore';
import { requireRule, type Family } from '../../src/world/build';
import { craftsmen } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { clearArt, type Zone } from '../../src/world/zone';
import type { Interest } from './interest';
import { Spar } from './spar';
type Seat = { p: Fighter; parked?: Fighter; interest: Interest; frozen: string };
type Arms = { blade: Family; touch?: boolean };
type Offer = Arms & { from: string; until: number };
type Choice = Arms & { key: string; until: number };
export class Versus {
  private fights = new Set<Spar>();
  private active = new Map<string, Spar>();
  private offers = new Map<string, Offer>();
  private flags = new Map<string, Choice>();
  private last = new Map<string, number>();
  private disconnects = new Map<string, number>();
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
      p = a?.p;
    return !!(
      a &&
      p &&
      p.session &&
      p.calling === 'sword' &&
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
      readyToFight(p.hero, Date.now()) &&
      (war
        ? this.world.area === 'shore' && distance(p, origin) < 14
        : this.world.area === 'lake' && distance(p, ringCenter) <= ringRadius)
    );
  }
  view(id: string, f: Frame) {
    const duel = this.active.get(id);
    if (duel) {
      f.duel = duel.view(id);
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
    const banner = p.hero.journey.record.banner;
    if ((this.world.area === 'lake' && distance(p, ringCenter) < 18) || banner) {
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
    for (const [i, o] of this.offers) if (o.from === id) this.offers.delete(i);
  }
  remove(id: string) {
    this.clear(id);
    this.last.delete(id);
    const duel = this.active.get(id);
    if (duel) {
      duel.retire(id);
      this.finish(duel);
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
    requireRule(!duel, 'Đang giao đấu');
    const { calling } = this.seats.get(id)!.p;
    requireRule(calling === 'sword', craftsmen[calling].name + ' chưa vào giao đấu được');
    const t = this.world.t,
      war = arg.startsWith('vs:war:');
    requireRule(
      this.free(id, war),
      war ? 'Tập hợp tại Bến Đèn' : 'Cần tài khoản đã liên kết, ở trong bãi, xuống thú và hết bảo hộ',
    );
    const m = /^vs:(open|war|invite|accept):(slash|crush|pierce)(?::([a-f0-9-]{1,36}))?(?::(touch|desk))?$/.exec(arg);
    requireRule(m, 'Chọn họ kiếm');
    const p = this.seats.get(id)!.p,
      arms: Arms = { blade: m[2] as Family, touch: m[4] ? m[4] === 'touch' : undefined };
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
    requireRule(who && who !== id && compatible(who, m[1] === 'accept'), 'Không thể giao đấu với kiếm sĩ này');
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
  private start(ids: string[], arms: Arms[], w?: Banner) {
    const match = new Spar(
      w?.id ?? randomUUID(),
      ids.map((id, i) => {
        const p = this.seats.get(id)!.p;
        const { blade, touch } = arms[i];
        return { id, name: p.name, blade, touch, auto: p.auto, session: true };
      }),
      this.world.t,
      w,
    );
    this.fights.add(match);
    for (const id of ids) {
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
      if (!w) this.world.spectators.set(id, a.p);
    }
  }
  private finish(r: Spar) {
    if (!this.fights.delete(r)) return;
    if (r.result && !r.aborted) this.world.settlements.push({ grants: {}, match: r.result });
    for (const [id, member] of r.fighters) {
      this.active.delete(id);
      this.world.spectators.delete(id);
      this.disconnects.delete(id);
      const a = this.seats.get(id);
      if (!a?.parked) continue;
      const p = a.parked;
      p.session = a.p.session;
      p.auto = a.p.auto;
      p.latency = a.p.latency;
      a.p = p;
      a.parked = undefined;
      a.interest.clear();
      if (!r.banner) Object.assign(p, offset(ringCenter, member.side ? 1.57 : -1.57, 14));
      p.immune = this.world.t + 10 * HZ;
      p.input = neutral();
      p.hitAt = 0;
      p.slashUntil = p.castUntil = -1;
      this.world.people.set(id, p);
      if (r.aborted) this.tell(id, 'Trận đã hủy · Không tính kết quả');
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
    for (const r of this.fights) {
      const ids = [...r.fighters.keys()];
      for (const id of ids) {
        const c = this.seats.get(id),
          h = c?.parked?.hero;
        // Blocking an opponent ends the match at once, as a concession by whoever did it.
        if (h && social(h)?.blocks.some((p) => ids.includes(p.id))) {
          r.retire(id);
          break;
        }
        if (
          !c ||
          !h ||
          !readyToFight(h, Date.now()) ||
          ids.some((who) => {
            const b = this.seats.get(who)?.parked?.hero;
            return !b || blocked(h, id, b, who);
          })
        ) {
          r.aborted = true;
          break;
        }
        if (c.p.session) this.disconnects.delete(id);
        else {
          const start = this.disconnects.get(id) ?? this.world.t;
          this.disconnects.set(id, start);
          if (this.world.t - start >= 30 * HZ) r.retire(id);
        }
      }
      r.step();
      for (const id of r.z.urgent) this.world.urgent.add(id);
      if (r.aborted || r.result) this.finish(r);
    }
  }
}
