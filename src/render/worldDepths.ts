/**
 * With the flag `layers`: what the skills of the player's own have beyond their one main shape, which worldSword.ts, worldFistSkills.ts
 * and worldSealSkills.ts go on drawing. That is the same for all of them: a heart that burns for a few frames, a line through whoever is
 * struck, what flies loose, and something dark on the ground that stays three or four times as long as the light.
 *
 * Nothing here says where a skill reaches or when it strikes. It only follows what the region tells, stage by stage.
 */
import { Color } from 'three';
import { WHEEL } from '../game/config';
import { array } from '../world/callings';
import { chain, isChain, notchesOf, out, quake, stages as fists } from '../world/crafts/fist';
import { grand, stages as seals } from '../world/crafts/seal';
import { moon, myriad, stages as swords, wheel } from '../world/crafts/sword';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { GOLD } from './palette';
import { HAND } from './vfx/hands';
import { COLORS, INK } from './vfx/shading';
import type { Stamp } from './vfx/stamps';
import { AIR, CHEST, DUST, MIST } from './worldFists';
import { CarvedHand } from './worldArrays';
import { HeavyFists } from './worldHeavy';
import { inkFor } from './worldInk';
import { blots, boulders, chips, clouds, frames, FULL, GREY, HAZE, INKED, Layers, LOOKS, motes, plumes, slabs, slivers, STONE, stones, TAU } from './worldLayers';
import { JADE } from './worldSeals';

/** What he does, and not what comes of it. */
const DOES: readonly Effect['type'][] = ['act', 'rush', 'palm', 'cast'];
/** How dark the picture gets while each of the great ones is on its way, from which of its stages on. It lets go as soon as the blow
 * falls. The ground that Địa Chấn has broken takes a second breath before it answers. */
const HUSH: Partial<Record<string, Partial<Record<number, number>>>> = {
  issen: { [swords.issen.begins]: 0.4, [swords.issen.leaves]: 0.85, [swords.issen.arrives]: 0.85 },
  myriad: { [swords.myriad.gathers]: 0.55, [swords.myriad.hangs]: 0.8 },
  quake: { [fists.quake.begins]: 0.6, [fists.quake.third]: 0.4, [fists.quake.fourth]: 0.55 },
  ...Object.fromEntries((['chain_thrust', 'chain_push', 'chain_whirl'] as const).map((id) => [id, { [fists[id].begins]: 0.25, [fists[id].right]: 0.55 }])),
  grand: { [seals.grand.begins]: 0.3, [seals.grand.opens]: 0.75 },
  unseal: { [seals.unseal.begins]: 0.4, [seals.unseal.gathers]: 0.7 },
};
/** So many frames does the brush take to close a circle. */
const DRAWN = array.first;

/** Jade that is as deep as it is wide: for walls of light, which would burn white in the pale one. */
const MOSS = new Color('#6fc7a0');
/** Splinters of a sword in the light of its own blow. */
const STEEL = new Color('#8fb3bd');

export class WorldDepths extends Layers {
  /** What was drawn last. A circle with two systems tells of everything twice in one frame. */
  private last = '';
  private readonly heavy = new HeavyFists(this.kit, this.light, this.ctx, this.known, this.glare);
  /** That of an array master. Her circles ask it, too. */
  readonly hand = new CarvedHand(this.kit, this.light, this.ctx, this.known, this.glare);
  /** The calling of his that he has last done something with, and where that is going on. */
  private look = LOOKS.sword;
  private middle?: Point;
  /** Those that lie around her circles. */
  private feathers: Stamp[] = [];

  /** Whether whoever is struck by this gets more than the light that every hit has. */
  static strikes = ({ type, remote, hostile }: Effect) => !remote && !hostile && (type === 'act' || type === 'palm' || type === 'pulse');

  /** Everything is gone from the pools. */
  clear() {
    this.last = '';
    this.middle = undefined;
    this.feathers = [];
  }

  /** Something that he does himself, once. What only repeats what his page has shown is not told here. */
  tell(e: Effect, now: number) {
    if (!DOES.includes(e.type)) return;
    const to = e.to ?? e,
      face = toward(e, to),
      { amount: stage = 0, skill } = e,
      name = [e.type, skill, stage, now, ...[e.x, e.z, to.x, to.z].map((n) => n.toFixed(1))].join('/');
    if (name === this.last && e.type !== 'palm') return;
    this.last = name;
    this.look = LOOKS[e.by ?? 'sword'];
    const heavy = (e.by === 'fist' || e.type === 'rush' || e.type === 'palm') && this.kit.heavy?.ready;
    const dark = e.type === 'act' && HUSH[skill ?? '']?.[stage];
    if (dark) this.known.field.hush?.(dark);
    this.middle = skill === 'wheel' && stage < swords.wheel.flies ? e : skill === 'myriad' && stage < swords.myriad.falls ? to : undefined;
    if (heavy && e.type === 'rush') {
      this.shine?.rush(e, to, face, now);
      this.heavy.rush(e, to, face, now);
    } else if (heavy && e.type === 'palm') {
      this.shine?.palm(e, to, face, now);
      this.heavy.palm(e, to, face, now);
    }
    else if (heavy) {
      if (skill === 'quake') this.shine?.quakes(e, stage, face, now);
      else this.shine?.skill(e, stage, face, now);
      this.heavy.act(e, face, now);
    }
    else if (e.type === 'rush') this.rush(e, to, face, now);
    else if (e.type === 'palm') this.palm(e, to, face, now);
    else if (e.by === 'seal' && this.hand.ready) this.carves(e, to, face, now);
    else if (e.type === 'cast' && e.by === 'seal') this.closes(e, to, now);
    else if (e.type === 'act' && e.by === 'fist') this.fist(e, face, now);
    else if (e.type === 'act' && e.by === 'seal') this.seal(e, to, face, now);
    else if (e.type === 'act') this.sword(e, to, face, now);
  }

  /** Something came in between, and what the picture was waiting for never comes. */
  broken({ remote, hostile }: Effect) {
    if (remote || hostile) return;
    this.known.field.hush?.(0);
    this.shine?.broken(this.kit.now);
  }

  /** Somebody has been struck by a skill. Its heart burns where it goes off, so he has the line and the outline. */
  lands(hit: Point, cut: Effect, nth: number, now: number) {
    const { by = 'sword', skill = '', type } = cut,
      look = LOOKS[by],
      from = type === 'palm' ? (cut.to ?? cut) : cut,
      ahead = toward(cut, cut.to ?? hit),
      out = distance(from, hit) < 0.2 ? ahead : toward(from, hit),
      along = skill === 'thrust' || skill === 'issen' || type === 'palm' || skill === 'chain_thrust',
      way = along ? ahead : skill === 'wheel' || skill === 'chain_whirl' ? out + 1.2 : out;
    this.known.field.lit?.(hit, look.light);
    // A circle beats on for seconds. Only its first beat is a blow.
    if (type === 'pulse' && !cut.chained) return;
    // What a fist does to him comes out behind him already.
    if (this.kit.heavy?.ready && (by === 'fist' || type === 'palm')) {
      if (type === 'act') this.shine?.struck(hit, cut, nth, now);
      else if (type === 'palm') this.shine?.palmed(hit, cut, ahead, nth, now);
      return;
    }
    // And what comes out of a circle of stone stands round him.
    if (by === 'seal' && this.hand.ready) {
      if (skill === 'grand' && nth < FULL) this.shine?.seized(hit, cut.family, now);
      if (skill === 'star' && nth < FULL) this.shine?.touch(hit, cut.family ?? 'slash', now);
      return;
    }
    const pierced = skill === 'thrust' || skill === 'issen';
    // Under the great ones of the seal the ground itself opens, and they have no way of their own.
    const opens = skill === 'grand' || skill === 'unseal';
    this.burn(hit, way, look, { at: now + frames(look.after), whole: pierced && nth < FULL, size: skill === 'issen' ? 1 : 0.8, long: opens ? 0 : skill === 'issen' ? 1.5 : pierced ? 1.1 : 0.8 });
    if (nth >= FULL) return;
    const [x, z] = [Math.sin(way), Math.cos(way)];
    this.kit.sparks.burst(chips, this.few(12), hit.x, 1, hit.z, x, 0.15, z, look.light, 1);
    this.kit.splinters.burst(slivers, this.few(5), hit.x, 0.9, hit.z, x, 0.35, z, by === 'fist' ? STONE : INK, 1);
  }

  /** One of the many small ones of a skill that goes on for a while: a scratch on ink across him, and never a flash. Says whether there is one. */
  grazes(hit: Point, now: number) {
    const { look, middle } = this,
      way = middle ? toward(middle, hit) + 1.2 : 0;
    this.known.field.lit?.(hit, look.light);
    if (middle) {
      // Both are on him before the picture stands still.
      if (!this.kit.plain) this.streak('brushed', now - frames(4), 0.42, offset(hit, way, -1.05), 1.35, offset(hit, way, 1.2), 0.6, 0.24, INK, 0, 0.94).pull = -0.3;
      // It lasts until the next one comes, so whoever is in the wheel always bears one.
      this.burn(hit, way, look, { at: now - frames(3), whole: false, size: 1.5, long: 0.68, holds: 6 });
    }
    this.kit.sparks.burst(chips, this.few(4), hit.x, 1, hit.z, Math.sin(way), 0.2, Math.cos(way), look.light, 0.9);
    return !!middle;
  }

  private vein(at: number, p: Point, way: number, size: number, life: number, hand: 1 | -1 = 1) {
    Object.assign(this.print('vein', at, life, p, 0.055, size, way, JADE, { flat: true, root: 0.03, hand }), { starts: 0.3, grows: 0.12, cover: 0.8, fill: 1.2, cools: 2 });
  }
  private pool(at: number, p: Point, size: number, life: number, tint = JADE, way = this.eye(p)) {
    Object.assign(this.print('swirl', at, life, p, 0.05, size, way, tint, { flat: true }), { starts: 0.35, grows: 0.18, cover: 0.85, seams: 0.5, cools: 2.5 });
  }
  private crack(at: number, life: number, p: Point, radius: number, line: number, edge = HAZE) {
    Object.assign(this.mark('crack', at, life, p, radius, INK, 0, 0.9), { line });
    // Its edges are pale, or nobody would see it at night.
    Object.assign(this.mark('crack', at, life * 0.8, p, radius * 0.97, edge, 0.3, 0.25), { line: line * 0.4 });
  }
  /** Dust and stones that are driven out along a fan, and the furrows they leave. */
  private fan(e: Point, face: number, reach: number, half: number, strong: number, now: number) {
    const { sparks, splinters } = this.kit;
    for (let i = 0; i < 5; i++) {
      const a = face + half * (i / 2 - 1) * 0.85,
        from = offset(e, a, 0.9),
        [x, z] = [Math.sin(a), Math.cos(a)];
      this.furrow(now + frames(1), 2, from, offset(e, a, reach * (i % 2 ? 0.86 : 1.02)), 0.11, INK, 0.6);
      sparks.burst(clouds, this.few(2 * strong), from.x, 0.25, from.z, x, 0.12, z, HAZE, 0.8);
      splinters.burst(stones, this.few(3 * strong), from.x, 0.15, from.z, x, 0.5, z, STONE, 1);
    }
  }
  /** A slab of the ground that jumps up on edge and falls back: broad strokes of ink with pale flanks, leaning this way, and what comes
   * loose with it. */
  private heave(p: Point, way: number, high: number, late: number) {
    const now = this.kit.now + late;
    this.sheaf('dry', now - frames(1), 0.5, offset(p, way, -0.1), 0, offset(p, way, 0.42 * high), 1.55 * high, 0.27 * high, GREY, 1, 0.8);
    this.kit.splinters.burst({ ...boulders, size: [0.08, 0.2], speed: [0.6, 1.8], lift: [3 * high, 5.4 * high], scatter: 0.25 }, this.few(3), p.x, 0.1, p.z, Math.sin(way), 1, Math.cos(way), STONE, 1, late);
  }
  /** Several of them all around, leaning outwards, or the way he turns by `turn`. */
  private heaves(p: Point, far: number, places: number, high: number, late: number, turn = 0) {
    for (let i = 0; i < places; i++) {
      const a = (i / places) * TAU + 0.35;
      this.heave(offset(p, a, far * (i % 2 ? 1 : 0.8)), a + turn, high * (i % 2 ? 1 : 0.75), late + frames(i % 3));
    }
  }
  /** Wind that both palms push out, as a fan of dry strokes. */
  private gale(from: Point, face: number, reach: number, half: number, many: number, now: number) {
    for (let i = 0; i < many; i++) {
      const a = face + half * 0.85 * ((2 * i) / (many - 1) - 1);
      this.sheaf('dry', now + frames(i % 2), 0.55, from, CHEST - 0.05, offset(from, a, reach), 0.55 + 0.5 * (i % 2), 0.46, MIST, 1, -0.9);
    }
  }
  private around(p: Point, far: number, places: number, recipe: typeof clouds, many: number, late = 0) {
    for (let i = 0; i < places; i++) {
      const a = ((i + 0.5) / places) * TAU,
        from = offset(p, a, far);
      this.kit.sparks.burst(recipe, this.few(many), from.x, 0.12, from.z, Math.sin(a), 0.25, Math.cos(a), HAZE, 0.95, late);
    }
  }

  /** Song Kình on its way: ink is dragged after him, and what his feet tear up stays on the ground. */
  private rush(e: Effect, to: Point, face: number, now: number) {
    const [x, z] = [Math.sin(face), Math.cos(face)],
      from = offset(e, face, -0.3);
    this.sheaf('dry', now + frames(1), 0.5, offset(e, face, -0.9), 0.9, offset(to, face, 0.2), 1, 0.8, MIST, 1, 0.8);
    for (const side of [-0.16, 0.16]) this.furrow(now + frames(2), 1, offset(offset(e, face, 0.2), face + Math.PI / 2, side), offset(to, face + Math.PI / 2, side), 0.08, INK, 0.55);
    this.kit.sparks.burst(clouds, this.few(12), from.x, 0.15, from.z, -x, 0.3, -z, DUST, 1);
  }
  /** Its two blows: a small splash of ink, then a large one that is driven out behind whoever stands there, with the ground giving under it. */
  private palm(e: Effect, at: Point, face: number, now: number) {
    const tier = e.amount ?? 1,
      last = !!e.chained,
      [x, z] = [Math.sin(face), Math.cos(face)],
      back = offset(at, face, 0.45),
      { sparks, splinters } = this.kit;
    this.burn(at, face, LOOKS.fist, { at: now, size: last ? 1.45 : 0.75, holds: last ? 2 : 0, long: 0 });
    if (!last) {
      sparks.burst(clouds, this.few(8), back.x, 0.8, back.z, x, 0.1, z, HAZE, 1);
      return;
    }
    // It goes through him and comes out as a fan, the wider the higher the tier.
    for (let i = 0; i < 1 + tier; i++) {
      const a = face + (i - tier / 2) * 0.42;
      this.sheaf('dry', now + frames(1 + i), 0.55, offset(at, a, 0.25), 1.05, offset(at, a, 2 + 0.2 * tier), 0.9, 0.55, MIST, 1, -0.9);
    }
    this.bank(now + frames(2), 0.8, at, 0.4, 1.6, 0.4);
    if (tier > 2) this.gilt(now, at, 1.15);
    this.crack(now, 1.6, at, 1.1, 0.08);
    sparks.burst(clouds, this.few(30), back.x, 0.8, back.z, x, 0.1, z, HAZE, 1.05);
    sparks.burst(chips, this.few(16), at.x, 1.05, at.z, x, 0.05, z, AIR, 1);
    splinters.burst(boulders, this.few(7), at.x, 0.1, at.z, x, 0.8, z, STONE, 0.7);
  }
  /** A thread of gold around what is of the last tier. */
  private gilt(now: number, p: Point, radius: number) {
    Object.assign(this.mark('ring', now + frames(2), 0.7, p, radius, GOLD, 0.8, 0.15), { from: 0.55, line: 0.025 });
  }

  private fist(e: Effect, face: number, now: number) {
    const { skill = '', amount: stage = 0 } = e,
      { sparks, splinters } = this.kit,
      [x, z] = [Math.sin(face), Math.cos(face)];
    if (skill === 'ward') {
      if (stage === fists.ward.stands) this.around(e, 0.5, 8, clouds, 2);
      return;
    }
    if (skill === 'ward_out' && stage === fists.ward_out.opens) {
      const notches = notchesOf(distance(e, e.to ?? e)),
        palms = offset(e, face, 0.95);
      this.burn(palms, face, LOOKS.fist, { at: now, size: 1 + 0.2 * notches, holds: notches, long: 0, heart: CHEST });
      this.gale(palms, face, out.reach[notches] - 0.95, out.half[notches], 2, now);
      this.fan(e, face, out.reach[notches], out.half[notches], 1 + 0.35 * notches, now);
      return;
    }
    if (skill === 'quake') {
      if (stage === fists.quake.strikes) {
        // Close to the ground, so that both of them are lit from below.
        this.known.field.gives?.('dent', e, e, 1, 0.05);
        this.burn(e, face, LOOKS.fist, { at: now, size: 1.7, holds: 3, long: 0, heart: 0.75 });
        this.crack(now, 3, e, quake.reach, 0.15);
        this.around(e, 0.9, 10, clouds, 4);
        this.around(e, quake.reach * 0.75, 9, plumes, 3, frames(2));
        // A second bank runs out behind the first, lower and farther: the ground gives twice.
        this.bank(now + frames(7), 0.95, e, 1.4, quake.reach * 1.02, 0.6);
        this.heaves(e, quake.reach * 0.66, 7, 1.4, frames(1));
        splinters.burst(boulders, this.few(26), e.x, 0.1, e.z, 0, 1, 0, STONE);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU + 0.5,
            p = offset(e, a, 1.1);
          splinters.burst(slabs, this.few(1), p.x, 0.1, p.z, Math.sin(a), 0.5, Math.cos(a), STONE);
        }
      } else if (stage === fists.quake.answers) {
        this.known.field.gives?.('dent', e, e, 1.15, 0.055);
        this.burn(e, face, LOOKS.fist, { at: now, size: 2.1, holds: 3, long: 0, heart: 0.7 });
        this.bank(now + frames(8), 1.1, e, quake.reach * 0.8, quake.again * 1.02, 0.95);
        // What lay under him goes up as one: dust higher than he is, behind him so that he stands before it, and slabs that fly outwards
        // and come down when the dust is already thin.
        const behind = offset(e, this.eye(e) + Math.PI, 1.1);
        sparks.burst({ ...plumes, size: [0.3, 0.7], lift: [5, 9.5], scatter: 0.6, spread: 0.22, life: [0.7, 1.3] }, this.few(26), behind.x, 0.2, behind.z, 0, 1, 0, HAZE, 1.1, frames(2));
        this.heaves(e, quake.again * 0.7, 10, 2, frames(1));
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU,
            p = offset(e, a, quake.again * 0.55);
          splinters.burst(slabs, this.few(2), p.x, 0.1, p.z, Math.sin(a), 0.6, Math.cos(a), STONE, 1.15, frames(i % 3));
        }
        for (let i = 0; i < 8; i++) {
          const p = offset(e, (i / 8) * TAU + 0.2, quake.again * 0.72),
            late = frames(i % 4);
          // Earth stands up in eight places, one after the other.
          sparks.burst({ ...plumes, lift: [3, 6.5], scatter: 0.12, spread: 0.2 }, this.few(8), p.x, 0.15, p.z, 0, 1, 0, HAZE, 1.2, late);
          splinters.burst(boulders, this.few(3), p.x, 0.1, p.z, 0, 1, 0, STONE, 0.8);
        }
        this.crack(now, 2.4, e, quake.again, 0.14);
      }
      return;
    }
    if (!isChain(skill)) return;
    const s = fists[skill];
    if (stage === s.left || stage === s.right) {
      const side = stage === s.left ? 0.15 : -0.15,
        fist = offset(offset(e, face, 0.95), face + Math.PI / 2, side);
      this.burn(fist, face, LOOKS.fist, { at: now, size: 0.6, long: 0, heart: 0.9 });
      this.sheaf('dry', now - frames(1), 0.3, offset(fist, face, -0.9), 0.8, offset(fist, face, 0.35), 0.9, 0.34, MIST, 1, 0.9);
      sparks.burst(clouds, this.few(9), fist.x, 0.7, fist.z, x, 0.12, z, HAZE, 0.95);
      return;
    }
    if (stage !== s.ends) return;
    if (skill === 'chain_push') {
      this.known.field.gives?.('dent', offset(e, face, 1.4), e, 1, 0.04);
      this.burn(offset(e, face, 1), face, LOOKS.fist, { at: now, size: 1.75, holds: 4, long: 0, heart: CHEST });
      this.gale(offset(e, face, 0.7), face, chain.push.reach - 0.7, chain.push.half, 2, now);
      this.fan(e, face, chain.push.reach, chain.push.half, 2, now);
      // The mountain is of ink, and what it drives before it is low dust that is gone with it. Any larger it would be cut off straight by
      // the ground, and brighter than the blow.
      for (let i = 0; i < 7; i++) {
        const a = face + chain.push.half * 0.95 * (i / 3 - 1),
          p = offset(e, a, chain.push.reach * 0.5),
          foot = offset(e, a, chain.push.reach * 0.92),
          [dx, dz] = [Math.sin(a), Math.cos(a)];
        sparks.burst({ ...clouds, size: [0.16, 0.36], speed: [5, 9], lift: [0.2, 1.2], life: [0.35, 0.65], drag: 3 }, this.few(5), p.x, 0.4, p.z, dx, 0.1, dz, HAZE, 0.8, frames(2));
        if (i % 3 !== 1) this.heave(foot, a, 1.1, frames(5 + i));
      }
    } else if (skill === 'chain_thrust') {
      const { reach } = chain.thrust;
      this.known.field.gives?.('dent', offset(e, face, reach * 0.8), e, 1.1, 0.04);
      this.burn(offset(e, face, 1), face, LOOKS.fist, { at: now, size: 1.4, holds: 4, long: 0, heart: CHEST });
      // All of it runs together into one point, first broad and then narrow, and breaks out on the other side.
      for (const [late, half, back] of [[0, 0.95, 1.1], [2, 0.4, 0.2]]) this.sheaf('dry', now + frames(late), 0.6, offset(e, face, -back), CHEST - 0.1, offset(e, face, reach), CHEST, half, MIST, 1, 0.96);
      this.bloom(now + frames(3), 0.62, offset(e, face, reach), CHEST, 1.7, 0.9);
      for (const [turn, far] of [[-0.34, 1.7], [0, 2.7], [0.34, 1.7]]) this.sheaf('dry', now + frames(4), 0.6, offset(e, face, reach), CHEST, offset(offset(e, face, reach), face + turn, far), CHEST - 0.1, turn ? 0.45 : 0.7, MIST, 1, -0.92);
      // Behind whoever stood there the ground jumps on both sides of the furrow, one place after the other.
      for (let i = 0; i < 4; i++) this.heave(offset(offset(e, face, reach * 0.5 + 0.75 * i), face + Math.PI / 2, i % 2 ? 0.55 : -0.55), face + (i % 2 ? 1 : -1), 0.7 + 0.12 * i, frames(2 + 2 * i));
      this.furrow(now, 2, offset(e, face, 0.4), offset(e, face, reach + 0.6), 0.2, INK, 0.75);
      for (let i = 0; i < 7; i++) {
        const p = offset(e, face, 0.6 + (reach * i) / 6);
        sparks.burst(clouds, this.few(5), p.x, 0.2, p.z, x, 0.2, z, HAZE, 1, frames(i));
      }
      const end = offset(e, face, reach);
      sparks.burst(chips, this.few(22), end.x, CHEST, end.z, x, 0.05, z, AIR, 1);
      splinters.burst(stones, this.few(16), offset(e, face, 1.4).x, 0.1, offset(e, face, 1.4).z, x, 0.5, z, STONE);
    } else {
      const { reach } = chain.whirl;
      this.known.field.gives?.('dent', e, e, 0.85, 0.04);
      this.burn(e, face, LOOKS.fist, { at: now, size: 1.3, holds: 4, long: 0, heart: 0.8 });
      // Two banks, one inside the other, and the inner one climbs: what he turns goes up.
      this.bank(now, 0.9, e, 0.8, reach, 0.75);
      this.bank(now + frames(5), 0.8, e, 0.6, 1, 0.95);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU,
          p = offset(e, a, reach * 0.7);
        // The way he turns, and up.
        sparks.burst(plumes, this.few(3), p.x, 0.15, p.z, Math.cos(a), 0.4, -Math.sin(a), HAZE, 1, frames(i % 3));
      }
      // The ground is scored the way he turned.
      for (let i = 0; i < 7; i++) this.furrow(now + frames(i % 3), 1.8, offset(e, (i / 7) * TAU, reach * 0.55), offset(e, (i / 7) * TAU + 0.75, reach * 0.95), 0.12, INK, 0.65);
      this.heaves(e, reach * 0.8, 6, 0.75, frames(2), 1.1);
      splinters.burst(boulders, this.few(16), e.x, 0.1, e.z, 0, 1, 0, STONE, 0.9);
    }
  }

  /** The brush comes round. Where the two ends of its stroke meet there is a point of jade, and feathers of the bird on the drum open along the rim. */
  private closes(e: Effect, at: Point, now: number) {
    const { radius = array.radius } = e,
      tint = inkFor(e),
      face = toward(at, e),
      meets = now + DRAWN,
      end = offset(at, face, radius),
      { sparks } = this.kit;
    this.star(meets - frames(1), 0.2, end, 0.25, 0.6, JADE, 1.2);
    // And from eight places on the rim it runs to the middle, where the first beat comes from.
    for (let i = 0; i < 8; i++) {
      const p = offset(at, face + (i / 8) * TAU, radius * 0.95);
      this.streak('comet', meets - frames(1), 0.2, p, 0.12, offset(at, face + (i / 8) * TAU, 0.35), 0.12, 0.055, i % 2 ? JADE : tint, 1.1);
    }
    this.curtain(meets, 0.6, at, [radius, radius], 1.7, 6, tint, 1);
    // They lie in the way of the brush, each one a little over the next, like those on the rim of the drum.
    const many = this.kit.plain ? 8 : 16;
    this.feathers = this.feathers.filter(({ born, life }) => born + life > now);
    for (let i = 0; i < many; i++) {
      const a = face + ((i + 0.5) / many) * TAU,
        p = offset(at, a, radius * 1.03),
        late = (DRAWN * (i + 1)) / many;
      this.feathers.push(Object.assign(this.print('quill', now + late, 1.6, p, 0.06, 1.15, a + Math.PI / 2 - 0.45, tint, { flat: true, root: 0.1 }), { cover: 0.9, fill: 0.6, cools: 1.5 }));
      if (i % 2) sparks.burst(blots, this.few(2), p.x, 0.15, p.z, Math.cos(a), 0.7, -Math.sin(a), INK, 0.9, late);
    }
    if ((e.amount ?? 1) > 2) this.gilt(meets, at, radius * 1.04);
  }

  /** Where her circles are cut into the ground. */
  private carves(e: Effect, to: Point, face: number, now: number) {
    if (e.type === 'act') return this.hand.act(e, to, face, now);
    this.hand.cast(e, to, now);
    if ((e.amount ?? 1) > 2) this.gilt(now + DRAWN, to, (e.radius ?? array.radius) * 1.04);
  }

  private seal(e: Effect, to: Point, face: number, now: number) {
    const { skill, amount: stage = 0 } = e,
      { sparks } = this.kit,
      [x, z] = [Math.sin(face), Math.cos(face)];
    if (stage === 0 && skill !== 'grand') {
      // Her circle goes away from here, or goes up. So do they.
      for (const f of this.feathers) if (f.print.mark === 'quill') f.life = Math.min(f.life, Math.max(0.01, now - f.born) + 0.2);
      this.feathers = [];
    }
    if (skill === 'shift') {
      if (stage === seals.shift.leaves) {
        // She comes apart into the stroke, which runs a little ahead of her.
        const spray = this.print('spray', now, 0.6, e, 1, 2.2, face, JADE, { root: 0.2 });
        Object.assign(spray, { cover: 0.95, seams: 0.8 });
        this.pool(now, e, 1.6, 1.4);
        sparks.burst(blots, this.few(22), e.x, 1, e.z, x, 0.3, z, INK, 1.1);
        for (const side of [-0.42, 0.42]) this.furrow(now + frames(2), 1, offset(e, face + Math.PI / 2, side), offset(to, face + Math.PI / 2, side), 0.05, JADE, 0.25, 0.9);
      } else if (stage === seals.shift.arrives) {
        this.pool(now, to, 1.8, 1.2);
        for (let i = 0; i < 4; i++) this.vein(now + frames(i), to, face + (i / 4) * TAU + 0.4, 1.2, 1, i % 2 ? 1 : -1);
        this.burn(to, face, LOOKS.seal, { at: now + frames(2), size: 1, long: 0, heart: 0.5 });
        sparks.burst(blots, this.few(14), to.x, 0.4, to.z, x, 0.9, z, INK, 1);
      }
      return;
    }
    if (skill === 'grand') {
      if (stage === seals.grand.begins) this.pool(now + frames(2), to, 1.7, 0.7);
      if (stage !== seals.grand.strikes) return;
      const tint = inkFor(e);
      // All that hung over it comes down at once, and a ring runs through the air itself, out of the array and over everybody.
      this.known.field.gives?.('ring', e, e, 1, 0);
      this.burn(e, 0, LOOKS.seal, { at: now + frames(2), size: 1.2, holds: 1, long: 0, heart: 0.35 });
      // The wall of the array: low strokes that climb where its rim is.
      this.curtain(now - INKED, 0.7, e, [grand.radius, grand.radius], 2.4, 5, MOSS, 0.6);
      Object.assign(this.mark('ring', now - INKED, 0.9, e, grand.radius + 0.4, INK, 0, 0.95), { from: 0.12, line: 0.2 });
      // A second ring of strokes stands up inside the first, one after the other, and falls in towards the middle.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.26,
          foot = offset(e, a, grand.radius * 0.78);
        this.streak('brushed', now - INKED + frames(i * 0.5), 0.5, foot, 0, offset(foot, a, -0.7), i % 2 ? 2.1 : 1.5, 0.3, i % 2 ? tint : MOSS, 0.5, 1);
        if (i % 2) this.vein(now + frames(3), offset(e, a, 1), a, 2.3, 2, i % 4 === 1 ? 1 : -1);
      }
      this.pool(now, e, 4.2, 2.2);
      this.spatter(e, 1.4, 12);
      return;
    }
    if (skill !== 'unseal' || stage !== seals.unseal.bursts) return;
    const { radius = array.radius } = e;
    const tint = inkFor(e);
    this.known.field.gives?.('ring', e, e, 0.8, 0.03);
    this.burn(e, 0, LOOKS.seal, { at: now + frames(1), size: 1.35, holds: 2, long: 0, heart: 0.35 });
    // The seal is off, and what it held goes up: rings that climb away over one another, each of them smaller than the last.
    for (let i = 0; i < 4; i++) this.dial(now + frames(3 + 3 * i), 0.62, e, 1.1 + 0.95 * i, [radius * (0.2 + 0.05 * i), radius * (0.78 - 0.15 * i)], 0.3, 28 - 5 * i, i % 2 ? JADE : tint, 0.95, { turns: i % 2 ? -0.5 : 0.5 });
    this.curtain(now + frames(2), 0.8, e, [radius * 0.3, radius * 0.24], 7, 5, JADE, 1.1);
    // What is left is a pool as wide as the circle was.
    this.pool(now, e, radius * 1.7, 2);
    for (let i = 0; i < 8; i++) this.vein(now + frames(1), offset(e, (i / 8) * TAU, 0.6), (i / 8) * TAU, radius * 0.7, 1.8, i % 2 ? 1 : -1);
    this.spatter(e, 0.6, 12);
  }
  private spatter(p: Point, far: number, places: number) {
    for (let i = 0; i < places; i++) {
      const a = (i / places) * TAU,
        from = offset(p, a, far);
      this.kit.sparks.burst(blots, this.few(4), from.x, 0.3, from.z, Math.sin(a), 0.8, Math.cos(a), INK, 1.1);
    }
  }

  private sword(e: Effect, to: Point, face: number, now: number) {
    const { skill, amount: stage = 0 } = e,
      { sparks, splinters } = this.kit,
      [x, z] = [Math.sin(face), Math.cos(face)],
      soul = COLORS.soul;
    if (skill === 'thrust') {
      const s = swords.thrust;
      if (stage === s.begins) {
        // The threads that gather at his hip are the main shape of it, see vfx/lunge.ts. Here he only presses the dust down.
        this.around(e, 0.45, 5, clouds, 1);
      } else if (stage === s.leaves) {
        // The air is torn open on both sides of the point, thread by thread.
        for (const side of [-1, 1])
          for (const [far, wide, high] of [[2, 0.95, 1.25], [1.6, 0.5, 0.7]]) this.sheaf('sheaf', now + frames(1), 0.34, offset(e, face, 1.7), 1.05, offset(offset(e, face, 1.7 - far), face + Math.PI / 2, side * wide), high, 0.24, soul, 1, -0.96);
        sparks.burst(clouds, this.few(8), e.x, 0.12, e.z, -x, 0.3, -z, DUST, 0.7);
      } else if (stage === s.arrives) {
        // For a moment there is only a hair of light. Then the cut opens along all of the way: dark first, and the light in it.
        const from = offset(e, face, -0.2),
          end = offset(to, face, 0.7);
        this.streak('cut', now, frames(8), from, 0.95, end, 0.95, 0.025, soul, 2.6);
        this.streak('brushed', now + frames(2), 0.34, from, 0.95, end, 0.95, 0.13, INK, 0, 0.95);
        this.streak('cut', now + frames(4), 0.26, from, 0.95, end, 0.95, 0.09, soul, 2.6).pull = 1;
        this.sheaf('sheaf', now + frames(4), 0.6, from, 1, end, 1.15, 0.5, soul, 0.9, 0.3);
        this.scar(now + frames(2), 1.4, from, end, 0.24, INK, 0.8);
        this.scar(now + frames(4), 1.1, from, end, 0.05, soul, 0.3, 0.8);
        // The ground learns of it last.
        this.settles(from, end, face, frames(9));
        for (let i = 1; i < 5; i++) {
          const p = offset(from, face, (distance(from, end) * i) / 5);
          sparks.burst(motes, this.few(5), p.x, 0.9, p.z, 0, 0.6, 0, soul, 1, frames(2));
          splinters.burst(slivers, this.few(2), p.x, 0.8, p.z, x, 0.6, z, INK, 1);
        }
      }
      return;
    }
    if (skill === 'issen' && stage === swords.issen.opens) {
      const from = offset(e, face, -0.7),
        end = offset(to, face, 1.1);
      // The world itself is cut: one hair of light from edge to edge, both sides of which no longer fit, and only then the wound.
      this.known.field.gives?.('slit', from, end, 1, 0.05);
      this.streak('cut', now, frames(13), offset(from, face, -8), 1.05, offset(end, face, 8), 1.05, 0.03, soul, 2.6);
      this.streak('cut', now, frames(16), from, 1.05, end, 1.05, 0.13, soul, 2.8).pull = 1;
      this.streak('brushed', now + frames(2), 0.6, from, 0.98, offset(end, face, 1.5), 0.98, 0.22, INK, 0, 0.95);
      this.scar(now + frames(2), 2.6, from, end, 0.32, INK, 0.85);
      this.scar(now + frames(2), 2, from, end, 0.06, soul, 0.3, 1);
      for (const [late, high, half] of [[3, 1.05, 0.5], [5, 1.35, 0.32]]) this.sheaf('sheaf', now + frames(late), 0.75, from, 1.05, end, high, half, soul, 0.9, 0.2);
      // Then it opens to both sides, thread by thread, wider than he is tall.
      for (let i = 0; i < 4; i++) {
        const p = offset(from, face, (distance(from, end) * (i + 0.7)) / 4.4),
          side = face + (i % 2 ? 1 : -1) * 1.25;
        this.sheaf('sheaf', now + frames(5 + i), 0.55, p, 1.05, offset(p, side, 2.1 + 0.3 * i), 0.5 + 0.35 * i, 0.3, soul, 0.85, -0.94);
      }
      splinters.burst({ ...slivers, stretch: [6, 13], speed: [3, 10], life: [0.4, 0.8] }, this.few(14), to.x, 1, to.z, x, 0.4, z, INK, 1);
      this.settles(from, end, face, frames(12));
      for (let i = 0; i < 7; i++) {
        const p = offset(from, face, (distance(from, end) * (i + 0.5)) / 7);
        // Drops that take their time to fall.
        // They hang in the air while it is already over.
        sparks.burst({ ...blots, life: [0.7, 1.3], speed: [0.2, 1.2], lift: [1, 2.4], gravity: 3.2, scatter: 0.3 }, this.few(4), p.x, 1.1, p.z, 0, 1, 0, INK, 1, frames(3));
      }
      return;
    }
    if (skill === 'moon' && stage === swords.moon.shuts) {
      // The moon falls to the ground: its rim is one turn of a broad brush, and what was in it a splash under whoever stood there.
      const rim = this.arc(now - INKED, 0.09, 1.1, e, 0.06, face + 2.4, INK, 1);
      Object.assign(rim, { hand: HAND.dry, from: 0, to: TAU * 0.96, reach: moon.shut * 1.25, width: 0.8, thick: 0.04 });
      Object.assign(this.print('blot', now - INKED, frames(56), e, 0.05, moon.shut * 2.5, face, soul, { flat: true }), { starts: 0.5, grows: 0.08, cover: 0.97, seams: 0.55, cools: 5, wears: 0.45, near: 0.25 });
      this.spatter(e, moon.shut * 0.9, 8);
      return;
    }
    if (skill === 'wheel' && stage === swords.wheel.flies) {
      // What went round flies off straight ahead, wherever each thread is just then.
      const many = this.kit.plain ? 5 : 10;
      // The ring of ink breaks open with them: one turn of a broad brush that grows from the rim of the wheel to where the last of them ends.
      Object.assign(this.print('swirl', now, frames(44), e, 0.05, wheel.out * 1.7, this.eye(e), soul, { flat: true }), { starts: 0.75, grows: 0.2, cover: 0.95, seams: 0.45, cools: 4, wears: 0.35, near: 0.9 });
      for (let i = 0; i < many; i++) {
        const a = (i / many) * TAU + 0.3,
          foot = offset(e, a - 0.5, WHEEL.reach * 0.7),
          end = offset(e, a, wheel.out * (i % 2 ? 0.86 : 1.02));
        this.sheaf('sheaf', now + frames(i % 3), 0.5, foot, 1, end, i % 2 ? 1.25 : 0.55, 0.5, soul, 1.15, -0.9);
        // The steel itself goes a little later, straight through the middle of them.
        this.streak('cut', now + frames(4 + (i % 3)), 0.24, offset(e, a, WHEEL.reach * 0.5), 1, end, 0.9, 0.035, soul, 2.4);
        splinters.burst({ ...slivers, stretch: [6, 12], speed: [7, 13] }, this.few(2), foot.x, 0.9, foot.z, Math.sin(a), 0.25, Math.cos(a), INK, 1);
        this.furrow(now + frames(3), 1.8, offset(e, a - 0.5, WHEEL.reach * 0.85), end, 0.11, INK, 0.65);
      }
      this.around(e, WHEEL.reach * 0.6, 10, clouds, 3, frames(5));
      return;
    }
    if (skill === 'myriad' && stage === swords.myriad.begins) {
      // He writes one turn round himself, and out of that the swords rise.
      Object.assign(this.print('swirl', now - INKED, frames(100), e, 0.05, 6.2, face, soul, { flat: true }), { starts: 0.5, grows: 0.2, cover: 1, seams: 0.9, cools: 1.5, wears: 0.4, near: 0.9 });
      return;
    }
    if (skill !== 'myriad' || stage !== swords.myriad.falls) return;
    // It is the dark before it and the ground after it that make it great, not the light: this is thin, and soon gone.
    this.known.field.gives?.('slit', to, to, 0.8, 0.07);
    this.burn(to, 0, LOOKS.sword, { at: now, size: 1.5, holds: 3, long: 0, heart: 0.5 });
    this.star(now - frames(1), 0.13, to, 1, 2.2, soul, 0.9, 0);
    // A splash as wide as the blow, and the cracks in it. Both are there when the picture stands still, and the sword stands in them.
    Object.assign(this.print('blot', now - INKED, frames(110), to, 0.045, myriad.radius * 2.5, face, soul, { flat: true }), { starts: 0.55, grows: 0.08, cover: 0.97, seams: 1.1, cools: 1.8, wears: 0.4, near: 0.75 });
    // One pillar as thin as a blade, and one level line from edge to edge. Then nothing for a moment, and the ground comes after.
    const eye = this.eye(to) + Math.PI / 2;
    this.sheaf('sheaf', now - frames(3), 0.34, to, 0, to, 12, 0.5, soul, 1.15, 0.72, 0.4);
    this.streak('cut', now - frames(3), 0.17, to, 12, to, 0, 0.1, soul, 2.2).pull = 0.4;
    this.streak('cut', now + frames(2), 0.24, offset(to, eye, -10), 1.3, offset(to, eye, 10), 1.3, 0.035, soul, 2);
    this.burst(now - frames(2), 0.22, to, 1.1, 3.6, soul, 0.75);
    this.crack(now - INKED, 3, to, myriad.radius * 1.25, 0.18);
    // What the ten thousand have come down as goes up again as splinters of steel, stands in the air, and falls.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.13,
        p = offset(to, a, myriad.radius * (i % 2 ? 0.45 : 0.85));
      splinters.burst({ ...slivers, life: [0.9, 1.5], size: [0.018, 0.034], stretch: [9, 18], speed: [0.3, 1.6], lift: [6, 10.5], gravity: 11 }, this.few(3), p.x, 0.1, p.z, Math.sin(a), 1, Math.cos(a), STEEL, 1, frames(5 + (i % 4)));
    }
    this.around(to, 1, 12, clouds, 5, frames(6));
    // And the dust stands up last, highest where the blow ends.
    this.around(to, myriad.radius * 0.7, 10, plumes, 3, frames(9));
    this.around(to, myriad.radius, 14, { ...plumes, size: [0.3, 0.7], lift: [2.4, 6] }, 4, frames(12));
    splinters.burst({ ...boulders, lift: [4, 8.5] }, this.few(34), to.x, 0.2, to.z, 0, 1, 0, STONE, 1, frames(4));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      this.furrow(now + frames(1), 2.6, offset(to, a, 0.7), offset(to, a, myriad.radius * (i % 2 ? 1.05 : 1.4)), 0.2, INK, 0.8);
    }
  }

  /** Grey dust that rises along a line when everything is over, and falls back. */
  private settles(from: Point, end: Point, face: number, wait: number) {
    const far = distance(from, end),
      many = Math.ceil(far / 0.8);
    for (let i = 0; i < many; i++) {
      const p = offset(from, face, ((i + 0.5) / many) * far);
      this.kit.sparks.burst({ ...clouds, life: [0.5, 1.1], speed: [0.2, 0.9], lift: [0.6, 1.5], gravity: 2.4, spread: 1 }, this.few(3), p.x, 0.1, p.z, 0, 0.6, 0, HAZE, 0.9, wait + frames(i * 0.7));
    }
  }

  /** One of the blades that he throws has come to where it was thrown. A sabre leaves a wide cut and sheds feathers, a slender sword a
   * hole, and a heavy one breaks the ground. */
  arrives(e: Effect, now: number) {
    const { family = 'slash', amount: tier = 1, to } = e;
    if (!to) return;
    const face = toward(e, to),
      tint = inkFor(e),
      [x, z] = [Math.sin(face), Math.cos(face)],
      size = 0.9 + 0.12 * tier,
      { sparks, splinters } = this.kit;
    if (family === 'slash') {
      const across = face + 1.15;
      this.streak('cut', now, 0.22, offset(to, across, -1.2 * size), 1.35, offset(to, across, 1.4 * size), 0.75, 0.12, tint, 2.4).pull = 1;
      if (tier > 1) this.streak('cut', now + frames(2), 0.2, offset(to, across + 0.3, -1), 1.1, offset(to, across + 0.3, 1.5), 0.6, 0.05, tint, 1.6);
      this.furrow(now + frames(1), 1, offset(to, across, -1), offset(to, across, 1.4), 0.15, INK, 0.7);
      for (let i = 0; i < 1 + tier; i++) {
        const feather = this.print('quill', now + frames(2 * i), 0.8, offset(to, across, 0.5 * i - 0.4), 1.1, 0.5, across + i, tint, { root: 0.1 });
        feather.drift.set(x * 0.9, 0.6 - 0.2 * i, z * 0.9);
        Object.assign(feather, { drag: 1.6, sinks: 0.7, cover: 0.85 });
      }
    } else if (family === 'pierce') {
      this.streak('cut', now, 0.24, offset(to, face, -1.3), 1.05, offset(to, face, 2.1 * size), 0.95, 0.09, tint, 2.8).pull = 1;
      this.sheaf('sheaf', now + frames(1), 0.32, offset(to, face, 0.3), 1, offset(to, face, 2 * size), 1, 0.4 * size, tint, 1.3, -0.95);
      this.star(now, 0.14, offset(to, face, 0.7), 1, 0.7 * size, tint, 1.5, 0);
      this.furrow(now + frames(1), 0.9, offset(to, face, -0.5), offset(to, face, 2), 0.1, INK, 0.7);
    } else {
      this.streak('brushed', now, 0.26, to, 2.9, to, 0, 0.3, tint, 1.1, 0.9);
      this.sheaf('sheaf', now, 0.4, to, 3.4, to, 0, 0.5 * size, tint, 1.2, 0.8);
      this.crack(now, 1.6, to, 1.05 * size, 0.1);
      this.around(to, 0.4, 8, clouds, 2);
      splinters.burst(boulders, this.few(5 + 2 * tier), to.x, 0.1, to.z, 0, 1, 0, STONE, 0.8);
    }
    if (tier > 2) this.gilt(now, to, 1.1);
    sparks.burst(chips, this.few(10), to.x, 1, to.z, x, 0.15, z, tint, 1);
  }
}
