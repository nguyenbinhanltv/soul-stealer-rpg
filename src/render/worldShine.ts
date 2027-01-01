/**
 * With the flag `shine`: the light that the blows of fists and of a brush had lost. worldHeavy.ts and worldArrays.ts go on drawing what a blow
 * leaves behind, dust and stone and ink. This adds what comes before that: a breath in which everything is drawn in, a flash of a frame or
 * two, a shape that is as large as it gets at once, and something that stands higher than he does.
 *
 * What fists have of it stands in worldShineFists.ts, what a brush has in worldShineBrush.ts, and here what both have on Q. Every calling has
 * two of those, one in the open world and the former one in the arena and in the Tower, and both of a calling tell the same. The force
 * of a fist goes in as bronze, stays in whoever it has met as violet sparks, and comes out of him as thunder: out of the sky, or behind him. A
 * brush opens its seal, and its system goes where it goes.
 *
 * Nothing here says where a skill reaches or when it strikes, like in the files it goes with.
 */
import type { Vector3 } from 'three';
import type { Family } from '../world/build';
import { array } from '../world/callings';
import { thunder } from '../world/crafts/fist';
import { star, stages as seals } from '../world/crafts/seal';
import type { Effect } from '../world/protocol';
import { distance, offset, type Point } from '../world/shore';
import { rand } from './vfx/math';
import { AIR, DUST } from './worldFists';
import { CHEST, embers, IVORY, PALE, SYSTEMS, THUNDER } from './worldGlow';
import { chips, frames, FULL, motes, TAU } from './worldLayers';
import { ShineBrush, type Flight } from './worldShineBrush';

/** Frames from one spark of the force that is in somebody to the next. They come faster and faster. */
const SPARKS = [6, 13, 19, 24, 28] as const;

export class Shine extends ShineBrush {
  /** The star on its way, which is gone if she is struck before it falls. */
  private thrown?: Flight;

  // Fists.

  /** Out of his shoulder into his fist, as with every blow of his. */
  private band(from: Point, face: number, hand: Point, now: number, size = 1) {
    for (const side of [-0.13, 0.13]) {
      const across = face + Math.PI / 2;
      this.streak('dart', now - frames(2), frames(6), offset(offset(from, face, -0.25), across, side), 1.32, offset(hand, across, side * 0.5), CHEST, 0.085 * size, this.bronze, 2.5 * (0.4 + 0.6 * this.light.flash), 0.25).pull = 0.7;
    }
  }
  /** What has gone into somebody runs over him, a little higher with each spark. */
  private sparkles(p: Point, nth: number, at: number) {
    for (let i = 0; i < (this.kit.plain ? 1 : nth > 2 ? 3 : 2); i++) {
      const a = nth * 2.4 + i * 2.1,
        y = 0.3 + 0.13 * nth;
      this.forked(at + frames(i), 8, offset(p, a, 0.42), y, offset(p, a + 1.9, 0.38), y + rand(0.25, 0.5), 0.26 + 0.03 * nth, THUNDER, 1 + 0.14 * nth);
    }
  }

  /** Song Kình: he goes after his own blow, through the air that it has beaten out of the way. */
  rush(e: Effect, to: Point, face: number, now: number) {
    const far = Math.max(0.6, distance(e, to)),
      power = 0.4 + 0.6 * this.light.flash;
    if (!this.kit.plain) this.gathers(offset(e, face, -0.2), 0.9, 1, 7, DUST);
    for (const side of [-0.27, 0.27]) {
      const across = face + Math.PI / 2;
      this.streak('dart', now + frames(1), frames(6), offset(offset(e, face, -0.7), across, side * 1.3), 1.15, offset(offset(to, face, 0.1), across, side), 1.1, 0.085, this.bronze, 2.1 * power, 0.25).pull = 0.6;
      this.streak('dart', now + frames(3), frames(13), offset(offset(e, face, -0.5), across, side * 1.7), 0.5, offset(offset(to, face, 0.2), across, side * 1.3), 0.6, 0.07, AIR, 1.3 * power, 0.25).pull = 0.5;
    }
    for (const [i, size] of [0.62, 0.48].entries()) this.hoop(now + frames(2 + 3 * i), frames(10), offset(e, face, far * (0.3 + 0.45 * i)), CHEST, face, size, 1.1 * power);
  }
  /** Its two blows, whether they meet somebody or not. */
  palm(e: Effect, at: Point, face: number, now: number) {
    const last = !!e.chained;
    this.band(offset(at, face, -1), face, offset(at, face, -0.15), now, last ? 1.25 : 1);
    this.hoop(now + frames(1), frames(last ? 12 : 9), offset(at, face, last ? 0.75 : 0.45), CHEST, face, last ? 0.58 : 0.4, 1.1 * (0.4 + 0.6 * this.light.flash), last ? THUNDER : AIR);
  }
  /** Whoever they strike. The first stays in him, and the second finds it there. */
  palmed(p: Point, cut: Effect, face: number, nth: number, now: number) {
    const whole = nth < FULL,
      size = whole ? 1 : 0.7,
      { plain } = this.kit,
      behind = offset(p, face, 0.5);
    if (!cut.chained) {
      this.flower(now, p, CHEST, 0.66 * size, face, 11, { power: 1.6, ahead: 0.55 });
      if (!whole) return;
      if (!nth) this.white(now, p, CHEST, 0.38);
      // It has till the second one, ten frames later.
      for (let i = 0; i < (plain ? 1 : 3); i++) this.sparkles(p, i, now + frames(2 + 3 * i));
      return;
    }
    this.flower(now, p, CHEST, 0.7 * size, face, 10, { power: 1.5, ahead: 0.5 });
    this.flower(now + frames(1), behind, CHEST, 1.15 * size, face, 15, { power: 1.8, ahead: 0.95, tint: THUNDER });
    if (!whole) return;
    if (!nth) {
      this.white(now, p, CHEST, 0.55, 2.4);
      this.lights(behind, 1.2, THUNDER, 2.2, frames(22), 4);
    }
    for (let i = 0; i < (plain ? 1 : 3); i++) this.forked(now + frames(1 + i), 13, p, CHEST, offset(p, face + 0.42 * (i - 1), 2.1 - 0.3 * (i % 2)), rand(0.3, 1.5), 0.36, THUNDER, 1.4);
    this.hoop(now + frames(2), frames(11), offset(p, face, 0.95), CHEST, face, 0.6, 1.2 * (0.4 + 0.6 * this.light.flash), PALE);
    this.cracked(now + frames(1), 0.8, offset(p, face, 0.7), 1.05, THUNDER, 1.2);
    if (!plain) this.kit.sparks.burst(embers, this.few(12), behind.x, CHEST, behind.z, Math.sin(face), 0.25, Math.cos(face), IVORY, 1, frames(2));
  }

  /** Thốn Lôi: his fist hardly moves, and the force goes on without it. */
  sends(e: Effect, face: number, now: number) {
    const { plain } = this.kit,
      power = 0.4 + 0.6 * this.light.flash,
      fist = offset(e, face, 0.85),
      end = offset(e, face, thunder.reach + 0.2);
    if (!plain) this.gathers(fist, CHEST, 0.9, 7, DUST);
    this.band(e, face, fist, now, 1.2);
    this.white(now, fist, CHEST, 0.5, 2.3);
    this.flower(now, fist, CHEST, 0.78, face, 13, { power: 1.7, ahead: 0.85 });
    this.lights(fist, 1.2, this.bronze, 2, frames(6), 4);
    this.streak('dart', now, frames(13), fist, CHEST, end, CHEST, 0.3, THUNDER, 1.9 * power, 0.35).pull = 0.4;
    this.streak('cut', now, frames(9), fist, CHEST, end, CHEST, 0.1, PALE, 2.4 * power, 0.35).pull = 0.6;
    for (const [i, size] of [0.58, 0.46, 0.36].entries()) this.hoop(now + frames(1 + 2 * i), frames(10), offset(e, face, 1.35 + 1.05 * i), CHEST, face, size, 1.2 * power, i % 2 ? THUNDER : AIR);
    if (!plain) this.forked(now + frames(1), 11, fist, CHEST, end, CHEST, 0.34, THUNDER, 1.1);
  }
  /** It is in somebody, or in the ground where it has ended. `since`: for so many seconds, and how many sparks there have been. */
  clings(p: Point, since: number, sparks: number, now: number) {
    let n = sparks;
    for (; n < SPARKS.length && since * 60 >= SPARKS[n]; n++) this.sparkles(p, n, now);
    return n;
  }
  /** And there it thunders. */
  thunders(p: Point, now: number) {
    const { plain } = this.kit,
      { radius } = thunder;
    this.white(now, p, 1, 0.9, 2.4);
    this.strikes(now, p, 7.6, 0.95, THUNDER, 2.1, 17);
    this.pillar(now, 9, p, 7, 0.26, PALE, 1.5);
    this.pillar(now + frames(1), 20, p, 4.6, 0.7, THUNDER, 1.4);
    this.lights(p, 1.5, THUNDER, 4.6, frames(22), 7.5);
    this.cracked(now, 1.2, p, radius, THUNDER, 2);
    this.hoop(now + frames(1), frames(13), p, 0.3, 0, radius, 1.3 * (0.4 + 0.6 * this.light.flash), THUNDER, true, rand(0, TAU), 0.16);
    const turn = rand(0, TAU),
      many = plain ? 2 : 5;
    for (let i = 0; i < many; i++) {
      const a = turn + (i / many) * TAU;
      this.forked(now + frames(1 + (i % 3)), 12, offset(p, a, 0.25), 0.3, offset(p, a, radius), rand(0.1, 0.9), 0.34, THUNDER, 1.3);
    }
    // What is left of it runs over the ground.
    for (let i = 0; i < (plain ? 1 : 4); i++) {
      const from = offset(p, rand(0, TAU), rand(0.3, radius * 0.8));
      this.forked(now + frames(14 + 4 * i), 8, from, rand(0.05, 0.3), offset(from, rand(0, TAU), rand(0.5, 0.9)), rand(0.1, 0.5), 0.22, THUNDER, 0.85);
    }
    if (!plain) this.kit.sparks.burst(embers, this.few(14), p.x, 0.5, p.z, 0, 1, 0, PALE, 1.1, frames(1));
  }
  override struck(p: Point, cut: Effect, nth: number, now: number) {
    if (cut.skill !== 'thunder') return super.struck(p, cut, nth, now);
    const whole = nth < FULL,
      size = whole ? 1 : 0.7;
    if (cut.to && cut.amount === 1) {
      const way = Math.atan2(cut.to.x - cut.x, cut.to.z - cut.z);
      this.flower(now + frames(Math.min(2, nth)), p, CHEST, 0.72 * size, way, 11, { power: 1.6, ahead: 0.85 });
    } else this.flower(now + frames(1), p, CHEST, 1.05 * size, 0, 14, { power: 1.7, ahead: 0, tint: THUNDER });
  }
  /** In the Tower some blows find an opening: the flower is as large as he is. */
  opened(p: Point, now: number) {
    this.white(now, p, CHEST, 0.6, 2.4);
    this.flower(now, p, CHEST, 1.3, 0, 17, { power: 1.8, ahead: 0 });
    this.star(now + frames(1), frames(10), p, CHEST, 1.05, PALE, 1.5);
    if (!this.kit.plain) this.kit.sparks.burst(embers, this.few(12), p.x, CHEST, p.z, 0, 0.6, 0, IVORY, 1.1, frames(1));
  }

  /** In the Tower, when he has all the force that he can hold. */
  brims(fist: Vector3, now: number) {
    this.flower(now, fist, fist.y, 0.62, 0, 12, { power: 1.5, ahead: 0, tint: THUNDER });
    this.star(now, frames(12), fist, fist.y, 0.7, THUNDER, 1.6);
  }

  // The brush.

  /** What it is written in, or the first of her two systems. */
  private systemIn({ family }: Pick<Effect, 'family'>): Family {
    return family ?? this.known.field.systems()[0] ?? 'slash';
  }
  /** Her seal under her feet, and what stands up out of it. */
  private stampsAt(p: Point, face: number, family: Family, life: number, now: number) {
    const tint = SYSTEMS[family];
    this.known.field.glows?.(tint);
    this.seal(now, life, p, 0.95, face, tint, 1.25);
    this.pillar(now, 14, p, 2.8, 0.5, tint, 0.8);
  }

  /** Điểm Tinh: light gathers at the tip of her brush and is thrown in a bow, to be there in so many seconds. */
  throws(e: Effect, to: Point, face: number, seconds: number, now: number) {
    const family = this.systemIn(e),
      tint = SYSTEMS[family],
      tip = this.known.field.tip?.('') ?? { ...offset(e, face - 0.7, 0.8), y: 1 },
      power = 0.4 + 0.6 * this.light.flash,
      waits = Math.min(seconds * 0.3, frames(6));
    this.stampsAt(e, face, family, 30, now);
    for (let i = 0; i < (this.kit.plain ? 2 : 4); i++) {
      const a = face + 1.6 * i + 0.5;
      this.streak('dart', now, frames(7), offset(tip, a, 0.9), tip.y + 0.3 * ((i % 3) - 1), tip, tip.y, 0.055, tint, 1.6 * power, 0.15);
    }
    this.thrown = this.flies(now + waits, { x: tip.x, z: tip.z }, tip.y, to, 0.35, 1.5 + 0.12 * distance(e, to), (seconds - waits) * 60, tint, 2.6 * power, 0.13);
  }
  /** It has fallen. What is returned stays for as long as the star does. */
  falls(e: Effect, at: Point, face: number, seconds: number, now: number) {
    const family = this.systemIn(e),
      tint = SYSTEMS[family],
      power = 0.4 + 0.6 * this.light.flash;
    this.thrown = undefined;
    this.white(now, at, 0.5, 0.7);
    this.star(now, frames(12), at, 0.5, 1.5, tint, 1.9);
    this.pillar(now, 15, at, 3.9, 0.42, tint, 1.5);
    this.hoop(now + frames(1), frames(14), at, 0.25, 0, star.radius, 1.3 * power, tint, true, rand(0, TAU), 0.14);
    this.lights(at, 1.1, tint, 3, frames(18), 4.5);
    this.echoes(at, family, now, 1);
    if (!this.kit.plain) this.kit.sparks.burst(chips, this.few(12), at.x, 0.4, at.z, 0, 0.9, 0, tint, 1.1);
    // Hot as it falls. What lies there for the eight seconds after that has gone cold already.
    this.seal(now, 24, at, 0.82, face, tint, 1.1);
    return this.seal(now - 0.35 * seconds, 81 * seconds, at, 0.78, face, tint, 0.8, 0.6);
  }
  /** What its system does to the ground all around it. */
  private echoes(at: Point, family: Family, now: number, size: number) {
    if (family === 'slash') this.funnel(now, frames(26), at, star.radius * 0.42 * size, 2.1 * size, 0.7, SYSTEMS.slash, 1.4, 3);
    else
      for (let i = 0; i < (this.kit.plain ? 2 : 3); i++) {
        const foot = offset(at, i * 2.1 + 0.6, star.radius * 0.6);
        if (family === 'pierce') this.strikes(now + frames(1 + i), foot, 3.4, 0.55, SYSTEMS.pierce, 1.4, 14);
        else {
          this.kit.carved?.rings.jump(foot, i * 2.1, rand(0.6, 0.95) * size, frames(i), now, SYSTEMS.crush, 0.4);
          this.pillar(now + frames(i), 15, foot, 1.8 * size, 0.26, SYSTEMS.crush, 1.1);
        }
      }
  }
  /** A beat of her circle runs along the line to the star, the way its system goes. */
  runs(from: Point, to: Point, family: Family, now: number) {
    const tint = SYSTEMS[family],
      { plain } = this.kit,
      power = 0.45 + 0.55 * this.light.flash,
      way = Math.atan2(to.x - from.x, to.z - from.z),
      far = distance(from, to);
    this.star(now + frames(6), frames(9), to, 0.45, 0.95, tint, 1.7);
    this.streak('dart', now, frames(12), from, 0.25, to, 0.3, 0.2, tint, 2.4 * power, 0.3).pull = 0.2;
    if (family === 'slash') {
      // Two gusts that cross on their way.
      for (const side of [-0.34, 0.34]) {
        const middle = offset(offset(from, way, far / 2), way + Math.PI / 2, side);
        this.streak('dart', now + frames(1), frames(9), offset(from, way + Math.PI / 2, -side), 0.5, middle, 0.8, 0.09, tint, 1.7 * power, 0.25).pull = 0.2;
        this.streak('dart', now + frames(5), frames(10), middle, 0.8, offset(to, way + Math.PI / 2, -side * 0.4), 0.45, 0.09, tint, 1.7 * power, 0.25).pull = 0.2;
      }
      this.hoop(now + frames(6), frames(12), to, 0.4, 0, 0.9, 1.1 * power, tint, true, way, 0.2);
    } else if (family === 'pierce') for (let i = 0; i < (plain ? 1 : 2); i++) this.forked(now + frames(3 * i), 14, from, 0.7 + 0.3 * i, to, 0.5, 0.46, tint, 1.5);
    else
      for (let i = 1, many = plain ? 2 : Math.max(3, Math.round(far)); i < many; i++) {
        const foot = offset(from, way, (far * i) / many),
          late = frames((8 * i) / many);
        this.kit.carved?.rings.jump(foot, i * 2.4, rand(0.4, 0.62), late, now, tint, 0.34);
        this.pillar(now + late, 13, foot, 1.3, 0.2, tint, 1.1);
      }
  }

  /** Di Trận: her seal goes out where she stood, she is a streak of her system, and the seal opens where she comes out. The circle has gone the other way
   * meanwhile, with all that stands in it. */
  shift(e: Effect, stage: number, to: Point, face: number, now: number) {
    const family = this.systemIn(e),
      tint = SYSTEMS[family],
      { plain } = this.kit,
      power = 0.4 + 0.6 * this.light.flash,
      { radius = array.radius } = e;
    if (stage === seals.shift.begins) return this.stampsAt(e, face, family, 22, now);
    if (stage === seals.shift.leaves) {
      const lay = this.arrays.find((a) => distance(a, to) < radius);
      if (lay) Object.assign(lay, { x: e.x, z: e.z });
      for (const [i, y] of (plain ? [1.1] : [0.35, 1.05, 1.6]).entries()) {
        const side = [0.28, 0, -0.24][i] * (plain ? 0 : 1);
        this.streak('dart', now + frames(i), frames(13), offset(e, face + Math.PI / 2, side), y, offset(to, face + Math.PI / 2, side * 0.5), y, i === 1 || plain ? 0.26 : 0.14, tint, (i === 1 || plain ? 2.4 : 1.7) * power, 0.3).pull = 0.3;
      }
      if (family === 'pierce') this.forked(now + frames(1), 12, e, 1, to, 1, 0.5, tint, 1.5);
      else if (family === 'slash') this.hoop(now + frames(2), frames(12), offset(e, face, distance(e, to) * 0.5), 0.9, face, 0.75, 1.2 * power, tint);
      else for (let i = 1; i < 4; i++) this.kit.carved?.rings.jump(offset(e, face, (distance(e, to) * i) / 4), i * 2.4, rand(0.4, 0.6), frames(2 * i), now, tint, 0.36);
      // The circle is where she was. Nothing lights the ground there: the picture goes with her, and all of it would flicker.
      this.curtain(now + frames(3), frames(18), e, [radius, radius * 1.02], 1.2, 5, tint, 1);
      return;
    }
    this.stampsAt(to, face, family, 30, now);
    this.star(now, frames(10), to, 0.9, 1.1, tint, 1.6);
    this.hoop(now + frames(1), frames(14), to, 0.25, 0, 1.45, 1.3 * power, tint, true, rand(0, TAU), 0.16);
    this.lights(to, 1.2, tint, 1.3, frames(22), 3);
    if (!plain) this.kit.sparks.burst(motes, this.few(12), to.x, 0.8, to.z, 0, 1, 0, tint, 1.2, frames(2));
  }

  override clear() {
    super.clear();
    this.thrown = undefined;
  }
  override broken(now: number) {
    super.broken(now);
    this.flights = this.flights.filter((f) => f !== this.thrown);
    this.thrown = undefined;
  }
}
