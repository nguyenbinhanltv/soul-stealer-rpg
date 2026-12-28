import { bouts, grave, palm, settles } from '../../src/world/bouts';
import { freshHero, type Family } from '../../src/world/build';
import { rush, type Calling } from '../../src/world/callings';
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
  /** Where the circle of an array master lies, and when it is taken off the ground. */
  ring?: Point & { gone: number };
};
export type Entrant = {
  id: string;
  name: string;
  blade: Family;
  calling?: Calling;
  weapon?: Fighter['weapon'];
  touch?: boolean;
  auto: boolean;
  session: boolean;
};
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
    areaPreview = false,
  ) {
    const z = (this.z = new Zone(banner ? 'shore' : 'lake', id, areaPreview));
    z.mobs.clear();
    if (areaPreview) z.opposed = (viewer, actor) => {
      const a = this.fighters.get(viewer), b = this.fighters.get(actor);
      return !!a && !!b && a.side !== b.side;
    };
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
      p.calling = a.calling ?? 'sword';
      // Seen, but worth nothing here.
      p.weapon = a.weapon ?? p.weapon;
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
      ...(members.some((a) => a.p.calling !== 'sword') && {
        callings: members.map((a) => a.p.calling),
      }),
      touch: members.map((a) => a.touch ?? null),
      score: this.score,
      winner,
      forfeited,
      duration: Math.floor((this.z.t - this.begins) / HZ),
      objectives: this.objectives,
    };
  }
  /** Until it settles, a rush or a circle follows whom it is meant for. After that he can get out of its way. */
  private aim(a: Contender) {
    const { p, cast } = a,
      { calling } = p,
      left = p.warn - this.z.t;
    if (!cast || calling === 'sword' || left < 0) return;
    const { far } = bouts[calling],
      settle = settles[calling],
      b = this.fighters.get(a.target)!.p;
    if (calling === 'seal') {
      if (left >= settle) {
        p.face = toward(p, b);
        p.radius = Math.min(far, distance(p, b));
        if (left > settle) return;
        a.ring = { ...offset(p, p.face, p.radius), gone: p.warn + 30 };
        p.anim = 'inscribe';
        this.z.emit('cast', p, 1, a.ring, a.blade);
      }
      // She may walk on, the circle does not.
      p.face = toward(p, a.ring!);
      p.radius = distance(p, a.ring!);
      return;
    }
    if (left >= settle) {
      p.face = toward(p, b);
      p.radius = Math.min(far, Math.max(0, distance(p, b) - rush.gap)) + palm;
      if (left > settle) return;
      p.anim = 'rush';
      this.z.emit('rush', p, undefined, offset(p, p.face, p.radius - palm));
      return;
    }
    // What is left of the way, over what is left of the time.
    const step = (p.radius - palm) / (left + 1);
    Object.assign(p, offset(p, p.face, step));
    p.radius -= step;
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
    } else if (length > 0.1 && !(p.warn && p.anim === 'rush')) {
      const scale = (PLAYER.speed * (p.warn ? bouts[p.calling].stride : 1)) / HZ / Math.max(length, 1);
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
    this.aim(a);
    if (!target || t < p.endDash || !p.session || t - p.lastInput > 15) return;
    if (
      keys & key.slash &&
      foes.some((b) => (b.target === p.id || (b.ring && threatened(b.p, p, true))) && b.p.warn >= t && b.p.warn - t <= 12) &&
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
      own = bouts[p.calling],
      cast = !!(keys & key.cast) && d <= own.far && t >= p.cast;
    if (!cast && ((!(keys & key.slash) && (!p.auto || d > own.auto)) || d > own.near)) return;
    a.joined = true;
    a.shield = 0;
    a.target = target.id;
    a.cast = cast;
    p.radius = cast ? own.far : own.reach;
    p.warn = t + 40;
    p.until = p.warn + 19;
    p.face = toward(p, target);
    p.anim = cast ? 'cast' : 'slash_1';
    if (cast) p.cast = t + 4 * HZ;
    this.aim(a);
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
      const { p, ring } = a;
      // Whoever turns to a guard or a dash gives up the circle he was drawing.
      if (ring && (t >= ring.gone || !alive(p) || (p.warn < t && t < ring.gone - 30))) {
        z.emit('fade', ring, undefined, undefined, a.blade, p.id).by = 'seal';
        a.ring = undefined;
      }
      if (p.warn !== t || !alive(p)) continue;
      const struck = [...this.fighters.values()].filter(
        (b) =>
          // A circle takes everybody inside.
          (a.ring ? b.side !== a.side : b.p.id === a.target) &&
          alive(b.p) &&
          b.shield <= t &&
          b.p.immune <= t &&
          // In a war the edge holds a fighter in place, and rounding can leave them a hair outside it.
          (this.banner || distance(b.p, this.center) <= ringRadius) &&
          threatened(p, b.p, true),
      );
      p.warn = 0;
      if (a.ring)
        Object.assign(z.emit('pulse', a.ring, 0, undefined, a.blade, p.id), {
          by: 'seal',
          chained: true,
        });
      for (const b of struck) {
        if (!a.cast) z.emit('swing', p, 1, b.p);
        else if (!a.ring) z.emit(p.calling === 'fist' ? 'palm' : 'cast', p, 1, b.p, a.blade);
        if (b.p.guard >= t) {
          z.emit('parry', b.p, 1);
          b.p.dash = t;
          continue;
        }
        damage.set(
          b,
          (damage.get(b) ?? 0) + (a.cast ? Math.round(grave[a.blade] * bouts[p.calling].force) : bouts[p.calling].power),
        );
      }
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
