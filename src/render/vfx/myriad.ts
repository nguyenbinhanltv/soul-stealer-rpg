/**
 * Vạn Kiếm Quy Tông. Swords of light rise out of the pond and circle over him,
 * rain down on his enemies until the water bristles with them, and stream
 * together into a single one that comes down like the lid of heaven.
 *
 * Where each of them is follows from the time since he raised his hand, so they
 * keep step with the blows, which fall when MYRIAD says.
 */
import { Vector3 } from 'three';
import { MYRIAD } from '../../game/config';
import { isHittable } from '../../game/enemies/common';
import type { GameEvent, SimState } from '../../game/types';
import type { Enemy } from '../../game/world';
import { GreatSword, type Bearing } from '../actors/greatSword';
import type { SceneSystem } from '../contracts';
import { longCut } from './cuts';
import type { Kit } from './kit';
import { clamp01, easeOut, hash, lerp, rand, smooth } from './math';
import { Pen } from './pens';
import { Phantoms } from './phantoms';
import { COLORS } from './shading';
import { scaledCount, type SparkRecipe } from './sparks';
import { mirror } from './stamps';
import { STROKE } from './strokes';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const TAU = Math.PI * 2;
/** Swords for every beat of the rain, on a fast machine. */
const PER_BEAT = 27;
const { beats, every, from: STARTS } = MYRIAD.rain;
/** Where the point of a sword of light is, before its size. */
const TIP = 1.46;

/** All of them have the one shape in the model of the great sword, and it counts as the first family. */
const ONLY = 'slash';

/** They come up one after the other, from as deep as they are long, and take this many seconds to their place. */
const RISE = { from: 0.1, spread: 0.55, takes: 0.62, depth: 1.9 };
/** Rings that turn against each other: how wide, how high, how fast. */
const RINGS = [
  { radius: 2.6, height: 5.1, spin: 0.95 },
  { radius: 4.3, height: 4.2, spin: -0.7 },
  { radius: 6, height: 3.2, spin: 0.5 },
] as const;
/** Seconds before it leaves in which a sword turns to its prey and draws back, and those of its flight. */
const AIM = 0.26;
const FLIGHT = 0.22;
/** They fly in an arc and come down steeply: this share of the way to the spot is behind them where it bends. */
const BEND = { ahead: 0.72, lift: 0.9 };
/** The last of a beat strikes this much later than the first. */
const RAGGED = 0.12;
/** How far round its prey it may come down, how deep it sinks, and how far out the pond is hit where there is no prey. */
const STRIKE = { around: 1.1, buried: 0.3, lone: [2.5, 11] } as const;
/** One in so many falls on the open water. */
const ASTRAY = 4;
/** They leave one after the other for the great one, and wind round it on their way. */
const STREAM = { spread: 0.17, takes: 0.42, winds: 2.6, height: 5.4 };

/** The great sword: how large, how high its point hangs, how long it takes to form, draw back and fall, how deep it sinks and how long it stands. */
const GREAT = { size: 4.5, hangs: 2.7, forms: 0.42, draws: 0.9, drop: 0.15, sinks: 1.05, stands: 1.15, goes: 0.6 };

/** The ink of its fall: how high the column begins, half its width and the seconds it stays; for the radius of the blow, how wide the crowns of water are, how wide the ink runs and how long the cracks are. */
const COLUMN = { from: 13, width: 1.5, life: 0.75 };
const INKED = { crowns: [1.5, 1.05], swirl: 2.5, veins: 11, reach: [0.8, 1.35] } as const;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.8], size: [0.03, 0.075], speed: [0.6, 2.6], spread: 0.6, lift: [2.4, 5.4], scatter: 0.3, drag: 0.4, gravity: 13, glow: 0.9, cover: 0.45 };
const CHIPS: SparkRecipe = { kind: 'spark', life: [0.14, 0.34], size: [0.045, 0.09], speed: [2, 7], spread: 0.8, lift: [1.5, 5], drag: 3.5, gravity: 9, glow: 2.2, cover: 0.45 };
const FOUNTAIN: SparkRecipe = { kind: 'drop', life: [0.6, 1.3], size: [0.045, 0.12], speed: [3, 11], spread: 1, lift: [5, 13], scatter: 1.2, drag: 0.6, gravity: 15, glow: 1, cover: 0.5 };
const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.25, 0.6], size: [0.08, 0.17], speed: [9, 24], spread: 1, lift: [1, 9], scatter: 0.6, drag: 4, gravity: 6, glow: 2.8, cover: 0.5 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.8, 1.9], size: [0.05, 0.11], speed: [0.4, 2.6], spread: 1, lift: [0.8, 3.6], scatter: 1, drag: 1.2, gravity: -0.8, glow: 2.2, cover: 0.4 };

/** What a sword does not lose from frame to frame. */
interface Sword {
  beat: number;
  ring: (typeof RINGS)[number];
  angle: number;
  size: number;
  /** Seconds since he raised his hand at which it leaves the water, its ring, and the ground. */
  born: number;
  leaves: number;
  returns: number;
  /** Where it strikes, and from where it comes. Known once it aims. */
  aimed: boolean;
  struck: boolean;
  readonly spot: Vector3;
  readonly start: Vector3;
  /** Where its way bends down. */
  readonly bend: Vector3;
}

export function createMyriad(kit: Kit): SceneSystem {
  const { clear, ctx, clock, uniforms, walls, marks, glints, seals, sparks, stamps, strokes, debris } = kit;
  const { camera, env, quality } = ctx;
  const count = scaledCount(PER_BEAT, 0.4 + 0.6 * quality.particles) * beats;
  const host = new Phantoms(ctx, uniforms, { name: 'myriad', model: 'onesword', left: 1, shown: count });
  const great = new GreatSword(ctx);
  /** The great sword comes down in a column of ink. */
  const column = new Pen(clear, { style: STROKE.fall, tint: COLORS.soul, strength: 0.75, life: COLUMN.life, facing: COLUMN.width, front: 0.6, seed: 0.41 }, 0.5);
  let falling = false;
  let rehearsed = false;
  /** Seconds since he raised his hand; past the end of everything while there is nothing to see. */
  let since = 1e6;
  let began = -1e6;
  /** Where he stands, and where the great sword comes down. */
  const heart = new Vector3();
  const place = new Vector3();

  const swords: Sword[] = Array.from({ length: count }, (_, i) => {
    const beat = i % beats;
    const k = Math.floor(i / beats);
    return {
      beat,
      ring: RINGS[k % RINGS.length],
      angle: 0,
      size: 1,
      born: 0,
      leaves: STARTS + beat * every - FLIGHT + (RAGGED * k * beats) / count,
      returns: MYRIAD.gathers + STREAM.spread * hash(i * 1.7),
      aimed: false,
      struck: false,
      spot: new Vector3(),
      start: new Vector3(),
      bend: new Vector3(),
    };
  });

  const grip = new Vector3();
  const next = new Vector3();
  const along = new Vector3();
  const to = new Vector3();
  const side = new Vector3();
  const view = new Vector3();
  const bearing: Bearing = { x: 0, y: 0, z: 0, size: GREAT.size, here: 0, glow: 1, flame: 0, heat: 0, whirl: 0 };

  /** Where a sword hangs in its ring at a time. */
  const hang = (s: Sword, t: number, out: Vector3) => {
    const angle = s.angle + s.ring.spin * t;
    return out.set(heart.x + Math.sin(angle) * s.ring.radius, s.ring.height + 0.12 * Math.sin(t * 2.6 + s.angle * 3), heart.z + Math.cos(angle) * s.ring.radius);
  };

  const begin = ({ x, z }: Event<'myriad'>) => {
    began = clock.now;
    heart.set(x, 0, z);
    place.copy(heart);
    swords.forEach((s, i) => {
      const nth = Math.floor(i / beats / RINGS.length) + (s.beat * RINGS.length) / count;
      s.angle = nth * TAU * 0.618034 * 3 + rand(0, 0.12);
      s.size = rand(0.85, 1.15);
      s.born = RISE.from + RISE.spread * Math.random();
      s.aimed = s.struck = false;
    });
    const ring = marks.add('ring', clock.now, 0.7, x, z, 6.4);
    ring.from = 0.4;
    ring.line = 0.16;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.8;
    ring.cover = 0.25;
    env.flash(x, 1.2, z, COLORS.soul, 1.6, 0.7, 7);
  };

  const rise = ({ x, z }: Event<'myriadRise'>) => {
    crown(x, z, 1.4, 1.5, 0.6, 0);
    crown(x, z, 4.6, 1.1, 0.8, 0.05);
    const star = glints.add('star', clock.now, 0.45, x, 2.75, z, 2.6);
    star.tint.copy(COLORS.soul);
    star.power = 1.5;
    star.pull = 1;
    env.flash(x, 3.5, z, COLORS.soul, 2.2, 1.6, 10);
  };

  const crown = (x: number, z: number, radius: number, height: number, life: number, delay: number) => {
    const wall = walls.add('crown', clock.now, life, x, 0, z);
    wall.born += delay;
    wall.from = radius * 0.5;
    wall.to = radius * 1.25;
    wall.height = height;
    wall.lean = 0.45;
    wall.tint.copy(COLORS.slash);
    wall.power = 0.85;
    wall.cover = 0.5;
  };

  const fall = ({ x, z, radius }: Event<'myriadFall'>) => {
    const { now } = clock;
    const ring = marks.add('ring', now, 0.95, x, z, radius * 1.9);
    ring.from = 0.8;
    ring.line = 0.16;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.9;
    ring.cover = 0.35;
    const stamp = seals.stamp(now, 1.9, x, z, radius * 1.25);
    stamp.tint.copy(COLORS.soul);
    stamp.power = 0.8;
    stamp.cover = 0.4;
    ink(x, z, radius);
    // The blow runs through the pond in every direction.
    const first = rand(0, TAU);
    for (let k = 0; k < 7; k++) {
      const facing = first + ((k + rand(-0.25, 0.25)) / 7) * TAU;
      longCut(kit, { x: x + Math.sin(facing) * 0.6, z: z + Math.cos(facing) * 0.6, facing, length: radius * rand(0.8, 1.3), delay: 0.02 * k, weight: 0.8, tint: COLORS.soul });
    }
    sparks.burst(FOUNTAIN, 90, x, 0.1, z, 0, 1, 0, COLORS.slash);
    sparks.burst(NEEDLES, 60, x, 0.4, z, 0, 0.6, 0, COLORS.soul);
    sparks.burst(MOTES, 40, x, 0.6, z, 0, 0.8, 0, COLORS.soul, 1.2, 0.05);
    debris.burst(26, x, z, radius * 0.7, 8);
    env.flash(x, 2.2, z, COLORS.soul, 3, 0.9, 15);
  };

  /** Ink runs round the place, light breaks out of the cracks, and the pond stands up in crowns. */
  const ink = (x: number, z: number, radius: number) => {
    const { now } = clock;
    const turn = rand(0, TAU);
    const swirl = stamps.add('swirl', now, 1.5, x, 0.05, z, radius * INKED.swirl);
    swirl.faces = false;
    swirl.print.flat = true;
    swirl.print.way.set(Math.cos(turn), 0, Math.sin(turn));
    swirl.starts = 0.4;
    swirl.grows = 0.22;
    swirl.wears = 0.4;
    swirl.seams = 1;
    swirl.near = 0.5;
    swirl.print.tint.copy(COLORS.soul);
    for (let i = 0; i < INKED.veins; i++) {
      const angle = turn + ((i + rand(-0.3, 0.3)) / INKED.veins) * TAU;
      const vein = stamps.add('vein', now, 1.3, x, 0.055, z, radius * rand(INKED.reach[0], INKED.reach[1]));
      vein.faces = false;
      vein.print.flat = true;
      vein.print.root = 0.03;
      vein.print.hand = i % 2 ? 1 : -1;
      vein.print.way.set(Math.cos(angle), 0, Math.sin(angle));
      vein.starts = 0.3;
      vein.grows = 0.14;
      vein.wears = 0.5;
      vein.cover = 0.6;
      vein.fill = 2.4;
      vein.cools = 2;
      vein.near = 0.6;
      vein.print.tint.copy(COLORS.soul);
    }
    INKED.crowns.forEach((wide, i) => {
      const wave = stamps.add('crown', now + i * 0.06, 0.95, x, 0.02, z, radius * wide);
      wave.stands = 0.605;
      wave.print.hand = -1;
      wave.starts = 0.25;
      wave.grows = 0.2;
      wave.wears = 0.3;
      wave.seams = 1.5;
      wave.fill = 0.2;
      wave.near = 0.4;
      wave.print.tint.copy(COLORS.soul);
      if (i) mirror(wave);
    });
  };

  /** Shares the swords of a beat out among those whom it strikes. */
  const aim = (beat: number, { enemies }: Readonly<SimState>) => {
    const prey = enemies.filter((enemy) => (enemy.id + beat) % 2 === 0 && isHittable(enemy as Enemy) && Math.hypot(enemy.x - heart.x, enemy.z - heart.z) - enemy.radius < MYRIAD.rain.reach);
    let nth = Math.floor(rand(0, prey.length));
    let k = 0;
    for (const s of swords) {
      if (s.beat !== beat) continue;
      const angle = rand(0, TAU);
      const goal = prey.length > 0 && k++ % ASTRAY !== 0 ? prey[nth++ % prey.length] : null;
      const far = goal ? goal.radius * 0.6 + STRIKE.around * Math.sqrt(Math.random()) : rand(STRIKE.lone[0], STRIKE.lone[1]);
      s.spot.set((goal ?? heart).x + Math.sin(angle) * far, 0, (goal ?? heart).z + Math.cos(angle) * far);
      s.aimed = true;
      hang(s, s.leaves, s.start);
      // From here on this is where its point is.
      s.start.y += 0.3;
      s.bend.lerpVectors(s.start, s.spot, BEND.ahead).setY(s.start.y + BEND.lift);
    }
  };

  /** Draws one sword as it is `t` seconds after he raised his hand. */
  const show = (s: Sword) => {
    const t = since;
    if (t < s.born) return;
    let power = 0.8;
    let gone = 0;
    if (t < s.leaves) {
      hang(s, t, grip);
      along.set(0, 1, 0);
      const up = (t - s.born) / RISE.takes;
      if (up < 1) {
        // Out of the water beneath its place, point first.
        grip.y = lerp(-RISE.depth, grip.y, easeOut(up, 2.4));
        power = lerp(1.7, 0.8, clamp01(up));
        gone = 0.55 * (1 - smooth(0, 0.6, up));
      }
      if (s.aimed) {
        const turned = smooth(s.leaves - AIM, s.leaves, t);
        to.subVectors(s.bend, s.start).normalize();
        along.lerp(to, turned);
        // Straight down is the opposite of up: past the middle there would be no direction left.
        if (along.lengthSq() < 0.05) along.set(to.x || 1, 0, to.z);
        along.normalize();
        // It turns about its middle and ends with its point where the flight begins.
        grip.addScaledVector(along, -TIP * 0.5 * s.size * turned).addScaledVector(to, -0.5 * Math.sin(Math.PI * turned));
        grip.y += TIP * 0.5 * s.size * turned * (1 - turned);
        power = lerp(power, 1.4, turned);
      }
    } else if (t < s.returns) {
      const flown = (t - s.leaves) / FLIGHT;
      if (flown < 1) {
        const run = flown * (0.55 + 0.45 * flown);
        const rest = 1 - run;
        // A parabola, and the way it looks.
        next.copy(s.start).multiplyScalar(rest * rest).addScaledVector(s.bend, 2 * run * rest).addScaledVector(s.spot, run * run);
        along.subVectors(s.bend, s.start).multiplyScalar(rest).addScaledVector(to.subVectors(s.spot, s.bend), run).normalize();
        grip.copy(next).addScaledVector(along, -TIP * s.size * lerp(0.5, 1, run));
        power = 1.7;
      } else {
        along.subVectors(s.spot, s.bend).normalize();
        to.copy(s.spot).addScaledVector(along, STRIKE.buried - TIP * s.size);
        if (!s.struck) land(s);
        // It quivers in the ground, and its light sinks.
        const age = t - s.leaves - FLIGHT;
        grip.copy(to);
        along.x += 0.09 * Math.exp(-age * 9) * Math.sin(age * 70);
        along.normalize();
        power = 0.62 + 1.1 * Math.exp(-age * 8);
      }
    } else {
      const way = (t - s.returns) / STREAM.takes;
      if (way >= 1) return;
      stream(s, way, grip);
      stream(s, Math.min(1, way + 0.03), next);
      along.subVectors(next, grip).normalize();
      power = lerp(0.9, 1.1, way);
      gone = smooth(0.72, 1, way);
    }
    side.crossVectors(along, view.subVectors(camera.position, grip)).normalize();
    host.show(ONLY, grip, along, side, s.size, COLORS.soul, power, 0.3 * Math.min(1, power), gone);
  };

  /** On the way from where it stuck into the body of the great one, winding round it. */
  const stream = (s: Sword, way: number, out: Vector3) => {
    const dx = s.spot.x - place.x;
    const dz = s.spot.z - place.z;
    const run = way * way * (3 - 2 * way);
    const radius = Math.hypot(dx, dz) * (1 - run) ** 1.3;
    const angle = Math.atan2(dx, dz) + STREAM.winds * run * (s.beat % 2 ? 1 : -1);
    return out.set(place.x + Math.sin(angle) * radius, lerp(0.4, STREAM.height + s.size * 2, run ** 0.8), place.z + Math.cos(angle) * radius);
  };

  const land = (s: Sword) => {
    s.struck = true;
    const { x, z } = s.spot;
    sparks.burst(SPRAY, 3, x, 0.02, z, 0, 0.8, 0, COLORS.slash);
    sparks.burst(CHIPS, 2, x, 0.15, z, 0, 0.7, 0, COLORS.soul);
  };

  const raise = (dt: number) => {
    const t = since;
    const { falls } = MYRIAD;
    const forms = falls - GREAT.drop - GREAT.forms - 0.06;
    if (t < forms || t > falls + GREAT.stands + GREAT.goes) {
      falling = false;
      return great.hide();
    }
    const born = clamp01((t - forms) / GREAT.forms);
    const drop = clamp01((t - falls + GREAT.drop) / GREAT.drop);
    const left = clamp01((t - falls - GREAT.stands) / GREAT.goes);
    const after = Math.max(0, t - falls);
    bearing.x = place.x;
    bearing.z = place.z;
    // It draws back before it falls, and shudders where it stands.
    bearing.y = t < falls ? lerp(GREAT.hangs + GREAT.draws * smooth(0.4, 1, born), -GREAT.sinks, drop * drop) : -GREAT.sinks + 0.05 * Math.exp(-after * 7) * Math.sin(after * 60);
    bearing.size = GREAT.size * (0.72 + 0.28 * easeOut(born, 2));
    bearing.here = Math.min(born ** 0.7, 1 - left);
    bearing.glow = 1.8 + 1.6 * Math.exp(-after * 3.4) * (t < falls ? 0.5 : 1);
    bearing.flame = t < falls ? 0.25 + 0.4 * drop : 0.5 * Math.exp(-after * 3);
    // It comes out of the light white-hot, and is black steel from then on.
    bearing.heat = 1.6 * (1 - smooth(0.3, 0.75, born)) + 0.3 * (t < falls ? 0 : Math.exp(-after * 9));
    bearing.whirl = 1 - smooth(0, 0.7, after);
    great.show(dt, bearing);
    if (drop > 0 && t < falls + 0.05) {
      if (!falling) column.begin(COLUMN.from);
      falling = true;
      // A little behind it, so that the steel lies on the ink.
      next.copy(camera.position).sub(place).setY(0).normalize().multiplyScalar(-0.8).add(place);
      next.y = COLUMN.from * (1 - drop);
      column.trail.record(clock.now, next, next);
    }
    if (falling) column.draw(strokes, clock.now, camera.position);
    if (left > 0 && dt > 0) sparks.burst(MOTES, 2, place.x, rand(0.5, 7), place.z, 0, 0.5, 0, COLORS.soul);
  };

  return {
    name: 'vfx.myriad',
    onEvent(event) {
      switch (event.type) {
        case 'runStart':
          began = -1e6;
          return;
        case 'myriad':
          return begin(event);
        case 'myriadRise':
          return rise(event);
        case 'myriadFall':
          return fall(event);
        default:
      }
    },
    update({ simDt }, sim) {
      if (!rehearsed) {
        // The great sword is there in the first frame, behind the loading screen.
        rehearsed = true;
        host.flush(clock.now);
        return;
      }
      const { myriad } = sim;
      since = clock.now - began;
      if (since < MYRIAD.falls + GREAT.stands + GREAT.goes + 0.1) {
        if (myriad.active && myriad.time >= MYRIAD.gathers) place.set(myriad.x, 0, myriad.z);
        for (let beat = 0; beat < beats; beat++) {
          const first = STARTS + beat * every - FLIGHT - AIM;
          if (since >= first && since < MYRIAD.gathers && !swords[beat].aimed) aim(beat, sim);
        }
        for (const s of swords) show(s);
        const { ends, falls, gathers, great: blow, rises } = MYRIAD;
        if (since < ends) {
          const open = smooth(0.05, rises, since) + smooth(gathers, gathers + 0.7, since);
          seals.show(heart.x, 0.05, heart.z, 6.1, 0, Math.PI / 2, since * 0.55, open, COLORS.soul, 0.78 - 0.33 * smooth(STARTS, STARTS + 0.4, since), 0.22);
        }
        if (since > gathers && since < falls) {
          const open = smooth(gathers, falls - 0.25, since);
          seals.show(place.x, 0.06, place.z, blow.radius, 0, Math.PI / 2, -since * 1.4, open, COLORS.soul, 0.9 + 0.5 * open, 0.4);
        }
      }
      raise(simDt);
      host.flush(clock.now);
    },
    dispose() {
      host.dispose();
      great.dispose();
    },
  };
}
