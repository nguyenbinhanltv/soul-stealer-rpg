/**
 * With the switch `skills_still`: what the Q of each calling leaves out there while he stays where he is. A moon that hangs until it
 * is shut, thunder that follows a blow, and a star that a line joins with the circle next to it. All three say where they reach: so
 * wide is the ring on the ground.
 *
 * With the flag `shine` the player's own are drawn like everything else he does: a fist leaves violet sparks in whom it meets, a star has the
 * colour of its system, see worldShine.ts, and a moon is made of threads, as every cut is.
 */
import { Color, Vector3 } from 'three';
import { felt as fistFelt, skills as fists, stages as fistStages, thunder } from '../world/crafts/fist';
import { joined, shines, skills as seals, star } from '../world/crafts/seal';
import { felt as swordFelt, moon, skills as swords, stages as swordStages } from '../world/crafts/sword';
import { secondsOf } from '../world/frames';
import { notice } from '../world/moves';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import type { Arc } from './vfx/arcs';
import { HAND } from './vfx/hands';
import { rand, smooth } from './vfx/math';
import { whose } from './vfx/pool';
import { COLORS, WET } from './vfx/shading';
import type { SparkRecipe } from './vfx/sparks';
import { bundle } from './vfx/threads';
import { AIR, beside, CHEST, chips, DUST, puffs, type WorldFists } from './worldFists';
import { SYSTEMS, THUNDER } from './worldGlow';
import { inkFor } from './worldInk';
import { frames, INKED } from './worldLayers';
import type { WorldKit } from './worldKit';
import { drops, type WorldSeals } from './worldSeals';
import type { Shine } from './worldShine';
import type { Field } from './worldSword';

type Id = 'moon' | 'star' | 'thunder';
export const isStill = (skill?: string): skill is Id => skill === 'moon' || skill === 'star' || skill === 'thunder';

const TAU = Math.PI * 2;
/** Splinters of light that fly out of a moon as it shuts, and the dust it leaves when it only fades. */
const splinters: SparkRecipe = { kind: 'spark', life: [0.16, 0.4], size: [0.04, 0.09], speed: [4, 11], spread: 0.3, lift: [0.4, 2.6], scatter: 0.2, drag: 4.5, gravity: 5, glow: 2, cover: 0.5 };
const dust: SparkRecipe = { kind: 'mote', life: [0.7, 1.5], size: [0.02, 0.05], speed: [0.1, 0.5], spread: 1, lift: [0.2, 0.8], scatter: 0.7, drag: 1, gravity: -0.1, glow: 1, cover: 0.4 };
/** How a moon stands: metres its middle is behind the place, how far round it goes, how high it is, and how far it leans. */
const CRESCENT = { behind: 1.15, half: 1.3, reach: 2.05, high: 1.05, leans: 0.42 } as const;
/** Metres from which thunder comes down, and in how many pieces. */
const BOLT = { high: 8, pieces: 6, strays: 0.55, lasts: 0.26 } as const;
/** The head of a comet is where it goes after this share of its life. */
const COMET = 0.42;
/** So much longer than it lasts something waits for the word that it is gone. */
const PATIENT = 0.8;

type Piece = { born: number; life: number; seed: number; x?: number; z?: number };
interface Left {
  id: string;
  skill: Id;
  began?: number;
  at: Point;
  /** Whom it clings to. */
  foe?: string;
  /** From then on it stays where it is, even so. */
  still?: number;
  /** It is not there yet. */
  comes?: true;
  born: number;
  ends: number;
  share: number;
  own: boolean;
  tint: Color;
  /** The crescent and the ring under it, or what lies where it will thunder: all of it ends when it does. `seed`: they are still those. */
  pieces: { piece: Piece; seed: number }[];
  /** So many sparks of the thunder that will come have run over whom it clings to. */
  sparks: number;
}

/** One piece of a bolt. It is there all at once and fades as a whole, so it is drawn anew for each frame. */
type Bolt = { born: number; from: Vector3; to: Vector3; width: number; tint: Color; power: number; cover: number; own: boolean };

export class WorldStills {
  private readonly left: Left[] = [];
  private readonly bolts: Bolt[] = [];
  private readonly from = new Vector3();
  private readonly to = new Vector3();

  constructor(
    private readonly kit: Pick<WorldKit, 'arcs' | 'faces' | 'lights' | 'marks' | 'now' | 'plain' | 'sparks'>,
    private readonly light: { readonly flash: number },
    private readonly ctx: { readonly env: { flash(x: number, y: number, z: number, tint: Color, strength: number, seconds: number, reach: number): void } },
    /** `threads`: a moon is made of them even where nothing else is drawn with that flag. `match`: every blow is told there for so long. */
    private readonly known: { readonly field: Pick<Field, 'foes' | 'where' | 'shaken'>; readonly shine?: Shine; readonly threads?: boolean; readonly match?: boolean },
    private readonly fists?: WorldFists,
    private readonly seals?: WorldSeals,
  ) {}

  clear() {
    this.left.length = this.bolts.length = 0;
  }
  private power(share: number) {
    return share * (0.5 + 0.5 * this.light.flash);
  }
  /** What others do is drawn as it was. */
  private lit = ({ hostile, remote }: Effect) => (remote || hostile ? undefined : this.known.shine);
  private who = (e: Effect) => (e.remote ? (e.actor ?? 'other' + e.who) : '');
  private flare(at: Point, high: number, tint: Color, strength: number, seconds: number, reach: number) {
    if (whose.own && this.light.flash) this.ctx.env.flash(at.x, high, at.z, tint, strength * this.light.flash, seconds, reach);
  }
  private ring(at: Point, from: number, to: number, life: number, line: number, tint: Color, power: number, cover: number, now: number, painted = 0.4) {
    const ring = this.kit.marks.add('ring', now, life, at.x, at.z, to);
    Object.assign(ring, { from, line, power, cover, stroke: painted });
    ring.tint.copy(tint);
    return ring;
  }
  /** `comes`: it is only on its way, and what he has left there before stays until then. */
  private keep(e: Effect, skill: Id, at: Point, seconds: number, now: number, share: number, tint: Color, pieces: Piece[], { comes, foe, still }: Pick<Left, 'comes' | 'foe' | 'still'> = {}) {
    const id = this.who(e);
    if (!comes) this.drop(id, skill, now);
    this.left.push({ id, skill, comes, began: e.began, at: { x: at.x, z: at.z }, foe, still, born: now, ends: now + seconds, share, own: !e.remote, tint: tint.clone(), pieces: pieces.map((piece) => ({ piece, seed: piece.seed })), sparks: 0 });
  }
  /** Whatever of this he had there goes out within a moment. */
  private drop(id: string, skill: Id, now: number, within = 0.12, coming = false) {
    for (let i = this.left.length - 1; i >= 0; i--) {
      const l = this.left[i];
      if (l.id !== id || l.skill !== skill || (coming && !l.comes)) continue;
      this.end(i, now, within);
    }
  }
  private end(i: number, now: number, within: number) {
    for (const { piece, seed } of this.left[i].pieces) {
      if (piece.seed !== seed) continue;
      // What has not begun yet never does.
      if (piece.born > now) piece.born = -1e6;
      else piece.life = Math.min(piece.life, now - piece.born + within);
    }
    this.left.splice(i, 1);
  }

  act(e: Effect, now: number, share: number) {
    const { skill, amount: stage = 0, told } = e;
    if (!isStill(skill)) return;
    const seen = told === 'echo',
      shake = e.remote || seen ? undefined : skill === 'moon' ? swordFelt(skill, stage) : skill === 'thunder' ? fistFelt(skill, stage) : undefined;
    if (shake) this.known.field.shaken(shake, toward(e, e.to ?? e));
    this[skill](e, stage, now, share, seen);
  }
  /** He was struck or did something else before it was there. What hangs or lies there already stays. */
  broken(e: Effect, now: number) {
    if (isStill(e.skill)) this.drop(this.who(e), e.skill, now, 0.12, e.skill !== 'thunder');
  }
  /** Seconds from here to what it does. In a match nobody is struck before he could see it coming. */
  private told = (ticks: number) => secondsOf(this.known.match ? Math.max(ticks, notice) : ticks);
  /** His own page is ahead of the region by about so many seconds. */
  private waits = (e: Effect) => (e.told === 'ahead' ? 0.12 : 0);
  /** What is on its way to the place reaches it as it opens there. */
  private sent(e: Effect, skill: 'moon' | 'star', from: Point & { y?: number }, high: number, startup: number, now: number, share: number, tint: Color, width: number, power: number, more: Piece[] = []) {
    const to = e.to!,
      flies = 0.14 + this.waits(e),
      born = now + startup - 0.14,
      light = this.kit.lights.add('comet', born, flies / COMET, from.x, from.y ?? CHEST, from.z, width);
    light.to.set(to.x, high, to.z);
    light.tint.copy(tint);
    Object.assign(light, { power, cover: 0.35 * share, pull: 0.6 });
    this.keep(e, skill, to, startup + 0.4, now, share, tint, [light, ...more], { comes: true });
  }

  /** One more piece goes when what he has there goes. */
  private joins(e: Effect, skill: Id, piece: Piece) {
    const id = this.who(e);
    this.left.find((l) => l.id === id && l.skill === skill && !l.comes)?.pieces.push({ piece, seed: piece.seed });
  }

  /** Huyền Nguyệt. */
  private moon(e: Effect, stage: number, now: number, share: number, seen: boolean) {
    const s = swordStages.moon,
      { arcs, lights, sparks, plain } = this.kit,
      tint = e.hostile ? COLORS.hostile : COLORS.soul,
      power = this.power(share),
      // As with every cut: a line, and what it pulls after it are threads. Only a rival's is a sheet.
      threads = (!!this.known.shine || !!this.known.threads) && !e.hostile,
      face = toward(e, e.to ?? e),
      // The picture stands still when it lands, and then the whole of it is to be seen.
      opens = threads ? now - INKED : now,
      crescent = (reach: number, half: number, sweep: number, fade: number, roll: number, width: number, bright: number, side = 1): Arc => {
        const arc = arcs.add(opens, sweep, fade),
          middle = offset(e, face + Math.PI, CRESCENT.behind);
        arc.at.set(middle.x, CRESCENT.high, middle.z);
        Object.assign(arc, { facing: face, from: -half * side, to: half * side, reach, width, roll, thick: 0.16, gather: 0.1, power: bright * power });
        arc.tint.copy(tint);
        if (threads) Object.assign(arc, { hand: HAND.threads, thick: 0.3 });
        return arc;
      };
    if (seen) return;
    if (stage === s.begins) {
      if (!e.to) return;
      const startup = secondsOf(swords.moon.startup),
        // The cut that he draws himself, and it goes on to where it opens.
        cut = arcs.add(now + startup - 0.14, 0.09, 0.2);
      cut.at.set(e.x, CHEST, e.z);
      Object.assign(cut, { facing: face, from: 1.2, to: -1.2, reach: 1.7, width: 0.42, roll: CRESCENT.leans, power: 0.9 * power });
      cut.tint.copy(tint);
      if (threads) {
        // He pulls it out of the air around him, and it runs there as a bundle that closes to one line.
        Object.assign(cut, { hand: HAND.threads, width: 0.6, thick: 0.34, fade: 0.3 });
        const from = offset(e, face, 0.9),
          flies = 0.16 + this.waits(e);
        bundle(lights, from, CHEST, e.to, CRESCENT.high, 0.5, flies + 0.22, tint, 1.2 * power, 0.94, now + startup - 0.14);
      }
      this.sent(e, 'moon', offset(e, face, 0.9), CRESCENT.high, startup, now, share, tint, 0.16, 1.2 * power, [cut]);
    } else if (stage === s.opens) {
      const lasts = secondsOf(moon.lasts),
        // Threads go slack before they go out, and it is called off long before that.
        bodies = threads
          ? [crescent(CRESCENT.reach, CRESCENT.half, 0.09, lasts * 1.35, CRESCENT.leans, 1, 1.15), crescent(CRESCENT.reach - 0.1, CRESCENT.half * 0.94, 0.11, lasts * 1.35, CRESCENT.leans + 0.1, 0.72, 0.9), crescent(CRESCENT.reach + 0.07, CRESCENT.half * 0.9, 0.1, lasts * 1.35, CRESCENT.leans - 0.09, 0.8, 0.7)]
          : [crescent(CRESCENT.reach, CRESCENT.half, 0.09, lasts, CRESCENT.leans, 0.62, 1.25)],
        // How far it takes them when it shuts.
        ground = this.ring(e, moon.shut * 0.98, moon.shut, lasts, 0.05, tint, 0.5 * power, 0.22 * share, now, 0.04);
      if (threads) {
        // The moon itself is one broad stroke of ink, and the threads are the light on it.
        const body = crescent(CRESCENT.reach - 0.12, CRESCENT.half * 1.04, 0.07, lasts * 1.6, CRESCENT.leans, 1.05, 1);
        body.hand = HAND.dry;
        bodies.unshift(body);
      }
      crescent(CRESCENT.reach + 0.12, CRESCENT.half + 0.1, 0.07, 0.24, CRESCENT.leans, 1, 1.5);
      if (!plain) crescent(CRESCENT.reach - 0.5, CRESCENT.half * 0.8, 0.08, 0.3, CRESCENT.leans + 0.1, 0.34, 0.8, -1);
      for (const side of [-1, 1]) {
        const p = offset(e, face + (side * Math.PI) / 2, moon.wide * 0.8);
        sparks.burst(splinters, share < 1 ? 2 : 7, p.x, CRESCENT.high, p.z, Math.sin(face), 0.2, Math.cos(face), tint, power);
      }
      this.keep(e, 'moon', e, lasts, now, share, tint, [...bodies, ground]);
      this.flare(e, 1.2, tint, 1.1, 0.3, 6);
    } else if (stage === s.called) {
      const close = this.told(swords.moon_shut.startup);
      this.joins(e, 'moon', this.ring(e, moon.shut * 1.15, 0.25, close * 1.4 + this.waits(e), 0.09, tint, 0.9 * power, 0.35 * share, now, 0.05));
    } else if (stage === s.shuts) {
      this.drop(this.who(e), 'moon', now, 0);
      // Its two horns meet, and for a moment it is full.
      for (const side of [-1, 1]) {
        const arc = arcs.add(opens, 0.08, 0.32);
        arc.at.set(e.x, CRESCENT.high, e.z);
        Object.assign(arc, { facing: face, from: side * 0.15, to: side * (Math.PI + 0.1), reach: moon.shut, width: 0.85, roll: CRESCENT.leans * 0.6, thick: 0.16, gather: 0.05, power: 1.5 * power });
        arc.tint.copy(tint);
        if (!threads) continue;
        Object.assign(arc, { hand: HAND.threads, width: 0.6, thick: 0.34, fade: 0.4 });
      }
      if (!threads) this.ring(e, 0.3, moon.shut * 1.25, 0.45, 0.16, tint, 1.1 * power, 0.4 * share, now);
      if (this.light.flash) {
        // With threads it falls in as thorns of ink, see worldDepths.ts, and nothing white lies over whoever stands in it.
        const flash = lights.add('star', now, threads ? frames(6) : 0.28, e.x, CRESCENT.high, e.z, threads ? 0.75 : 1.7);
        flash.tint.copy(tint);
        Object.assign(flash, { power: 1.7 * power, pull: 1, turn: 0.4 });
      }
      for (let i = 0, many = share < 1 ? 4 : 10; i < many; i++) {
        const a = (i / many) * TAU;
        sparks.burst(splinters, 2, e.x + Math.sin(a) * 0.5, CRESCENT.high, e.z + Math.cos(a) * 0.5, Math.sin(a), 0.15, Math.cos(a), tint, power);
      }
      if (threads) this.flare(e, 1.3, tint, 1, 0.17, 4);
      else this.flare(e, 1.3, tint, 1.9, 0.35, 8);
    } else if (stage === s.fades) {
      this.drop(this.who(e), 'moon', now, 0.35);
      sparks.burst(dust, share < 1 ? 3 : 10, e.x, CRESCENT.high, e.z, 0, 1, 0, tint, power);
    }
  }

  /** Thốn Lôi. */
  private thunder(e: Effect, stage: number, now: number, share: number, seen: boolean) {
    const s = fistStages.thunder,
      { lights, marks, sparks, plain } = this.kit,
      shine = this.lit(e),
      tint = shine ? THUNDER : inkFor(e),
      power = this.power(share);
    if (stage === s.strikes) {
      const to = e.to ?? e,
        face = toward(e, to),
        end = beside(e, face, thunder.reach + 0.2),
        dx = Math.sin(face),
        dz = Math.cos(face);
      // His own page has shown the blow, but whom it has met first only the region knows.
      if (e.told !== 'ahead') {
        const waits = this.told(fists.thunder.echo),
          lies = waits + PATIENT,
          closes = this.ring(to, thunder.radius * 1.1, thunder.radius, lies, 0.07, tint, 0.9 * power, 0.35 * share, now, 0.05),
          glows = marks.add('glow', now, lies, to.x, to.z, thunder.radius);
        let foe: string | undefined,
          least = 0.8;
        for (const f of this.known.field.foes()) {
          const d = distance(f, to);
          if (d < least) [foe, least] = [f.id, d];
        }
        glows.tint.copy(tint);
        Object.assign(glows, { power: 0.5 * power, cover: 0.12 * share });
        this.keep(e, 'thunder', to, lies, now, share, tint, [closes, glows], { foe, still: this.known.match ? now + waits - secondsOf(thunder.match.lies) : undefined });
      }
      if (seen) return;
      if (shine) return shine.sends(e, face, now);
      const from = beside(e, face, 0.35);
      this.fists?.streak('cut', now, 0.3, from, end, 0.12, AIR, 1.8 * power);
      this.fists?.streak('comet', now, 0.24, from, end, 0.14, tint, 1.2 * power);
      for (let i = 0; i < 3; i++) this.fists?.ring(now + i * 0.03, 0.26, beside(e, face, thunder.reach * (0.3 + 0.3 * i)), CHEST, 0.42 + 0.12 * i, i ? tint : AIR, 1.1 * power);
      const middle = offset(e, face, thunder.reach / 2 + 0.2),
        furrow = marks.add('wake', now, 0.75, middle.x, middle.z, thunder.half);
      furrow.tint.copy(tint);
      Object.assign(furrow, { yaw: face, length: thunder.reach / 2, stroke: 0.1, power: 0.9 * power, cover: 0.3 * share });
      sparks.burst(chips, share < 1 ? 3 : 12, end.x, CHEST, end.z, dx, 0.05, dz, tint, power);
      sparks.burst(puffs, share < 1 ? 2 : 6, e.x - dx * 0.3, 0.1, e.z - dz * 0.3, -dx, 0.3, -dz, DUST, share);
      return;
    }
    if (stage === s.gone) return this.drop(this.who(e), 'thunder', now);
    if (stage !== s.answers || seen) return;
    this.drop(this.who(e), 'thunder', now, 0.02);
    if (shine) return shine.thunders(e, now);
    // It comes down in pieces, and the last of them stands right where it was marked.
    let x = e.x + rand(-1, 1) * BOLT.strays * 1.6,
      z = e.z + rand(-1, 1) * BOLT.strays * 1.6;
    for (let i = 0; i < BOLT.pieces; i++) {
      const last = i === BOLT.pieces - 1,
        [high, low] = [1 - i / BOLT.pieces, 1 - (i + 1) / BOLT.pieces].map((k) => BOLT.high * k),
        nx = last ? e.x : e.x + rand(-1, 1) * BOLT.strays,
        nz = last ? e.z : e.z + rand(-1, 1) * BOLT.strays;
      for (const [width, bright, tone] of [[0.09, 2, AIR], [0.24, 0.9, tint]] as const) {
        // One flash from the sky to the ground, and whoever is far away sees no more than its light.
        if (share < 1 && tone === AIR) continue;
        this.bolts.push({
          born: now,
          from: new Vector3(x + (x - nx) * 0.3, high + 0.4, z + (z - nz) * 0.3),
          to: new Vector3(nx + (nx - x) * 0.3, Math.max(0.03, low - 0.4), nz + (nz - z) * 0.3),
          width,
          tint: tone.clone(),
          power: bright * power,
          cover: 0.4 * share,
          own: whose.own,
        });
      }
      x = nx;
      z = nz;
    }
    this.ring(e, 0.25, thunder.radius * 1.15, 0.4, 0.15, tint, 1.2 * power, 0.4 * share, now);
    const crack = marks.add('crack', now, 1.6, e.x, e.z, thunder.radius);
    crack.tint.copy(tint);
    Object.assign(crack, { line: 0.07, power: 1.2 * power, cover: 0.5 * share });
    if (this.light.flash) {
      const flash = lights.add('star', now, 0.24, e.x, 0.5, e.z, 1.8);
      flash.tint.copy(tint);
      Object.assign(flash, { power: 1.6 * power, pull: 1 });
    }
    for (let i = 0, many = share < 1 ? 4 : plain ? 6 : 12; i < many; i++) {
      const a = (i / many) * TAU;
      sparks.burst(puffs, 1, e.x + Math.sin(a) * 0.5, 0.1, e.z + Math.cos(a) * 0.5, Math.sin(a), 0.35, Math.cos(a), DUST, share);
      sparks.burst(chips, 1, e.x + Math.sin(a) * 0.3, 0.3, e.z + Math.cos(a) * 0.3, Math.sin(a), 0.6, Math.cos(a), tint, power);
    }
    this.flare(e, 1.6, tint, 2.4, 0.3, 9);
  }

  /** Điểm Tinh. */
  private star(e: Effect, stage: number, now: number, share: number, seen: boolean) {
    const { lights, marks, sparks } = this.kit,
      shine = this.lit(e),
      tint = e.hostile ? COLORS.hostile : shine ? SYSTEMS[e.family ?? 'slash'] : inkFor(e),
      power = this.power(share);
    if (seen) return;
    if (stage === shines.begins) {
      if (!e.to) return;
      if (shine) return shine.throws(e, e.to, toward(e, e.to), secondsOf(seals.star.startup) + this.waits(e), now);
      // One drop of ink, thrown from where the tip of her brush will be.
      this.sent(e, 'star', offset(e, toward(e, e.to), 0.8), 0.15, secondsOf(seals.star.startup), now, share, tint, 0.13, 1.2 * power);
    } else if (stage === shines.falls) {
      const at = e.to ?? e;
      if (!shine) this.ring(at, 0.2, star.radius, 0.4, 0.14, tint, 1.1 * power, 0.4 * share, now);
      for (let i = 0, many = share < 1 ? 5 : 14; i < many; i++) {
        const a = (i / many) * TAU,
          p = offset(at, a, 0.45);
        sparks.burst(drops, 2, p.x, 0.12, p.z, Math.sin(a), 0.8, Math.cos(a), WET, share);
      }
      if (this.light.flash && !shine) {
        const flash = lights.add('star', now, 0.26, at.x, 0.45, at.z, 1.5);
        flash.tint.copy(tint);
        Object.assign(flash, { power: 1.5 * power, pull: 1 });
      }
      // The ink it has fallen with darkens the ground, so that it is seen on snow as well.
      const lasts = secondsOf(star.lasts) + PATIENT,
        blot = marks.add('glow', now, lasts * 1.8, at.x, at.z, 0.95);
      blot.tint.copy(WET);
      Object.assign(blot, { power: 0.2, cover: 0.85 * share });
      this.keep(e, 'star', at, lasts, now, share, tint, [blot]);
      if (shine) this.joins(e, 'star', shine.falls(e, at, toward(e, at), lasts, now));
      else this.flare(at, 0.8, tint, 1.2, 0.3, 6);
    } else if (stage === shines.beats && e.to) {
      if (shine) return shine.runs(e, e.to, e.family ?? 'slash', now);
      const middle = { x: (e.x + e.to.x) / 2, z: (e.z + e.to.z) / 2 },
        line = marks.add('wake', now, 0.42, middle.x, middle.z, star.half);
      line.tint.copy(tint);
      Object.assign(line, { yaw: toward(e, e.to), length: distance(e, e.to) / 2, stroke: 0.3, power: 0.9 * power, cover: 0.35 * share });
      const runs = lights.add('comet', now, 0.24, e.x, 0.3, e.z, 0.1);
      runs.to.set(e.to.x, 0.3, e.to.z);
      runs.tint.copy(tint);
      Object.assign(runs, { power: power, cover: 0.3 * share, pull: 0.5 });
    } else if (stage === shines.fades) {
      this.drop(this.who(e), 'star', now);
      sparks.burst(dust, share < 1 ? 3 : 8, e.x, 0.3, e.z, 0, 1, 0, tint, power);
    }
  }

  draw(now: number, still: boolean) {
    for (let i = this.left.length - 1; i >= 0; i--) if (now > this.left[i].ends) this.end(i, now, 0.12);
    for (const l of this.left) {
      if (l.comes) continue;
      if (l.still && now >= l.still) l.foe = undefined;
      const foe = l.foe ? this.known.field.where(l.foe) : undefined,
        shine = l.own ? this.known.shine : undefined;
      if (foe) {
        for (const { piece, seed } of l.pieces) if (piece.seed === seed) Object.assign(piece, { x: foe.x, z: foe.z });
        Object.assign(l.at, { x: foe.x, z: foe.z });
      }
      if (shine && l.skill === 'thunder') l.sparks = shine.clings(foe ?? l.at, now - l.born, l.sparks, now);
      if (l.skill !== 'star') continue;
      whose.own = l.own;
      const age = now - l.born,
        here = smooth(0, 0.2, age) * (1 - smooth(l.ends - PATIENT - 1, l.ends - PATIENT, now)),
        beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(age * 4),
        power = this.power(l.share) * here;
      if (here <= 0) continue;
      if (!shine) this.kit.faces.show(l.at.x, 0.055, l.at.z, 0.62, 0, Math.PI / 2, still ? 0 : age * 0.5, here, l.tint, (0.75 + 0.2 * beat) * power, 0.4 * l.share * here);
      this.from.set(l.at.x, 0.42, l.at.z);
      // It burns without a flicker for whoever wants no flashes.
      this.kit.lights.draw('star', this.from, 0.5 + (this.light.flash ? 0.06 * beat : 0.03), 0, l.tint, 0.8 * power, 0.2 * l.share * here, 0.5);
      // The line lies there all the time, so that it is seen who will walk into it.
      const circle = l.own && joined(l.at, (this.seals?.circles ?? []).filter((c) => !c.hostile && c.share === l.share && !c.inner));
      if (!circle) continue;
      this.from.set(circle.x, 0.07, circle.z);
      this.to.set(l.at.x, 0.07, l.at.z);
      this.kit.lights.line(this.from, this.to, 0.055, l.tint, (0.55 + 0.25 * beat) * power, 0.25 * l.share * here, 0);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i],
        t = (now - b.born) / BOLT.lasts;
      whose.own = b.own;
      if (t < 1) this.kit.lights.line(b.from, b.to, b.width, b.tint, b.power * (1 - smooth(0.3, 1, t)), b.cover, 0.6);
      else this.bolts.splice(i, 1);
    }
    whose.own = true;
  }
}
