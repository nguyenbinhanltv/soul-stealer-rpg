import { guardTicks, heavy, palm, settles, terms, uniform, vigor, type Numbers } from '../../src/world/bouts';
import { freshHero, type Family } from '../../src/world/build';
import type { BodyId } from '../../src/world/bodies';
import { craftsmen, rush, stride, type Calling } from '../../src/world/callings';
import { fresh, gaitOf, lackOf } from '../../src/world/crafts/craft';
import { sign } from '../../src/world/crafts/common';
import { ask } from '../../src/world/crafts/rules';
import { flash, opening, past } from '../../src/world/crafts/sword';
import { skills as fists } from '../../src/world/crafts/fist';
import { getUp, goDown } from '../../src/world/downs';
import type { Fighter } from '../../src/world/hits';
import { nextBlow, type Stroke } from '../../src/world/lords';
import { combos, isDown, moveOf, outOf, posture, second, steadied, warning } from '../../src/world/moves';
import { neutral, HZ, key, type Pose } from '../../src/world/protocol';
import { court } from '../../src/world/runs';
import { heldFor, homeOf, pressed, skillIn, strikesAt, type Skill } from '../../src/world/skills';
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
import { readyAt, Zone, type Mob } from '../../src/world/zone';
import { plates, threatened } from '../../src/world/telegraph';
import { PLAYER } from '../../src/game/config';
import { Ring, type Struck } from './ring';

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
  /** Where both have all their skills: the one he winds up for, and the tick on which it goes on as its table has it. */
  winds?: { skill: Skill; began: number };
  /** What he does strikes by such a table, and not when his warning ends. */
  tabled?: boolean;
  /** Which of the two numbers that the sign of a circle may have is that of the one she draws now, see `Ring.free`. */
  turn?: 0 | 1;
  /** The dash that has got him out of a blow last. One of them answers only one. */
  slipped?: number;
};
/** What a blow or several at once take from somebody. */
type Harm = { sum: number; by: Calling; from: Point; fells: boolean; skill?: string };
export type Entrant = {
  id: string;
  name: string;
  blade: Family;
  calling?: Calling;
  /** Seen, and nothing else. */
  body?: BodyId;
  weapon?: Fighter['weapon'];
  touch?: boolean;
  auto: boolean;
  session: boolean;
  /** In a room of the arena. Without them he has what everybody of his calling has. */
  numbers?: Numbers;
  /** Whether he knows falls and staggers. */
  falls?: boolean;
  /** Whether he has all four skills of his calling, with the numbers that go with them. */
  arts?: boolean;
  /** And whether his Q is the one that keeps his feet where they are. */
  still?: boolean;
};
/** What strikes without him, or far from him: the blades that turn around him or fly from him, a moon, her circles and stars, and the
 * ground. */
const afar = new Set(['wheel', 'grand', 'unseal', 'quake', 'moon', 'star']);
/** What a blow is told as, unless it is a plain one. */
const skillOf = ({ own, family }: Struck) => own ?? (family && 'cast');
const alive = (p: Fighter) => p.hp > 0 && !p.dead;
const cm = (n: number) => Math.round(n * 100) / 100;
/** The same for the page, which does not need more than a hundredth of anything. */
const plain = ({ x, z, face, reach, ...s }: Stroke): Stroke => ({ ...s, x: cm(x), z: cm(z), face: cm(face), reach: cm(reach) });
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
  /** The ring itself where everybody in it has all his skills. */
  readonly arts?: Ring;
  /** Whether the Q of everybody in it is the one that keeps his feet where they are. */
  private readonly still: boolean;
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
    this.shares = members.every((a) => a.numbers);
    this.falls = members.every((a) => a.falls);
    this.still = members.every((a) => a.still);
    if (this.shares && this.falls && !banner && members.every((a) => a.arts))
      this.arts = new Ring(id, areaPreview, {
        foes: (p) => this.rivals(this.fighters.get(p.id)!).filter(alive),
        own: ({ id }) => this.fighters.get(id)!.own,
      });
    const z = (this.z = this.arts ?? new Zone(banner ? 'shore' : 'lake', id, areaPreview));
    z.mobs.clear();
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
    const h = freshHero(a.name, undefined, a.body);
    h.presets[0].pair = [a.blade, 'slash'];
    const p = this.z.join(a.id, h, this.spawn(side, k));
    const own = a.numbers ?? uniform(a.calling ?? 'sword');
    p.hp = p.max = own.health;
    p.auto = a.auto;
    p.session = a.session;
    p.calling = a.calling ?? 'sword';
    if (this.falls) p.stats = { ...p.stats, poise: (p.poise = craftsmen[p.calling].poise) };
    // Nobody cools down in the middle of a match.
    if (this.arts) Object.assign(p, { craft: fresh(this.still), skilled: true, combat: Infinity });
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
      ...(this.arts && { strokes: this.coming(f).map(plain) }),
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
    this.clear();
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
  /** Nothing of a skill goes on when it is decided. */
  private clear() {
    const { arts } = this;
    if (!arts) return;
    for (const { p } of this.fighters.values()) if (alive(p)) ask('down', arts, p);
    arts.lift(...arts.rings);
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
      { arts } = this,
      { calling } = p,
      left = p.warn - this.z.t;
    if (!cast || (calling === 'sword' && !arts) || left < 0) return;
    // Whoever has left the match in the meantime is looked for where he was last.
    const b = this.fighters.get(a.target)?.p;
    if (calling === 'sword') {
      // With the other skills his blades are seen on their way to somebody, and stay on it.
      if (b) p.face = toward(p, b);
      return;
    }
    const { far } = a.own,
      settle = settles[calling];
    if (calling === 'seal') {
      if (left >= settle) {
        if (b) {
          p.face = toward(p, b);
          p.radius = Math.min(far, distance(p, b));
        }
        if (left > settle) return;
        const at = offset(p, p.face, p.radius);
        p.anim = 'inscribe';
        if (arts) arts.lay(p, at, a.blade, p.warn - warning(second.seal), p.warn, a.turn!);
        else {
          a.ring = { ...at, gone: p.warn + 30 };
          this.z.emit('cast', p, 1, a.ring, a.blade);
        }
      }
      // She may walk on, the circle does not.
      const lies = a.ring ?? arts!.drawn(p.id)[0];
      p.face = toward(p, lies);
      p.radius = distance(p, lies);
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
  private rivals({ side }: Contender) {
    return [...this.fighters.values()].filter((b) => b.side !== side).map((b) => b.p);
  }
  /** The nearest opponent who still stands. In a duel there is nothing to measure. */
  private nearest({ p, side }: Contender) {
    let best: Fighter | undefined;
    for (const b of this.fighters.values())
      if (b.side !== side && alive(b.p) && (!best || distance(p, b.p) < distance(p, best))) best = b.p;
    return best;
  }
  /** What there is to see of a blow of his before it lands, exactly where it will. */
  private shown(a: Contender): Stroke[] {
    const { z } = this,
      { p, winds, target, own } = a;
    if (!alive(p)) return [];
    const skills = ask('signs', z, p, winds && { skill: winds.skill.id, began: winds.began }) ?? [];
    // A circle that lies there speaks for itself.
    if (!p.warn || a.tabled || p.anim === 'inscribe') return skills;
    const foe = this.fighters.get(target)?.p,
      volley = a.cast && p.calling === 'sword',
      shapes = volley
        ? [{ shape: 'lane' as const, x: p.x, z: p.z, face: p.face, reach: foe ? Math.min(own.far, distance(p, foe) + 0.4) : own.far, width: 0.5 }]
        : plates(p);
    // The number of a circle stays the same from here on.
    return [...shapes.flatMap((plate, i) => sign(z, a.cast && p.calling === 'seal' ? a.turn! : 6 + i, plate, p.warn)), ...skills];
  }
  /** Every blow of the other side that is seen coming. */
  coming(a: Contender) {
    return [...this.fighters.values()].flatMap((b) => (b.side === a.side ? [] : this.shown(b)));
  }
  /** Whether a blow at him is about to land, which is when a guard may begin. */
  private warned(a: Contender) {
    const { p, side } = a,
      { t } = this.z;
    if (this.arts) return (nextBlow(this.coming(a), p, t)?.warn ?? Infinity) - t <= guardTicks;
    for (const b of this.fighters.values())
      if (
        b.side !== side &&
        alive(b.p) &&
        b.p.warn >= t &&
        b.p.warn - t <= guardTicks &&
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
    const length = Math.hypot(x, dz),
      { arts } = this;
    if (this.strict && (keys || length > 0.1)) a.joined = true;
    // Until he has wound up for a skill he gets out of it by a dash as out of any blow.
    if (keys & key.dash && t >= Math.max(p.dash, a.winds ? 0 : outOf(p))) {
      a.joined = true;
      if (arts) this.stop(a);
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
    const runs = this.runs(a);
    if (t < p.endDash) {
      p.x += a.dash.x * 0.32;
      p.z += a.dash.z * 0.32;
    } else if (!ask('carry', z, p) && length > 0.1 && !(p.warn && p.anim === 'rush') && !isDown(p.anim)) {
      const pace = Math.min(runs ? stride(p.anim) : p.warn ? a.own.stride : 1, gaitOf(p.calling, p.craft)),
        scale = (PLAYER.speed * pace) / HZ / Math.max(length, 1);
      p.x += scale * x;
      p.z += scale * dz;
      if (!p.warn && !runs) p.face = Math.atan2(x, dz);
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
    if (a.winds) this.goOn(a, target);
    const skill = arts && this.asked(a, keys);
    if (!target || t < p.endDash || isDown(p.anim) || !p.session || t - p.lastInput > 15) return;
    const busy = arts && (t < p.free || ask('busy', z, p));
    if (keys & key.slash && !busy && t - p.lastSlash >= 25 && this.warned(a)) {
      a.joined = true;
      if (arts) this.stop(a);
      p.guard = t + guardTicks;
      p.lastSlash = t;
      p.warn = 0;
      p.anim = 'guard';
      p.until = t + 15;
      return;
    }
    if (skill && skill.move !== second[p.calling]) return this.wind(a, skill, target);
    if (skill && this.lacks(p, skill)) return;
    // Without the others only the first skill of a calling is allowed here, on whichever key it is.
    const asked = arts ? !!skill : pressed(keys, p.calling) === homeOf(p.calling);
    if (busy || p.warn || p.until > t || !(p.auto || asked || keys & key.slash)) return;
    const d = distance(p, target),
      { own } = a,
      cast = asked && d <= own.far && t >= p.cast;
    if (skill && !cast) arts!.refuse(p, skill, false);
    if (!cast && ((!(keys & key.slash) && (!p.auto || d > own.auto)) || d > own.near)) return;
    a.joined = true;
    a.shield = 0;
    a.target = target.id;
    a.cast = cast;
    a.tabled = false;
    if (arts) a.turn = arts.free(p);
    p.radius = cast ? own.far : own.reach;
    p.warn = t + warning(cast ? second[p.calling] : combos[p.calling][0]);
    p.until = p.warn + own.recovery;
    p.face = toward(p, target);
    p.anim = cast ? 'cast' : 'slash_1';
    if (cast) p.cast = t + terms.rest;
    if (skill && cast) this.begun(p, skill, p.warn);
    this.aim(a);
    z.urgent.add(target.id);
  }
  /** Whether he is in a skill that goes by its table now. */
  private runs({ p, winds, tabled }: Contender) {
    return !!tabled && !winds && p.until > this.z.t && !!moveOf(p)?.button;
  }
  /** From now on it can come to nothing, until `sure`. Then half of its rest is given back. */
  private begun(p: Fighter, { id, slot }: Skill, sure: number) {
    p.castUntil = -1;
    p.refused = undefined;
    p.doing = { skill: id, slot, began: this.z.t, until: sure };
  }
  /** Something came in between. */
  private stop(a: Contender) {
    a.winds = undefined;
    this.arts!.stop(a.p);
  }
  /** The skill whose turn it is. A press waits for that as long as it does in the open. */
  private asked({ p }: Contender, keys: number): Skill | undefined {
    const z = this.arts!,
      { t } = z,
      { craft, calling } = p,
      slot = pressed(keys, calling, craft),
      skill = slot && skillIn(calling, slot, craft);
    if (skill) {
      // What he keeps up he lets go of with the same button, and a ward leaves his hands free for nothing else.
      if (skill.id === 'ward_out') craft!.ward!.over = true;
      else if (craft!.ward) z.refuse(p, skill, true);
      // Nor does he have to be free to shut a moon.
      else if (!((craft!.wheel || skill.id === 'moon_shut') && ask('press', z, p, skill))) {
        p.asked = slot;
        p.castUntil = t + skill.move.buffer;
        if (readyAt(p, slot) > t) z.refuse(p, skill, true);
      }
    }
    if (p.warn || isDown(p.anim)) return;
    const { ward } = craft!;
    if (ward?.over) {
      const stands = t - ward.began >= fists.ward.startup && (p.until <= t || p.anim.startsWith('ward'));
      return stands ? skillIn(calling, 'e', craft) : undefined;
    }
    const next = p.castUntil >= t && p.until <= t && p.asked;
    return next && t >= readyAt(p, next) ? skillIn(calling, next, craft) : undefined;
  }
  /** Whether something it needs is not there, or something he keeps up is in its way. Then this press comes to nothing. */
  private lacks(p: Fighter, skill: Skill, open = false) {
    const z = this.arts!;
    if (!lackOf(p.calling, skill.id, { craft: p.craft, open, place: { at: p, ground: z.ground() } })) return false;
    p.castUntil = -1;
    z.refuse(p, skill, true);
    return true;
  }
  /** He begins with a skill beside the first one of his calling. One that hurts is held for as long as any blow is shown here, and
   * goes on from there as in the open. */
  private wind(a: Contender, skill: Skill, target: Fighter) {
    const z = this.arts!,
      { t } = z,
      { p } = a,
      { id, slot, move } = skill,
      foe = id === 'issen' ? opening(p, z.targets(p, flash.reach), (m) => z.openFor(m) > 0) : undefined;
    if (this.lacks(p, skill, !!foe)) return;
    a.joined = true;
    a.shield = 0;
    a.target = target.id;
    a.cast = false;
    a.tabled = true;
    const held = heldFor(skill);
    if (!held) {
      p.castUntil = -1;
      return ask('use', z, p, skill);
    }
    const first = strikesAt(skill),
      began = t + held - first;
    a.winds = { skill, began };
    p.warn = t + held;
    p.until = began + (id === 'wheel' ? first : move.total);
    p.anim = id;
    if (move.cooldown) z.rest(p, slot, began + move.cooldown);
    this.begun(p, skill, began + (move.sure ?? move.startup));
    // What it needs stays until then.
    if (foe) z.openUntil.set(foe.id, began + 1);
    if (p.craft!.link) p.craft!.link.until = Math.max(p.craft!.link.until, began + 1);
    for (const r of z.drawn(p.id)) r.held = p.warn;
    p.face = toward(p, target);
    z.urgent.add(target.id);
  }
  /** While he winds up he faces the other one. Then the skill takes over, with the way he faces by now. */
  private goOn(a: Contender, target?: Fighter) {
    const { p, winds } = a,
      z = this.arts!,
      { skill, began } = winds!;
    if (target) {
      p.face = toward(p, target);
      // His own page carries him so far.
      if (skill.id === 'issen') p.radius = past(p, target);
    }
    if (z.t < began) return;
    a.winds = undefined;
    p.input.x = p.input.z = 0;
    p.until = z.t;
    if (!ask('press', z, p, skill)) ask('use', z, p, skill);
    if (p.doing?.began === z.t) return;
    // It takes his hands no longer, or it has come to nothing.
    p.doing = undefined;
    p.warn = 0;
    p.anim = 'idle';
  }
  /** A blow has cost him so much of his posture, or thrown him down, away from there. */
  private shake(b: Contender, sum: number, thrown?: Point) {
    const { p } = b,
      t = this.z.t,
      braced = p.poise > 0;
    p.poise = Math.max(0, p.poise - sum);
    p.recoverAt = t + posture.rests;
    if (t < p.steady || (!thrown && (!braced || p.poise))) return;
    // Whoever is carried away by a skill cannot be stopped.
    if (this.arts && ask('firm', this.arts, p)) return;
    // What he was about to do does not happen.
    if (this.arts) this.stop(b);
    else if (b.cast && p.warn > t) p.cast -= terms.rest / 2;
    p.warn = p.guard = 0;
    goDown(p, thrown ? 'fall' : 'stagger', t, steadied.match);
    ask('down', this.z, p);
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
  /** The blows of this tick where nobody has more than one skill. */
  private blows() {
    const { z } = this,
      { t } = z;
    let damage: Map<Contender, Harm> | undefined;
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
    return damage;
  }
  /** And where both have all of them: whatever has struck by the table of its skill, and the two blows that go by their warning. */
  private struck() {
    const z = this.arts!,
      { t } = z;
    z.beat();
    for (const a of this.fighters.values()) {
      const { p } = a;
      if (!p.warn || p.warn > t || !alive(p)) continue;
      p.warn = 0;
      const b = this.fighters.get(a.target);
      if (a.tabled || p.anim === 'inscribe' || !b || !alive(b.p) || !threatened(p, b.p, true)) continue;
      if (b.p.immune <= t) {
        if (a.cast) z.emit(p.calling === 'fist' ? 'palm' : 'cast', p, 1, b.p, a.blade);
        else z.emit('swing', p, 1, b.p);
      }
      z.meet(p, b.p, this.harm(a), a.cast ? a.blade : undefined);
    }
    const damage = new Map<Contender, Harm>(),
      told: Struck[] = [];
    for (const hit of z.take()) {
      const b = this.fighters.get(hit.to.id)!,
        { p } = b;
      if (p.immune > t) {
        // One dash is worth no more for getting him out of several blows.
        if (t < p.endDash - terms.dash.total + terms.dash.immune && b.slipped !== p.endDash) {
          b.slipped = p.endDash;
          this.evade(b);
          ask('answered', z, p, 'dodge');
        }
        continue;
      }
      this.met = true;
      if (p.guard >= t) {
        this.turned(hit);
        continue;
      }
      if (ask('wards', z, p, { ...(hit.from as Pose as Mob), ...hit.at })) continue;
      told.push(hit);
      const { sum = 0, fells = false, from = hit.at, skill } = damage.get(b) ?? {};
      damage.set(b, {
        ...{ sum: sum + hit.power, by: hit.from.calling, from: hit.fells && !fells ? hit.at : from, fells: fells || !!hit.fells },
        skill: skill ?? skillOf(hit),
      });
    }
    for (const hit of told) ask('landed', z, hit.from, hit.to as Pose as Mob, hit);
    return damage;
  }
  /** A guard has turned this blow. Whoever has struck it with his own body stands open for a moment, and what was still to come of
   * the same skill does not. */
  private turned(hit: Struck) {
    const { from, to, own, family, began } = hit,
      z = this.arts!,
      { t } = z;
    if (to.dash !== t) {
      const parry = z.emit('parry', to, 1),
        skill = skillOf(hit);
      if (skill) parry.skill = skill;
      to.dash = t;
      ask('answered', z, to, 'guard');
    }
    // Thunder comes long after the fist that has called it.
    const without = own === 'thunder' ? t - began! > fists.thunder.startup : own && afar.has(own);
    if (own ? without : family && from.calling !== 'fist') return;
    z.openUntil.set(from.id, t + flash.open);
    from.craft!.chain = undefined;
  }
  step() {
    if (this.result || this.aborted) return;
    const { z } = this,
      t = ++z.t;
    if (z.urgent.size) z.urgent.clear();
    if (t === this.pause?.until) this.resume();
    if (this.result || this.aborted) return;
    const all = [...this.fighters.values()];
    // Whoever moves first may strike somebody who would have been gone, so with all these skills they take turns.
    if (this.arts && t % 2) all.reverse();
    // What has begun already goes on for both before either of them does anything.
    for (const { p } of all) if (alive(p)) ask('step', z, p);
    for (const a of all) this.prepare(a);
    if (t < this.begins || this.result || this.aborted || this.resting) return;
    for (const [b, { sum, by, from, fells, skill }] of (this.arts ? this.struck() : this.blows()) ?? []) {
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
      if (skill) hit.skill = skill;
      if (!p.hp) {
        p.anim = 'death';
        p.warn = 0;
        p.until = p.dead = t + 6 * HZ;
        b.winds = undefined;
        ask('down', z, p);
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
