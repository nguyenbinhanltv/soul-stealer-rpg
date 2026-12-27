import { freshHero, type Family } from '../../src/world/build';
import type { Fighter } from '../../src/world/hits';
import { neutral, HZ, key } from '../../src/world/protocol';
import { court } from '../../src/world/runs';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { ringCenter, ringRadius, type Banner, type Side, type Match, type DuelView } from '../../src/world/versus';
import { Zone } from '../../src/world/zone';
import { threatened } from '../../src/world/telegraph';
import { PLAYER } from '../../src/game/config';

type Contender = {
  p: Fighter;
  side: Side;
  target: string;
  blade: Family;
  touch?: boolean;
  cast: boolean;
  shield: number;
  dash: Point;
  lastHit: number;
  joined: boolean;
};
export type Entrant = { id: string; name: string; blade: Family; touch?: boolean; auto: boolean; session: boolean };
const alive = (p: Fighter) => p.hp > 0 && !p.dead;
export class Spar {
  readonly z: Zone;
  readonly fighters = new Map<string, Contender>();
  readonly begins: number;
  readonly center: Point;
  readonly score: [number, number] = [0, 0];
  readonly objectives: [number, number] = [0, 0];
  end: number;
  result?: Match;
  aborted = false;
  extra = false;
  constructor(
    readonly id: string,
    members: Entrant[],
    tick: number,
    readonly banner?: Banner,
  ) {
    const z = (this.z = new Zone(banner ? 'shore' : 'lake', id));
    z.mobs.clear();
    z.t = tick;
    this.begins = tick + 5 * HZ;
    this.end = this.begins + (banner ? 600 : 120) * HZ;
    this.center = banner ? court : ringCenter;
    members.forEach((a, i) => {
      const side: Side = i < (banner ? 2 : 1) ? 0 : 1;
      const h = freshHero(a.name);
      h.presets[0].pair = [a.blade, 'slash'];
      const p = z.join(a.id, h, this.spawn(side, banner ? i % 2 : 0));
      p.hp = p.max = 300;
      p.auto = a.auto;
      p.session = a.session;
      p.face = side ? -Math.PI / 2 : Math.PI / 2;
      this.fighters.set(a.id, {
        p,
        blade: a.blade,
        touch: a.touch,
        side,
        cast: false,
        target: '',
        shield: 0,
        dash: { x: 0, z: 0 },
        lastHit: 0,
        joined: false,
      });
    });
  }
  private spawn(side: Side, k: number) {
    return {
      x: this.center.x + (side ? 1 : -1) * (this.banner ? 9 : 4),
      z: this.center.z + (this.banner ? (k ? 2 : -2) : 0),
    };
  }
  private lights(): DuelView['lights'] {
    if (!this.banner) return [];
    return (this.extra ? [0] : [-5, 5]).map((x) => {
      const point = { x: court.x + x, z: court.z };
      const sides = new Set(
        [...this.fighters.values()].filter((a) => alive(a.p) && a.p.session && distance(a.p, point) <= 3).map((a) => a.side),
      );
      return { ...point, owner: sides.size === 1 ? [...sides][0] : null };
    });
  }
  view(id: string): DuelView {
    const f = this.fighters.get(id)!,
      t = this.z.t;
    return {
      id: this.id,
      war: !!this.banner,
      blade: f.blade,
      opponents: [...this.fighters.values()].filter((a) => a.side !== f.side).map((a) => a.p.id),
      score: this.score,
      side: f.side,
      count: Math.max(0, Math.ceil((this.begins - t) / HZ)),
      left: Math.max(0, Math.ceil((this.end - t) / HZ)),
      protection: Math.max(0, Math.ceil((f.shield - t) / HZ)),
      lights: this.lights(),
      respawn: Math.max(0, Math.ceil((f.p.dead - t) / HZ)),
    };
  }
  /** Before the count ends nothing is at stake. After that, whoever leaves gives the match to the other side,
   * in a guild war too, or one losing player could undo it for all four. */
  retire(id: string) {
    if (this.z.t < this.begins) {
      this.aborted = true;
      return;
    }
    const a = this.fighters.get(id);
    if (a) this.finish(a.side === 0 ? 1 : 0, id);
  }
  private finish(winner: Side | null, forfeited?: string) {
    if (this.aborted || this.result) return;
    const members = [...this.fighters.values()];
    if (!forfeited && !this.banner && !members.every((a) => a.joined)) {
      this.aborted = true;
      return;
    }
    this.result = {
      id: this.id,
      war: !!this.banner,
      guilds: this.banner?.guilds,
      members: members.map((a) => ({ id: a.p.id, name: a.p.name })),
      blades: members.map((a) => a.blade),
      touch: members.map((a) => a.touch ?? null),
      score: this.score,
      winner,
      forfeited,
      duration: Math.floor((this.z.t - this.begins) / HZ),
      objectives: this.objectives,
    };
  }
  private prepare(a: Contender) {
    const { p } = a,
      { z } = this,
      t = z.t;
    if (!alive(p)) {
      if (!this.banner || t < p.dead) return;
      Object.assign(p, this.spawn(a.side, 0));
      p.hp = p.max;
      p.dead = 0;
      p.anim = 'idle';
      a.shield = t + 10 * HZ;
      p.input = neutral();
    }
    if (!p.session || t - p.lastInput > 15) p.input = neutral();
    const { keys, x, z: dz } = p.input;
    p.input.keys = 0;
    if (t < this.begins) return;
    if (keys & key.auto) p.auto = !p.auto;
    const foes = [...this.fighters.values()]
      .filter((b) => b.side !== a.side && alive(b.p))
      .sort((l, r) => distance(p, l.p) - distance(p, r.p));
    const target = foes[0]?.p;
    const length = Math.hypot(x, dz);
    if (keys & key.dash && t >= p.dash) {
      a.joined = true;
      p.dash = t + 3 * HZ;
      p.endDash = t + 11;
      p.immune = t + 15;
      p.warn = 0;
      p.until = p.endDash;
      const angle = length > 0.1 ? Math.atan2(x, dz) : p.face;
      a.dash = { x: Math.sin(angle), z: Math.cos(angle) };
      p.anim = 'dash';
      z.emit('dash', p);
    }
    if (t < p.endDash) {
      p.x += a.dash.x * 0.32;
      p.z += a.dash.z * 0.32;
    } else if (length > 0.1) {
      const scale = (PLAYER.speed * (p.warn ? 0.35 : 1)) / HZ / Math.max(length, 1);
      p.x += scale * x;
      p.z += scale * dz;
      if (!p.warn) p.face = Math.atan2(x, dz);
    }
    if (distance(p, this.center) > ringRadius) {
      if (!this.banner) {
        this.retire(p.id);
        return;
      }
      Object.assign(p, offset(this.center, toward(this.center, p), ringRadius));
    }
    if (t >= p.until) p.anim = length > 0.1 ? 'run' : 'idle';
    if (!target || t < p.endDash || !p.session || t - p.lastInput > 15) return;
    if (
      keys & key.slash &&
      foes.some((b) => b.target === p.id && b.p.warn >= t && b.p.warn - t <= 12) &&
      t - p.lastSlash >= 25
    ) {
      a.joined = true;
      p.guard = t + 12;
      p.lastSlash = t;
      p.warn = 0;
      p.anim = 'guard';
      p.until = t + 15;
      return;
    }
    if (p.warn || p.until > t) return;
    const d = distance(p, target),
      cast = !!(keys & key.cast) && d <= 11 && t >= p.cast;
    if (!cast && ((!(keys & key.slash) && (!p.auto || d > 2.6)) || d > 3.6)) return;
    a.joined = true;
    a.shield = 0;
    a.target = target.id;
    a.cast = cast;
    p.radius = cast ? 11 : 3.1;
    p.warn = t + 40;
    p.until = p.warn + 19;
    p.face = toward(p, target);
    p.anim = cast ? 'cast' : 'slash_1';
    if (cast) p.cast = t + 4 * HZ;
    z.urgent.add(target.id);
  }
  step() {
    if (this.result || this.aborted) return;
    const { z } = this,
      t = ++z.t;
    z.urgent.clear();
    for (const a of this.fighters.values()) this.prepare(a);
    if (t < this.begins || this.result || this.aborted) return;
    const damage = new Map<Contender, number>();
    for (const a of this.fighters.values()) {
      const { p } = a;
      if (p.warn !== t || !alive(p)) continue;
      p.warn = 0;
      const b = this.fighters.get(a.target);
      if (
        !b ||
        b.side === a.side ||
        !alive(b.p) ||
        b.shield > t ||
        b.p.immune > t ||
        // In a war the edge holds a fighter in place, and rounding can leave them a hair outside it.
        (!this.banner && distance(b.p, this.center) > ringRadius) ||
        !threatened(p, b.p, true)
      )
        continue;
      if (a.cast) z.emit('cast', p, 1, b.p, a.blade);
      else z.emit('swing', p, 1, b.p);
      if (b.p.guard >= t) {
        z.emit('parry', b.p, 1);
        b.p.dash = t;
        continue;
      }
      const power = a.cast ? { slash: 22, crush: 27, pierce: 24 }[a.blade] : 11;
      damage.set(b, (damage.get(b) ?? 0) + power);
    }
    for (const [b, d] of damage) {
      const { p } = b;
      p.hp = Math.max(0, p.hp - d);
      b.lastHit = t;
      z.emit('hit', p, d);
      if (!p.hp) {
        p.anim = 'death';
        p.warn = 0;
        p.until = p.dead = t + 6 * HZ;
        z.emit('death', p);
      }
    }
    if (!this.banner) {
      const a = [...this.fighters.values()];
      this.score[0] = 300 - a[1].p.hp;
      this.score[1] = 300 - a[0].p.hp;
      if (t >= this.end || a.some((f) => !f.p.hp))
        this.finish(this.score[0] === this.score[1] ? null : this.score[0] > this.score[1] ? 0 : 1);
    } else {
      if (t > this.begins && (t - this.begins) % (10 * HZ) === 0)
        for (const l of this.lights())
          if (l.owner !== null) {
            this.score[l.owner]++;
            this.objectives[l.owner]++;
          }
      if (t >= this.end) {
        if (!this.extra && this.score[0] === this.score[1]) {
          this.extra = true;
          this.end = t + 60 * HZ;
        } else this.finish(this.score[0] === this.score[1] ? null : this.score[0] > this.score[1] ? 0 : 1);
      }
    }
  }
}
