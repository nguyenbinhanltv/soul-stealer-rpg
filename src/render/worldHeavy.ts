/**
 * With the flag `fist_real`: what the fists of the player's own move. Where he strikes there is no light of its own and no line in the
 * air. He draws breath, his foot sets first and the ground takes it, and the force comes out behind whoever he has struck: dust with
 * weight in it, dark where much of it lies together, and stones that fly and lie. How large each of it is follows how heavy the blow is,
 * so the first two of the three are small.
 *
 * It says nothing about where a skill reaches or when it strikes, like worldBlows.ts and worldDepths.ts, which ask here first.
 */
import { Color } from 'three';
import { chain, notchesOf, out, quake, stages as fists, thunder } from '../world/crafts/fist';
import type { Effect } from '../world/protocol';
import { distance, offset, type Point } from '../world/shore';
import { rand } from './vfx/math';
import type { Heavy } from './vfx/heavy';
import type { Throw } from './vfx/rocks';
import type { Puff } from './vfx/smoke';
import { frames, Layers, TAU } from './worldLayers';

/** Dust of stone, dust with more earth in it, and warm breath. */
const PALE = new Color('#c6c3ba');
const EARTH = new Color('#ada290');
const WARM = new Color('#dfe6e8');
/** The inside of a stone is lighter than what has lain in the weather. */
const INSIDE = new Color('#a59b8a');
const SPRAY = new Color('#b9d2d8');
const CHEST = 1.12;

const grit: Throw = { size: [0.012, 0.045], out: [1.4, 5.2], up: [1.6, 4.2], life: [0.8, 1.5], turns: [2, 6] };
const stones: Throw = { size: [0.03, 0.12], out: [1, 3.6], up: [2.2, 4.8], life: [1.3, 2.2], turns: [1, 4] };
const blocks: Throw = { size: [0.09, 0.2], out: [0.6, 2], up: [2.4, 4.6], life: [1.7, 2.6], turns: [1, 3] };
/** Plates of the floor that are thrown over. */
const plates: Throw = { size: [0.12, 0.25], out: [0.4, 1.7], up: [1.8, 4], life: [1.7, 2.6], turns: [1, 2], flat: true };

const way = (a: number, up = 0) => ({ x: Math.sin(a) * Math.cos(up), y: Math.sin(up), z: Math.cos(a) * Math.cos(up) });
const flip = () => Math.random() < 0.5;
const side = (p: Point, face: number, metres: number) => offset(p, face + Math.PI / 2, metres);

export class HeavyFists extends Layers {
  private get heavy(): Heavy {
    return this.kit.heavy!;
  }
  private readonly tone = new Color();
  private of(tint: Color) {
    return this.tone.copy(tint).multiplyScalar(this.heavy.pale);
  }
  private at(when: number) {
    return Math.max(0, when - this.kit.now);
  }
  private puff(sheet: 'strike' | 'jab' | 'slam' | 'erupt' | 'whirl' | 'breath', at: number, p: Point, y: number, more: Omit<Puff, 'delay'>) {
    // Out of water comes spray, which has nothing dark in it.
    const wet = y < 0.2 && this.heavy.wet(p.x, p.z);
    this.heavy.smoke.add(sheet, p.x, y, p.z, { delay: this.at(at), flip: flip(), ...more, tint: sheet === 'breath' ? more.tint : wet ? SPRAY : this.of(more.tint), ...(wet && { ink: 0, cover: 0.6 * (more.cover ?? 1) }) });
  }
  private breaks(kind: 'pit' | 'rift' | 'press', at: number, p: Point, face: number, size: number, life: number, share = 1, within = 0.05) {
    if (this.heavy.wet(p.x, p.z)) return;
    this.heavy.broken.add(kind, p.x, p.z, { way: face, size, life, delay: this.at(at), share, within, flip: flip(), tint: this.of(INSIDE) });
  }
  private throws(recipe: Throw, many: number, at: number, p: Point, face: number, spread: number, scale = 1, around = 0.12, clumps = 4) {
    if (this.heavy.wet(p.x, p.z)) return;
    this.heavy.rocks.add(recipe, this.few(many), p.x, p.z, face, spread, this.of(INSIDE), { scale, delay: this.at(at), around, clumps });
  }

  /** The foot that carries the blow. */
  private stamp(at: number, heel: Point, face: number, size: number) {
    this.breaks('press', at, heel, face, 0.34 * size, 1.5 + size * 0.4, 0.9);
    this.puff('slam', at, heel, 0, { size: 0.17 * size, life: 0.62, tint: EARTH, cover: 0.7, from: 0.12, pace: 0.55 });
  }
  /** What is left of the breath goes out of his mouth once it is done. */
  private exhale(at: number, p: Point, face: number, size = 1) {
    this.puff('breath', at, offset(p, face, 0.2), 1.52, { way: way(face, 0.12), size: 0.85 * size, life: 0.85, tint: WARM, cover: 0.5, from: 0.1, pace: 0.7, near: 0.1 });
  }
  /** The force itself, where it comes out again. */
  private through(sheet: 'strike' | 'jab', at: number, p: Point, face: number, size: number, life: number, { y = CHEST, ink = 0.85, heat = 1, cover = 1, up = 0, from = 0.06 } = {}) {
    this.puff(sheet, at, p, y, { way: way(face, up), size, life, tint: PALE, ink, heat, cover, from, pace: 0.5 });
  }

  /** One of the three, a few frames before it lands. */
  swing(e: Effect, to: Point, face: number, met: number) {
    const { amount = 1, form } = e,
      last = amount === 3,
      hand = amount === 2 ? -0.15 : amount === 1 ? 0.15 : 0,
      heel = side(offset(e, face, last ? 0.42 : 0.3), face, -hand);
    if (last) this.known.field.hush?.(0.35);
    this.stamp(met - frames(2), form === 'wide' ? e : heel, face, last ? 1.7 : 1.05);
    if (form === 'wide') this.turns(met, e, face, distance(e, to), 0.8);
    else if (form === 'narrow') {
      this.breaks('rift', met, offset(e, face, 0.5), face, (distance(e, to) + 0.6) / 3.3, 2);
      this.through('strike', met, offset(e, face, 0.9), face, (distance(e, to) + 1) / 5.4, 0.8);
    }
    // Without anybody there it is only the air that he has moved.
    else this.puff('jab', met, offset(side(e, face, hand), face, 0.55), CHEST, { way: way(face), size: last ? 0.42 : 0.27, life: 0.3, tint: PALE, cover: 0.4, from: 0.1, pace: 0.6 });
    if (last) this.exhale(met + frames(16), e, face);
    return true;
  }

  /** Somebody has been struck by one of them. */
  punched(p: Point, { amount = 1, form }: Effect, face: number, whole: boolean, first: boolean, now: number) {
    const last = amount === 3,
      goes = form === 'wide' ? face + 0.7 : face;
    if (!last) {
      // It is gone before the next one lands, or nobody would see whom that strikes.
      const size = this.known.match ? 0.52 : amount === 2 ? 0.48 : 0.38;
      this.through('strike', now, offset(p, goes, 0.05), goes, whole ? size : size * 0.7, 0.4, { ink: 0.9, heat: 0.75 });
      if (!whole) return;
      this.throws(grit, 7 + 3 * amount, now, offset(p, goes, 0.1), goes, 0.6, 0.95, 0.25, 3);
      if (first) this.breaks('press', now, offset(p, goes, 0.1), goes, 0.26 + 0.05 * amount, 1.6);
      return;
    }
    this.known.field.hush?.(0);
    this.through('strike', now, offset(p, goes, 0.05), goes, whole ? 0.86 : 0.55, 0.62, { ink: 1 });
    if (!whole) return;
    if (first && !form) {
      this.breaks('rift', now, offset(p, goes, -0.35), goes, 0.78, 3);
      this.puff('slam', now + frames(1), offset(p, goes, 0.55), 0, { size: 0.4, life: 0.6, tint: EARTH, cover: 0.6, ink: 0.25, from: 0.14, pace: 0.5 });
    }
    this.throws(stones, 14, now, offset(p, goes, 0.2), goes, 0.75, 1, 0.35);
    this.throws(grit, 22, now, offset(p, goes, 0.2), goes, 0.95, 1.1, 0.4, 5);
    if (first) this.throws(plates, 3, now + frames(1), offset(p, goes, 0.5), goes, 1, 0.72, 0.4, 3);
  }

  /** Song Kình: he is dragged forward by his own blow. */
  rush(e: Effect, to: Point, face: number, now: number) {
    this.stamp(now, offset(e, face, -0.1), face, 1.35);
    const far = Math.max(0.6, distance(e, to));
    this.puff('jab', now + frames(1), offset(e, face, -0.2), 0.42, { way: way(face, 0.05), size: Math.min(1.1, (far + 1) / 3.2), life: 0.7, tint: EARTH, cover: 0.85, ink: 0.3, from: 0.1, pace: 0.6 });
    this.breaks('rift', now + frames(2), offset(e, face, 0.1), face, Math.max(0.3, far / 3.4), 1.7, 0.75, 0.12);
  }
  /** The first goes in, and nothing comes out. The second finds it there, and both of them do. */
  palm(e: Effect, at: Point, face: number, now: number) {
    if (!e.chained) {
      this.through('jab', now, offset(at, face, 0.05), face, 0.46, 0.4, { ink: 0.3, heat: 0.7 });
      this.breaks('press', now, at, face, 0.42, 1.8);
      this.throws(grit, 8, now, at, face, Math.PI, 0.7, 0.3);
      return;
    }
    this.through('strike', now, at, face, 0.72, 1);
    this.through('strike', now + frames(4), offset(at, face, 0.45), face, 0.98, 1.25, { ink: 1, heat: 0.4 });
    this.breaks('rift', now, offset(at, face, -0.3), face, 0.9, 3);
    this.puff('slam', now + frames(1), offset(at, face, 0.4), 0, { size: 0.58, life: 1.25, tint: EARTH, cover: 0.92, ink: 0.3, from: 0.14, pace: 0.5 });
    this.throws(stones, 16, now, offset(at, face, 0.2), face, 0.8, 1.1, 0.35);
    this.throws(grit, 22, now, offset(at, face, 0.2), face, 1, 1.1, 0.4, 5);
    this.throws(blocks, 3, now + frames(1), offset(at, face, 0.4), face, 0.8, 0.8, 0.3, 3);
    this.exhale(now + frames(14), offset(at, face, -1), face, 1.1);
  }

  /** The ground takes what he takes, a little more with every blow. */
  private ward(e: Effect, stage: number, face: number, now: number) {
    const s = fists.ward;
    if (stage === s.stands) {
      this.breaks('press', now, e, face, 0.46, 3.4);
      this.puff('slam', now, e, 0, { size: 0.3, life: 0.9, tint: EARTH, cover: 0.75, from: 0.14, pace: 0.5 });
    } else if (stage >= s.first && stage <= s.third) {
      const k = stage - s.first + 1;
      this.breaks(k > 1 ? 'pit' : 'press', now, e, face + k * 1.9, 0.42 + 0.16 * k, 3.4);
      this.puff('slam', now, e, 0, { size: 0.26 + 0.1 * k, life: 0.95, tint: EARTH, cover: 0.8, from: 0.14, pace: 0.5 });
      this.throws(grit, 8 + 6 * k, now, e, face + Math.PI, Math.PI, 0.8 + 0.15 * k, 0.5, 5);
      this.exhale(now + frames(3), e, face, 0.7 + 0.2 * k);
    }
  }
  /** Several of them side by side: they go out as one, the middle farthest. `lies`: less than 1 if its dust is to go before he strikes again. */
  private wall(e: Point, face: number, reach: number, half: number, many: number, size: number, now: number, lies = 1) {
    for (let i = 0; i < many; i++) {
      const across = many > 1 ? (2 * i) / (many - 1) - 1 : 0,
        a = face + half * 0.8 * across,
        middle = 1 - 0.35 * Math.abs(across);
      this.through('strike', now + frames(i % 2), offset(e, a, 0.7), a, size * middle, (1.05 + 0.1 * (i % 2)) * lies, { heat: 0.45 * middle, y: CHEST - 0.12 * (i % 2) });
    }
    this.breaks('rift', now, offset(e, face, 0.4), face, reach / 3.2, 3);
    this.puff('slam', now + frames(2), offset(e, face, reach * 0.5), 0, { size: (0.3 + reach * 0.13) * (0.4 + 0.6 * lies), life: 1.35 * lies, tint: EARTH, cover: 0.9 * (0.3 + 0.7 * lies), ink: 0.3, from: 0.16, pace: 0.5 });
  }
  /** All around him, as he turns. */
  private turns(at: number, e: Point, face: number, reach: number, strong: number) {
    this.puff('whirl', at, e, 0, { size: reach / 2.9, life: 1.2 + 0.2 * strong, tint: PALE, cover: 1, ink: 0.8 * strong, heat: 0.25, from: 0.12, pace: 0.55, flip: false });
    this.throws(grit, 24 * strong, at, e, face, Math.PI, 1.1, reach * 0.5, 7);
  }

  act(e: Effect, face: number, now: number) {
    const { skill = '', amount: stage = 0 } = e;
    if (skill === 'ward') return this.ward(e, stage, face, now);
    if (skill === 'ward_out') {
      if (stage !== fists.ward_out.opens) return;
      const n = notchesOf(distance(e, e.to ?? e));
      this.stamp(now, offset(e, face, 0.25), face, 1.3 + 0.2 * n);
      this.wall(e, face, out.reach[n], out.half[n], 2 + n, (out.reach[n] + 1) / 6.4, now, 0.5);
      this.throws(stones, 8 + 5 * n, now, offset(e, face, 0.8), face, out.half[n], 1, 0.4);
      this.throws(grit, 12 + 6 * n, now, offset(e, face, 0.8), face, out.half[n], 1.1, 0.4, 5);
      if (n > 1) this.throws(blocks, n, now + frames(1), offset(e, face, 1), face, out.half[n], 0.9, 0.4, 3);
      return this.exhale(now + frames(14), e, face, 1 + 0.15 * n);
    }
    if (skill === 'quake') return this.quake(e, stage, face, now);
    if (skill === 'thunder' && this.shine) return this.thunder(e, stage, face, now);
    if (skill === 'chain_thrust' || skill === 'chain_push' || skill === 'chain_whirl') this.link(skill, e, stage, face, now);
  }

  /** Thốn Lôi, with the flag `shine`: only his foot says how hard it was, until the ground jumps where it thunders. */
  private thunder(e: Effect, stage: number, face: number, now: number) {
    const s = fists.thunder;
    if (stage === s.strikes) {
      this.stamp(now, offset(e, face, 0.3), face, 1.5);
      this.through('jab', now, offset(e, face, 0.9), face, 0.5, 0.42, { ink: 0.3, heat: 0.7 });
      this.breaks('rift', now + frames(1), offset(e, face, 0.7), face, thunder.reach / 3.6, 1.6, 0.7);
      this.throws(grit, 9, now, offset(e, face, 1), face, 0.5, 0.95, 0.25, 3);
    } else if (stage === s.answers) {
      this.breaks('pit', now, e, rand(0, TAU), thunder.radius / 1.32, 2.6, 0.95);
      this.puff('slam', now + frames(1), e, 0, { size: 0.62, life: 1.15, tint: EARTH, cover: 0.85, ink: 0.3, from: 0.12, pace: 0.5 });
      this.throws(grit, 20, now, e, 0, Math.PI, 1.1, 0.5, 6);
      this.throws(stones, 12, now, e, 0, Math.PI, 1, 0.5, 5);
    }
  }

  /** Địa Chấn: everything goes down with him. Then nothing, four times, and the ground gives it back. */
  private quake(e: Effect, stage: number, face: number, now: number) {
    const s = fists.quake;
    if (stage === s.strikes) {
      const fist = offset(e, face, 0.45);
      this.known.field.gives?.('dent', e, e, 1, 0.05);
      this.breaks('pit', now, e, rand(0, TAU), quake.reach / 1.32, 3.2, 1, 0.08);
      this.puff('slam', now, fist, 0, { size: 1.08, life: 1.45, tint: PALE, cover: 1, ink: 0.75, heat: 0.3, from: 0.08, pace: 0.5 });
      this.puff('slam', now + frames(5), e, 0, { size: 1.12, life: 1.35, tint: EARTH, cover: 0.7, ink: 0.2, from: 0.3, pace: 0.6 });
      this.throws(grit, 34, now, e, 0, Math.PI, 1.3, 0.8, 7);
      this.throws(stones, 24, now, e, 0, Math.PI, 1.2, 0.8, 6);
      this.throws(blocks, 7, now + frames(1), e, 0, Math.PI, 1, 1, 5);
      this.throws(plates, 7, now + frames(1), e, 0, Math.PI, 1.05, 1.4, 5);
      this.exhale(now + frames(18), e, face, 1.2);
    } else if (stage >= s.first && stage <= s.fourth) {
      // What lies loose jumps, each time a little higher.
      const k = stage - s.first + 1;
      this.throws(grit, 9 + 5 * k, now, e, 0, Math.PI, 0.55 + 0.1 * k, quake.reach * 0.8, 7);
      this.puff('slam', now, e, 0, { size: 0.5 + 0.09 * k, life: 0.6, tint: EARTH, cover: 0.28 + 0.06 * k, from: 0.35, pace: 0.7 });
    } else if (stage === s.answers) {
      this.known.field.gives?.('dent', e, e, 1.15, 0.055);
      this.breaks('pit', now, e, rand(0, TAU), quake.again / 1.32, 3, 1, 0.1);
      const behind = offset(e, this.eye(e) + Math.PI, 0.7);
      this.puff('erupt', now, behind, 0, { size: 1.22, life: 1.5, tint: PALE, cover: 1, ink: 0.85, heat: 0.12, from: 0.1, pace: 0.55 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + rand(0, 0.6),
          p = offset(e, a, quake.again * rand(0.5, 0.72));
        this.puff('erupt', now + frames(1 + (i % 3) * 2), p, 0, { size: rand(0.42, 0.62), life: rand(0.95, 1.3), tint: EARTH, cover: 0.95, ink: 0.55, from: 0.08, pace: 0.55 });
      }
      this.throws(grit, 40, now, e, 0, Math.PI, 1.5, quake.again * 0.6, 8);
      this.throws(stones, 28, now, e, 0, Math.PI, 1.5, quake.again * 0.6, 7);
      this.throws(blocks, 10, now + frames(1), e, 0, Math.PI, 1.25, quake.again * 0.6, 6);
      this.throws(plates, 12, now + frames(1), e, 0, Math.PI, 1.35, quake.again * 0.65, 7);
    }
  }

  /** Liên Hoàn: left and right to the belly, and one of three ends. */
  private link(skill: 'chain_thrust' | 'chain_push' | 'chain_whirl', e: Effect, stage: number, face: number, now: number) {
    const s = fists[skill];
    if (stage === s.left || stage === s.right) {
      const hand = stage === s.left ? 0.15 : -0.15;
      this.through('jab', now, side(offset(e, face, 0.95), face, hand), face, stage === s.left ? 0.5 : 0.58, 0.44, { y: 0.9, ink: 0.35, heat: 0.7 });
      this.stamp(now, side(offset(e, face, 0.3), face, -hand), face, 0.85);
      this.throws(grit, 7, now, offset(e, face, 1), face, 0.6, 0.8, 0.2, 2);
      return;
    }
    if (stage !== s.ends) return;
    if (skill === 'chain_thrust') {
      const { reach } = chain.thrust;
      this.known.field.gives?.('dent', offset(e, face, reach * 0.8), e, 1.1, 0.04);
      this.stamp(now, offset(e, face, 0.4), face, 2);
      this.through('strike', now, offset(e, face, 0.9), face, 0.86, 1.05);
      this.through('strike', now + frames(3), offset(e, face, 1.7), face, 1.02, 1.3, { ink: 1, heat: 0.5 });
      this.breaks('rift', now, offset(e, face, 0.45), face, (reach + 0.9) / 3.3, 3.2, 1, 0.09);
      this.puff('slam', now + frames(2), offset(e, face, 1.5), 0, { size: 0.5, life: 1.2, tint: EARTH, cover: 0.85, ink: 0.25, from: 0.16, pace: 0.5 });
      this.puff('slam', now + frames(4), offset(e, face, reach * 0.85), 0, { size: 0.62, life: 1.35, tint: EARTH, cover: 0.85, ink: 0.25, from: 0.16, pace: 0.5 });
      for (let i = 0; i < 4; i++) {
        const p = offset(e, face, 1 + (reach * i) / 4.4),
          a = face + (i % 2 ? 1 : -1) * 0.95;
        this.throws(stones, 7, now + frames(i), p, a, 0.6, 1.1, 0.3, 2);
        this.throws(grit, 8, now + frames(i), p, a, 0.8, 1.2, 0.3, 3);
        this.throws(plates, 1, now + frames(i + 1), p, a, 0.4, 0.9, 0.2, 1);
      }
    } else if (skill === 'chain_push') {
      const { reach, half } = chain.push;
      this.known.field.gives?.('dent', offset(e, face, 1.4), e, 1, 0.04);
      this.stamp(now, offset(e, face, 0.3), face, 2);
      this.wall(e, face, reach, half, 5, 0.86, now, 0.5);
      this.throws(stones, 20, now, offset(e, face, 1), face, half, 1.15, 0.5, 5);
      this.throws(grit, 26, now, offset(e, face, 1), face, half, 1.3, 0.5, 6);
      this.throws(blocks, 5, now + frames(1), offset(e, face, 1.2), face, half, 1, 0.5, 4);
      this.throws(plates, 6, now + frames(2), offset(e, face, reach * 0.5), face, half, 1.1, 0.8, 5);
    } else {
      const { reach } = chain.whirl;
      this.known.field.gives?.('dent', e, e, 0.85, 0.04);
      this.stamp(now, e, face, 1.8);
      this.breaks('pit', now, e, rand(0, TAU), reach / 1.5, 2.8, 0.9);
      this.turns(now, e, face, reach, 1);
      this.puff('slam', now + frames(4), e, 0, { size: 0.86, life: 1.3, tint: EARTH, cover: 0.75, ink: 0.2, from: 0.22, pace: 0.55 });
      this.throws(stones, 18, now, e, 0, Math.PI, 1.2, 1, 6);
      this.throws(plates, 5, now + frames(1), e, 0, Math.PI, 0.95, 1.2, 5);
    }
    this.exhale(now + frames(16), e, face, 1.2);
  }
}
