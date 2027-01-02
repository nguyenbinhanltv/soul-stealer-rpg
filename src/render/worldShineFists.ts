/**
 * With the flag `shine`: what the fists of the player's own have of light, see worldGlow.ts. worldHeavy.ts goes on drawing the dust and the
 * stones that a blow leaves behind.
 *
 * Nothing here says where a skill reaches or when it strikes.
 */
import { Vector3 } from 'three';
import { chain, isChain, notchesOf, out, quake, skills, stages as fists, type Chain } from '../world/crafts/fist';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { PhantomArm } from './vfx/phantomArm';
import { rand, smooth } from './vfx/math';
import type { ShardRecipe } from './vfx/shards';
import { AIR, DUST } from './worldFists';
import { CHEST, embers, Glow, IVORY, PALE, THUNDER } from './worldGlow';
import { frames, FULL, slivers, TAU } from './worldLayers';

type Quake = Point & { face: number; born: number; turn: number; struck?: number; beats: number; beat: number; answered?: number; gone?: number };
/** Liên Hoàn on its way. `landed`: how many of its two low blows have met somebody. */
type Links = { skill: Chain; face: number; born: number; landed: number; drawn?: true; ends?: number };
/** A ward that stands, as FistSkills has it. `here`: how much of it there is, `goes`: how far it has gone. */
export type Stands = { at: Point; face: number; notches: number; stood: number; here: number; goes: number };

/** What a bell breaks into: plates with a light of their own, that fly where the blow goes. */
const plates: ShardRecipe = { ...slivers, life: [0.28, 0.5], size: [0.022, 0.05], stretch: [1.6, 3.4], speed: [7, 13], spread: 0.3, lift: [0.2, 1.6], scatter: 0.3, gravity: 8, tumble: true, glow: 2.6 };
/** The bell: how wide and how high it is, and how far over the ground its lip hangs. */
const BELL = { radius: 1, high: 1.95, over: 0.12 } as const;
/** The last blow of Liên Hoàn. For so many frames before it all is still, and what the two before it have left runs back into his fist. */
const LAST = skills.chain_push.marks.hits[2];
/** Seconds before a blow lands in which its ink sets off. The picture stands still when it lands, and what is not there yet is missed. */
const INKED = frames(5);
const STILL = 4;

export class ShineFists extends Glow {
  private quake?: Quake;
  private arm?: PhantomArm;
  private links?: Links;
  /** When his ward has taken a blow last. */
  private took = -9;

  clear() {
    this.quake = this.links = undefined;
    this.took = -9;
    this.arm?.hide();
  }
  dispose() {
    this.arm?.dispose();
    this.arm = undefined;
  }

  /** His own arm, made larger. It is made as soon as his body is known, because its shader takes longer to compile than a frame lasts. */
  ready() {
    const limb = this.known.field.limb?.();
    if (limb && limb !== this.arm?.limb) {
      this.arm?.dispose();
      this.arm = new PhantomArm(limb, this.full.env.uniforms.uNoise);
    }
    return limb;
  }

  // Fists.

  /** One of the three, a few frames before it lands. */
  fist(e: Effect, to: Point, face: number, met: number, wait: number) {
    const { amount = 1, form } = e,
      side = amount === 1 ? 0.18 : amount === 2 ? -0.18 : 0,
      last = amount === 3,
      far = Math.min(last ? 1.25 : 1.05, distance(e, to)),
      { bronze } = this,
      hand = offset(offset(e, face, far), face + Math.PI / 2, side * 0.5),
      back = offset(offset(e, face, -0.15), face + Math.PI / 2, side);
    if (wait && !this.kit.plain) this.gathers(offset(e, face, 0.1), 1, 0.7, last ? 7 : 5, DUST);
    // A thin band out of his shoulder into his fist.
    for (const s of last ? [-0.16, 0.16] : [0]) {
      const across = face + Math.PI / 2;
      this.streak('dart', met - frames(3), frames(6), offset(back, across, s), 1.34, offset(hand, across, s * 0.6), CHEST, last ? 0.085 : 0.075, bronze, 2.4 * (0.4 + 0.6 * this.light.flash), 0.25).pull = 0.7;
    }
    if (form === 'narrow') {
      // The air goes on where the fist stops.
      this.streak('cut', met - frames(1), frames(9), offset(e, face, 0.7), CHEST, offset(e, face, distance(e, to) + 0.7), CHEST - 0.1, 0.2, AIR, 2.2, 0.35).pull = 0.8;
      this.hoop(met, frames(9), offset(e, face, 1.6), CHEST, face, 0.42, 1.1);
      this.hoop(met + frames(2), frames(10), offset(e, face, 2.5), CHEST, face, 0.3, 0.9);
    } else if (form === 'wide') {
      const reach = distance(e, to);
      for (const [i, roll] of [0.04, -0.14].entries())
        Object.assign(this.arc(met + frames(2 * i - 3), 0.14, 0.2, e, 0.8 + 0.35 * i, face, i ? AIR : IVORY, i ? 1 : 1.3), { roll, from: -1.7, to: 3.6, reach: reach * (1.02 - 0.06 * i), width: reach * 0.26, thick: 0.1, gather: 0.3 });
    }
  }
  /** Somebody has been struck by one of them. */
  punched(p: Point, { amount = 1, form }: Effect, face: number, whole: boolean, first: boolean, now: number) {
    const last = amount === 3,
      even = !!this.known.match && !last,
      size = (last ? 1.16 : even ? 0.68 : amount === 2 ? 0.7 : 0.56) * (whole ? 1 : 0.75),
      behind = offset(p, face, 0.35),
      ahead = form === 'narrow' ? 0.85 : 0.55;
    // Ink goes out behind whoever is struck, the way of the fist, and the more of it the heavier the blow. It is what stays of it.
    if (whole) {
      const ink = this.kit.stamps.add('spray', now, frames(last ? 27 : even ? 20 : 17), p.x + Math.sin(face) * 0.3, CHEST - 0.1, p.z + Math.cos(face) * 0.3, last ? 2.9 : even ? 2.1 : amount === 2 ? 1.7 : 1.35);
      ink.print.way.set(Math.sin(face), 0.08, Math.cos(face));
      ink.print.tint.copy(IVORY);
      ink.print.root = 0.2;
      // The stone of the Arena is as dark as ink, so there it is its seams that are seen.
      Object.assign(ink, { faces: false, cover: last || even ? 1 : 0.85, starts: 0.6, grows: 0.05, seams: even ? 0.9 : last ? 0.5 : 0.2 });
    }
    this.flower(now, p, CHEST, size, face, last ? 16 : even ? 13 : 9 + amount, { power: last ? 1.8 : 1.5, ahead, life: even ? 9 : 15 });
    if (!whole) return;
    if (first) {
      this.white(now, p, CHEST, last ? 0.5 : 0.35);
      this.lights(offset(p, face + Math.PI, 0.5), 1.2, this.bronze, last ? 2.6 : even ? 1.7 : 0.9, frames(6), last ? 4.4 : even ? 3.8 : 3.2);
    }
    if (!this.kit.plain) this.kit.sparks.burst(embers, this.few(last ? 16 : 8), behind.x, CHEST, behind.z, Math.sin(face), 0.25, Math.cos(face), IVORY, 1, frames(2));
    if (!last || form || !first) return;
    // His heel comes down with it, and the ground opens as a drum does.
    const heel = offset(p, face + Math.PI, 1);
    this.burst(now, frames(10), heel, 0.3, 0.8, AIR, 0.9, face + Math.PI / 2);
    this.cracked(now, 0.75, offset(p, face, 0.1), 1.2, AIR, 1.3);
  }

  /** Địa Chấn: an arm of dust strikes with him. What it breaks glows for four beats, and then thunder stands up out of it. */
  quakes(e: Effect, stage: number, face: number, now: number) {
    const s = fists.quake;
    if (stage === s.begins) {
      this.quake = { x: e.x, z: e.z, face, born: now, turn: rand(0, TAU), beats: 0, beat: -9 };
      const many = this.kit.plain ? 5 : 10;
      for (let i = 0; i < many; i++) {
        const a = (i / many) * TAU + rand(-0.15, 0.15);
        this.streak('dart', now + frames(i % 3), frames(12), offset(e, a, 3), 0.1, offset(e, a, 0.6), 0.25, 0.1, PALE, 0.8, 0.3).pull = 0;
      }
      if (!this.kit.plain) this.gathers(e, 0.3, 1.6, 12, DUST);
      return;
    }
    const q = this.quake;
    // In the Tower the ground can still beat where he has struck before.
    if (!q || distance(q, e) > 1) return;
    if (stage === s.strikes) {
      Object.assign(q, { x: e.x, z: e.z, struck: now, beat: now });
      const fist = offset(e, face, 0.45);
      this.white(now, fist, 0.55, 0.95, 2.4);
      this.flower(now, fist, 1.05, 1.55, face, 17, { power: 1.7, ahead: 0 });
      this.lights(fist, 1.4, this.bronze, 4.2, frames(6), 7);
      this.kit.sparks.burst(embers, this.few(this.kit.plain ? 8 : 26), fist.x, 0.4, fist.z, 0, 1, 0, IVORY, 1.2, frames(1));
    } else if (stage >= s.first && stage <= s.fourth) {
      q.beats = stage - s.first + 1;
      q.beat = now;
      // It climbs a little higher out of the ground with every one of them.
      for (let i = 0; i < (this.kit.plain ? 2 : 2 + q.beats); i++) {
        const p = offset(q, q.turn + i * 2.4 + stage, rand(0.6, quake.reach * 0.8));
        this.forked(now + frames(i), 9, p, 0.04, offset(p, rand(0, TAU), 0.3), 0.5 + 0.28 * q.beats, 0.22, THUNDER, 0.8 + 0.12 * q.beats);
      }
      this.lights(q, 0.5, THUNDER, 0.7 + 0.25 * q.beats, frames(14), 4.5);
    } else if (stage === s.answers) this.answers(q, now);
    else if (stage === s.gone) q.gone = now;
  }
  private answers(q: Quake, now: number) {
    q.answered = now;
    const { plain } = this.kit,
      many = plain ? 5 : 8;
    this.white(now, q, 1.1, 1.3, 1.8);
    this.pillar(now, 20, q, 5.4, 0.85, THUNDER, 1.5);
    this.lights(q, 1.6, THUNDER, 5, frames(26), 9);
    for (let i = 0; i < many; i++) {
      const a = q.turn + (i / many) * TAU + rand(-0.12, 0.12),
        near = offset(q, a, rand(1, 1.5)),
        far = offset(q, a, rand(2.5, quake.again));
      // Along the crack, and then up out of both ends of it.
      this.forked(now, 12, offset(q, a, 0.4), 0.12, offset(q, a, quake.again), 0.2, 0.42, THUNDER, 1.3);
      this.strikes(now + frames(1 + (i % 3)), far, rand(3, 4.3), 0.62, THUNDER, 1.5, 15);
      if (!plain) this.strikes(now + frames(3 + (i % 4)), near, rand(3.6, 4.8), 0.55, THUNDER, 1.2, 14);
    }
    // What is left of it runs over the stones.
    for (let i = 0; i < (plain ? 3 : 9); i++) {
      const p = offset(q, rand(0, TAU), rand(0.8, quake.again * 0.9)),
        a = rand(0, TAU);
      this.forked(now + frames(15 + 3.6 * i), 8, p, rand(0.1, 0.5), offset(p, a, rand(0.6, 1.1)), rand(0.1, 0.6), 0.24, THUNDER, 0.85);
    }
  }
  /** Something came in between. */
  broken(now: number) {
    if (this.quake && this.quake.struck === undefined) this.quake.gone ??= now;
    this.links = undefined;
  }
  private drawQuake(q: Quake, now: number) {
    const { flash } = this.light,
      frame = (now - q.born) * 60,
      falls = q.struck !== undefined ? (now - q.struck) * 60 - 1 : q.gone !== undefined ? (now - q.gone) * 60 : 0;
    // The arm comes together while he raises his own, and what it is made of goes on into the ground.
    const limb = this.ready();
    if (this.arm) {
      const shown = smooth(2, 11, frame) * (1 - smooth(1, 12, falls)),
        // Up behind him, held there for a breath, and down over his head in four frames.
        falling = smooth(18.5, 23.6, frame) ** 1.5,
        back = offset(q, q.face + Math.PI, 0.45 - 0.2 * falling),
        side = offset(back, q.face - Math.PI / 2, 0.22 * (1 - falling));
      if (!limb) this.arm.hide();
      else
        this.arm.draw(
          shown,
          { ...side, y: 0.75 + 1.75 * falling, face: q.face, turn: (2.7 + 0.75 * smooth(3, 16, frame)) * (1 - falling) + 0.25 * falling, bend: 0.75 * (1 - falling) + 0.1, scale: 4.2 },
          THUNDER, DUST, (0.45 + 0.55 * flash) * (0.8 + 0.5 * smooth(14, 22, frame)), !!this.kit.plain, now % 40,
        );
    }
    if (q.struck === undefined) return q.gone === undefined ? frame < 60 : falls < 14;
    const since = now - q.struck,
      after = q.answered === undefined ? 0 : now - q.answered,
      cools = Math.max(0, 1 - after / 0.9 - (q.gone === undefined ? 0 : (now - q.gone) / 0.5));
    if (cools <= 0 || since > 3.2) return false;
    // It glows between the beats, and is a little longer with each of them.
    const beat = Math.exp(-(now - q.beat) * 7),
      reach = quake.reach + (quake.again - quake.reach) * (q.answered === undefined ? q.beats / 4 : 1),
      strong = q.answered === undefined ? 0.55 + (0.7 + 0.3 * q.beats) * beat : 3 * Math.exp(-after * 9) + 0.5;
    this.kit.marks.cracks(q.x, q.z, q.turn, reach * Math.min(1, 0.3 + since * 12), 0.06 + 0.012 * q.beats, THUNDER, strong * cools * (0.4 + 0.6 * flash), 0.7 * cools);
    return true;
  }

  private readonly point = new Vector3();
  private spot({ x, y, z }: Point & { y: number }) {
    return this.point.set(x, y, z);
  }
  /** His fists, or about where they are if nobody can say. */
  protected hand(e: Point, face: number, right: boolean): Point & { y: number } {
    const found = this.known.field.hands('')?.[right ? 1 : 0];
    return found ? { x: found.x, y: found.y, z: found.z } : { ...offset(offset(e, face, 0.8), face + Math.PI / 2, right ? -0.15 : 0.15), y: 0.95 };
  }
  /** What he does himself, stage by stage, other than Địa Chấn. */
  skill(e: Effect, stage: number, face: number, now: number) {
    const { skill = '' } = e;
    if (skill === 'ward') this.guards(e, stage, face, now);
    else if (skill === 'ward_out') {
      const notches = notchesOf(distance(e, e.to ?? e));
      if (stage === fists.ward_out.begins) this.breaks(e, face, notches, now);
      else this.releases(e, face, notches, now);
    } else if (isChain(skill)) this.chains(skill, e, stage, face, now);
  }

  /** Hộ Thể: half a bell closes before him. Every blow that it stops lights one of its plates, which is what he has to give back. */
  private guards(e: Effect, stage: number, face: number, now: number) {
    const s = fists.ward,
      front = offset(e, face, 0.85);
    if (stage === s.stands) {
      this.took = -9;
      this.white(now, front, CHEST, 0.42, 1.9);
      this.flower(now, offset(e, face, 0.5), CHEST, 0.62, face, 12, { ahead: 0 });
      this.lights(front, 1.1, this.bronze, 1.9, frames(6), 3.4);
      this.drinks(e, face, 0, now);
    } else if (stage >= s.first && stage <= s.third) {
      const k = stage - s.first + 1;
      this.took = now;
      this.drinks(e, face, k, now);
      this.white(now, front, CHEST, 0.36, 2);
      this.flower(now, front, CHEST, 0.62 + 0.08 * k, face, 10 + k, { ahead: 0, power: 1.4 });
      this.lights(front, 1.1, THUNDER, 0.4 + 0.4 * k, frames(14), 3.6);
      // It runs along his arms into him, along the one and then the other.
      for (const i of this.kit.plain ? [0] : [k % 2]) {
        const fist = this.hand(e, face, i === 0);
        this.forked(now, 14, offset(front, face + Math.PI / 2, 0.3 * (i ? -1 : 1)), CHEST + 0.25, fist, fist.y, 0.2, THUNDER, 0.9 + 0.2 * k);
      }
      if (!this.kit.plain) this.kit.sparks.burst(embers, this.few(8), front.x, CHEST, front.z, -Math.sin(face), 0.5, -Math.cos(face), IVORY, 0.9, frames(1));
    }
  }
  /** Everything around him runs into the bell: one turn of a broad brush round his feet that closes on him, wider with every blow he has taken. */
  private drinks(e: Point, face: number, k: number, now: number) {
    Object.assign(this.print('swirl', now, frames(30 + 5 * k), e, 0.05, 2.7 + 0.45 * k, face + 2.1 * k, k ? THUNDER : IVORY, { flat: true }), { starts: 1.6, grows: 0.32, cover: 0.9, seams: 0.35 + 0.4 * k, cools: 3.5, wears: 0.35, near: 0.85 });
  }
  /** For this frame. It is bright while it closes and when it is struck, and hardly there otherwise, so that whoever comes can be seen through it. */
  bell({ at, face, notches, stood, here, goes }: Stands, now: number) {
    if (!this.kit.carved && !this.kit.heavy) return;
    const { plain, stamps, walls } = this.kit,
      breath = stamps.still ? 1 : 1 + 0.1 * Math.sin(stood * 5),
      power = (0.5 + 0.5 * this.light.flash) * (0.62 + 0.5 * Math.exp(-stood * 4)) * breath;
    walls.draw('bell', at.x, BELL.over, at.z, BELL.radius * (1 - 0.25 * goes), notches + (plain ? 0.5 : 0), BELL.high, face, THUNDER, 0.9 * Math.min(1, here * 2), power, Math.min(1, (now - this.took) / 0.5), goes, stood);
  }
  /** He lets go of it: what is lit runs together in his palms, in as long as it takes him to draw them back. */
  private breaks(e: Effect, face: number, notches: number, now: number) {
    const palms = offset(e, face, 0.3),
      tint = notches ? THUNDER : IVORY,
      many = this.kit.plain ? 2 : 4;
    for (let plate = 0; plate < Math.max(1, notches); plate++)
      for (let i = 0; i < many; i++) {
        const a = face + [0, -0.88, 0.88][plate] + 0.4 * ((i + 0.5) / many - 0.5) * 2;
        this.streak('dart', now + frames(1 + (i % 2)), frames(7), offset(e, a, BELL.radius), 0.5 + (1.3 * ((i * 0.618) % 1)), palms, 0.92, 0.07, tint, (notches ? 2 : 1.1) * (0.4 + 0.6 * this.light.flash), 0.2).pull = 0.4;
      }
  }
  /** Phát Kình: bronze, or thunder if the bell has taken two blows or more, and then the pieces of it fly before the blast. */
  private releases(e: Effect, face: number, notches: number, now: number) {
    const { plain } = this.kit,
      [reach, half] = [out.reach[notches], out.half[notches]],
      charged = notches > 1,
      tint = charged ? THUNDER : IVORY,
      palms = offset(e, face, 0.95),
      bright = 0.4 + 0.6 * this.light.flash;
    this.white(now, palms, CHEST, 0.3 + 0.04 * notches, 2.2);
    // What it was worth is written on the ground, in one splash of a broad brush or in two that lie across each other, and stays when the light has gone.
    for (const aside of half > 0.8 ? [-0.42, 0.42] : [0])
      Object.assign(this.print('spray', now - INKED, frames(50 + 4 * notches), offset(e, face, 0.35), 0.05, reach * 1.35, face + aside, tint, { flat: true, root: 0.05, hand: aside > 0 ? -1 : 1 }), { starts: 0.6, grows: 0.1, cover: 1, seams: 0.5 + 0.12 * notches, cools: 5, wears: 0.45, near: 0.9 });
    this.flower(now, palms, CHEST, 0.62 + 0.1 * notches, face, 11 + notches, { power: 1.4, ahead: 0.85, tint: charged ? THUNDER : this.bronze });
    // Its heart is still hot.
    if (charged) this.flower(now, palms, CHEST, 0.42, face, 9, { power: 1.3, ahead: 0.6 });
    // Strong enough to say where it goes, and gone before those whom it has struck would be lost in it.
    this.lights(offset(e, face, reach * 0.5), 1.2, charged ? THUNDER : this.bronze, 1.2 + 0.3 * notches, frames(charged ? 9 : 6), reach + 0.8);
    this.rolls(now - INKED, frames(24 + 2 * notches), e, face, half, [0.9, reach], 0.5 + 0.12 * notches, tint, charged ? 0.9 : 0.7);
    const many = plain ? 4 : 6 + 2 * notches;
    for (let i = 0; i < many; i++) {
      const across = (2 * i) / (many - 1) - 1,
        a = face + half * 0.9 * across;
      this.streak('dart', now + frames(i % 2), frames(11), offset(e, a, 0.75), CHEST + 0.1 * (i % 3), offset(e, a, reach * (i % 2 ? 0.84 : 1)), 0.7 + 0.25 * (i % 3), 0.1, tint, 2.2 * bright, 0.25).pull = 0.4;
    }
    this.hoop(now + frames(1), frames(11), offset(e, face, reach * 0.45), CHEST, face, 0.5 + 0.1 * notches, 1.2 * bright, charged ? THUNDER : AIR);
    if (!notches) return;
    const from = offset(e, face, 1);
    if (!plain) this.kit.splinters.burst(plates, this.few(5 * notches), from.x, CHEST, from.z, Math.sin(face), 0.12, Math.cos(face), THUNDER, 1);
    if (!charged) return;
    for (let i = 0; i < (plain ? 2 : 2 * notches); i++) {
      const a = face + half * 0.8 * (((i * 0.618) % 1) * 2 - 1);
      this.forked(now + frames(1 + i), 13, palms, CHEST - 0.1, offset(e, a, reach), 0.25, 0.34, THUNDER, 1.4);
    }
    this.cracked(now, 0.8, offset(e, face, reach * 0.55), reach * 0.42, THUNDER, 1.3);
  }

  /** Liên Hoàn: two blows of bronze, a breath, and all of it comes back as one of thunder. */
  private chains(skill: Chain, e: Effect, stage: number, face: number, now: number) {
    const s = fists[skill];
    if (stage === s.begins) {
      this.links = { skill, face, born: now, landed: 0 };
      return;
    }
    const links = (this.links ??= { skill, face, born: now - frames(skills[skill].marks.hits[stage - 1]), landed: 0 });
    links.face = face;
    if (stage === s.ends) {
      links.ends = now;
      this[skill](e, face, now);
      return;
    }
    // Only the band out of his shoulder. Whoever he strikes has the flower.
    const right = stage === s.right,
      fist = this.hand(e, face, right),
      back = offset(offset(e, face, -0.2), face + Math.PI / 2, right ? -0.2 : 0.2);
    this.streak('dart', now - frames(2), frames(6), back, 1.25, offset(fist, face, 0.1), fist.y, 0.08, this.bronze, 2.3 * (0.4 + 0.6 * this.light.flash), 0.25).pull = 0.7;
  }
  /** It runs from his elbows down into his fists and is brightest when it is let go. */
  private drawLinks(links: Links, now: number) {
    const { at, ends, face } = { at: (now - links.born) * 60, ...links },
      over = ends === undefined ? 0 : (now - ends) * 60,
      me = this.known.field.where('');
    if (!me || at > LAST + 40 || over > 9) return false;
    const grown = smooth(0, LAST, at),
      left = 1 - smooth(1, 9, over),
      power = (0.4 + 0.6 * this.light.flash) * left;
    for (const right of [false, true]) {
      const fist = this.hand(me, face, right);
      this.kit.lights.draw('halo', this.spot(fist), 0.16 + 0.16 * grown, 0, THUNDER, (0.5 + 1.1 * grown) * power, 0.15, 0.4);
    }
    if (!links.drawn && at >= LAST - STILL && ends === undefined) {
      links.drawn = true;
      // Nothing comes back from blows that have met nobody.
      if (links.landed && !this.kit.plain) this.returns(offset(me, face, 0.25), face, links.landed);
    }
    return true;
  }
  private returns(p: Point, face: number, landed: number) {
    const { now } = this.kit,
      many = 4 + 3 * landed;
    for (let i = 0; i < many; i++) {
      const a = face + 2.2 * ((2 * i) / (many - 1) - 1),
        far = rand(0.9, 1.3);
      this.streak('dart', now + frames(0.5 * (i % 2)), frames(STILL), offset(p, a, far), rand(0.5, 1.6), p, 0.95, 0.055, i % 3 ? THUNDER : PALE, 1.8 * (0.4 + 0.6 * this.light.flash), 0.15).pull = 0.4;
    }
  }
  /** Xuyên Tâm: a spear of thunder through all of them. */
  private chain_thrust(e: Effect, face: number, now: number) {
    const { plain } = this.kit,
      { reach } = chain.thrust,
      bright = 0.4 + 0.6 * this.light.flash,
      fist = offset(e, face, 1),
      [from, end] = [offset(e, face, 0.5), offset(e, face, reach + 0.5)];
    this.white(now, fist, CHEST, 0.6, 2.4);
    this.flower(now, fist, CHEST, 0.95, face, 15, { power: 1.8, ahead: 0.95, tint: THUNDER });
    this.streak('dart', now - frames(1), frames(15), from, CHEST, end, CHEST, 0.42, THUNDER, 2.2 * bright, 0.4).pull = 0.5;
    this.streak('cut', now - frames(1), frames(10), from, CHEST, end, CHEST, 0.15, PALE, 2.6 * bright, 0.4).pull = 0.6;
    for (let i = 0; i < (plain ? 1 : 3); i++) this.forked(now + frames(2 * i), 13, offset(e, face, 0.8), CHEST + 0.1 * (i - 1), end, CHEST + 0.25 * (i - 1), 0.5, THUNDER, 1.3);
    for (const [i, size] of [0.8, 0.62, 0.46].entries()) this.hoop(now + frames(1 + 2 * i), frames(11), offset(e, face, reach * (0.34 + 0.27 * i)), CHEST, face, size, 1.3 * bright, i % 2 ? AIR : THUNDER);
    this.star(now + frames(3), frames(10), end, CHEST, 0.95, THUNDER, 1.9);
    this.lights(offset(e, face, reach * 0.6), 1.2, THUNDER, 4.6, frames(18), 6);
    // What it leaves runs along the furrow.
    this.cracked(now + frames(1), 0.9, offset(e, face, reach * 0.9), 1.2, THUNDER, 1.6);
    for (let i = 0; i < (plain ? 1 : 4); i++) this.forked(now + frames(13 + 4 * i), 9, offset(e, face, 0.8 + i * 0.8), 0.08, offset(offset(e, face, 1.7 + i * 0.8), face + Math.PI / 2, rand(-0.4, 0.4)), 0.15, 0.24, THUNDER, 0.8);
  }
  /** Đẩy Sơn: a wall of air as wide as the mountain. */
  private chain_push(e: Effect, face: number, now: number) {
    const { plain } = this.kit,
      { half, reach } = chain.push,
      bright = 0.4 + 0.6 * this.light.flash,
      palms = offset(e, face, 1.05);
    // Small, for what counts is on those whom he strikes. The air he drives is a low edge of light, and the wall itself is of ink.
    this.white(now, palms, CHEST, 0.3, 2.2);
    this.flower(now, palms, CHEST, 0.52, face, 11, { power: 1.3, ahead: 0.7, tint: THUNDER });
    this.rolls(now - INKED, frames(34), e, face, half, [0.9, reach], 0.8, THUNDER, 0.8);
    // The mountain itself: peaks of ink that stand up and are driven on, and what they were driven over.
    const peaks = Object.assign(this.print('crown', now - INKED, frames(34), offset(e, face, 1.1), 0.02, 3.4, 0, THUNDER), { faces: true, stands: 0.6, starts: 0.45, grows: 0.08, cover: 0.9, seams: 1.3, cools: 4, wears: 0.3, near: 0.6, drag: 5 });
    peaks.drift.set(Math.sin(face), 0, Math.cos(face)).multiplyScalar(5 * (reach - 1.3));
    for (const aside of [-0.45, 0.45])
      Object.assign(this.print('spray', now - INKED, frames(60), offset(e, face, 0.35), 0.05, reach * 1.35, face + aside, THUNDER, { flat: true, root: 0.05, hand: aside > 0 ? -1 : 1 }), { starts: 0.4, grows: 0.1, cover: 0.92, seams: 1.6, cools: 4, wears: 0.5, near: 0.9 });
    const many = plain ? 5 : 7;
    for (let i = 0; i < many; i++) {
      const a = face + half * 0.92 * ((2 * i) / (many - 1) - 1),
        y = i % 2 ? 0.55 : 1.35;
      this.streak('dart', now + frames(i % 3), frames(13), offset(e, a, 0.8), y, offset(e, a, reach * (i % 2 ? 0.9 : 1.02)), y, 0.13, i % 2 ? PALE : THUNDER, 2.1 * bright, 0.3).pull = 0.4;
    }
    this.hoop(now + frames(1), frames(13), offset(e, face, 1.7), CHEST, face, 0.95, 1.4 * bright, THUNDER);
    this.lights(offset(e, face, reach * 0.55), 1.2, THUNDER, 2, frames(9), 4);
  }
  /** Toàn Phong: wind in four bands goes round him on two heights, and lightning goes round in it. */
  private chain_whirl(e: Effect, face: number, now: number) {
    const { plain } = this.kit,
      { reach } = chain.whirl,
      bright = 0.4 + 0.6 * this.light.flash;
    this.white(now, e, CHEST, 0.7, 2.2);
    for (let i = 0; i < (plain ? 2 : 4); i++) {
      const high = i % 2 === 1;
      Object.assign(this.arc(now - frames(2) + frames(1.5 * i), 0.17, 0.24, e, high ? 1.5 : 0.7, face + (i * Math.PI) / 2, high ? THUNDER : PALE, (high ? 1.7 : 0.9) * bright), { roll: high ? 0.12 : -0.08, from: -1.6, to: 3.3, reach: reach * (high ? 0.82 : 1.02), width: reach * (high ? 0.2 : 0.12), thick: 0.14, gather: 0.25 });
    }
    this.funnel(now, 0.55, e, reach * 0.72, 2.7, 0.45, THUNDER, 1.7, 4);
    const many = plain ? 3 : 6;
    for (let i = 0; i < many; i++) {
      const [a, b] = [face + (i / many) * TAU, face + ((i + 1) / many) * TAU];
      this.forked(now + frames(i), 12, offset(e, a, reach * 0.9), 0.5 + 0.5 * (i % 3), offset(e, b, reach * 0.9), 0.5 + 0.5 * ((i + 1) % 3), 0.4, THUNDER, 1.3);
    }
    this.cracked(now, 0.9, e, reach * 0.85, THUNDER, 1.5);
    this.lights(e, 1.4, THUNDER, 4.4, frames(22), reach + 3.5);
  }
  /** Somebody has been struck by one of these, the `nth` of them. */
  struck(p: Point, cut: Effect, nth: number, now: number) {
    const { skill = '', amount = 0 } = cut,
      ahead = toward(cut, cut.to ?? p),
      away = distance(cut, p) < 0.2 ? ahead : toward(cut, p),
      whole = nth < FULL,
      size = whole ? 1 : 0.7,
      links = this.links;
    if (skill === 'ward_out') {
      const charged = notchesOf(distance(cut, cut.to ?? cut)) > 1;
      this.flower(now - frames(2), p, CHEST, (charged ? 0.72 : 0.62) * size, away, 11, { power: 1.3, ahead: 0.7, tint: charged ? THUNDER : this.bronze });
    } else if (!isChain(skill)) return;
    else if (amount < fists[skill].ends) {
      const second = amount === fists[skill].right;
      if (links) links.landed = Math.max(links.landed, amount);
      // The edge of the second is cold already.
      if (second && whole) this.flower(now, p, 0.95, 0.98, away, 9, { power: 1.1, ahead: 0.5, tint: THUNDER });
      this.flower(now, p, 0.95, (second ? 0.74 : 0.56) * size, away, second ? 11 : 9, { ahead: 0.5 });
      if (whole && !nth) this.white(now, p, 0.95, 0.36);
      if (!whole || this.kit.plain) return;
    } else if (skill === 'chain_thrust') {
      // It opens behind them: that is where it comes out.
      this.flower(now + frames(Math.min(3, nth)), offset(p, ahead, 0.6), CHEST, 1.05 * size, ahead, 13, { power: 1.7, ahead: 0.9, tint: THUNDER });
      if (whole) this.hoop(now + frames(nth), frames(10), offset(p, ahead, 0.35), CHEST, ahead, 0.45, 1.1, PALE);
    } else if (skill === 'chain_push') {
      this.flower(now - frames(2), p, CHEST, 0.6 * size, away, 11, { power: 1.3, ahead: 0.75, tint: THUNDER });
      // The ground keeps the way he has been driven.
      if (whole) this.furrow(now + frames(2), 0.9, offset(p, away, -0.1), offset(p, away, chain.push.metres + 0.2), 0.16, THUNDER, 0.3, 1.1 * (0.4 + 0.6 * this.light.flash));
    } else this.flower(now + frames(nth % 3), p, CHEST, 0.9 * size, away + 1.2, 12, { power: 1.6, ahead: 0.7, tint: THUNDER });
    if (whole && !this.kit.plain) this.kit.sparks.burst(embers, this.few(8), p.x, CHEST, p.z, Math.sin(away), 0.25, Math.cos(away), IVORY, 1, frames(2));
  }

  /** Once a frame, before everything it draws with is sent off. */
  draw(now: number) {
    if (this.links && !this.drawLinks(this.links, now)) this.links = undefined;
    if (this.quake && !this.drawQuake(this.quake, now)) {
      this.quake = undefined;
      this.arm?.hide();
    }
  }
}
