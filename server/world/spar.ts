import { heavy, palm, settles, terms, uniform, vigor, type Numbers } from '../../src/world/bouts';
import { freshHero, type Family } from '../../src/world/build';
import { craftsmen, rush, type Calling } from '../../src/world/callings';
import { getUp, goDown } from '../../src/world/downs';
import type { Fighter } from '../../src/world/hits';
import { combos, isDown, moveOf, outOf, posture, second, steadied, warning } from '../../src/world/moves';
import { neutral, HZ, key } from '../../src/world/protocol';
import { court } from '../../src/world/runs';
import { homeOf, pressed } from '../../src/world/skills';
import { beyond, distance, offset, toward, type Point } from '../../src/world/shore';
import {
  ringCenter,
  ringRadius,
  roundTimes,
  warTimes,
  type Banner,
  type Side,
  type Match,
  type DuelView,
} from '../../src/world/versus';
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
  own: Numbers;
  /** The part of a point he has lost already and still shows, because everybody is told whole ones. */
  odd: number;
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
  /** In a room of the arena. Without them he has what everybody of his calling has. */
  numbers?: Numbers;
  /** Whether he knows falls and staggers. */
  falls?: boolean;
};
const alive = (p: Fighter) => p.hp > 0 && !p.dead;
/** So many metres of one tick of a dash the edge may take away before it has stopped it. */
const slip = 0.1;
export class Spar {
  readonly z: Zone;
  /** Who is on the field now. */
  readonly fighters = new Map<string, Contender>();
  /** Who began, in the order of the list of a war. */
  private readonly starters: Contender[];
  private readonly entered: Contender[] = [];
  /** Starters who were gone before the break, while their place waits for the substitute. */
  private readonly gone: [string | undefined, string | undefined] = [undefined, undefined];
  private readonly lost: string[] = [];
  /** The break of a war, in ticks. A duel has none. */
  readonly pause?: { from: number; until: number };
  readonly begins: number;
  readonly center: Point;
  readonly score: [number, number] = [0, 0];
  readonly objectives: [number, number] = [0, 0];
  /** Both have a health of their own, so what counts is the share of it. */
  private readonly shares: boolean;
  end: number;
  result?: Match;
  aborted = false;
  /** For a match that counts for a place. Elsewhere a round is only one if both have dashed, guarded or struck in it, or
   * there is no match. Here every step and every key is enough, and whoever has done nothing at all has given it up:
   * otherwise nobody would have to lose to somebody who looks too strong. */
  strict = false;
  extra = false;
  /** A blow has reached somebody, even if only their guard. */
  private met = false;
  /** Whether blows throw somebody down here, and break his posture: only as long as everybody in it knows that. */
  private falls: boolean;
  constructor(
    readonly id: string,
    members: Entrant[],
    tick: number,
    readonly banner?: Banner,
    areaPreview = false,
    /** The tick at which a further round of a match in the arena begins. In its first one both have shown that they are
     * there, so from here on nothing can be called off any more. */
    private readonly further?: number,
  ) {
    const z = (this.z = new Zone(banner ? 'shore' : 'lake', id, areaPreview));
    z.mobs.clear();
    this.shares = members.every((a) => a.numbers);
    this.falls = members.every((a) => a.falls);
    z.opposed = (viewer, actor) => {
      const a = this.fighters.get(viewer), b = this.fighters.get(actor);
      return !!a && !!b && a.side !== b.side;
    };
    z.t = tick;
    this.begins = further ?? tick + roundTimes.count * HZ;
    this.end = this.begins + (banner ? 2 * warTimes.half + warTimes.rest : this.shares ? roundTimes.round : 120) * HZ;
    if (banner) {
      const from = this.begins + warTimes.half * HZ;
      this.pause = { from, until: from + warTimes.rest * HZ };
    }
    this.center = banner ? court : ringCenter;
    this.starters = members.map((a, i) => this.enter(a, i < (banner ? 2 : 1) ? 0 : 1, banner ? i % 2 : 0));
  }
  private enter(a: Entrant, side: Side, k: number) {
    const h = freshHero(a.name);
    h.presets[0].pair = [a.blade, 'slash'];
    const p = this.z.join(a.id, h, this.spawn(side, k));
    const own = a.numbers ?? uniform(a.calling ?? 'sword');
    p.hp = p.max = own.health;
    p.auto = a.auto;
    p.session = a.session;
    p.calling = a.calling ?? 'sword';
    if (this.falls) p.stats = { ...p.stats, poise: (p.poise = craftsmen[p.calling].poise) };
    // Seen, but worth nothing here.
    p.weapon = a.weapon ?? p.weapon;
    p.face = side ? -Math.PI / 2 : Math.PI / 2;
    const f: Contender = {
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
      own,
      odd: 0,
    };
    this.fighters.set(a.id, f);
    return f;
  }
  /** In a war and in the arena the edge holds a fighter back. At the ring of Băng Hồ whoever steps over it has given up. */
  private get held() {
    return !!this.banner || this.shares;
  }
  /** A match that was one: decided, or given up after the first blow had met somebody. Only that earns a truce. */
  get fought() {
    return !!this.result && (!this.result.forfeited || this.met);
  }
  get resting() {
    return !!this.pause && this.z.t > this.pause.from && this.z.t < this.pause.until;
  }
  /** Who came in for this side, if anybody has. */
  relief(side: Side) {
    return this.entered.find((a) => a.side === side);
  }
  vacant(side: Side) {
    return !!this.gone[side];
  }
  /** The last moment to bring somebody in. */
  get closing() {
    return this.resting && this.z.t + 1 === this.pause!.until;
  }
  private take(id: string) {
    this.fade(this.fighters.get(id)!);
    this.fighters.delete(id);
    this.z.remove(id);
  }
  /** Somebody will not come back. Until the break is over their place waits, if a substitute is signed for the side and
   * nobody else of it is missing. Otherwise it is a concession. */
  lose(id: string) {
    const a = this.fighters.get(id);
    if (
      !a ||
      !this.pause ||
      this.z.t < this.begins ||
      this.z.t >= this.pause.until ||
      !this.banner?.subs?.[a.side] ||
      this.relief(a.side) ||
      this.gone[a.side]
    )
      return this.retire(id);
    this.gone[a.side] = id;
    this.lost.push(id);
    this.take(id);
  }
  /** The substitute comes in, for a place that is empty or for `out`. */
  relieve(a: Entrant, side: Side, out?: string) {
    const left = this.gone[side] ?? out;
    if (!this.resting || !left || this.relief(side)) return false;
    const k = this.starters.findIndex((f) => f.p.id === left) % 2;
    if (this.gone[side]) this.gone[side] = undefined;
    else this.take(left);
    // The second half is about to begin, for both sides with the same rules.
    if (!a.falls) this.falls = false;
    this.entered.push(this.enter(a, side, k));
    return true;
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
    // The time left to play, without the break.
    const ahead = this.pause ? Math.max(0, this.pause.until - Math.max(t, this.pause.from)) : 0;
    return {
      id: this.id,
      war: !!this.banner,
      blade: f.blade,
      opponents: [...this.fighters.values()].filter((a) => a.side !== f.side).map((a) => a.p.id),
      score: this.score,
      side: f.side,
      count: Math.max(0, Math.ceil(((this.resting ? this.pause!.until : this.begins) - t) / HZ)),
      left: Math.max(0, Math.ceil((this.end - t - ahead) / HZ)),
      protection: Math.max(0, Math.ceil((f.shield - t) / HZ)),
      lights: this.lights(),
      respawn: Math.max(0, Math.ceil((f.p.dead - t) / HZ)),
      rest: this.resting ? { gone: this.starters.find((a) => a.p.id === this.gone[f.side])?.p.name } : undefined,
      ...(this.shares && { arena: true as const }),
    };
  }
  /** Before the first count ends nothing is at stake. After that, whoever leaves gives the match to the other side,
   * in a guild war too, or one losing player could undo it for all four. */
  retire(id: string) {
    if (this.z.t < this.begins && !this.further) {
      this.aborted = true;
      return;
    }
    const a = this.fighters.get(id);
    if (a) this.finish(a.side === 0 ? 1 : 0, id);
  }
  /** What goes into the record. Where whole points would hide who was ahead, two more digits tell. */
  private tally(decided: boolean): [number, number] {
    const { score, shares } = this;
    if (!shares || !decided || score[0] !== score[1]) return score;
    const [mine, theirs] = this.starters.map((a) => Math.floor(1e4 * (1 - this.left(a))) / 100);
    return [theirs, mine];
  }
  private finish(winner: Side | null, forfeited?: string) {
    if (this.aborted || this.result) return;
    const members = this.starters;
    const idle = forfeited || this.banner || this.further ? [] : members.filter((a) => !a.joined);
    if (idle.length) {
      const [{ p, side }] = idle;
      if (this.strict && idle.length === 1) {
        [winner, forfeited] = [side ? 0 : 1, p.id];
      } else {
        this.aborted = true;
        return;
      }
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
      score: this.tally(winner !== null && !forfeited),
      winner,
      forfeited,
      ...(idle.length && { idle: true }),
      ...(this.entered.length && {
        subs: this.entered.map(({ p: { id, name, calling }, side }) => ({
          ...{ id, name, side },
          ...(calling !== 'sword' && { calling }),
        })),
      }),
      ...(this.lost.length && { lost: this.lost }),
      duration: Math.max(0, Math.floor((this.z.t - this.begins - this.rested()) / HZ)),
      objectives: this.objectives,
    };
  }
  private rested() {
    return this.pause ? Math.max(0, Math.min(this.z.t, this.pause.until) - this.pause.from) : 0;
  }
  /** Both sides go back to where they began, whole again. The score stays. */
  private halt() {
    for (const a of this.fighters.values()) {
      const { p } = a,
        k = this.starters.indexOf(a) % 2;
      Object.assign(p, this.spawn(a.side, k), { hp: p.max, poise: p.stats.poise, dead: 0, warn: 0, until: 0, endDash: 0, guard: 0 });
      a.odd = 0;
      p.anim = 'idle';
      p.face = a.side ? -Math.PI / 2 : Math.PI / 2;
      this.fade(a);
      a.cast = false;
      a.target = '';
      a.shield = 0;
      this.z.urgent.add(p.id);
    }
  }
  /** Nobody took the empty place. The side that is short concedes, and if both are, nobody has won. */
  private resume() {
    const [a, b] = this.gone;
    if (a && b) this.aborted = true;
    else if (a || b) this.finish(a ? 1 : 0, a ?? b);
  }
  /** Takes his circle off the ground. */
  private fade(a: Contender) {
    if (!a.ring) return;
    this.z.emit('fade', a.ring, undefined, undefined, a.blade, a.p.id).by = 'seal';
    a.ring = undefined;
  }
  /** Until it settles, a rush or a circle follows whom it is meant for. After that he can get out of its way. */
  private aim(a: Contender) {
    const { p, cast } = a,
      { calling } = p,
      left = p.warn - this.z.t;
    if (!cast || calling === 'sword' || left < 0) return;
    const { far } = a.own,
      settle = settles[calling],
      // Whoever has left the match in the meantime is looked for where he was last.
      b = this.fighters.get(a.target)?.p;
    if (calling === 'seal') {
      if (left >= settle) {
        if (b) {
          p.face = toward(p, b);
          p.radius = Math.min(far, distance(p, b));
        }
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
      if (b) {
        p.face = toward(p, b);
        p.radius = Math.min(far, Math.max(0, distance(p, b) - rush.gap)) + palm;
      }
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
  /** The nearest opponent who still stands. In a duel there is nothing to measure. */
  private nearest({ p, side }: Contender) {
    let best: Fighter | undefined;
    for (const b of this.fighters.values())
      if (b.side !== side && alive(b.p) && (!best || distance(p, b.p) < distance(p, best))) best = b.p;
    return best;
  }
  /** Whether a blow at him is about to land, which is when a guard may begin. */
  private warned({ p, side }: Contender) {
    const { t } = this.z;
    for (const b of this.fighters.values())
      if (
        b.side !== side &&
        alive(b.p) &&
        b.p.warn >= t &&
        b.p.warn - t <= 12 &&
        (b.target === p.id || (b.ring && threatened(b.p, p, true)))
      )
        return true;
    return false;
  }
  private prepare(a: Contender) {
    const { p } = a,
      { z } = this,
      t = z.t;
    if (!alive(p)) {
      if (!this.banner || t < p.dead) return;
      Object.assign(p, this.spawn(a.side, 0));
      p.hp = p.max;
      p.poise = p.stats.poise;
      a.odd = p.dead = 0;
      p.anim = 'idle';
      a.shield = t + 10 * HZ;
      p.input = neutral();
    }
    if (!p.session || t - p.lastInput > 15) p.input = neutral();
    const { keys, x, z: dz } = p.input;
    p.input.keys = 0;
    if (t < this.begins || this.resting) return;
    if (keys & key.auto) p.auto = !p.auto;
    getUp(p, t);
    if (t >= p.recoverAt) p.poise = Math.min(p.stats.poise, p.poise + posture.mends);
    const target = this.nearest(a);
    const length = Math.hypot(x, dz);
    if (this.strict && (keys || length > 0.1)) a.joined = true;
    if (keys & key.dash && t >= Math.max(p.dash, outOf(p))) {
      a.joined = true;
      p.dash = t + terms.dash.cooldown;
      p.endDash = t + terms.dash.total;
      p.immune = t + terms.dash.immune;
      p.warn = 0;
      p.until = p.endDash;
      // He looks where he goes, as everywhere else. His own page takes the way of a dash from that.
      if (length > 0.1) p.face = Math.atan2(x, dz);
      a.dash = { x: Math.sin(p.face), z: Math.cos(p.face) };
      p.anim = 'dash';
      z.emit('dash', p);
    }
    if (t < p.endDash) {
      p.x += a.dash.x * 0.32;
      p.z += a.dash.z * 0.32;
    } else if (length > 0.1 && !(p.warn && p.anim === 'rush') && !isDown(p.anim)) {
      const scale = (PLAYER.speed * (p.warn ? a.own.stride : 1)) / HZ / Math.max(length, 1);
      p.x += scale * x;
      p.z += scale * dz;
      if (!p.warn) p.face = Math.atan2(x, dz);
    }
    if (beyond(p, this.center, ringRadius)) {
      if (!this.held) {
        this.retire(p.id);
        return;
      }
      // The rope stops a dash into it, and with it ends the moment in which nothing hits him. Otherwise whoever has it at his
      // back would slip out of every blow and still stand where he can strike. Along it he dashes as anywhere else.
      if (this.shares && t < p.endDash && distance(p, this.center) > ringRadius + slip) p.immune = Math.min(p.immune, t);
      Object.assign(p, offset(this.center, toward(this.center, p), ringRadius));
    }
    if (t >= p.until) p.anim = length > 0.1 ? 'run' : 'idle';
    this.aim(a);
    if (!target || t < p.endDash || isDown(p.anim) || !p.session || t - p.lastInput > 15) return;
    if (keys & key.slash && t - p.lastSlash >= 25 && this.warned(a)) {
      a.joined = true;
      p.guard = t + 12;
      p.lastSlash = t;
      p.warn = 0;
      p.anim = 'guard';
      p.until = t + 15;
      return;
    }
    // Only the first skill of a calling is allowed here, on whichever key it is.
    const asked = pressed(keys, p.calling) === homeOf(p.calling);
    if (p.warn || p.until > t || !(p.auto || asked || keys & key.slash)) return;
    const d = distance(p, target),
      { own } = a,
      cast = asked && d <= own.far && t >= p.cast;
    if (!cast && ((!(keys & key.slash) && (!p.auto || d > own.auto)) || d > own.near)) return;
    a.joined = true;
    a.shield = 0;
    a.target = target.id;
    a.cast = cast;
    p.radius = cast ? own.far : own.reach;
    p.warn = t + warning(cast ? second[p.calling] : combos[p.calling][0]);
    p.until = p.warn + own.recovery;
    p.face = toward(p, target);
    p.anim = cast ? 'cast' : 'slash_1';
    if (cast) p.cast = t + terms.rest;
    this.aim(a);
    z.urgent.add(target.id);
  }
  /** A blow has cost him so much of his posture, or thrown him down, away from there. */
  private shake(b: Contender, sum: number, thrown?: Point) {
    const { p } = b,
      t = this.z.t,
      braced = p.poise > 0;
    p.poise = Math.max(0, p.poise - sum);
    p.recoverAt = t + posture.rests;
    if (t < p.steady || (!thrown && (!braced || p.poise))) return;
    // What he was about to do does not happen.
    if (b.cast && p.warn > t) p.cast -= terms.rest / 2;
    p.warn = p.guard = 0;
    goDown(p, thrown ? 'fall' : 'stagger', t, steadied.match);
    if (thrown) p.face = toward(p, thrown);
  }
  /** Whom this blow would have hit if he had not dashed out of it. */
  private evade({ p, own }: Contender) {
    if (own.refund && p.dash > this.z.t && p.immune > this.z.t) p.dash = Math.max(this.z.t, p.dash - own.refund);
  }
  /** Whole points everywhere but in the arena, where a twentieth more strength has to be felt as a twentieth. */
  private harm({ cast, blade, own }: Contender) {
    const harm = cast ? heavy(own, blade) : own.power;
    return this.shares ? harm : Math.round(harm);
  }
  private left({ p, odd, own }: Contender) {
    return (p.hp - odd) / own.health;
  }
  /** The share of his health that somebody has lost, in whole points. It is a hundred only when none is left, and what a
   * sum of fractions falls short of a point is made up for. */
  private spent(a: Contender) {
    return Math.floor(100 * (1 - this.left(a)) + 1e-6);
  }
  step() {
    if (this.result || this.aborted) return;
    const { z } = this,
      t = ++z.t;
    if (z.urgent.size) z.urgent.clear();
    if (t === this.pause?.until) this.resume();
    if (this.result || this.aborted) return;
    for (const a of this.fighters.values()) this.prepare(a);
    if (t < this.begins || this.result || this.aborted || this.resting) return;
    let damage: Map<Contender, { sum: number; by: Calling; from: Point; fells: boolean }> | undefined;
    for (const a of this.fighters.values()) {
      const { p, ring } = a;
      // Whoever turns to a guard or a dash gives up the circle he was drawing.
      if (ring && (t >= ring.gone || !alive(p) || (p.warn < t && t < ring.gone - 30))) this.fade(a);
      if (p.warn !== t || !alive(p)) continue;
      const near = [...this.fighters.values()].filter(
        (b) =>
          // A circle takes everybody inside.
          (a.ring ? b.side !== a.side : b.p.id === a.target) &&
          alive(b.p) &&
          b.shield <= t &&
          // Whoever is held at the edge can be left a hair outside it by rounding, and must not be safe there.
          (this.held || distance(b.p, this.center) <= ringRadius) &&
          threatened(p, b.p, true),
      );
      const struck = near.filter((b) => b.p.immune <= t);
      for (const b of near) this.evade(b);
      p.warn = 0;
      if (a.ring)
        Object.assign(z.emit('pulse', a.ring, 0, undefined, a.blade, p.id), {
          by: 'seal',
          chained: true,
        });
      for (const b of struck) {
        this.met = true;
        if (!a.cast) z.emit('swing', p, 1, b.p);
        else if (!a.ring) z.emit(p.calling === 'fist' ? 'palm' : 'cast', p, 1, b.p, a.blade);
        if (b.p.guard >= t) {
          z.emit('parry', b.p, 1);
          b.p.dash = t;
          continue;
        }
        damage ??= new Map();
        // A move has one blow here, the last of it. If one of several at once throws him down, he falls away from that one.
        const before = damage.get(b),
          fells = !!moveOf(p)?.fells;
        damage.set(b, { sum: (before?.sum ?? 0) + this.harm(a), by: p.calling, from: before?.fells ? before.from : p, fells: fells || !!before?.fells });
      }
    }
    for (const [b, { sum, by, from, fells }] of damage ?? []) {
      const { p } = b,
        before = p.hp;
      // Rounded, or what is left of a sum of fractions would keep somebody alive.
      const left = Math.max(0, Math.round((before - b.odd - sum) * 1000) / 1000);
      p.hp = Math.ceil(left);
      b.odd = p.hp - left;
      b.lastHit = t;
      // The event is his who is struck. It tells everybody else what struck him.
      const hit = z.emit('hit', p, this.shares ? before - p.hp : sum);
      if (by !== 'sword') hit.by = by;
      if (!p.hp) {
        p.anim = 'death';
        p.warn = 0;
        p.until = p.dead = t + 6 * HZ;
        z.emit('death', p);
      } else if (this.falls) this.shake(b, sum, fells ? from : undefined);
    }
    if (!this.banner) {
      const [a, b] = this.starters;
      const lost = (f: Contender) => (this.shares ? this.spent(f) : vigor.even - f.p.hp);
      this.score[0] = lost(b);
      this.score[1] = lost(a);
      if (t >= this.end || !a.p.hp || !b.p.hp) {
        // Whole points can be alike where the health is not.
        const ahead = this.left(a) - this.left(b);
        this.finish(Math.abs(ahead) < 1e-9 ? null : ahead > 0 ? 0 : 1);
      }
    } else {
      if (t > this.begins && t !== this.pause!.until && (t - this.begins) % (10 * HZ) === 0)
        for (const l of this.lights())
          if (l.owner !== null) {
            this.score[l.owner]++;
            this.objectives[l.owner]++;
          }
      if (t === this.pause!.from) this.halt();
      if (t >= this.end) {
        if (!this.extra && this.score[0] === this.score[1]) {
          this.extra = true;
          this.end = t + warTimes.extra * HZ;
        } else this.finish(this.score[0] === this.score[1] ? null : this.score[0] > this.score[1] ? 0 : 1);
      }
    }
  }
}
