/**
 * With the flag `shine`: the light that the blows of fists and of a brush had lost. worldHeavy.ts and worldArrays.ts go on drawing what a blow
 * leaves behind, dust and stone and ink. This adds what comes before that: a breath in which everything is drawn in, a flash of a frame or
 * two, a shape that is as large as it gets at once, and something that stands higher than he does.
 *
 * What fists have of it stands in worldShineFists.ts. A brush only touches: wind, lightning or stone answers it, each with a shape and a
 * colour of its own.
 *
 * Nothing here says where a skill reaches or when it strikes, like in the two files it goes with.
 */
import { Vector3, type Color } from 'three';
import type { Family } from '../world/build';
import { array } from '../world/callings';
import { stages as seals } from '../world/crafts/seal';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { rand, smooth } from './vfx/math';
import { SYSTEMS } from './worldGlow';
import { chips, frames, motes, TAU, WHITE } from './worldLayers';
import { ShineFists } from './worldShineFists';

/** Seconds between two beats of a circle, and how long it is remembered without one. */
const BEAT = 1;
const FORGETS = 1.35;
/** So many beats has a circle that nothing has shortened. */
const BEATS = 8;

/** A circle that beats, and whose bodies stand in it. */
type Array_ = Point & { radius: number; families: Family[]; born: number; beat: number; beats: number; seed: number };

type Flight = { at: number; from: Point; y: number; to: Point; end: number; high: number; takes: number; tint: Color; power: number; half: number };

export class Shine extends ShineFists {
  private arrays: Array_[] = [];
  private flights: Flight[] = [];

  override clear() {
    super.clear();
    this.arrays = [];
    this.flights = [];
  }

  // The brush.

  /** Which of her two systems this blow is written in: one after the other, and the last in the first again. */
  private systemOf({ family, amount = 1 }: Effect): Family {
    const pair = this.known.field.systems();
    return family ?? pair[amount === 2 ? 1 : 0] ?? pair[0] ?? 'slash';
  }
  /** One of the three, a few frames before it lands. */
  brush(e: Effect, to: Point, face: number, met: number, wait: number) {
    const { amount = 1, form } = e,
      tint = SYSTEMS[this.systemOf(e)],
      tip = this.known.field.tip?.('') ?? { ...offset(e, face - 1, 0.9), y: 1.2 },
      power = 0.4 + 0.6 * this.light.flash;
    if (wait)
      for (let i = 0; i < (this.kit.plain ? 2 : 3); i++) {
        const a = face + 2.1 * i + 0.6;
        this.streak('dart', met - frames(7), frames(7), offset(tip, a, 0.8), tip.y + 0.35 * (i - 1), tip, tip.y, 0.05, tint, 1.5 * power, 0.15);
      }
    if (form === 'wide') return;
    // It runs over the ground to him. If nobody is there it runs all the way, and nothing comes up.
    const from = offset(e, face, 0.7);
    this.streak('dart', met - frames(4), frames(11), from, 0.12, offset(to, face, 0.1), 0.12, amount === 3 ? 0.17 : 0.12, tint, 2.6 * power, 0.3).pull = 0.2;
    if (this.kit.plain) return;
    const far = distance(from, to);
    for (let i = 0; i < 4; i++) {
      const p = offset(offset(from, face, far * (0.16 + 0.22 * i)), face + Math.PI / 2, (i % 2 ? 1 : -1) * 0.16),
        dot = this.mark('glow', met + frames(i), 0.9, p, 0.2, tint, 0.55 * power, 0.5);
      dot.seed = i;
    }
  }
  /** Somebody has been struck by one of them, and what she has called comes up where he stands. */
  written(p: Point, e: Effect, face: number, whole: boolean, now: number) {
    const { amount = 1, form } = e,
      family = this.systemOf(e),
      tint = SYSTEMS[family],
      last = amount === 3 && !form;
    this.answersAt(p, family, now, last ? 1.35 : whole ? 1 : 0.75);
    if (!whole) return;
    this.lights(p, 1.2, tint, last ? 2.6 : 0.9, frames(12), last ? 4.5 : 3.2);
    if (!last) return;
    // A seal comes down on him out of the air, and stays on the ground.
    this.white(now, p, 1, 0.5);
    this.pillar(now - frames(1), 12, p, 3.6, 0.42, tint, 1.7);
    this.seal(now, 90, p, 0.95, face, tint, 1.2);
  }
  /** The small sign of a system: a gust that goes round him, lightning out of the sky, or stone that breaks up under him. */
  private answersAt(p: Point, family: Family, now: number, size: number) {
    const { plain, sparks } = this.kit,
      tint = SYSTEMS[family],
      power = 0.45 + 0.55 * this.light.flash;
    if (family === 'slash') {
      this.funnel(now, frames(22), p, 0.5 * size, 1.9 * size, 0.7, tint, 1.6, 3);
      this.hoop(now, frames(11), p, 0.7, 0, 0.85 * size, 1.1 * power, tint, true, rand(0, TAU), 0.3);
      if (!plain) sparks.burst(motes, this.few(8), p.x, 0.8, p.z, 0, 1, 0, tint, 1.2, frames(3));
    } else if (family === 'pierce') {
      this.strikes(now, p, 3 * size, 0.6 * size, tint, 1.6, 14);
      this.star(now, frames(8), p, 1, 0.8 * size, tint, 1.8);
      if (!plain) sparks.burst(chips, this.few(12), p.x, 0.6, p.z, 0, 0.6, 0, tint, 1.1);
    } else {
      const { rings } = this.kit.carved ?? {};
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + now,
          foot = offset(p, a, 0.5 * size);
        rings?.jump(foot, a, 0.85 * size * rand(0.8, 1.15), 0.012 * i, now, tint, 0.34);
        this.pillar(now + frames(i), 13, foot, 1.5 * size, 0.2, tint, 1.2);
      }
      rings?.puff(p, 0.2 * size, 0, plain ? 0 : 3);
      this.mark('glow', now, frames(20), p, 0.9 * size, tint, 0.9 * power, 0.1);
    }
  }

  /** Bày Trận: the seal opens under her feet, ink goes round her and flies to where the circle is to lie. */
  cast(e: Effect, at: Point, now: number) {
    const [family = 'slash'] = this.known.field.systems(),
      tint = SYSTEMS[e.family ?? family],
      { radius = array.radius } = e,
      power = 0.4 + 0.6 * this.light.flash,
      face = toward(e, at);
    this.known.field.glows?.(tint);
    this.seal(now, 34, e, 0.95, face, tint, 1.3);
    this.lights(e, 1.2, tint, 2.4, frames(12), 3.6);
    this.pillar(now, 14, e, 2.9, 0.55, tint, 0.8);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU,
        sets = offset(at, face + Math.PI + a, radius - 0.1);
      Object.assign(this.arc(now, 0.13, 0.12, e, 0.6 + 0.35 * i, face + a, tint, 1.5 * power), { roll: 0.12 * (i - 1), from: -0.4, to: 2.1, reach: 1.4, width: 0.34, thick: 0.08, gather: 0.3 });
      this.flies(now + frames(6 + i), offset(e, face + a + 1.9, 1.3), 0.9, sets, 0.1, 1, 13, tint, 1.7 * power, 0.1);
    }
    this.sheaf('dry', now + frames(4), frames(30), offset(e, face, 0.4), 1.1, at, 0.15, 0.06, tint, 0.8, 0.9);
    this.arrays = this.arrays.filter((a) => distance(a, at) > 0.6);
  }
  /** Something that goes there in a bow, `high` metres over the straight way, in so many frames. */
  private flies(at: number, from: Point, y: number, to: Point, end: number, high: number, takes: number, tint: Color, power: number, half: number) {
    this.flights.push({ at, from, y, to, end, high, takes: frames(takes), tint, power, half });
  }
  /** Where they are now: a bright head, and behind it the way it has come, in three pieces so that it bends. */
  private drawFlight({ at, from, y, to, end, high, takes, tint, power, half }: Flight, now: number) {
    const t = (now - at) / takes;
    if (t < 0) return true;
    if (t > 1.45) return false;
    const { lights } = this.kit,
      where = (k: number, v: Vector3) => v.set(from.x + (to.x - from.x) * k, y + (end - y) * k + 4 * high * k * (1 - k), from.z + (to.z - from.z) * k),
      head = Math.min(1, t);
    for (let i = 0; i < 3; i++) {
      const [a, b] = [t - 0.15 * (i + 1.25), t - 0.15 * i];
      if (b <= 0 || a >= 1) continue;
      lights.line(where(Math.max(0, a), this.back), where(Math.min(1, b), this.front), half * (1 - 0.24 * i), tint, power * (1 - 0.3 * i), 0.3, 0.3);
    }
    if (t < 1) lights.draw('halo', where(head, this.front), half * 1.7, 0, tint, power * 1.6, 0.2, 0.3);
    return true;
  }
  private readonly back = new Vector3();
  private readonly front = new Vector3();
  private arrayAt(e: Point & { radius?: number }, now: number): Array_ {
    let found = this.arrays.find((a) => distance(a, e) < 0.6);
    if (!found) this.arrays.push((found = { x: e.x, z: e.z, radius: e.radius ?? array.radius, families: [], born: now, beat: now, beats: 0, seed: Math.random() }));
    return found;
  }
  /** With each beat, and once for each of its systems. */
  beat(e: Effect, family: Family, opening: boolean, now: number) {
    const a = this.arrayAt(e, now),
      tint = SYSTEMS[family],
      { plain } = this.kit,
      power = 0.45 + 0.55 * this.light.flash,
      { radius = array.radius } = e,
      again = a.beat === now && a.families.length > 0;
    if (!again) a.beats++;
    a.beat = now;
    a.radius = radius;
    if (!a.families.includes(family)) a.families.push(family);
    if (!again) {
      // Light runs once round its rim, or stands in all of it at once when it closes.
      const many = plain ? 6 : 10;
      for (let i = 0; i < many; i++) {
        const [from, to] = [offset(a, (i / many) * TAU, radius), offset(a, ((i + 1) / many) * TAU, radius)];
        this.streak('cut', now + (opening ? 0 : frames(i * 0.5)), frames(opening ? 13 : 9), from, 0.16, to, 0.16, opening ? 0.16 : 0.1, tint, (opening ? 2.6 : 1.5) * power, 0.2).pull = 0;
      }
      this.lights(a, 1, tint, opening ? 3.4 : 1.5, frames(opening ? 24 : 16), radius + 2.6);
      if (opening) this.curtain(now, frames(16), a, [radius, radius * 1.03], 1.5, 5, tint, 1.3);
    }
    if (family === 'slash') {
      this.hoop(now, frames(14), a, 0.4, 0, radius * 0.9, 1.2 * power, tint, true, rand(0, TAU), 0.16);
    } else if (family === 'pierce') {
      // From post to post, and from the sky into the middle.
      for (let i = 0; i < POSTS; i++) {
        if (plain && i % 2) continue;
        const [from, to] = [this.foot(a, i), this.foot(a, i + 1)];
        this.forked(now + frames(i), opening ? 22 : 15, from, 2.05, to, 2.05, 0.42, tint, opening ? 1.5 : 1.2);
      }
      this.strikes(now + frames(2), offset(a, rand(0, TAU), radius * rand(0, 0.4)), opening ? 5.4 : 4.4, 0.75, tint, opening ? 1.8 : 1.3, 16);
      if (opening && !plain) for (let i = 0; i < 2; i++) this.strikes(now + frames(4 + 2 * i), this.foot(a, i * 2 + 1), 5, 0.6, tint, 1.3, 14);
    } else
      for (let i = 0; i < PILLARS; i++) {
        const foot = this.base(a, i);
        this.pillar(now + frames(i % 3), opening ? 24 : 16, foot, opening ? 3 : 2.5, 0.42, tint, opening ? 1.35 : 1);
        if (opening) this.kit.carved?.rings.puff(foot, 0.24, frames(i % 3), plain ? 0 : 2);
      }
  }
  /** What a beat does to one of those inside. */
  touch(p: Point, family: Family, now: number) {
    this.answersAt(p, family, now, 0.7);
  }
  private foot = (a: Array_, i: number) => offset(a, (i / POSTS) * TAU + 0.3, a.radius * 0.83);
  private base = (a: Array_, i: number) => offset(a, (i / PILLARS) * TAU + 0.9, a.radius * (i % 2 ? 0.68 : 0.5));
  /** The stones of them that stand in it, for this frame. */
  private stands(a: Array_, now: number) {
    const since = now - a.beat,
      { rings } = this.kit.carved ?? {};
    if (since > FORGETS || !rings) return false;
    const last = a.beats >= BEATS,
      sinks = 1 - smooth(last ? 0.45 : BEAT + 0.12, last ? 0.8 : FORGETS, since),
      risen = a.beats > 1 ? 1 : 0,
      // Up with the beat, a little too far, and then down to a third, so that they hide nobody.
      jumps = since < 0.2 ? smooth(0, 0.16, since) * 1.08 : 1.08 - 0.68 * smooth(0.2, 0.62, since),
      up = Math.max(jumps, risen * 0.4) * sinks;
    if (a.families.includes('slash')) {
      // One wind for as long as it lies there. It swells with every beat, and does not come anew: that would be a flash each time.
      const stood = now - a.born,
        swells = a.beats > 1 ? 0.16 + 0.2 * smooth(0, 0.14, since) * Math.exp(-2.2 * since) : 0.16 + 1.2 * Math.exp(-5 * Math.max(0, stood - 0.1)),
        grown = smooth(0, 0.22, stood);
      this.kit.walls.draw('funnel', a.x, 0, a.z, a.radius * 0.36, 0.6, 3.7 * grown, 4, SYSTEMS.slash, 0.75, swells * (0.9 + 0.7 * this.light.flash), Math.min(0.5, stood) + 0.5 * (1 - sinks), a.seed, stood);
    }
    if (a.families.includes('pierce'))
      for (let i = 0; i < POSTS; i++) {
        const high = 2.15 * (0.92 + 0.13 * ((i * 0.618) % 1));
        rings.stand(a, (i / POSTS) * TAU + 0.3, a.radius * 0.83, i * 3, high * up, { long: 0.34, high: high * 1.05, deep: 0.3 }, SYSTEMS.pierce, 0.9, 1.1 + 1.6 * Math.exp(-since * 5), true, 0.05 * (i % 2 ? 1 : -1));
      }
    if (a.families.includes('crush'))
      for (let i = 0; i < PILLARS; i++) {
        const high = 1.6 + 0.65 * ((i * 0.618) % 1);
        rings.stand(a, (i / PILLARS) * TAU + 0.9, a.radius * (i % 2 ? 0.68 : 0.5), 20 + i * 7, high * up, { long: 0.72, high: high * 1.05, deep: 0.5 }, SYSTEMS.crush, 1, 0.6 + 1.4 * Math.exp(-since * 4), true, 0.1 * (i % 2 ? 1 : -1));
      }
    return true;
  }

  /** Khai Trận: the light runs into the middle, a thread of white stands there, and every beat that is left flies away as a star. */
  unseal(e: Effect, stage: number, now: number) {
    const s = seals.unseal,
      a = this.arrays.find((one) => distance(one, e) < 0.6),
      [first = 'slash'] = this.known.field.systems(),
      family = e.family ?? a?.families[0] ?? first,
      tint = SYSTEMS[family],
      { plain } = this.kit,
      power = 0.4 + 0.6 * this.light.flash,
      { radius = array.radius } = e;
    if (stage === s.begins) {
      const many = plain ? 6 : 12;
      for (let i = 0; i < many; i++) {
        const at = (i / many) * TAU;
        this.streak('dart', now + frames(i % 2), frames(11), offset(e, at, radius), 0.15, offset(e, at + 0.5, 0.3), 0.3, 0.13, tint, 1.9 * power, 0.2).pull = 0;
      }
    } else if (stage === s.gathers) {
      this.star(now, frames(9), e, 0.7, 0.9, tint, 1.7);
      for (let i = 0; i < 6; i++) this.kit.carved?.rings.jump(offset(e, i * 1.05, radius * 0.5), i, 0.22, frames(i % 3), now, tint, 0.4);
    } else if (stage === s.bursts) {
      const left = Math.max(1, BEATS - (a?.beats ?? 4));
      // The other system bursts in the same tick.
      if (!a || a.families.length) this.white(now, e, 1.2, 1.1);
      this.pillar(now, 9, e, 7, 0.34, WHITE, 1.6);
      this.pillar(now + frames(1), 26, e, 6.2, 1.1, tint, 1.5);
      this.lights(e, 1.8, tint, 5, frames(26), radius + 5);
      this.cracked(now, 1.3, e, radius * 0.95, tint, 2);
      if (family === 'slash') {
        this.funnel(now, 0.62, e, radius * 0.4, 5.8, 1, tint, 1.3, 4);
        this.hoop(now, frames(18), e, 0.4, 0, radius, 1.5 * power, tint, true, 0.4, 0.14);
        this.hoop(now + frames(3), frames(16), e, 1.6, 0, radius * 0.7, 1.2 * power, tint, true, 2, 0.14);
      } else if (family === 'pierce') for (let i = 0; i < (plain ? 4 : 8); i++) this.strikes(now + frames(1 + i), offset(e, i * 2.4, radius * (0.25 + 0.6 * ((i * 0.618) % 1))), rand(4.4, 6), 0.75, tint, 1.7, 17);
      else
        for (let i = 0; i < (plain ? 5 : 9); i++) {
          const foot = offset(e, i * 2.4, radius * (0.2 + 0.65 * ((i * 0.618) % 1)));
          this.kit.carved?.rings.jump(foot, i, rand(1.1, 1.9), frames(i % 4), now, tint, rand(0.4, 0.7));
          this.pillar(now + frames(i % 4), 20, foot, rand(2.6, 4), 0.4, tint, 1.2);
        }
      const stars = Math.min(left, plain ? 3 : BEATS);
      for (let i = 0; i < stars; i++) {
        const way = (i / stars) * TAU + 0.4,
          to = offset(e, way, radius + rand(1, 2.4)),
          takes = 17 + (i % 3) * 2;
        this.flies(now + frames(1 + (i % 3)), offset(e, way, 0.2), 1.6, to, 0.1, rand(1.9, 2.8), takes, tint, 2.4 * power, 0.15);
        this.star(now + frames(takes), frames(9), to, 0.35, 0.65, tint, 1.7);
        this.mark('glow', now + frames(takes), frames(22), to, 0.9, tint, 0.8 * power, 0.1);
      }
      if (a) {
        // It has been spent, and so has the wind in it.
        this.arrays = this.arrays.filter((one) => one !== a);
      }
    }
  }

  override draw(now: number) {
    super.draw(now);
    this.arrays = this.arrays.filter((a) => this.stands(a, now));
    this.flights = this.flights.filter((f) => this.drawFlight(f, now));
  }
}
/** Lôi Trận has five posts, Thạch Trận five pillars. */
const POSTS = 5;
const PILLARS = 5;
