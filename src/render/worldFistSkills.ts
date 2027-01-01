import { Color, Vector3 } from 'three';
import { flags } from '../flags';
import { chain, familyOf, felt, isChain, lastsFor, notchesOf, out, quake, skills, stages, type Chain } from '../world/crafts/fist';
import { secondsOf } from '../world/frames';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { easeOut, lerp, smooth } from './vfx/math';
import { whose } from './vfx/pool';
import { COLORS, WET } from './vfx/shading';
import type { ShardRecipe } from './vfx/shards';
import type { SparkRecipe } from './vfx/sparks';
import { AIR, beside, CHEST, chips, DUST, puffs, type WorldFists } from './worldFists';
import { inkFor } from './worldInk';
import { THUNDER } from './worldGlow';
import type { Stands } from './worldShineFists';
import type { WorldKit } from './worldKit';
import type { Field } from './worldSword';

/** The dust that stands up around a blow into the ground, and the stones that fly out of it. */
const GREY = new Color('#9fa6a6');
export const STONE = new Color('#6d706c');
/** What rolls out behind the wall: broader than what feet kick up, and as low as the wall. */
const clouds: SparkRecipe = { ...puffs, life: [0.4, 0.75], size: [0.2, 0.36], speed: [3, 4.4], spread: 0.1, lift: [0, 0.3], scatter: 0.12, drag: 3.4, glow: 1.6, cover: 0.55 };
export const stones: ShardRecipe = { life: [0.5, 0.9], size: [0.035, 0.085], stretch: [1, 1.7], speed: [1.6, 4.4], spread: 0.55, lift: [1.6, 3.8], scatter: 0.5, gravity: 13, tumble: true, glow: 0 };

const TAU = Math.PI * 2;
const still = { x: 0, z: 0 };
/** The ring around his feet that empties while a ward stands: how large it is, where on it the brush begins, and its teeth, which point inwards. */
const RING = { radius: 1.05, line: 0.1, seed: 0.25, teeth: 4, long: 0.2 } as const;
/** So far below his fists do his wrists cross. */
const WRIST = 0.1;
/** The cross before him: how far each of its strokes goes up, down and to the sides, when it flashes and while it only stands there. */
const CROSS = { flash: 0.42, rest: 0.34 } as const;
/** The ring that opens when he sets his feet: how large, and for how long. */
const OPENS = { from: 0.3, to: RING.radius + 0.35, lasts: 0.42 } as const;
/** Before it lies one bar for every blow he has taken. */
const BAR = { far: 0.32, long: 0.2, apart: [0, -0.3, 0.3] } as const;
/** So long a ward takes to appear and to go, and so long it stays without a word of the region, which speaks of it every half a second. */
const COMES = 0.1;
const GOES = 0.25;
const SILENT = 1.1;
/** So long his own page shows what the region has not said yet. */
const PATIENT = 0.6;
/** The ground that answers: how far in its teeth reach, and how many there are. */
const TEETH = { long: 0.5, count: 12 } as const;
/** With depth: single dabs of a brush with nothing to join them, or it would be a ring. */
const DABS = { long: 0.6, count: 16 } as const;
/** And those at his feet while a ward stands. */
const STROKES = { long: 0.36, count: 9 } as const;
const COLUMNS = 6;
/** Seconds until the last crack has gone after the second burst. */
const COOLS = 0.8;
/** The three crescents of a wall of wind, and those of a turn on one heel: how much of the reach, how high, how deep and how bright. */
const WALL = [
  { far: 1, high: 0.55, wide: 0.3, strong: 1 },
  { far: 0.9, high: 1.05, wide: 0.13, strong: 1.1 },
  { far: 0.82, high: 1.5, wide: 0.22, strong: 0.7 },
] as const;
const WHIRL = [
  { far: 1, high: 1.15, wide: 0.36, strong: 1 },
  { far: 0.86, high: 1, wide: 0.1, strong: 1 },
  { far: 0.7, high: 0.9, wide: 0.2, strong: 0.5 },
] as const;
/** Where his fist is in the two low blows of Liên Hoàn while nobody can say where he really has it: at the belly, not at the chest
 * like in an ordinary one. */
const LOW = { far: 0.95, high: 0.88 } as const;
/** So long the light of a last blow runs. */
const ENDS = secondsOf(12);

interface Mine {
  id: string;
  /** The tick in which the region has it begin, once it has said so. */
  began?: number;
  own: boolean;
  share: number;
  born: number;
  /** The region has said that he really does it. */
  sure: boolean;
  gone?: number;
  readonly tint: Color;
}
interface Ward extends Mine {
  hostile?: true;
  heard: number;
  /** When his page saw him set his feet. Whoever comes near later has not. */
  stood?: number;
  notches: number;
  face: number;
  readonly at: Vector3;
  /** Where his forearms cross, seen from where he stands, and both his fists. */
  readonly arms: Vector3;
  readonly fists: readonly [Vector3, Vector3];
}
interface Quake extends Mine {
  hostile?: true;
  at: Point;
  face: number;
  /** Which way the cracks run. */
  turn: number;
  fell: boolean;
  struck?: number;
  /** The drum that was heard last. */
  beat?: { at: number; nth: number };
  answered?: number;
}

/** The air that a blow moves. A rival's is as hot as everything that hurts. */
const airOf = ({ hostile }: Pick<Effect, 'hostile'>) => (hostile ? COLORS.hostile : AIR);
const spot = new Vector3();
const ends = [new Vector3(), new Vector3()] as const;

/** What a fist fighter does with the skills of crafts/fist.ts. He moves air, dust and ground, and only their edges have the colour of
 * the system. What is his own on the ground has teeth or a pattern, and empties while it lasts. */
export class FistSkills {
  private readonly wards: Ward[] = [];
  private readonly quakes: Quake[] = [];
  /** The last ward that each of them let go of. The region may still speak of it. */
  private readonly past = new Map<string, number>();
  private calm = false;

  constructor(
    /** That of the open world, or the pieces of the Tower that stand for it: see vfx/fists.ts. */
    private readonly kit: Pick<WorldKit, 'arcs' | 'gusts' | 'lights' | 'marks' | 'now' | 'plain' | 'sparks' | 'splinters' | 'walls'> & Partial<Pick<WorldKit, 'depth'>>,
    private readonly light: { readonly flash: number },
    private readonly fists: WorldFists,
    /** `shine`: with the flag of that name, who draws his ward. */
    private readonly known: { readonly field: Field; readonly match?: boolean; readonly shine?: { bell(ward: Stands, now: number): void } },
  ) {}

  clear() {
    this.wards.length = this.quakes.length = 0;
    this.past.clear();
  }
  private power(share: number) {
    return share * (0.5 + 0.5 * this.light.flash);
  }
  private feel(skill: string, stage: number, face = 0, metres = 0) {
    const shake = felt(skill, stage, metres);
    if (shake) this.known.field.shaken(shake, face);
  }
  /** Of his own the page shows some before the region has said which system it is. */
  private tint(e: Effect) {
    return inkFor({ ...e, family: e.family ?? familyOf(e.skill!, this.known.field.systems()) });
  }
  private who = (e: Effect) => (e.remote ? (e.actor ?? 'other' + e.who) : '');

  act(e: Effect, now: number, share: number) {
    const { skill = '', amount: stage = 0, told } = e,
      seen = told === 'echo';
    this.fists.drawn(e);
    if (skill === 'ward') return this.raise(e, stage, now, share, seen);
    if (skill === 'quake') return this.strike(e, stage, now, share, seen);
    if (skill === 'ward_out') this.lower(this.who(e), now);
    if (seen || !e.to) return;
    const face = toward(e, e.to);
    if (!e.remote) this.feel(skill, stage, face, distance(e, e.to));
    if (this.fists.weighs(e)) return;
    if (skill === 'ward_out' && stage === stages.ward_out.opens) this.burst(e, face, notchesOf(distance(e, e.to)), now, share);
    else if (isChain(skill)) this.link(skill, stage, e, face, now, share);
  }
  /** Something came in between. What he has struck already answers without him. */
  broken(e: Effect, now: number) {
    const id = this.who(e);
    if (e.skill === 'ward') this.lower(id, now);
    if (e.skill === 'quake') for (const q of this.quakes) if (q.id === id && q.struck === undefined) q.gone ??= now;
  }

  /** Hộ Thể: two forearms, a cross of air before them and a ring at his feet, which holds as much as it still lasts. */
  private raise(e: Effect, stage: number, now: number, share: number, seen: boolean) {
    const s = stages.ward,
      id = this.who(e);
    if (stage === s.gone || (e.began !== undefined && this.past.get(id) === e.began)) return this.lower(id, now);
    let w = this.wards.find((x) => x.id === id && x.gone === undefined);
    if (!w || (stage === s.begins && !seen)) {
      this.lower(id, now);
      // Whoever comes into sight later finds it as full as it is after its first breath.
      const born = stage === s.begins ? now : now - secondsOf(skills.ward.startup);
      this.wards.push((w = { ...{ id, own: !e.remote, hostile: e.hostile, share, born, heard: now, sure: false, notches: 0, face: this.known.field.face(id) ?? 0 }, at: new Vector3(e.x, 0, e.z), arms: new Vector3(), fists: [new Vector3(), new Vector3()], tint: this.tint(e).clone() }));
    }
    w.heard = now;
    w.share = share;
    w.sure ||= e.told !== 'ahead';
    w.began ??= e.began;
    if (stage >= s.still) w.notches = stage - s.still;
    if (seen) return;
    if (stage === s.begins) this.breathe(w, now);
    else if (stage === s.stands) this.stand(w, now);
    else if (stage >= s.first && stage <= s.third) {
      w.notches = stage - s.stands;
      this.take(w, now);
    }
  }
  /** The ring closes, and nothing comes of it: what he lets go is a skill of its own. */
  private lower(id: string, now: number) {
    for (const w of this.wards) {
      if (w.id !== id || w.gone !== undefined) continue;
      w.gone = now;
      if (w.began !== undefined) this.past.set(id, w.began);
    }
  }
  /** Where he is by now. What follows him is given as seen from there. */
  private place(w: Ward) {
    const { field } = this.known,
      at = field.where(w.id),
      hands = field.hands(w.id);
    if (at) w.at.set(at.x, 0, at.z);
    w.face = field.face(w.id) ?? w.face;
    for (const [i, fist] of w.fists.entries()) {
      const p = beside(w.at, w.face, 0.3, i ? -0.16 : 0.16);
      if (hands) fist.copy(hands[i]);
      else fist.set(p.x, CHEST + 0.16, p.z);
    }
    w.arms.addVectors(...w.fists).multiplyScalar(0.5).sub(w.at);
    w.arms.y -= WRIST;
    return at ? (at as Vector3) : w.at;
  }
  /** Air that goes down with both hands. */
  private breathe(w: Ward, now: number) {
    if (this.fists.weighs(w)) return;
    const [from, to] = skills.ward.marks.trail,
      follow = this.place(w);
    for (const side of [-1, 1])
      this.fists.streak('comet', now, secondsOf(to - from) + 0.08, beside(still, w.face, 0.5, side * 0.62), beside(still, w.face, 0.08, side * 0.3), 0.1, AIR, 1.1 * this.power(w.share), 1.75, 0.85).follow = follow;
  }
  private stand(w: Ward, now: number) {
    const { sparks } = this.kit,
      few = w.share < 1;
    this.place(w);
    w.stood = now;
    if (this.fists.weighs(w)) return;
    this.cross(w, now, 0.26, 1.5);
    for (let i = 0, many = few ? 3 : 6; i < many; i++) {
      const a = w.face + (i / many) * TAU,
        p = offset(w.at, a, 0.45);
      sparks.burst(puffs, few ? 1 : 2, p.x, 0.08, p.z, Math.sin(a), 0.25, Math.cos(a), DUST, w.share);
    }
  }
  /** Two strokes that cross where his forearms do. They lie across the view, from wherever he looks. */
  private cross(w: Ward, now: number, life: number, strength: number) {
    const follow = this.place(w),
      { x, y, z } = w.arms,
      half = CROSS.flash;
    for (const lean of [-1, 1])
      this.fists.streak('cut', now, life, { x: x - half, z }, { x: x + half, z }, 0.09, AIR, strength * this.power(w.share), y + lean * half, y - lean * half).follow = follow;
  }
  /** One blow taken: the ring closes on his forearms, and what it was worth runs up both of them. */
  private take(w: Ward, now: number) {
    if (this.fists.weighs(w)) return;
    const { lights, sparks } = this.kit,
      { face, notches, share, tint } = w,
      power = this.power(share),
      follow = this.place(w),
      { arms } = w;
    this.cross(w, now, 0.3, 1.5 + 0.15 * notches);
    this.fists.ring(now, 0.28, arms, arms.y, 0.2, AIR, 1.1 * power, 1.25).follow = follow;
    for (const side of [-1, 1])
      this.fists.streak('comet', now + 0.04, 0.34, beside(still, face, 0.05, side * 0.55), arms, 0.1, tint, 1.5 * power, 0.85, arms.y).follow = follow;
    const hit = offset({ x: w.at.x + arms.x, z: w.at.z + arms.z }, face, 0.2);
    if (this.light.flash) {
      const star = lights.add('star', now, 0.2, hit.x, arms.y, hit.z, 0.6 + 0.08 * notches);
      star.tint.copy(tint);
      star.power = 0.9 * power;
      star.pull = 0.8;
    }
    sparks.burst(chips, share < 1 ? 2 : 7, hit.x, arms.y, hit.z, Math.sin(face), 0.3, Math.cos(face), tint, power);
    const heel = offset(w.at, face, -0.25);
    sparks.burst(puffs, share < 1 ? 1 : 4, heel.x, 0.08, heel.z, -Math.sin(face), 0.25, -Math.cos(face), DUST, share);
  }
  /** False once nothing is left of it. */
  private drawWard(w: Ward, now: number) {
    if (!w.sure && now - w.born > PATIENT) return false;
    // One that is closing already must not take the next one with it.
    if (w.gone === undefined && now - w.heard > SILENT) this.lower(w.id, now);
    const { lights, marks } = this.kit,
      goes = w.gone === undefined ? 0 : (now - w.gone) / GOES;
    if (goes >= 1) return false;
    this.place(w);
    const stood = now - w.born - secondsOf(skills.ward.startup),
      here = smooth(0, COMES, stood) * (1 - goes);
    if (here <= 0) return true;
    const { at, face, notches, share, tint } = w,
      power = this.power(share) * here,
      whole = secondsOf(lastsFor(notches, this.known.match) - skills.ward.startup),
      left = Math.max(0, 1 - stood / whole),
      radius = RING.radius * (1 - 0.7 * goes);
    const dry = this.fists.drawn(w);
    const weighs = this.fists.weighs(w);
    if (w.own && weighs) this.known.shine?.bell({ at, face, notches, stood, here, goes }, now);
    // Strokes that point at him and go out one after the other say the same as a ring that empties.
    if (dry) marks.teeth(at.x, at.z, 0, radius + 0.12, STROKES.long, STROKES.count, AIR, 0.8 * power, 0.75 * share * here, left, 'dabs');
    else marks.circle(at.x, at.z, radius, RING.line, RING.seed, AIR, 0.95 * power, 0.4 * share * here, Math.max(0.02, left));
    // It opens around him wherever he goes, so that there is never a second one on the ground beside this.
    const opens = w.stood === undefined ? 1 : (now - w.stood) / OPENS.lasts;
    if (opens < 1 && !dry) marks.circle(at.x, at.z, lerp(OPENS.from, OPENS.to, easeOut(opens, 2.6)), 0.1, 0.6, AIR, 0.8 * power * (1 - opens) ** 1.4, 0.25 * share * here * (1 - opens));
    for (let i = 0; i < (dry ? 0 : RING.teeth); i++) {
      const a = (i + 0.5) / RING.teeth;
      if (a > left) break;
      const yaw = Math.PI / 2 - (a - RING.seed) * TAU,
        p = offset(at, yaw, radius - RING.long);
      marks.streak(p.x, p.z, yaw, 0.09, RING.long, 0, AIR, 1.1 * power, 0.45 * share);
    }
    for (let i = 0; i < (weighs ? 0 : notches); i++) {
      const p = offset(at, face + BAR.apart[i], radius + BAR.far);
      marks.streak(p.x, p.z, face + BAR.apart[i], 0.1, BAR.long, 0, tint, 1.5 * power, 0.55 * share);
    }
    // The ground says how much he has taken, and his arms are there to be seen.
    if (weighs) return true;
    // It breathes, faintly, and does not for eyes that bear no motion.
    const breath = this.calm ? 1 : 0.85 + 0.15 * Math.cos(stood * (TAU / 0.4));
    spot.addVectors(at, w.arms);
    for (const lean of [-CROSS.rest, CROSS.rest]) {
      for (const [i, end] of ends.entries()) end.set(spot.x + (i ? 1 : -1) * CROSS.rest, spot.y + (i ? -lean : lean), spot.z);
      lights.line(ends[0], ends[1], 0.075, AIR, (0.24 + 0.05 * notches) * breath * power, 0.2 * share, 0.5);
    }
    if (w.own) for (const fist of w.fists) lights.draw('halo', fist, 0.12 + 0.03 * notches, 0, tint, (0.15 + 0.22 * notches) * power, 0.12, 0.4);
    return true;
  }

  /** All that the ward has taken goes out of both his hands: three crescents of wind, one behind the other, and the dust before them. */
  private burst(e: Effect, face: number, notches: number, now: number, share: number) {
    const { sparks } = this.kit,
      power = this.power(share),
      tint = this.tint(e),
      reach = out.reach[notches],
      half = out.half[notches],
      [from, to] = skills.ward_out.marks.trail;
    // With depth his own are strokes that go straight out, see WorldDepths: a crescent is the trace of a blade.
    if (!this.fists.dry || !whose.own) this.crescents(e, face, reach, half, tint, (0.75 + 0.12 * notches) * power, now);
    for (const side of [-0.17, 0.17])
      this.fists.streak('comet', now, secondsOf(to - from), beside(e, face, 0.45, side), beside(e, face, reach * 0.9, side * 1.6), 0.13, airOf(e), 1.1 * power);
    this.fists.ring(now, 0.24, beside(e, face, 0.7), CHEST - 0.04, 0.5 + 0.08 * notches, airOf(e), 0.9 * power);
    this.dust(e, face, reach, half, share);
    const palms = beside(e, face, 0.9);
    sparks.burst(chips, share < 1 ? 2 : 5 + 3 * notches, palms.x, CHEST, palms.z, Math.sin(face), 0.06, Math.cos(face), tint, power);
  }
  /** A wall of wind: three crescents over one another, the middle one in the colour of the system. */
  private crescents(e: Effect, face: number, reach: number, half: number, tint: Color, power: number, now: number) {
    for (const [i, { far, high, wide, strong }] of WALL.entries()) {
      const arc = this.kit.arcs.add(now + 0.015 * i, 0.1, 0.22);
      arc.at.set(e.x, high, e.z);
      arc.facing = face;
      arc.from = -half - 0.12;
      arc.to = half + 0.12;
      arc.reach = reach * far;
      arc.width = reach * wide;
      arc.gather = 0.06;
      arc.thick = 0.12;
      arc.roll = (i - 1) * 0.1;
      arc.tint.copy(i === 1 ? tint : airOf(e));
      arc.power = strong * power;
      if (this.fists.dry) this.fists.brush(arc);
    }
  }
  /** Kicked up along an arc before him. */
  private dust(at: Point, face: number, reach: number, half: number, share: number) {
    const many = share < 1 ? 3 : 7;
    for (let i = 0; i < many; i++) {
      const a = face + half * ((2 * i) / (many - 1) - 1),
        p = offset(at, a, reach * 0.62);
      this.kit.sparks.burst(puffs, share < 1 ? 1 : 2, p.x, 0.1, p.z, Math.sin(a), 0.25, Math.cos(a), DUST, share);
    }
    if (this.kit.plain || !whose.own || this.fists.dry) return;
    const gust = this.kit.gusts.add(this.kit.now, 0.12, 0.4);
    gust.at.set(at.x, 0.07, at.z);
    gust.facing = face;
    gust.from = -half;
    gust.to = half;
    gust.reach = reach;
    gust.width = reach * 0.3;
    gust.thick = 0.04;
    gust.tint.copy(GREY);
    gust.power = 0.4 * this.power(share);
  }

  /** Địa Chấn: a rim, nothing, and the ground breaks. From then on it empties, tooth by tooth, until it answers. */
  private strike(e: Effect, stage: number, now: number, share: number, seen: boolean) {
    const s = stages.quake,
      id = this.who(e);
    let q = this.quakes.findLast((x) => x.id === id && x.gone === undefined && (x.began === undefined || e.began === undefined || x.began === e.began));
    if (stage === s.gone) {
      if (q) q.gone = now;
      return;
    }
    if (!q || (stage === s.begins && !seen)) {
      const frame = [0, skills.quake.startup, ...skills.quake.after.map(({ at }) => at)][stage],
        struck = stage > s.strikes ? now - secondsOf(frame - skills.quake.startup) : undefined;
      q = { ...{ id, own: !e.remote, share, sure: false, began: e.began, hostile: e.hostile, turn: Math.random() * TAU, fell: stage >= s.strikes, struck }, at: { x: e.x, z: e.z }, face: this.known.field.face(id) ?? 0, born: now - secondsOf(frame), tint: this.tint(e).clone() };
      this.quakes.push(q);
      if (stage === s.begins) this.gather(q, now);
    }
    q.share = share;
    q.sure ||= e.told !== 'ahead';
    q.began ??= e.began;
    // Its teeth go out for as long as the region takes, so that the last of them does when the ground answers.
    if (seen && stage === s.strikes) q.struck = now;
    if (seen) return;
    if (q.own) this.feel('quake', stage);
    if (stage === s.strikes) this.fall(q, now);
    else if (stage === s.answers) this.answer(q, now);
    else if (stage > s.strikes) q.beat = { at: now, nth: stage - s.first };
  }
  /** Air closes into his fist, and the dust goes with it. */
  private gather(q: Quake, now: number) {
    if (this.fists.weighs(q)) return;
    const { at, face, share } = q,
      many = share < 1 ? 3 : 8;
    if (this.fists.dry)
      // From all around into the fist that he has raised.
      for (let i = 0; i < (share < 1 ? 3 : 6); i++) {
        const near = beside(at, face, 0.1, -0.2);
        this.fists.streak('cut', now + 0.02 * i, secondsOf(12), offset(at, face + (i / 6) * TAU + 0.4, 1.9), near, 0.14, AIR, 1, 0.3 + 0.35 * (i % 3), 1.95).turn = 0.95;
      }
    else this.fists.ring(now, secondsOf(10), beside(at, face, 0.1, -0.3), 1, 0.12, airOf(q), 1.1 * this.power(share), 1.2);
    for (let i = 0; i < many; i++) {
      const a = (i / many) * TAU,
        p = offset(at, a, 1.5);
      this.kit.sparks.burst(puffs, 1, p.x, 0.12, p.z, -Math.sin(a), 0.12, -Math.cos(a), DUST, share);
    }
  }
  private ring(at: Point, from: number, to: number, life: number, line: number, tint: Color, power: number, share: number, now: number) {
    if (this.fists.dry) return;
    const ring = this.kit.marks.add('ring', now, life, at.x, at.z, to);
    ring.from = from;
    ring.line = line;
    ring.tint.copy(tint);
    ring.power = power;
    ring.cover = 0.35 * share;
  }
  private crack({ at, share, tint, turn }: Quake, radius: number, life: number, power: number, now: number) {
    const crack = this.kit.marks.add('crack', now, life, at.x, at.z, radius);
    crack.line = 0.06;
    crack.seed = 0;
    crack.yaw = turn;
    crack.tint.copy(tint);
    crack.power = power * this.power(share);
    crack.cover = 0.5 * share;
  }
  private fall(q: Quake, now: number) {
    const { at, face, share, tint } = q,
      { lights, plain, sparks, splinters, walls } = this.kit,
      power = this.power(share),
      few = share < 1;
    q.struck = now;
    if (this.fists.weighs(q)) return;
    this.crack(q, quake.reach, 0.6, 1.2, now);
    this.ring(at, 0.3, quake.reach, 0.4, 0.3, airOf(q), 1.1 * power, share, now);
    this.ring(at, 0.2, quake.reach * 0.75, 0.46, 0.2, tint, 0.9 * power, share, now + 0.04);
    const fist = offset(at, face, 0.45);
    if (this.light.flash && !this.fists.dry) {
      const star = lights.add('star', now, 0.22, fist.x, 0.3, fist.z, 1.1);
      star.tint.copy(tint);
      star.power = 1.5 * power;
      star.pull = 0.8;
    }
    // One bank of it even on a weak machine, for nothing else says how far it goes.
    if (this.fists.dry) this.bank(at, 0.9, 2.7, 0.95, 1.1, share, now);
    if (!plain) {
      if (!this.fists.dry) {
        const wall = walls.add('wave', now, 0.45, at.x, 0, at.z);
        wall.from = 0.9;
        wall.to = 2.3;
        wall.width = 0.45;
        // Its highest points stand a third above this, still below half a metre.
        wall.height = 0.36;
        wall.lean = 0.4;
        wall.tint.copy(GREY);
        wall.power = 0.5 * power;
        wall.cover = 0.6 * share;
      }
      this.around(at, 0.8, few ? 5 : 16, 1, share, clouds, GREY);
      splinters.burst(stones, few ? 3 : 12, fist.x, 0.1, fist.z, 0, 1, 0, STONE);
    }
    this.around(at, 1.5, few ? 4 : 9, few ? 1 : 2, share);
    sparks.burst(chips, few ? 2 : 9, fist.x, 0.2, fist.z, 0, 1, 0, tint, power);
  }
  /** A bank of dust with the weight of the ground in it: it is thrown up, runs out and comes down again. It gives no light. */
  private bank(at: Point, from: number, to: number, height: number, life: number, share: number, now: number) {
    const bank = this.kit.walls.add('dust', now, life, at.x, 0, at.z);
    bank.tint.copy(GREY);
    Object.assign(bank, { from, to, height, width: height * 1.6, lean: 0.35, power: 1, cover: 0.92 * share });
  }
  private around(at: Point, far: number, places: number, many: number, share: number, recipe = puffs, tint = DUST) {
    for (let i = 0; i < places; i++) {
      const a = ((i + 0.5) / places) * TAU,
        p = offset(at, a, far);
      this.kit.sparks.burst(recipe, many, p.x, 0.1, p.z, Math.sin(a), 0.35, Math.cos(a), tint, share);
    }
  }
  private answer(q: Quake, now: number) {
    const { at, share, tint, turn } = q,
      { plain, splinters } = this.kit,
      power = this.power(share),
      few = share < 1;
    q.answered = now;
    if (this.fists.weighs(q)) return;
    this.crack(q, quake.again, 0.9, 1.5, now);
    this.ring(at, 0.6, quake.again, 0.55, 0.34, tint, 1.25 * power, share, now);
    this.ring(at, 0.4, quake.again * 0.9, 0.5, 0.14, airOf(q), 0.9 * power, share, now + 0.05);
    if (this.fists.dry) this.bank(at, quake.reach * 0.6, quake.again, 1.25, 1.2, share, now + 0.03);
    for (let i = 0; i < COLUMNS; i++) {
      const p = offset(at, turn + (i / COLUMNS) * TAU, quake.reach),
        column = this.fists.streak('cut', now + 0.012 * i, 0.46, p, p, 0.22, tint, 1.7 * power, -0.3, 2.1);
      column.cover = (this.fists.dry ? 1 : 0.5) * share;
      if (!plain) splinters.burst(stones, few ? 1 : 2, p.x, 0.1, p.z, 0, 1, 0, STONE);
    }
    this.around(at, quake.reach, few ? 4 : 12, few ? 1 : 2, share);
  }
  private drawQuake(q: Quake, now: number) {
    const { at, face, share, tint, turn } = q,
      dry = this.fists.drawn(q),
      weighs = this.fists.weighs(q),
      { lights, marks } = this.kit,
      passed = now - q.born,
      frame = passed * 60;
    if (!q.sure && passed > PATIENT) q.gone ??= now;
    const goes = 1 - Math.min(1, (now - (q.gone ?? q.answered ?? now)) / GOES),
      power = this.power(share) * goes;
    if (q.struck === undefined) {
      if (goes <= 0 || frame > skills.quake.startup + PATIENT * 60) return false;
      // As far as it will reach, and hardly more than that: everything else keeps quiet before the blow. With depth the ground begins to give.
      if (dry) marks.cracks(at.x, at.z, turn, quake.reach * (0.3 + 0.7 * smooth(0, 14, frame)), 0.05, WET, 0, 0.8 * share * goes);
      else marks.circle(at.x, at.z, quake.reach, 0.035, 0, airOf(q), 0.7 * power, 0.25 * share * goes, smooth(0, 8, frame));
      const lit = weighs ? 0 : smooth(4, 12, frame) * (1 - smooth(16, 20, frame)),
        near = beside(at, face, 0.05, -0.18),
        fist = this.known.field.hands(q.id)?.[1] ?? spot.set(near.x, 1.9, near.z);
      if (lit > 0) lights.draw('halo', fist, dry ? 0.2 : 0.32, 0, tint, 1.7 * lit * power, 0.2 * share, 0.4);
      if (!weighs && !q.fell && q.gone === undefined && frame >= skills.quake.marks.trail[0]) {
        q.fell = true;
        const [from, to] = skills.quake.marks.trail;
        this.fists.streak('comet', now, secondsOf(to - from), fist, offset(at, face, 0.45), 0.14, airOf(q), 1.3 * power, fist.y, 0.15);
      }
      return true;
    }
    // The cracks are the rays of the star in the middle. They light up with a far drum, and cool down last.
    const beat = q.beat ? (0.55 + 0.25 * q.beat.nth) * Math.exp(-6 * (now - q.beat.at)) : 0,
      cools = q.answered === undefined ? (q.gone === undefined ? 1 : goes) : 1 - Math.min(1, (now - q.answered) / COOLS);
    if (cools <= 0 || now - q.struck > secondsOf(skills.quake.echo) + COOLS + PATIENT) return false;
    if (!weighs) marks.cracks(at.x, at.z, turn, quake.reach, 0.055, tint, (0.9 + 2.4 * beat) * this.power(share) * cools, 0.55 * share * cools);
    if (goes <= 0) return true;
    const left = Math.max(0, 1 - (now - q.struck) / secondsOf(skills.quake.echo)),
      opens = Math.min(1, (now - q.struck) / 0.1);
    // A rival's stays as it was: it is a warning.
    if (dry) marks.teeth(at.x, at.z, 0, quake.again, DABS.long, DABS.count, flags.shine ? THUNDER : tint, 1.2 * power * opens, 0.75 * share * opens * goes, left, 'dabs');
    else marks.teeth(at.x, at.z, 0, quake.again, TEETH.long, TEETH.count, tint, 0.8 * power * opens, 0.42 * share * opens * goes, left);
    if (beat > 0.02 && !weighs) marks.glow(at.x, at.z, quake.reach * 0.8, tint, 0.35 * beat * power, 0.12 * share * goes);
    return true;
  }

  /** Liên Hoàn: left and right, low, and one of three ends, each a third blow grown larger. */
  private link(skill: Chain, stage: number, e: Effect, face: number, now: number, share: number) {
    const s = stages[skill];
    if (stage === s.begins) return;
    if (stage !== s.ends) return this.low(e, stage === s.left ? 0 : 1, face, now, share);
    this[skill](e, face, this.tint(e), now, share);
  }
  /** One of the two that go to the belly. The air bursts at his fist, and runs on as far as the blow does. */
  private low(e: Effect, hand: 0 | 1, face: number, now: number, share: number) {
    const { x, z } = beside(e, face, LOW.far, hand ? -0.15 : 0.15),
      fist = this.known.field.hands(this.who(e))?.[hand] ?? spot.set(x, LOW.high, z),
      { y } = fist,
      air = airOf(e),
      power = this.power(share);
    this.fists.streak('comet', now, 0.2, fist, offset(fist, face, chain.blow.reach * 0.86 - LOW.far), 0.11, air, 1.15 * power, y);
    this.fists.ring(now, 0.22, fist, y, 0.36, air, power);
    this.kit.sparks.burst(chips, share < 1 ? 1 : 5, fist.x, y, fist.z, Math.sin(face), 0.1, Math.cos(face), air, 0.8 * power);
  }
  /** Xuyên Tâm: one fist with everything behind it, and a furrow under it. */
  private chain_thrust(e: Effect, face: number, tint: Color, now: number, share: number) {
    const { reach } = chain.thrust,
      { lights, marks, sparks } = this.kit,
      power = this.power(share),
      from = beside(e, face, 0.35),
      end = beside(e, face, reach + 0.25),
      dx = Math.sin(face),
      dz = Math.cos(face);
    this.fists.streak('cut', now, 0.36, from, end, 0.13, airOf(e), 2 * power);
    this.fists.streak('cut', now, 0.3, from, end, 0.3, tint, 0.9 * power);
    this.fists.streak('comet', now, ENDS, from, end, 0.1, tint, 1.2 * power);
    for (let i = 0; i < 3; i++) this.fists.ring(now + i * 0.03, 0.3, beside(e, face, reach * (0.4 + 0.26 * i)), CHEST, 0.66 - 0.17 * i, i ? tint : airOf(e), 1.1 * power);
    if (this.light.flash && !this.fists.dry) {
      const p = beside(e, face, 0.9),
        star = lights.add('star', now, 0.2, p.x, CHEST, p.z, 1);
      star.tint.copy(tint);
      star.power = 1.4 * power;
      star.pull = 0.8;
    }
    const middle = offset(e, face, reach / 2 + 0.3),
      furrow = marks.add('wake', now, 0.6, middle.x, middle.z, 0.4);
    furrow.yaw = face;
    furrow.length = reach / 2;
    furrow.stroke = 0.12;
    furrow.tint.copy(tint);
    furrow.power = 0.9 * power;
    furrow.cover = 0.35 * share;
    sparks.burst(chips, share < 1 ? 3 : 14, end.x, CHEST, end.z, dx, 0.04, dz, tint, power);
    sparks.burst(puffs, share < 1 ? 2 : 6, e.x - dx * 0.3, 0.1, e.z - dz * 0.3, -dx, 0.3, -dz, DUST, share);
  }
  /** Đẩy Sơn: a wall of wind that takes everybody along. */
  private chain_push(e: Effect, face: number, tint: Color, now: number, share: number) {
    const { reach, half } = chain.push,
      power = this.power(share);
    if (!this.fists.dry || !whose.own) this.crescents(e, face, reach, half, tint, 1.1 * power, now);
    for (const side of [-0.2, 0.2])
      this.fists.streak('comet', now, ENDS, beside(e, face, 0.45, side), beside(e, face, reach * 0.95, side * 1.8), 0.15, airOf(e), 1.2 * power);
    this.fists.ring(now, 0.3, beside(e, face, reach * 0.5), CHEST - 0.04, 0.9, airOf(e), 1.1 * power);
    this.dust(e, face, reach, half, share);
  }
  /** Toàn Phong: once around on one heel. */
  private chain_whirl(e: Effect, face: number, tint: Color, now: number, share: number) {
    const { reach } = chain.whirl,
      { arcs, marks } = this.kit,
      power = this.power(share);
    for (const [i, { far, high, wide, strong }] of WHIRL.entries()) {
      const arc = arcs.add(now - 0.05 + 0.015 * i, 0.16, 0.24);
      arc.at.set(e.x, high, e.z);
      arc.facing = face;
      arc.from = -1.62;
      arc.to = 4.3;
      arc.reach = (reach + 0.15) * far;
      arc.width = reach * wide;
      arc.gather = 0.1;
      arc.thick = 0.16;
      arc.tint.copy(i === 1 ? tint : airOf(e));
      arc.power = strong * power;
      if (this.fists.dry) Object.assign(this.fists.brush(arc), { roll: [0.06, -0.12, 0.17][i], facing: face + 2.1 * i, to: 2.9 });
    }
    this.ring(e, 0.5, reach, 0.5, 0.14, tint, 0.9 * power, share, now);
    this.around(e, reach * 0.8, share < 1 ? 4 : 10, share < 1 ? 1 : 2, share);
    if (this.fists.dry) return;
    const rim = marks.add('ring', now, 0.5, e.x, e.z, reach * 0.8);
    rim.from = 0.4;
    rim.line = 0.08;
    rim.tint.copy(airOf(e));
    rim.power = 0.6 * power;
    rim.cover = 0.2 * share;
  }

  /** For every frame. `still`: for eyes that bear no motion. */
  draw(now: number, calm: boolean) {
    this.calm = calm;
    // His own first: what does not fit is left out.
    for (const own of [true, false]) {
      whose.own = own;
      for (let i = this.wards.length - 1; i >= 0; i--) if (this.wards[i].own === own && !this.drawWard(this.wards[i], now)) this.wards.splice(i, 1);
      for (let i = this.quakes.length - 1; i >= 0; i--) if ((this.quakes[i].own || !!this.quakes[i].hostile) === own && !this.drawQuake(this.quakes[i], now)) this.quakes.splice(i, 1);
    }
    whose.own = true;
  }
}
