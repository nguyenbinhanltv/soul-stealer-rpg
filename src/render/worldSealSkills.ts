import { Color, Vector3 } from 'three';
import type { Family } from '../world/build';
import { array } from '../world/callings';
import { felt, glide, grand, isWork, led, skills, stages, strokesOf, unseal, type Work } from '../world/crafts/seal';
import { secondsOf } from '../world/frames';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { WET as INK } from './vfx/glints';
import { lerp, smooth } from './vfx/math';
import { whose } from './vfx/pool';
import { COLORS } from './vfx/shading';
import { AIR } from './worldFists';
import { stones, STONE } from './worldFistSkills';
import { inkFor } from './worldInk';
import type { WorldKit } from './worldKit';
import { ash, chips, drops, JADE, type WorldSeals } from './worldSeals';
import type { Field } from './worldSword';

const TAU = Math.PI * 2;
const CHEST = 1.25;
/** So long her own page shows what the region has not said yet. */
const PATIENT = 0.6;
/** Seconds in which a circle is itself again after somebody has broken her off. */
const GOES = 0.2;
/** Di Trận: how small the rim is when it leaves, against all of it, and when it begins to open in the other place. */
const SHRINKS = 0.75;
const OPENS = glide.to - 2;
/** The ink runs ahead of her by so many frames. */
const RUNS = glide.from - 2;
/** Đại Trận: from when to when the second rim runs out, and then the band between the two opens. After that nothing moves before the
 * blow. */
const SPREADS = [12, 24] as const;
const OPENED = [24, 28] as const;
/** And how much of its light is left once she has let it go. */
const RESTS = 0.6;
const STROKES = 12;
/** Khai Trận: the rim falls in until this frame, and then there is one dark drop with a light on it. */
const FALLS = 10;

interface Act {
  id: string;
  skill: Work;
  ring: number;
  hostile?: true;
  own: boolean;
  share: number;
  /** The tick in which the region has it begin, once it has said so. */
  began?: number;
  /** The region has said that she really does it. */
  sure: boolean;
  born: number;
  stage: number;
  /** When the last word of it came. Of a circle with two systems there are two in one frame. */
  heard: number;
  /** The middle of the circle, where she stands, and where she comes out. */
  at: Point;
  from: Point;
  to: Point;
  radius: number;
  /** The stroke of ink has set off. */
  ran: boolean;
  /** How many strokes are left in a circle that bursts, once one of its systems has. */
  strokes?: number;
  gone?: number;
  readonly tint: Color;
}

const last = { shift: stages.shift.arrives, grand: stages.grand.strikes, unseal: stages.unseal.bursts } as const;
/** From this stage on the circle is not what it was. */
const changes = { ...last, shift: stages.shift.leaves } as const;
const frameOf = (skill: Work, stage: number) => led(skill)!.find(([s]) => s === stage)?.[1] ?? 0;

/** What a master of seals does with her circles once they burn, see crafts/seal.ts. Ink goes first, and the light in it two or three
 * frames later. The circles themselves are drawn by WorldSeals: this only says how large and how bright they are meanwhile. */
export class SealSkills {
  private readonly acts: Act[] = [];
  /** What each of them did in this frame. For several circles she still does it once. */
  private readonly did = new Map<string, number>();
  private readonly drop = new Vector3();

  constructor(
    /** That of the open world, or the pieces of the Tower that stand for it: see vfx/circles.ts. */
    private readonly kit: Pick<WorldKit, 'arcs' | 'gusts' | 'lights' | 'plain' | 'sparks' | 'splinters'>,
    private readonly light: { readonly flash: number },
    private readonly seals: WorldSeals,
    private readonly known: { readonly field: Field },
  ) {}

  clear() {
    this.acts.length = 0;
    this.did.clear();
    this.seals.clear();
  }
  private power(share: number) {
    return share * (0.5 + 0.5 * this.light.flash);
  }
  private who = (e: Effect) => (e.remote ? (e.actor ?? 'other' + e.who) : '');
  private hers(id: string, what: string, now: number) {
    const key = id + '/' + what;
    if (this.did.get(key) === now) return false;
    this.did.set(key, now);
    return true;
  }

  act(e: Effect, now: number, share: number) {
    const { skill = '', amount: stage = 0, told, ring = 0 } = e,
      seen = told === 'echo';
    if (!isWork(skill)) return;
    const id = this.who(e),
      same = (a: Act) => a.id === id && a.skill === skill && a.ring === ring && a.gone === undefined && (a.began === undefined || e.began === undefined || a.began === e.began);
    let a = this.acts.findLast(same);
    if (seen && stage >= changes[skill]) this.seals.agree(ring);
    if (!a && seen) return;
    // She has begun anew, and this is not the second system of the same circle.
    if (a && stage === 0 && !seen && a.heard !== now) a.gone = now;
    if (!a || a.gone !== undefined) {
      const shifts = skill === 'shift',
        circle = this.seals.of(ring)[0];
      a = {
        ...{ id, skill, ring, share, stage, heard: now, sure: false, began: e.began, hostile: e.hostile, own: !e.remote },
        ...{ born: now - secondsOf(frameOf(skill, stage)), ran: stage > 0, radius: e.radius ?? array.radius, tint: inkFor(e).clone() },
        at: shifts ? { ...(e.to ?? e) } : { x: e.x, z: e.z },
        from: shifts ? { x: e.x, z: e.z } : { ...(e.to ?? e) },
        to: { ...(e.to ?? e) },
      };
      if (shifts && circle && stage === 0) a.at = { x: circle.x, z: circle.z };
      this.acts.push(a);
    }
    a.share = share;
    // In the Tower somebody may have stepped in her way meanwhile.
    if (e.to && skill === 'shift') a.to = { ...e.to };
    a.sure ||= told !== 'ahead';
    a.began ??= e.began;
    if (seen) return;
    a.stage = stage;
    a.heard = now;
    if (stage > 0) a.born = now - secondsOf(frameOf(skill, stage));
    const once = this.hers(id, skill + stage, now),
      shake = a.own && once && felt(skill, stage);
    if (shake) this.known.field.shaken(shake, toward(a.from, a.at));
    if (skill === 'shift') this.shift(a, stage, now);
    else if (skill === 'grand') this.grand(a, stage, now, once);
    else this.unseal(a, e.family ?? 'slash', stage, now, once);
  }
  /** Of somebody whose effects he does not want to see: a circle still lies where it lies, and reaches as far as it reaches. */
  unseen({ skill, amount, ring = 0, ...at }: Effect, now: number) {
    if (skill === 'shift' && amount === stages.shift.leaves) this.seals.move(ring, at, now, false);
    if (skill === 'grand' && amount === stages.grand.strikes) this.seals.grow(ring, grand.radius, now, false);
  }
  /** Something came in between, and the circle goes on as if nothing had been. */
  broken(e: Effect, now: number) {
    const id = this.who(e);
    for (const a of this.acts) {
      if (a.id !== id || a.skill !== e.skill || a.gone !== undefined) continue;
      if (a.stage < last[a.skill] || !a.sure) a.gone = now;
      this.seals.restore(a.ring);
    }
  }

  private lightOf = ({ hostile }: Act) => (hostile ? COLORS.hostile : JADE);
  private ring(a: Act, at: Point, from: number, to: number, life: number, line: number, tint: Color, power: number, cover: number, now: number) {
    this.seals.ripple(a, now, life, at, from, to, line, tint, power * this.power(a.share), cover * a.share);
  }
  /** One stroke along the ground. */
  private wake(a: Act, from: Point, to: Point, width: number, life: number, tint: Color, power: number, cover: number, stroke: number, now: number) {
    const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 },
      line = this.seals.ground(a).add('wake', now, life, middle.x, middle.z, width);
    line.yaw = toward(from, to);
    line.length = distance(from, to) / 2;
    line.stroke = stroke;
    line.tint.copy(tint);
    line.power = power * this.power(a.share);
    line.cover = cover * a.share;
  }
  /** Ink that is thrown off all around. */
  private spray(a: Act, at: Point, far: number, places: number) {
    const many = a.share < 1 ? Math.ceil(places / 3) : places;
    for (let i = 0; i < many; i++) {
      const way = (i / many) * TAU,
        p = offset(at, way, far);
      this.kit.sparks.burst(drops, 2, p.x, 0.15, p.z, Math.sin(way), 0.7, Math.cos(way), INK, a.share);
    }
  }

  /** Di Trận: two rings close at once, the ink runs ahead, and both ends of the stroke have changed places. */
  private shift(a: Act, stage: number, now: number) {
    const { from, to, tint } = a,
      s = stages.shift;
    if (stage === s.begins) {
      for (const at of [from, a.at]) {
        this.ring(a, at, 1.5, 0.55, 0.22, 0.3, INK, 0, 0.95, now + secondsOf(1));
        this.ring(a, at, 1.4, 0.5, 0.2, 0.1, this.lightOf(a), 1.1, 0.3, now + secondsOf(1));
      }
      return;
    }
    if (stage === s.leaves) {
      this.run(a, now);
      const face = toward(from, to),
        side = (p: Point, far: number) => offset(p, face + Math.PI / 2, far),
        lit = now + secondsOf(1),
        power = this.power(a.share);
      this.seals.move(a.ring, from, now, !a.sure);
      this.wake(a, from, to, 0.26, 0.6, this.lightOf(a), 1.3, 0.3, 0.14, lit);
      this.seals.line('comet', lit, 0.18, side(from, 0.5), 0.35, side(to, 0.5), 0.3, 0.1, this.lightOf(a), power);
      this.seals.line('comet', lit, 0.18, side(to, -0.5), 0.3, side(from, -0.5), 0.35, 0.1, tint, 1.1 * power);
      const far = distance(from, to),
        many = a.share < 1 ? 2 : 7;
      for (let i = 0; i < many; i++) {
        const p = offset(from, face, (far * i) / many);
        this.kit.sparks.burst(drops, 2, p.x, 0.2, p.z, Math.sin(face), 0.6, Math.cos(face), INK, a.share, 0.02 * i);
      }
      return;
    }
    this.ring(a, to, 0.3, 1.3, 0.4, 0.3, INK, 0, 0.95, now);
    this.ring(a, to, 0.3, 1.25, 0.34, 0.09, this.lightOf(a), 1.1, 0.3, now);
    this.spray(a, to, 0.4, 7);
    this.ring(a, from, 1.2, a.radius, 0.45, 0.2, tint, 1.2, 0.35, now);
  }
  /** The stroke that both are the ends of. */
  private run(a: Act, now: number) {
    if (a.ran) return;
    a.ran = true;
    const face = toward(a.from, a.to),
      before = offset(a.from, face, -0.7),
      behind = offset(a.to, face, 0.9);
    this.wake(a, before, behind, 1.3, 1, INK, 0, 1, 0.17, now);
    this.seals.line('brushed', now, 0.8, before, 0.12, a.to, 0.12, 0.42, INK, 0, 0.9 * a.share);
  }

  /** Đại Trận: a ring over her head, one around her feet, and one more around the circle. */
  private grand(a: Act, stage: number, now: number, once: boolean) {
    const { at, from, share, tint } = a,
      s = stages.grand,
      few = share < 1,
      power = this.power(share);
    if (stage === s.begins && once) {
      this.sweep(a, 2.25, 1, 0.3, INK, 0.3 * share, 0.2, now + secondsOf(2));
      this.sweep(a, 2.27, 1, 0.14, this.lightOf(a), 1.1 * power, 0.16, now + secondsOf(3));
    }
    if (stage === s.first && once) {
      const face = toward(from, at),
        later = now + secondsOf(3);
      this.sweep(a, 0.12, 1.5, 0.4, this.lightOf(a), 0.9 * power, 0.3, later);
      this.wake(a, offset(from, face, 0.9), offset(from, face, 2.2), 0.6, 0.8, INK, 0, 1, 0.26, later);
    }
    if (stage !== s.strikes) return;
    this.seals.grow(a.ring, grand.radius, now, !a.sure);
    this.ring(a, at, array.radius, grand.radius + 0.2, 0.5, 0.22, tint, 1.1, 0.35, now);
    this.spray(a, at, grand.radius, 16);
    const many = few ? STROKES / 2 : STROKES;
    for (let i = 0; i < many; i++) {
      const way = (i / many) * TAU,
        foot = offset(at, way, grand.radius - 0.05);
      this.seals.line('brushed', now + 0.008 * i, 0.5, foot, 0, offset(foot, way, 0.2), 1.3, 0.2, tint, 1.7 * power, 0.85 * share);
    }
    if (!once) return;
    const hand = this.known.field.hands(a.id)?.[0],
      near = offset(at, toward(at, from), Math.min(array.radius, distance(at, from)));
    this.seals.line('comet', now, 0.22, hand ?? from, hand?.y ?? 1.8, near, 0.1, 0.13, this.lightOf(a), 1.2 * power);
  }
  /** Once around her with the brush. */
  private sweep(a: Act, high: number, reach: number, width: number, tint: Color, power: number, fade: number, now: number) {
    const arc = (high > 1 ? this.kit.arcs : this.kit.gusts).add(now, 0.17, fade);
    arc.at.set(a.from.x, high, a.from.z);
    arc.facing = toward(a.from, a.at);
    arc.from = -1.6;
    arc.to = 4.6;
    arc.reach = reach;
    arc.width = width;
    arc.gather = 0.1;
    arc.thick = 0.05;
    arc.tint.copy(tint);
    arc.power = power;
  }

  /** Khai Trận: the rim falls into the middle, nothing, and all that is left of the circle goes off at once. */
  private unseal(a: Act, family: Family, stage: number, now: number, once: boolean) {
    const s = stages.unseal,
      power = this.power(a.share);
    if (stage === s.gathers && once && this.light.flash) {
      const hand = this.known.field.hands(a.id)?.[0],
        p = offset(a.from, toward(a.from, a.at), 0.75),
        star = this.kit.lights.add('star', now, 0.14, hand?.x ?? p.x, hand?.y ?? CHEST, hand?.z ?? p.z, 0.36);
      star.tint.copy(this.lightOf(a));
      star.power = power;
      star.cover = 0.4 * a.share;
    }
    if (stage !== s.bursts) return;
    const second = a.strokes !== undefined,
      circles = this.seals.of(a.ring),
      [circle] = circles;
    // Somebody who has just come near does not know how many there are.
    const all = (a.strokes ??= circle ? strokesOf(circle.left, circle.beats) : unseal.strokes / 2);
    if (!second) {
      this.open(a, now, once);
      this.seals.spend(a.ring, now);
    }
    // Of two systems each has half of them, and the first the odd one.
    const his = second ? Math.floor(all / 2) : Math.ceil(all / Math.max(1, circles.length)),
      many = Math.max(1, a.share < 1 ? Math.ceil(his / 2) : his);
    this[family](a, inkFor({ type: 'act', family, hostile: a.hostile }), many, second, now);
  }
  /** What every circle does that bursts, whatever is in it. */
  private open(a: Act, now: number, once: boolean) {
    const { at, radius, share, tint } = a,
      power = this.power(share),
      few = share < 1;
    this.ring(a, at, 0.6, radius * 1.05, 0.42, 0.5, INK, 0, 0.95, now);
    this.ring(a, at, 0.6, radius * 1.08, 0.36, 0.16, tint, 1.3, 0.4, now + secondsOf(1));
    this.spray(a, at, 1.4, 12);
    this.kit.sparks.burst(chips, few ? 4 : 16, at.x, 0.5, at.z, 0, 1, 0, tint, power);
    for (let i = 0, many = few ? 4 : 12; i < many; i++) {
      const p = offset(at, (i / many) * TAU, radius * 0.8);
      this.kit.sparks.burst(ash, 2, p.x, 0.1, p.z, 0, 1, 0, i % 2 ? JADE : tint, 1.2 * power, 0.1 + 0.02 * i, 0.2);
    }
    if (!once) return;
    const hand = this.known.field.hands(a.id)?.[0],
      p = offset(a.from, toward(a.from, at), 0.55),
      ring = this.kit.lights.add('ring', now, 0.18, hand?.x ?? p.x, hand?.y ?? CHEST, hand?.z ?? p.z, 0.5);
    ring.start = 0.06;
    ring.line = 0.05;
    ring.tint.copy(this.lightOf(a));
    ring.power = 1.2 * power;
  }
  /** Where each of the strokes is, those of the second system between those of the first. */
  private *around(a: Act, many: number, second: boolean) {
    for (let i = 0; i < many; i++) yield [i, toward(a.from, a.at) + ((i + (second ? 0.5 : 0)) / many) * TAU] as const;
  }
  /** Phong Trận: the wind turns outwards, close to the ground, and leaves its marks in ink. */
  private slash(a: Act, tint: Color, many: number, second: boolean, now: number) {
    const { at, radius } = a,
      size = radius / array.radius;
    for (const [i, way] of this.around(a, many, second)) {
      const p = offset(at, way, 0.35);
      if (i < 6) {
        const arc = (a.hostile ? this.kit.arcs : this.kit.gusts).add(now + 0.006 * i, 0.07, 0.26);
        arc.at.set(p.x, 0.35 + 0.12 * (i % 3), p.z);
        arc.facing = way;
        arc.from = -0.2;
        arc.to = 1.35;
        arc.reach = 2.9 * size;
        arc.width = 0.34 * size;
        arc.thick = 0.05;
        arc.tint.copy(a.hostile || i % 2 ? tint : AIR);
        arc.power = this.power(a.share);
      }
      this.wake(a, offset(at, way, 0.5), offset(at, way + 0.6, 3.1 * size), 0.22, 0.5, INK, 0, 0.92, 0.2, now + 0.01 * i);
    }
  }
  /** Lôi Trận: each of them comes down at its own place, not all in the same frame. */
  private pierce(a: Act, tint: Color, many: number, second: boolean, now: number) {
    for (const [i, way] of this.around(a, many, second)) this.seals.bolt(a, offset(a.at, way, a.radius * 0.63), now + 0.015 * i, tint, 1.4 * this.power(a.share), a.share);
  }
  /** Thạch Trận: the ground breaks once more, and stands up. */
  private crush(a: Act, tint: Color, many: number, second: boolean, now: number) {
    const { at, radius, share } = a,
      power = this.power(share);
    if (!second) {
      const crack = this.seals.ground(a).add('crack', now, 1, at.x, at.z, radius * 0.96);
      crack.line = 0.09;
      crack.tint.copy(tint);
      crack.power = 1.3 * power;
      crack.cover = 0.8 * share;
    }
    for (const [i, way] of this.around(a, many, second)) {
      const foot = offset(at, way, radius * 0.63);
      this.seals.line('brushed', now + 0.01 * i, 0.42, foot, 0, offset(foot, way, 0.3), 1.7, 0.24, tint, 1.7 * power, 0.85 * share);
      if (!this.kit.plain) this.kit.splinters.burst(stones, share < 1 ? 1 : 2, foot.x, 0.1, foot.z, 0, 1, 0, STONE);
    }
  }

  /** How it looks in this frame. False once there is nothing more to it. */
  private show(a: Act, now: number) {
    if (!a.sure && now - a.born > PATIENT) {
      a.gone ??= now;
      this.seals.restore(a.ring);
    }
    const back = a.gone === undefined ? 0 : (now - a.gone) / GOES,
      frame = (now - a.born) * 60,
      circles = this.seals.of(a.ring);
    if (back >= 1 || frame > skills[a.skill].total + PATIENT * 60 || (a.stage === last[a.skill] && frame >= skills[a.skill].total)) {
      for (const c of circles) Object.assign(c, { size: undefined, lit: undefined, outer: undefined, opens: undefined, glow: c.radius >= grand.radius ? RESTS : undefined });
      return false;
    }
    // Nothing goes on before the region, or her own page, has said so.
    const next = led(a.skill)!.find(([s]) => s > a.stage)?.[1] ?? Infinity,
      so = Math.min(frame, next - 0.01);
    if (a.skill === 'shift') this.closing(a, so, back, now);
    else if (a.skill === 'grand') this.growing(a, so, back, circles);
    else this.falling(a, so, back);
    return true;
  }
  private closing(a: Act, frame: number, back: number, now: number) {
    const size = frame < glide.from ? 1 - (frame / glide.from) * SHRINKS : frame < OPENS ? 0 : Math.min(1, 0.27 + (frame - OPENS) * 0.15);
    for (const c of this.seals.of(a.ring)) c.size = lerp(size, 1, back);
    if (frame >= RUNS && a.gone === undefined) this.run(a, now);
    this.wet(a, frame < glide.from ? 0.8 : 0);
  }
  private growing(a: Act, frame: number, back: number, circles: ReturnType<WorldSeals['of']>) {
    const waits = a.stage < stages.grand.strikes,
      here = 1 - back,
      power = this.power(a.share) * here;
    // As far as it will reach, and hardly more than that.
    if (waits) this.seals.ground(a).circle(a.at.x, a.at.z, grand.radius, 0.035, 0, this.lightOf(a), 0.7 * power, 0.25 * a.share * here, smooth(0, 8, frame));
    for (const c of circles) {
      c.outer = waits ? smooth(...SPREADS, frame) * here : 1;
      c.opens = Math.max(0, Math.min(1, (frame - OPENED[0]) / (OPENED[1] - OPENED[0]))) * here;
      c.glow = lerp(1, RESTS, smooth(skills.grand.cancelFrom, skills.grand.total, frame));
    }
    this.wet(a, frame < frameOf('grand', stages.grand.opens) ? 1.2 * here : 0);
  }
  private falling(a: Act, frame: number, back: number) {
    const { at, share, tint } = a,
      from = frameOf('unseal', stages.unseal.gathers),
      bursts = a.stage === stages.unseal.bursts,
      size = frame < from ? 1 : Math.max(0, 1 - ((frame - from) / (FALLS - from)) * 0.92);
    for (const c of this.seals.of(a.ring)) {
      c.size = frame < FALLS ? lerp(size, 1, back) : back;
      c.lit = lerp(1 + 0.4 * smooth(0, from, frame), 1, back);
    }
    if (bursts || back || frame < FALLS) return;
    this.seals.ground(a).circle(at.x, at.z, 0.3, 0.42, 0.1, INK, 0, 0.92 * share);
    this.kit.lights.draw('halo', this.drop.set(at.x, 0.25, at.z), 0.22, 0, tint, 1.2 * this.power(share), 0.2 * share, 0.4);
  }
  /** The tip of the brush, for as long as it writes. Of others it is too small to be seen. */
  private wet(a: Act, power: number) {
    const tip = a.share === 1 && power > 0 && a.gone === undefined && this.known.field.tip?.(a.id);
    if (tip) this.seals.tip(tip, power * this.power(a.share));
  }
  /** For every frame. `still`: for eyes that bear no motion the drum does not turn. */
  draw(now: number, still: boolean) {
    // Her own first: what does not fit is left out.
    for (const own of [true, false]) {
      whose.own = own;
      for (let i = this.acts.length - 1; i >= 0; i--) if ((this.acts[i].own || !!this.acts[i].hostile) === own && !this.show(this.acts[i], now)) this.acts.splice(i, 1);
    }
    whose.own = true;
    this.seals.draw(now, still);
  }
}
