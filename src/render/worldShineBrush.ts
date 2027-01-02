/**
 * With the flag `shine`: what the brush of the player's own has of light, see worldGlow.ts. It only touches: wind, lightning or stone answers
 * it, each with a shape and a colour of its own. worldArrays.ts goes on drawing the ink and the stones that it leaves behind.
 *
 * Nothing here says where a skill reaches or when it strikes.
 */
import { Vector3, type Color } from 'three';
import type { Family } from '../world/build';
import { array } from '../world/callings';
import { grand, skills, stages as seals } from '../world/crafts/seal';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { rand, smooth } from './vfx/math';
import { SYSTEMS } from './worldGlow';
import { chips, frames, INKED, motes, TAU, WHITE } from './worldLayers';
import { ShineFists } from './worldShineFists';

/** Seconds between two beats of a circle, and how long it is remembered without one. */
const BEAT = 1;
const FORGETS = 1.35;
/** So many beats has a circle that nothing has shortened. */
const BEATS = 8;

/** Đại Trận. The star hangs so high over the middle, and every stroke of the drum makes it larger. In the last frames before the blow it falls. */
const HANGS = 4.4;
const FALLS = 3;
const STRIKES = skills.grand.marks.hits[0];
/** On its way: `beats` of the drum have been heard. */
type Great = Point & { face: number; families: Family[]; tint: Color; born: number; beats: number; beat: number; gone?: number };

/** A circle that beats, and whose bodies stand in it. `face`: where she stood when she drew it, from which its stones are counted. */
type Array_ = Point & { face: number; radius: number; families: Family[]; born: number; beat: number; beats: number; seed: number };

export type Flight = { at: number; from: Point; y: number; to: Point; end: number; high: number; takes: number; tint: Color; power: number; half: number };

export class ShineBrush extends ShineFists {
  protected arrays: Array_[] = [];
  /** Which way the last one faces that she has set out to draw. It keeps that wherever she takes it. */
  private faces = 0;
  private great?: Great;
  /** When the wind of the last great one rose. That of the circle lies down while she calls it, and comes back after it. */
  private blew = -9;
  protected flights: Flight[] = [];

  override clear() {
    super.clear();
    this.arrays = [];
    this.flights = [];
    this.faces = 0;
    this.great = undefined;
    this.blew = -9;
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
      last = amount === 3 && !form,
      even = !!this.known.match && !last;
    this.answersAt(p, family, now, last ? 1.35 : !whole ? 0.75 : even ? 1.2 : 1);
    if (!whole) return;
    this.lights(p, 1.2, tint, last ? 2.6 : even ? 1.7 : 0.9, frames(12), last ? 4.5 : even ? 3.8 : 3.2);
    if (!last) return;
    // A seal comes down on him out of the air, and stays on the ground.
    this.white(now, p, 1, 0.5);
    this.pillar(now - frames(1), 12, p, 3.6, 0.42, tint, 1.7);
    this.seal(now, 90, p, 0.95, face, tint, 1.2);
  }
  /** The small sign of a system: a gust that goes round him, lightning out of the sky, or stone that breaks up under him. */
  protected answersAt(p: Point, family: Family, now: number, size: number) {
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
        this.pillar(now + frames(i), 10, foot, 1.2 * size, 0.1, tint, 1.2);
      }
      rings?.puff(p, 0.2 * size, 0, plain ? 0 : 1);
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
    this.faces = face + Math.PI;
  }
  /** Something that goes there in a bow, `high` metres over the straight way, in so many frames. */
  protected flies(at: number, from: Point, y: number, to: Point, end: number, high: number, takes: number, tint: Color, power: number, half: number) {
    const flight: Flight = { at, from, y, to, end, high, takes: frames(takes), tint, power, half };
    this.flights.push(flight);
    return flight;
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
    if (!found) this.arrays.push((found = { x: e.x, z: e.z, face: this.faces, radius: e.radius ?? array.radius, families: [], born: now, beat: now, beats: 0, seed: Math.random() }));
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
      // While she calls the great one it only ticks: that blow is to be the one flash.
      // In the light of stone the stones themselves would be pale.
      if (!this.great) this.lights(a, 1, tint, (opening ? 3.4 : 1.5) * (family === 'crush' ? 0.5 : 1), frames(opening ? 24 : 16), radius + 2.6);
      if (opening) this.curtain(now, frames(16), a, [radius, radius * 1.03], 1.5, 5, tint, 1.3);
    }
    if (this.great) return;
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
    } else {
      // The stone is what comes up. Of light there is only a seam in front of it. The ground breaks in ink, at first from the middle as
      // far as the stones, and then with every beat round some of their feet.
      const breaks = (at: Point, size: number, way: number, life: number) =>
        Object.assign(this.print('star', now, frames(life), at, 0.05, size, way, tint, { flat: true }), { starts: 0.3, grows: 0.12, cover: 0.95, seams: 0.9, cools: 4, wears: 0.35, near: 0.12 });
      if (opening) breaks(a, radius * 2.3, a.seed * TAU, 46);
      for (let i = 0; i < PILLARS; i++) {
        const foot = this.base(a, i);
        this.pillar(now + frames(i % 3), opening ? 14 : 10, foot, opening ? 2 : 1.7, 0.15, tint, opening ? 1.35 : 1);
        if (!opening && (i + a.beats) % 2 === 0) breaks(foot, 2.6, a.seed * TAU + i * 1.9, 26);
      }
    }
  }
  /** What a beat does to one of those inside. */
  touch(p: Point, family: Family, now: number) {
    if (!this.great) this.answersAt(p, family, now, 0.7);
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
      this.kit.walls.draw('funnel', a.x, 0, a.z, a.radius * 0.36, 0.6, 3.7 * grown, 4, SYSTEMS.slash, 0.75, swells * (0.9 + 0.7 * this.light.flash) * (this.great ? 1 - 0.85 * smooth(0, 0.25, now - this.great.born) : smooth(0.45, 0.75, now - this.blew)), Math.min(0.5, stood) + 0.5 * (1 - sinks), a.seed, stood);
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

  /** Đại Trận: with every stroke of the drum light stands up round the outer rim, and a star over the middle grows. Then nothing is heard, all
   * of it runs up into the star, and it comes down. */
  grand(e: Effect, stage: number, now: number) {
    const s = seals.grand,
      her = e.to ?? e,
      a = this.arrays.find((one) => distance(one, e) < 0.6),
      [first = 'slash'] = this.known.field.systems(),
      power = 0.4 + 0.6 * this.light.flash;
    if (stage === s.begins) {
      const families = a?.families.length ? [...a.families] : [e.family ?? first],
        tint = SYSTEMS[families[0]],
        face = toward(her, e);
      this.great = { x: e.x, z: e.z, face: a?.face ?? 0, families, tint, born: now, beats: 0, beat: now };
      this.known.field.glows?.(tint);
      this.seal(now, 36, her, 0.95, face, tint, 1.2);
      this.pillar(now, 14, her, 2.7, 0.5, tint, 0.8);
      for (let i = 0; i < (this.kit.plain ? 1 : 3); i++) this.flies(now + frames(1 + 2 * i), offset(her, face + 2.1 * i, 0.7), 1, e, HANGS, 0.5, 11, SYSTEMS[families[i % families.length]], 1.7 * power, 0.09);
      return;
    }
    const g = this.great;
    if (!g) return;
    if (stage === s.strikes) {
      this.great = undefined;
      if (a) Object.assign(a, { radius: grand.radius, beat: now });
      this.comes(g, now);
    } else {
      g.beats = stage - s.first + 1;
      g.beat = now;
      this.drums(g, stage - s.first, now);
      if (stage === s.opens) this.hushes(g, now);
    }
  }
  /** The three places that belong to this stroke of the drum, where a stone comes up, or all of them. */
  private *feet(g: Great, nth?: number): Generator<Point & { way: number }> {
    const { rings } = this.kit.carved ?? {};
    for (let drum = nth ?? 0; drum <= (nth ?? 3); drum++) yield* rings?.feet(g, g.face, drum) ?? [];
  }
  private drums(g: Great, nth: number, now: number) {
    const { plain } = this.kit,
      tint = SYSTEMS[g.families[nth % g.families.length]],
      power = 0.45 + 0.55 * this.light.flash,
      // The rim stays lit until the blow.
      stays = Math.max(8, STRIKES - (now - g.born) * 60 + 4);
    for (const { way, ...foot } of this.feet(g, nth)) {
      this.pillar(now, 17, foot, 1.9 + 0.55 * nth, 0.34, tint, 1.05 + 0.1 * nth);
      for (const side of [-1, 1]) this.streak('cut', now, frames(stays), foot, 0.16, offset(g, way + (side * TAU) / 24, distance(g, foot)), 0.16, 0.12, tint, 1.9 * power, 0.2).pull = 0;
      // None with the last: it is to be quiet by then.
      if (nth < 3 && g.families[nth % g.families.length] === 'pierce') this.forked(now + frames(1), 8, foot, 1.3, g, HANGS, 0.36, tint, 0.85 + 0.1 * nth);
    }
    if (nth % 2 === 0 && g.families.includes('slash')) this.hoop(now, frames(16), g, 0.5 + 0.8 * nth, 0, grand.radius * (0.92 - 0.18 * nth), power, SYSTEMS.slash, true, g.face + 0.9 * nth, 0.12);
    if (g.families.includes('crush') && !plain) for (let i = 0; i < 2; i++) this.kit.carved?.rings.jump(offset(g, g.face + 2.4 * (2 * nth + i), 3.6), nth + i, 0.3 + 0.08 * nth, 0, now, SYSTEMS.crush, 0.42);
  }
  /** What stood round it goes up into the star, in the breath before the blow. */
  private hushes(g: Great, now: number) {
    const power = 0.4 + 0.6 * this.light.flash;
    let i = 0;
    for (const { way: _, ...foot } of this.feet(g)) {
      if (this.kit.plain && i % 2) {
        i++;
        continue;
      }
      this.streak('dart', now + frames(1 + (i % 3)), frames(6), foot, 1.2, g, HANGS, 0.1, SYSTEMS[g.families[i++ % g.families.length]], 2 * power, 0.2).pull = 0;
    }
  }
  /** It strikes: the star is on the ground, and everything as far as it reaches stands up. */
  private comes(g: Great, now: number) {
    const { plain } = this.kit,
      { rings } = this.kit.carved ?? {},
      { tint } = g,
      { radius } = grand,
      power = 0.4 + 0.6 * this.light.flash;
    // A thin white core for a moment. What stays is ink, and each system writes its own on the ground: a turn of wind, forks, or a star.
    this.white(now, g, 1.1, 0.45);
    this.pillar(now, 5, g, 5.4, 0.2, WHITE, 1.4);
    this.pillar(now, 11, g, 4.6, 0.5, tint, 1);
    this.carves(g, radius, now - INKED);
    // Short, and not far past its own rim: what is announced beside it has to be seen.
    this.lights(g, 1.6, tint, 2, frames(10), radius + 1.5);
    this.curtain(now, frames(12), g, [radius, radius * 1.03], 0.9, 6, tint, 0.9);
    let i = 0;
    for (const { way: _, ...foot } of this.feet(g)) {
      if (!plain || i % 2 === 0) this.pillar(now + frames(i % 4), 12, foot, 1.5 + 0.5 * ((i * 0.618) % 1), 0.24, SYSTEMS[g.families[i % g.families.length]], 1.1);
      i++;
    }
    for (const family of g.families) {
      const own = SYSTEMS[family];
      if (family === 'slash') {
        // Few threads, and no other wind beside them: more would flicker as they go round.
        this.blew = now;
        this.funnel(now, 0.68, g, radius * 0.38, 5.8, 0.9, own, 0.9, 3);
        this.hoop(now, frames(18), g, 0.4, 0, radius, 1.2 * power, own, true, 0.4, 0.12);
      } else if (family === 'pierce') {
        // One comes down at the end of every second stroke of ink, and is gone before whoever stands there has to move.
        for (let n = 0; n < ARMS[plain ? 'plain' : 'rich']; n += 2) this.forked(now - frames(3 - (n % 3)), 11, this.stroke(g, radius, n)[2], 0.02, offset(this.stroke(g, radius, n)[2], g.face + n, 0.5), rand(4.6, 5.8), 0.75, own, 1.65);
      } else
        for (let n = 0; n < (plain ? 5 : 9); n++) {
          const foot = offset(g, n * 2.4, radius * (0.24 + 0.62 * ((n * 0.618) % 1)));
          rings?.jump(foot, n, rand(1.1, 1.8), frames(n % 4), now, own, rand(0.45, 0.72));
          this.pillar(now + frames(n % 4), 10, foot, rand(1.2, 1.9), 0.14, own, 1);
        }
    }
  }
  /** Ink on the ground, by the system that began it. */
  private carves(g: Great, radius: number, at: number) {
    const [family] = g.families,
      look = { starts: 0.5, grows: 0.12, cover: 1, seams: 0.7, cools: 4, wears: 0.45, near: 0.25 },
      // On dark stone ink is hard to see, so its edges glow while it is fresh, and a splash in the middle says where the star came down.
      fresh = { seams: 1.6, cools: 2.4 },
      splash = (size: number) => Object.assign(this.print('blot', at + frames(2), frames(50), g, 0.06, size, g.face, g.tint, { flat: true }), look, fresh);
    if (family === 'slash') {
      Object.assign(this.print('swirl', at, frames(78), g, 0.05, radius * 2.08, g.face, g.tint, { flat: true }), look, fresh);
      splash(3.6);
    } else if (family === 'crush') Object.assign(this.print('star', at, frames(78), g, 0.05, radius * 2.5, g.face, g.tint, { flat: true }), look);
    else {
      // Lightning that has struck the ground: a dry stroke out from the middle, and from where it ends another that breaks away to the side.
      // Each is laid down twice, one half on the other, or it would be as thin as a crack.
      splash(5);
      for (let i = 0; i < ARMS[this.kit.plain ? 'plain' : 'rich']; i++) {
        const bends = this.stroke(g, radius, i);
        for (const n of [0, 1])
          for (const hand of [1, -1] as const) {
            const along = toward(bends[n], bends[n + 1]);
            Object.assign(this.print('torn', at + frames(n), frames(78), offset(bends[n], along + Math.PI / 2, 0.1 * hand), 0.05, distance(bends[n], bends[n + 1]) * (n ? 1.5 : 1.3), along, g.tint, { flat: true, root: 0.04, hand }), look, fresh, { near: 0.7 });
          }
      }
    }
  }
  /** Where one of its strokes begins, breaks, and ends. */
  private stroke(g: Great, radius: number, i: number) {
    const way = g.face + (i / ARMS[this.kit.plain ? 'plain' : 'rich']) * TAU,
      side = i % 2 ? 1 : -1;
    return [offset(g, way, 0.3), offset(g, way + 0.24 * side, radius * 0.52), offset(g, way - 0.14 * side, radius * (i % 2 ? 0.86 : 0.78))];
  }
  /** Somebody stands where it strikes. */
  seized(p: Point, family: Family | undefined, now: number) {
    this.answersAt(p, family ?? 'slash', now, 1.1);
  }
  override broken(now: number) {
    super.broken(now);
    if (this.great) this.great.gone ??= now;
  }
  /** The star, for this frame. */
  private hangs(g: Great, now: number) {
    const frame = (now - g.born) * 60,
      goes = g.gone === undefined ? 1 : 1 - ((now - g.gone) * 60) / 8;
    if (goes <= 0 || frame > STRIKES + 24) return false;
    if (!g.beats) return true;
    const draws = smooth(STRIKES - 8, STRIKES - FALLS, frame),
      falls = smooth(STRIKES - FALLS, STRIKES, frame),
      high = HANGS - (HANGS - 0.4) * falls * falls,
      swells = 1 + 0.35 * Math.exp(-(now - g.beat) * 12),
      size = (0.34 + 0.15 * g.beats) * swells * (1 - 0.45 * draws) * goes,
      power = (0.45 + 0.55 * this.light.flash) * (0.7 + 0.25 * g.beats + 0.9 * draws) * goes;
    this.front.set(g.x, high, g.z);
    this.kit.lights.draw('halo', this.front, size * 1.5, 0, g.tint, power, 0.25, 0.4);
    this.kit.lights.draw('halo', this.front, size * 0.5, 0, WHITE, power * 0.9, 0.4, 0.8);
    if (falls > 0) this.kit.lights.line(this.back.set(g.x, Math.min(HANGS, high + 2.2 * falls), g.z), this.front, 0.3, g.tint, 1.6 * power, 0.3, 0.3);
    return true;
  }

  override draw(now: number) {
    super.draw(now);
    if (this.great && !this.hangs(this.great, now)) this.great = undefined;
    this.arrays = this.arrays.filter((a) => this.stands(a, now));
    this.flights = this.flights.filter((f) => this.drawFlight(f, now));
  }
}
/** Lôi Trận has five posts, Thạch Trận five pillars. */
const POSTS = 5;
const PILLARS = 5;
/** So many strokes does the lightning of the great circle leave on the ground. */
const ARMS = { plain: 4, rich: 6 } as const;
