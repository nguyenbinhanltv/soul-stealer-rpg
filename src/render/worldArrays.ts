/**
 * With the flag `seal_real`: what the hand of the player's own array master does, see vfx/array. Her blows are ink that is really thrown:
 * the brush comes round and it flies off, a stroke goes home and it comes out behind whoever is struck. The third of them sets a stamp into
 * the ground. Her skills open and shut what is cut there, and mist comes out of the grooves with their light in it.
 *
 * It says nothing about where a skill reaches or when it strikes, like worldBlows.ts and worldDepths.ts, which ask here first.
 */
import { Color } from 'three';
import type { Family } from '../world/build';
import { array } from '../world/callings';
import { grand, stages as seals } from '../world/crafts/seal';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import type { Carved } from './vfx/array';
import { rand } from './vfx/math';
import type { Throw } from './vfx/rocks';
import type { Puff } from './vfx/smoke';
import { GREEN, inkFor, lightOf } from './worldInk';
import { frames, Layers, TAU } from './worldLayers';
import { DRAWN, LEAD } from './worldSeals';

/** Mist, wind, and the stone under the floor. */
const MIST = new Color('#c3d0ce');
const WIND = new Color('#aebfc0');
const INSIDE = new Color('#a59b8a');
const CHEST = 1.08;
/** How far a brush reaches in the simulation, and how far ink is thrown in it. */
const BRUSH = 1.25;
const THROWN = 3.6;

const grit: Throw = { size: [0.012, 0.045], out: [0.8, 3.4], up: [1.6, 4.4], life: [0.8, 1.5], turns: [2, 6] };
const stones: Throw = { size: [0.03, 0.11], out: [0.6, 2.6], up: [2.2, 5], life: [1.2, 2], turns: [1, 4] };

const way = (a: number, up = 0) => ({ x: Math.sin(a) * Math.cos(up), y: Math.sin(up), z: Math.cos(a) * Math.cos(up) });
const flip = () => Math.random() < 0.5;

export class CarvedHand extends Layers {
  private readonly tone = new Color();
  private get carved(): Carved {
    return this.kit.carved!;
  }
  get ready() {
    return !!this.kit.carved?.ready;
  }
  private get now() {
    return this.kit.now ?? 0;
  }
  /** `at` is told in the time of the page. */
  private add(sheet: 'sweep' | 'lash' | 'drop' | 'column', at: number, p: Point, y: number, { tint = MIST, ...more }: Omit<Puff, 'delay' | 'tint'> & { tint?: Color }) {
    this.carved.smoke.add(sheet, p.x, y, p.z, { delay: Math.max(0, at - this.now), tint: this.tone.copy(tint).multiplyScalar(this.carved.pale), ...more });
  }
  /** Ink that flies ahead from here, `far` metres. */
  private lash(at: number, p: Point, y: number, face: number, far: number, life: number, glow: Color, power = 0.5, more: Partial<Puff> = {}) {
    this.add('lash', at, p, y, { way: way(face), size: far / THROWN, life, wet: 1, cover: 0.95, to: 0.85, pace: 0.55, flip: flip(), glow: { tint: glow, power: power * this.light.flash }, ...more });
  }
  /** Ink that has hit the ground here. */
  private drop(at: number, p: Point, size: number, life: number, glow: Color, power = 0.4, y = 0.05) {
    if (y < 0.1 && this.carved.wet(p.x, p.z)) return;
    this.add('drop', at, p, y, { way: way(rand(0, TAU)), flat: 0, size, life, wet: 1, cover: 0.92, from: 0.05, pace: 0.4, flip: flip(), glow: { tint: glow, power: power * this.light.flash } });
  }
  private throws(recipe: Throw, many: number, at: number, p: Point, face: number, spread: number, scale = 1, around = 0.3, clumps = 4) {
    if (this.carved.wet(p.x, p.z)) return;
    this.carved.rocks.add(recipe, this.few(many), p.x, p.z, face, spread, this.tone.copy(INSIDE).multiplyScalar(this.carved.pale), { scale, delay: Math.max(0, at - this.now), around, clumps });
  }

  /** One of the three, a few frames before it lands. */
  swing(e: Effect, to: Point, face: number, met: number) {
    const { amount = 1, form } = e,
      far = distance(e, to),
      glow = lightOf(GREEN),
      sets = met - frames(4);
    if (form === 'narrow') {
      // One long stroke down the ground, and what stands on it is thrown up with the ink.
      this.lash(sets, offset(e, face, 0.4), 0.06, face, far + 0.6, 0.95, glow, 0.3, { flat: 0 });
      this.lash(met - frames(2), offset(e, face, 0.5), 0.6, face, far, 0.55, glow, 0.5);
      return true;
    }
    if (form === 'wide') {
      this.drop(met - frames(1), to, 1.45, 1.1, glow, 0.35);
      for (let i = 0; i < 5; i++) this.lash(met - frames(1), offset(to, face + ((i + 0.3) * TAU) / 5, 0.15), 0.35, face + ((i + 0.3) * TAU) / 5, rand(1.9, 2.5), 0.55, glow, 0.4);
      return true;
    }
    if (amount === 3) {
      // Drawn back to her hip and thrust with all of her body behind it.
      this.lash(met - frames(3), offset(e, face, 0.45), CHEST, face, Math.max(1.6, far), 0.5, glow, 0.6);
      return true;
    }
    // The first goes across from her right. The second comes down from above, back the other way.
    this.add('sweep', sets, e, CHEST, { way: way(face), flat: amount === 2 ? 0.62 : 0.12, flip: amount === 2, size: 1.5 / BRUSH, life: 0.6, wet: 1, cover: 0.95, pace: 0.5, glow: { tint: glow, power: 0.55 * this.light.flash } });
    if (far > 1.9) this.lash(met - frames(2), offset(e, face, 1.2), CHEST, face, far - 1, 0.4, glow, 0.5);
    return true;
  }

  /** Somebody has been struck by one of them: the ink goes through him. */
  written(p: Point, { amount = 1, form }: Effect, face: number, whole: boolean, now: number) {
    const glow = lightOf(GREEN),
      { rings } = this.carved,
      last = amount === 3 && !form,
      goes = last ? face : face + (amount === 2 ? -0.5 : 0.5);
    this.lash(now, offset(p, goes, 0.1), CHEST, goes, whole ? (last ? 2.7 : 1.9) : 1.2, last ? 0.75 : 0.6, glow, 0.7);
    if (!whole) return;
    this.drop(now + frames(1), offset(p, goes, 0.35), last ? 0.85 : 0.42 + 0.08 * amount, last ? 1.5 : 1.1, glow, 0.4);
    if (!last) return;
    // The stamp: the star of the drum, as deep as a hand, and what lies round it jumps.
    rings.rest({ x: p.x, z: p.z, face, size: 1.2, to: 1.05, tint: glow.clone(), born: now + frames(1), life: 1.5, power: 1.9, cools: 2.6, opens: 0.07, strong: 2 });
    for (let i = 0; i < 6; i++) rings.jump(offset(p, face + ((i + 0.5) / 6) * TAU, 1.32), face + ((i + 0.5) / 6) * TAU, rand(0.12, 0.24), frames(2 + (i % 3)), now, glow, 0.42);
    rings.puff(p, 0.22, frames(1), 0);
    this.throws(grit, 12, now + frames(1), p, face, Math.PI, 0.8, 0.9);
  }

  /** The brush goes down at the place of the rim that is nearest to her, and runs round. Behind it mist comes up out of what it has cut. */
  cast(e: Effect, at: Point, now: number) {
    const { radius = array.radius } = e,
      face = toward(at, e),
      sets = offset(at, face, radius - 0.1),
      far = distance(e, sets),
      glow = lightOf(inkFor(e));
    this.shine?.cast(e, at, now);
    if (far > 0.8) this.lash(now, offset(e, toward(e, sets), 0.4), 0.7, toward(e, sets), far, 0.5, glow, 0.5);
    this.drop(now + frames(1), sets, 0.4, 1, glow, 0.5);
    this.carved.rings.veil(at, radius - 0.1, face, 12, 0.5, glow, 0.9, DRAWN - LEAD, LEAD);
  }

  /** With a beat, and with the first of them more. */
  beat(e: Effect, family: Family, opening: boolean, now: number) {
    const { rings, bolts } = this.carved,
      { radius = array.radius } = e,
      tint = inkFor({ ...e, family }),
      glow = lightOf(tint);
    this.shine?.beat(e, family, opening, now);
    rings.veil(e, radius - 0.1, rand(0, TAU), opening ? 9 : 5, opening ? 0.62 : 0.5, glow, opening ? 1.1 : 0.8);
    if (family === 'slash') {
      // Phong Trận: wind that goes round and takes the mist with it.
      for (let i = 0, many = opening ? 3 : 2; i < many; i++) this.gust(now + 0.05 * i, e, rand(0, TAU), radius * (0.78 - 0.2 * i), 0.3 + 0.25 * i, glow, opening ? 0.52 : 0.4);
    } else if (family === 'pierce') {
      // Lôi Trận: it leaps from stone to stone, and comes down where it likes.
      for (let i = 0, many = opening ? 6 : 3; i < many; i++) {
        const a = rand(0, TAU),
          b = a + rand(0.5, 1.1) * (flip() ? 1 : -1);
        bolts.leap(offset(e, a, radius), offset(e, b, radius), rand(0.14, 0.3), tint, 0.85 * this.light.flash, 0.22, 0.03 * i);
      }
      for (let i = 0, many = opening ? 4 : 2; i < many; i++) this.bolt(offset(e, rand(0, TAU), radius * rand(0.25, 0.85)), tint, opening ? 1 : 0.8, 0.04 * i);
    } else {
      // Thạch Trận: blocks of the ground jump.
      for (let i = 0, many = opening ? 8 : 4; i < many; i++) {
        const a = i * 2.4 + now * 3.7,
          at = offset(e, a, radius * (0.3 + 0.52 * ((i * 0.618) % 1)));
        rings.jump(at, a, opening ? rand(0.4, 0.62) : rand(0.24, 0.4), 0.02 * i, now, glow, rand(0.34, 0.56));
        if (opening || !(i % 2)) rings.puff(at, 0.12, 0.02 * i, 3);
      }
    }
  }
  /** Air that goes round close to the ground: what a brush throws, without the ink. */
  private gust(at: number, c: Point, face: number, reach: number, y: number, glow: Color, cover: number) {
    this.add('sweep', at, c, y, { way: way(face), flat: 0, flip: false, size: reach / BRUSH, life: 0.75, tint: WIND, cover, from: 0.05, pace: 0.6, glow: { tint: glow, power: 0.8 * this.light.flash } });
  }
  /** Lightning, and the ground under it. */
  private bolt(at: Point, tint: Color, power: number, delay = 0) {
    this.carved.bolts.strike(at.x, at.z, tint, { power: power * (0.4 + 0.6 * this.light.flash), delay, branches: this.kit.plain ? 1 : 3 });
    const glow = this.kit.marks.add('glow', this.now + delay, 0.3, at.x, at.z, 0.9);
    glow.tint.copy(tint);
    Object.assign(glow, { power: 0.8 * power * this.light.flash, cover: 0.15 });
  }
  /** What a beat does to one of those inside. */
  touch(at: Point, family: Family, now: number, tint: Color) {
    this.shine?.touch(at, family, now);
    if (family === 'slash') this.gust(now, at, rand(0, TAU), 0.75, 0.9, lightOf(tint), 0.6);
    else if (family === 'pierce') this.bolt(at, tint, 0.9);
    else for (let i = 0; i < 3; i++) this.carved.rings.jump(offset(at, i * 2.1 + now, 0.42), i * 2.1 + now, rand(0.2, 0.34), 0.015 * i, now, lightOf(tint), 0.3);
  }

  act(e: Effect, to: Point, face: number, now: number) {
    const { skill, amount: stage = 0, family = 'slash' } = e,
      { rings } = this.carved,
      tint = inkFor(e),
      glow = lightOf(tint);
    if (skill === 'shift') {
      const far = distance(e, to);
      this.shine?.shift(e, stage, to, face, now);
      if (stage === seals.shift.leaves) {
        // She comes apart into ink, which is there before her. With light of her system beside it there is less of it, and it dries sooner.
        const wet = this.shine ? 0.55 : 1;
        this.drop(now, e, 0.95 * (this.shine ? 0.75 : 1), 1.1 * wet, glow, 0.6);
        if (!this.shine) this.lash(now, offset(e, face, -0.2), 0.75, face, Math.max(2, far + 0.6), 0.62, glow, 0.7);
        this.lash(now + frames(1), offset(e, face, -0.2), 0.06, face, Math.max(2, far + 0.8), 1.2 * wet, glow, 0.3, { flat: 0, cover: 0.9 * wet });
        rings.veil(e, array.radius - 0.1, face, 10, 0.55, glow, 1, 0.05, frames(7));
      } else if (stage === seals.shift.arrives) {
        this.drop(now, to, this.shine ? 0.6 : 0.8, this.shine ? 0.7 : 1.2, glow, 0.8);
        if (!this.shine) for (const side of [-0.7, 0.7]) this.lash(now, offset(to, face + side, 0.1), 0.7, face + side, 1.8, 0.5, glow, 0.6);
        rings.puff(to, 0.24, 0, 4);
      }
      return;
    }
    if (skill === 'grand') {
      this.shine?.grand(e, stage, now);
      if (stage !== seals.grand.strikes) return;
      // All of the stones go home at once, and a ring runs through the air itself, out of the array and over everybody.
      this.known.field.gives?.('ring', e, e, 1, 0);
      rings.curtain(e, grand.radius - 0.3, face, 18, 2.5, glow, 1.4);
      rings.curtain(e, array.radius - 0.1, face, 8, 1.5, glow, 1.1, frames(1));
      rings.veil(e, grand.radius - 0.15, face, 12, 0.95, glow, 1.5);
      rings.veil(e, array.radius - 0.1, face, 9, 0.75, glow, 1.2, 0, frames(3));
      this.throws(grit, 30, now, e, 0, Math.PI, 1.1, grand.radius * 0.8, 9);
      for (let i = 0; i < 10; i++) rings.jump(offset(e, i * 2.4, 1.2 + 0.32 * i), i * 2.4, rand(0.2, 0.42), frames(1 + 0.6 * i), now, glow, rand(0.36, 0.6));
      return;
    }
    if (skill === 'unseal') this.shine?.unseal(e, stage, now);
    if (skill === 'unseal' && stage === seals.unseal.bursts) this.opens(e, family, tint, glow, now);
  }
  /** Khai Trận: what the array has held down goes up, all of it, and the floor goes with it from the middle to the rim. */
  private opens(e: Effect, family: Family, tint: Color, glow: Color, now: number) {
    const { rings, bolts } = this.carved,
      { radius = array.radius } = e,
      size = radius / array.radius,
      behind = offset(e, this.eye(e) + Math.PI, 0.3);
    this.known.field.gives?.('ring', e, e, 0.9, 0.03);
    this.add('column', now, behind, 0, { size: 0.86 * Math.sqrt(size), life: 1.35, tint: MIST, cover: 0.5, heat: 0.3 * this.light.flash, from: 0.08, pace: 0.55, flip: flip(), glow: { tint: glow, power: 2.2 * (0.35 + 0.65 * this.light.flash) } });
    rings.puff(e, 0.62 * size, frames(1), 0);
    for (const [far, many, high] of [[0.3, 6, 0.72], [0.56, 9, 0.5], [0.84, 12, 0.34]] as const)
      for (let i = 0; i < many; i += this.kit.plain ? 2 : 1) {
        const a = ((i + far) / many) * TAU;
        rings.jump(offset(e, a, radius * far), a, high * rand(0.8, 1.2) * (family === 'crush' ? 1.35 : 1), 0.02 + far * 0.13, now, glow, rand(0.4, 0.62));
      }
    rings.veil(e, radius - 0.1, 0, 12, 0.85, glow, 1.6, 0, 0.1);
    this.throws(grit, 26, now, e, 0, Math.PI, 1.3, radius * 0.5, 7);
    this.throws(stones, family === 'crush' ? 26 : 12, now, e, 0, Math.PI, 1.1, radius * 0.5, 6);
    if (family === 'slash') for (let i = 0; i < 4; i++) this.gust(now + frames(2 + i), e, (i / 4) * TAU, radius * (0.8 - 0.14 * i), 0.35 + 0.5 * i, glow, 0.42);
    else if (family === 'pierce') {
      for (let i = 0; i < 6; i++) this.bolt(offset(e, (i / 6) * TAU + 0.3, radius * 0.63), tint, 1.1, 0.02 * i);
      for (let i = 0; i < 8; i++) bolts.leap(offset(e, (i / 8) * TAU, radius), offset(e, ((i + 1) / 8) * TAU, radius), 0.3, tint, this.light.flash, 0.3, 0.02 * i);
    }
  }
}
