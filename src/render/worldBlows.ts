/**
 * With the flag `layers`: what the three ordinary blows of the player's own look like. Each chain tells of one thing. A blade leaves cuts
 * that light up again under the next one and break open under the last. Fists push rings of wind through whoever stands there, and then
 * the ground gives. A brush writes the two halves of a drum's rim on him, and stamps the star into their middle.
 *
 * Whatever somebody else does is drawn as it always was.
 */
import { SLASH } from '../game/config';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { HAND } from './vfx/hands';
import { COLORS, INK } from './vfx/shading';
import { CarvedHand } from './worldArrays';
import { HeavyFists } from './worldHeavy';
import { AIR, CHEST, DUST, MIST, puffs } from './worldFists';
import { blots, boulders, chips, clouds, frames, FULL, gusts, HAZE, Layers, LOOKS, motes, plumes, slivers, STONE, stones, TAU } from './worldLayers';
import { JADE } from './worldSeals';

/** How far to his left a cut from his right goes when it meets somebody straight ahead. */
const ACROSS = 1.15;
/** Seconds for which a cut can still be woken by the next one, and metres that he may have gone meanwhile. */
const WOUND = { lasts: 1.1, near: 1.3 } as const;
const MOST = 16;
/** Frames before a cut lands in which its line sets off, for it takes them to go through him. */
const SCORED = 4;

/** Which way an earlier blow of the same chain went through somebody, and which it was. */
type Wound = { at: Point; way: number; nth: number; when: number };

/** `rises`: the last blow comes from below and lifts him, which only the Tower has. */
export type Told = Effect & { rises?: true };

export class WorldBlows extends Layers {
  private wounds: Wound[] = [];
  private readonly heavy = new HeavyFists(this.kit, this.light, this.ctx, this.known, this.glare);
  private readonly hand = new CarvedHand(this.kit, this.light, this.ctx, this.known, this.glare);

  clear() {
    this.wounds = [];
  }
  /** What the blows before this one have left on whoever stands here, and from now on this one, too. */
  private wound(at: Point, way: number, nth: number, when: number) {
    const before = this.wounds.filter((w) => when - w.when < WOUND.lasts && when > w.when && w.nth < nth && distance(w.at, at) < WOUND.near);
    // The third one ends it.
    this.wounds = this.wounds.filter((w) => when - w.when < WOUND.lasts && !before.includes(w)).slice(-MOST);
    if (nth < 3) this.wounds.push(...before.map((w) => ({ ...w, at, when: w.when })), { at, way, nth, when });
    return before;
  }

  /** The weapon is on its way, and lands `wait` seconds from now. What is told of ahead of the blow has a sign before it, small enough to
   * keep the dark. True if that is all there is to see of it: some of the last blows only add to what they always were. */
  swing(e: Effect, now: number): boolean {
    if (!e.to) return false;
    const { lands = 0 } = e;
    return this[e.by ?? 'sword'](e, e.to, toward(e, e.to), now + lands, lands);
  }

  /** Threads of light that run beside the one stroke, each a little later, and ink beneath them. The stroke itself is that of the Tower. */
  private sword(e: Effect, to: Point, face: number, met: number, wait: number) {
    const reach = Math.min(3.1, distance(e, to) + 0.2),
      { amount = 1, form } = e,
      // The third comes from behind his shoulder, and has twice as far to go as the others.
      sets = met - frames(amount === 3 && !form ? 6 : 3),
      tip = this.known.field.tip?.('');
    if (wait && tip) this.streak('comet', met - frames(4), frames(4), { x: (e.x + tip.x) / 2, z: (e.z + tip.z) / 2 }, (1 + tip.y) / 2, tip, tip.y, 0.05, COLORS.soul, 1.4).pull = 0.3;
    if (form === 'narrow') {
      // The air is torn off on both sides of the point, and nothing goes round it.
      for (const side of [-1, 1]) this.sheaf('sheaf', met, 0.3, offset(e, face, reach), 1, offset(offset(e, face, reach * 0.2), face + Math.PI / 2, side * 0.7), 1, 0.3, COLORS.soul, 0.9, -0.96);
      this.furrow(met, 0.8, offset(e, face, 0.7), offset(e, face, reach + 0.6), 0.12, INK, 0.7);
      return true;
    }
    const span =
      form === 'wide' ? { from: -1.62, to: 3.95, roll: -0.03 }
      : amount === 3 ? { from: 2.35, to: -0.36, roll: 1.22 }
      : amount === 2 ? { from: SLASH.halfAngle, to: -SLASH.halfAngle, roll: -0.4 }
      : { from: -SLASH.halfAngle, to: SLASH.halfAngle, roll: -0.15 };
    // A thin line of ink under the edge, and nothing between the threads behind it.
    Object.assign(this.arc(sets + 0.005, 0.1, 0.26, e, 1.05, face, INK, 0), span, { reach: reach * 0.985, width: reach * 0.13, thick: 0.05, gather: 0.2 });
    // What the edge passes over is written on the ground, broad and dry, so whoever stands there stands out from it.
    if (amount < 3 || form === 'wide') Object.assign(this.arc(sets - 0.03, 0.1, 0.55, e, 0.05, face, INK, 1), span, { hand: HAND.dry, roll: 0, reach: reach * 1.04, width: reach * 0.46, thick: 0.03, gather: 0.2 });
    if (form === 'wide') this.around(e, reach * 0.8, 9, wait);
    if (this.kit.plain) return true;
    // More of them above and below, each a little later: together they have a body.
    for (const [far, wide, late, power, lean] of [[1.02, 0.46, 0.02, 0.7, 0.2]])
      Object.assign(this.arc(sets + late, 0.1, 0.36 + late, e, 1.08, face, COLORS.soul, power), span, { hand: HAND.threads, roll: span.roll + lean, reach: reach * far, width: reach * wide, thick: 0.24, gather: 0.24 });
    return true;
  }

  /** Dust all around him, the way he turns. */
  private around(e: Point, far: number, many: number, wait: number, tint = DUST) {
    for (let i = 0; i < many; i++) {
      const a = (i / many) * TAU,
        p = offset(e, a, far);
      this.kit.sparks.burst(puffs, this.few(2), p.x, 0.1, p.z, Math.cos(a), 0.2, -Math.sin(a), tint, 0.9, wait);
    }
  }

  /** Dust is drawn in to his heel, the hips turn, and a brush that has nearly run dry is dragged into his fist: from one shoulder, from the
   * other, and from both at once. */
  private fist(e: Effect, to: Point, face: number, met: number, wait: number) {
    const { amount = 1, form } = e,
      reach = distance(e, to),
      far = Math.min(1.6, reach),
      side = amount === 2 ? -0.15 : amount === 3 ? 0 : 0.15,
      last = amount === 3,
      heel = offset(offset(e, face, -0.35), face + Math.PI / 2, -side),
      [x, z] = [Math.sin(face), Math.cos(face)],
      { sparks } = this.kit;
    if (this.kit.heavy?.ready) {
      this.shine?.fist(e, to, face, met, wait);
      return this.heavy.swing(e, to, face, met);
    }
    if (wait)
      for (const turn of [2.2, -2.2]) {
        const from = offset(heel, face + turn, 0.75);
        sparks.burst({ ...puffs, life: [0.1, 0.18], speed: [4, 5.5], spread: 0.1, lift: [0, 0.1], scatter: 0.12 }, this.few(3), from.x, 0.12, from.z, -Math.sin(face + turn), 0, -Math.cos(face + turn), DUST, 1);
      }
    if (form === 'wide') {
      // Three broad strokes that turn with him, each at another height and tilted another way. None of them closes.
      for (const [i, roll] of [0.05, -0.12, 0.16].entries())
        Object.assign(this.arc(met + frames(2 * i - 3), 0.15, 0.34, e, 0.35 + 0.42 * i, face + i * 2.1, MIST, 1), { hand: HAND.dry, roll, from: -1.6, to: 2.3, reach: reach * (1.02 - 0.1 * i), width: reach * 0.5, thick: 0.2, gather: 0.15 });
      this.around(e, reach * 0.62, 10, wait, HAZE);
      this.around(e, reach * 0.9, 8, wait + frames(3), HAZE);
      return true;
    }
    if (form === 'narrow') {
      // Everything behind him runs together into the one fist.
      for (const [late, half, back, end] of [[-3, 0.72, 0.9, 0], [-1, 0.3, 0.2, 0.35]]) this.sheaf('dry', met + frames(late), 0.42, offset(e, face, -back), CHEST - 0.1, offset(e, face, reach + end), CHEST - 0.05, half, MIST, 1, 0.95);
      this.furrow(met, 0.9, offset(e, face, 0.5), offset(e, face, reach + 0.7), 0.16, INK, 0.7);
      for (let i = 0; i < 5; i++) {
        const p = offset(e, face, reach * (0.25 + 0.17 * i));
        sparks.burst(clouds, this.few(3), p.x, 0.12, p.z, x, 0.25, z, HAZE, 0.8, wait + frames(i));
      }
      return true;
    }
    for (const from of last ? [-0.17, 0.17] : [side]) {
      const shoulder = offset(e, face + Math.PI / 2, from);
      this.sheaf('dry', met - frames(3), last ? 0.42 : 0.34, offset(shoulder, face, -0.45), CHEST - 0.25, offset(shoulder, face, far), CHEST - 0.1, last ? 0.46 : 0.38, MIST, 1, 0.9);
      // The one thing on him that is white is the fist itself.
      this.streak('comet', met - frames(2), 0.13, offset(shoulder, face, far * 0.4), CHEST - 0.08, offset(shoulder, face, far), CHEST - 0.1, 0.07, AIR, 1.1);
    }
    sparks.burst(clouds, this.few(last ? 9 : 4), heel.x, 0.1, heel.z, -x, 0.2, -z, DUST, 0.7, Math.max(0, wait - frames(2)));
    this.furrow(met - frames(2), last ? 0.9 : 0.6, offset(heel, face, 0.1), offset(heel, face, last ? 1.2 : 0.75), 0.12, DUST, 0.5, 0.05);
    return true;
  }

  /** The brush sweeps before her, broad and dark, and what it throws goes on to whoever stands there. Light only runs along its edge. */
  private seal(e: Effect, to: Point, face: number, met: number, wait: number) {
    const { amount = 1, form } = e,
      sets = met - frames(4),
      tip = offset(e, face, 1.4);
    if (this.hand.ready) {
      this.shine?.brush(e, to, face, met, wait);
      return this.hand.swing(e, to, face, met);
    }
    if (wait) {
      const at = this.known.field.tip?.('') ?? { ...offset(e, face - 1.2, 1.1), y: 1 },
        drop = this.kit.lights.add('halo', sets, frames(5), at.x, at.y, at.z, 0.14);
      drop.tint.copy(JADE);
      drop.power = 0.9;
    }
    if (form === 'narrow') {
      // The long stroke on the ground is there already. Ink stands up along it.
      const far = distance(e, to);
      for (let i = 0; i < 4; i++) {
        const p = offset(e, face, far * (0.3 + 0.22 * i)),
          side = i % 2 ? 1 : -1;
        this.vein(met + frames(i), p, face + side * 0.8, 0.9, 0.9, side);
        this.kit.sparks.burst(blots, this.few(4), p.x, 0.15, p.z, Math.sin(face), 0.9, Math.cos(face), INK, 1, wait + frames(i));
      }
      this.streak('brushed', sets, 0.26, offset(e, face, 0.6), 0.5, to, 0.25, 0.2, JADE, 1, 0.95);
      return false;
    }
    if (form === 'wide') {
      // Overhead and down: six strokes fly apart, with a pool where they were.
      this.pool(met, to, 1.5, 1.2);
      for (let i = 0; i < 6; i++) {
        const a = face + (i * TAU) / 6;
        this.streak('brushed', met + frames(2), 0.24, offset(to, a, 0.35), 0.7, offset(to, a, 1.9), 0.12, 0.13, JADE, 1.3, 0.95);
        if (i % 2) this.vein(met + frames(2), offset(to, a, 0.9), a, 1.1, 1);
      }
      this.kit.sparks.burst(blots, this.few(16), to.x, 0.4, to.z, 0, 1, 0, INK, 1, wait);
      return false;
    }
    if (amount === 3) {
      // Drawn back to her hip and thrust with all of her body behind it.
      const from = offset(e, face, 0.5);
      this.streak('brushed', met - frames(3), 0.24, from, 1.05, offset(to, face, 0.3), 1.1, 0.3, INK, 0, 0.95);
      this.streak('brushed', met - frames(1), 0.2, from, 1.07, to, 1.12, 0.1, JADE, 1.3, 0.6);
      this.kit.sparks.burst(blots, this.few(10), tip.x, 1.05, tip.z, Math.sin(face), 0.2, Math.cos(face), INK, 1, Math.max(0, wait - frames(1)));
      return true;
    }
    // The first goes across from her right. The second comes down from above, back the other way.
    const span = amount === 2 ? { from: 1.5, to: -1.2, roll: 0.75, gather: 0.34 } : { from: -1.35, to: 1.35, roll: 0.16, gather: 0.34 },
      back = amount === 2 ? -1 : 1;
    for (const [reach, width, thick] of [[1.95, 0.62, 0.12], [1.9, 0.4, 0.08]]) Object.assign(this.arc(sets, 0.11, 0.42, e, 1.05, face, INK, 0), span, { reach, width, thick });
    Object.assign(this.arc(sets + frames(3), 0.1, 0.24, e, 1.08, face, JADE, 0.8), span, { reach: 1.98, width: 0.07, thick: 0.02 });
    if (distance(e, to) > 1.8) this.streak('brushed', sets, 0.18, tip, 1.1, to, 1.05, 0.15, JADE, 0.7, 0.9);
    this.kit.sparks.burst(blots, this.few(7), tip.x, 1.1, tip.z, Math.sin(face + 0.9 * back), 0.3, Math.cos(face + 0.9 * back), INK, 1, Math.max(0, wait - frames(1)));
    return true;
  }
  /** Ink that has run along the ground, with light in it until it dries. */
  private vein(at: number, p: Point, way: number, size: number, life: number, hand: 1 | -1 = 1) {
    Object.assign(this.print('vein', at, life, p, 0.055, size, way, JADE, { flat: true, root: 0.03, hand }), { starts: 0.3, grows: 0.12, cover: 0.8, fill: 1.2, cools: 2 });
  }
  private pool(at: number, p: Point, size: number, life: number) {
    Object.assign(this.print('swirl', at, life, p, 0.05, size, this.eye(p), JADE, { flat: true }), { starts: 0.4, grows: 0.14, cover: 0.85, seams: 0.5, cools: 2.5 });
  }

  /** Somebody has been struck. `nth`: how many the same blow has struck before him. */
  lands(hit: Point, cut: Told, nth: number, now: number) {
    const calling = cut.by ?? 'sword',
      ahead = toward(cut, cut.to ?? hit),
      face = distance(cut, hit) < 0.05 ? ahead : toward(cut, hit),
      whole = nth < FULL;
    this.known.field.lit?.(hit, LOOKS[calling].light);
    if (calling === 'sword') this.slashed(hit, cut, ahead, face, whole, now);
    else if (calling === 'fist') this.punched(hit, cut, face, whole, !nth, now);
    else this.written(hit, cut, face, whole, now);
  }

  /** A line through him the way of the blade on a broad stroke of ink, a thinner one a little aside, splinters, and a scratch of ink across
   * the ground. No light lies round it, or he would be a white ball for as long as the picture stands still. What the cuts before it have
   * left lights up once more, and under the last one it breaks open. */
  private slashed(p: Point, { amount = 1, form, rises }: Told, ahead: number, face: number, whole: boolean, now: number) {
    const { sparks, splinters, stamps } = this.kit,
      last = amount === 3,
      falls = last && !form,
      through = form === 'narrow',
      // All whom one cut strikes are struck the same way, or the lines through them would cross.
      way = form === 'wide' ? face + ACROSS : last ? ahead : amount === 2 ? ahead - ACROSS : ahead + ACROSS,
      [x, z] = [Math.sin(way), Math.cos(way)],
      many = last ? 1.5 : 1;
    // Both are as long as they will be in the frame in which the blow lands.
    const met = now - frames(SCORED),
      long = falls ? 0.5 : through ? 1.25 : 1,
      high = falls ? (rises ? [0.12, 2.9] as const : [2.75, 0.12] as const) : through ? [1.05, 0.98] as const : amount === 2 ? [0.72, 1.35] as const : [1.15, 0.8] as const;
    if (whole) this.streak('brushed', met, last ? 0.62 : 0.55, offset(p, way, -1.6 * long), high[0], offset(p, way, 2.1 * long), high[1], last ? 0.32 : 0.27, INK, 0, 0.92).pull = -0.35;
    this.burn(p, way, LOOKS.sword, { at: met, whole: false, size: last ? 1.25 : 1, holds: SCORED + (last ? 2 : 0), long, high });
    const old = this.wound(p, way, amount, now);
    for (const w of old) {
      const strong = last ? 1 : 0.4;
      this.streak('cut', now + frames(last ? 3 : 1), last ? 0.24 : 0.16, offset(p, w.way, last ? -1.35 : -0.9), 1.1, offset(p, w.way, last ? 1.6 : 1.1), 0.85, last ? 0.095 : 0.055, COLORS.soul, 2.4 * strong).pull = 1;
      if (!last || !whole) continue;
      const [wx, wz] = [Math.sin(w.way), Math.cos(w.way)];
      for (const back of [1, -1]) splinters.burst(slivers, this.few(5), p.x, 1, p.z, wx * back, 0.4, wz * back, INK, 1);
      sparks.burst(chips, this.few(10), p.x, 1, p.z, wx, 0.2, wz, COLORS.soul, 1, frames(3));
    }
    if (!falls && !(old.length && !last)) this.streak('cut', now + frames(2), 0.22, offset(p, way + 0.24, -1.1), 1.3, offset(p, way + 0.24, 2.3), 0.5, 0.045, COLORS.soul, 1.8);
    const [before, behind] = falls ? [0.7, 2.8] : [1.2, 1.8];
    this.furrow(now + frames(2), last ? 1.1 : 0.8, offset(p, way, -before), offset(p, way, behind), last ? 0.19 : 0.15, INK, 0.75);
    if (last) this.furrow(now + frames(2), 0.4, offset(p, way, -before * 0.9), offset(p, way, behind * 0.95), 0.05, COLORS.soul, 0.2, 1.1);
    if (!whole) return;
    this.star(now, 0.1, p, 1.05, last ? 0.6 : 0.42, COLORS.soul, 1.2);
    if (through) {
      // It has come out on the other side.
      const out = offset(p, way, 0.85);
      this.star(now + frames(1), 0.16, out, 1, 0.55, COLORS.soul, 1.8, 0);
      this.sheaf('sheaf', now + frames(1), 0.3, out, 1, offset(out, way, 1.7), 1, 0.34, COLORS.soul, 1.2, -0.95);
    }
    sparks.burst(chips, this.few(24 * many), p.x, 1, p.z, x, 0.12, z, COLORS.soul, 1);
    sparks.burst(chips, this.few(8), p.x, 1, p.z, -x, falls ? 0.9 : 0.12, -z, COLORS.soul, 1);
    sparks.burst(motes, this.few(16), p.x + x * 0.8, 0.8, p.z + z * 0.8, x, 0.2, z, COLORS.soul, 1, 0.05, 0.12);
    splinters.burst(slivers, this.few(9 * many), p.x, 0.9, p.z, x, 0.3, z, INK, 1);
    const drops = stamps.add('spray', now, 0.5, p.x, 1, p.z, last ? 2 : 1.6);
    drops.print.way.set(x, falls ? -0.2 : 0.25, z);
    drops.print.tint.copy(COLORS.soul);
    Object.assign(drops, { faces: false, cover: 0.85, starts: 0.5, grows: 0.08 });
  }

  /** Ink breaks open behind him and dust goes along. Beneath him the ground gives a little, and under the last blow all around. */
  private punched(p: Point, e: Effect, face: number, whole: boolean, first: boolean, now: number) {
    if (this.kit.heavy?.ready) {
      this.shine?.punched(p, e, face, whole, first, now);
      return this.heavy.punched(p, e, face, whole, first, now);
    }
    const { amount = 1, form } = e;
    const { sparks, splinters } = this.kit,
      last = amount === 3,
      way = form === 'wide' ? face + 0.7 : face,
      [x, z] = [Math.sin(way), Math.cos(way)],
      back = offset(p, way, 0.45),
      many = last ? 1.7 : amount === 2 ? 1.4 : 1;
    this.burn(p, way, LOOKS.fist, { at: now, whole, size: last ? 1.3 : amount === 2 ? 1.1 : 1, holds: last ? 3 : 0, long: form === 'narrow' ? 2 : last ? 1.3 : 1 });
    Object.assign(this.mark('crack', now, last ? 1.3 : 0.7, p, last && !form ? 1.35 : 0.7 * many, INK, 0, 0.7), { line: last ? 0.09 : 0.06 });
    if (!whole) return;
    if (last && !form && first) {
      this.bank(now + frames(1), 0.8, p, 0.45, 1.75, 0.42);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU,
          from = offset(p, a, 0.5);
        sparks.burst(clouds, this.few(2), from.x, 0.12, from.z, Math.sin(a), 0.12, Math.cos(a), HAZE, 0.9, frames(1));
      }
      splinters.burst({ ...boulders, size: [0.035, 0.08], lift: [2.8, 4.6] }, this.few(8), p.x, 0.1, p.z, x, 0.8, z, STONE, 0.9);
      sparks.burst(plumes, this.few(8), p.x, 0.15, p.z, x, 0.6, z, HAZE, 0.9, frames(1));
    }
    sparks.burst(clouds, this.few(20 * many), back.x, 0.8, back.z, x, 0.08, z, HAZE, 1.05);
    sparks.burst(clouds, this.few(5), p.x, 0.12, p.z, x, 0.1, z, DUST, 0.8);
    sparks.burst(gusts, this.few(6 * many), p.x, 1, p.z, x, 0.02, z, AIR, 1);
    sparks.burst(chips, this.few(9), p.x, 1, p.z, x, 0.1, z, AIR, 1);
    splinters.burst(stones, this.few(7 * many), p.x, 0.1, p.z, x, 0.5, z, STONE, 0.9);
  }

  /** Half of a drum's rim on him, upright and square to the eye. Two halves of one circle, so no two strokes ever cross: crossed they
   * would be a letter. */
  private half(p: Point, upper: boolean, at: number, share: number) {
    const eye = this.eye(p),
      front = offset(p, eye, 0.45),
      from = upper ? -0.25 : Math.PI - 0.25,
      rim = { roll: Math.PI / 2, from, to: from + Math.PI + 0.5, gather: 0 };
    Object.assign(this.arc(at, 0.07, 0.42 * (0.5 + share / 2), front, 1.05, eye - Math.PI / 2, INK, 0), rim, { reach: 0.92, width: 0.3 * share, thick: 0.04 });
    // The jade that locks it is a ring round him, tilted to the one side and then to the other: after the second they cross.
    this.dial(at + frames(2), frames(26), p, 0.98, [1.25, 0.98], 0.2, 20, JADE, 1.2 * share, { tilt: 0.42, up: eye + (upper ? -1 : 1) * Math.PI / 2, turns: upper ? -0.3 : 0.3 });
  }
  /** Ink bursts on him the way of the stroke, and only then there is light in it. The first writes the lower half of the rim, the second
   * the upper one, and the third stamps the star of the drum into the middle, and all of it flies apart. */
  private written(p: Point, e: Effect, face: number, whole: boolean, now: number) {
    if (this.hand.ready) {
      this.shine?.written(p, e, face, whole, now);
      return this.hand.written(p, e, face, whole, now);
    }
    const { amount = 1, form, to } = e;
    const { lights, sparks, stamps } = this.kit,
      last = amount === 3,
      stamped = last && !form,
      way = form === 'wide' ? (to && distance(to, p) > 0.1 ? toward(to, p) : face) : last ? face : amount === 2 ? face - ACROSS : face + ACROSS,
      front = offset(p, this.eye(p), 0.45),
      [x, z] = [Math.sin(way), Math.cos(way)],
      before = this.wound(p, way, amount, now);
    this.burn(p, way, LOOKS.seal, { at: now + frames(LOOKS.seal.after), whole, size: last ? 1.25 : 1, holds: last ? 2 : 0, long: form ? 1 : 0 });
    if (!last) {
      this.half(p, amount === 2, now, 1);
      if (before.length) this.half(p, false, now, 0.4);
    } else if (before.length && !form) this.half(p, before.at(-1)!.nth === 2, now, 0.6);
    if (!whole) return;
    if (stamped) {
      const star = lights.add('drum', now + frames(1), frames(11), front.x, 1.1, front.z, 0.8);
      star.tint.copy(JADE);
      Object.assign(star, { start: 0.7, line: 0.09, stroke: 0.6, power: 0.6, cover: 0.3 });
      // The third closes what the two before have begun: a level ring falls in on him, and strokes climb where it stops.
      this.dial(now + frames(1), frames(30), p, 0.12, [2.3, 1.15], 0.42, 28, JADE, 1.3, { turns: 0.2 });
      this.curtain(now + frames(3), 0.5, p, [1.1, 1.15], 1.9, 6, JADE, 1.4);
      this.pool(now + frames(2), p, 1.9, 1.2);
      for (const side of [-1, 1] as const) this.vein(now + frames(2), p, face + side * 1.9, 1.3, 1.2, side);
    }
    const spray = stamps.add('spray', now, 0.6, front.x, 1.05, front.z, last ? 2.3 : 1.9);
    spray.print.way.set(x, 0.18, z);
    spray.print.tint.copy(JADE);
    spray.print.root = 0.2;
    Object.assign(spray, { faces: false, cover: 0.95, starts: 0.35, grows: 0.09, seams: 0.9 });
    for (let i = 0; i < 3; i++) this.vein(now + 0.01 * i, p, way + (i - 1) * 0.5, 1.3, 1.1, i % 2 ? 1 : -1);
    sparks.burst(blots, this.few(last ? 24 : 14), p.x, 1, p.z, x, 0.35, z, INK, 1);
    sparks.burst(motes, this.few(last ? 16 : 9), p.x, 0.9, p.z, x, 0.4, z, JADE, 1, 0.05, 0.1);
  }
}
