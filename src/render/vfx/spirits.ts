/**
 * Three spirits. When a blade comes to the last tier, the creature that lives in it rises out of the pond in strokes of the
 * brush: the Lac bird opens its wings and beats them once, the river dragon winds itself up and coils, the golden turtle lifts
 * the ground with a mountain on its back. Then it goes into its blade. With every power that blade sets loose later on, the
 * same creature is there for a moment, much smaller, where it strikes.
 *
 * It stands behind him, all of it lies beneath the warnings, and before whoever winds up it gives way like any other stroke.
 */
import { CatmullRomCurve3, Vector3 } from 'three';
import type { BladeArchetype } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS } from '../palette';
import { POINT } from './bites';
import { AGAPE, newPrint } from './inks';
import type { Kit } from './kit';
import { clamp01, easeOut, hash, lerp, rand, smooth } from './math';
import { Pool, progress, type Timed } from './pool';
import { RUNG } from './ribbons';
import { STROKE, VIOLET } from './strokes';
import { Trail, type Sway, type TrailLook } from './trail';

/** The first of a family, further ones, and those that come with a blow: seconds, size as a share, and metres behind the place they belong to. */
const COMES = {
  first: { life: 1.6, size: 1, behind: 2 },
  again: { life: 1.2, size: 0.62, behind: 1.6 },
  strikes: { life: 0.6, size: 0.36, behind: 0.5 },
} as const;
/** Shares of that time: until it is up, and from when on it goes. */
const UP = 0.19;
const GOES = 0.69;
/** In danger there is so much less of it. */
const DANGER = 0.4;
/** All of them end this small in their blade. */
const ENDS = 0.1;

/** Metres on the picture, of which there are a good four between his back and the upper edge. Height and width of the bird's body, and where its shoulders are on that, from the left and from the top. */
const BIRD = { high: 3.3, wide: 0.642, shoulder: [0.64, 0.4] } as const;
/** Of a wing, for the height of the body: its height, its width, where its shoulder is, and how much smaller the far one is. */
const WING = { high: 0.98, wide: 0.71, shoulder: [0.98, 0.87], far: 0.9 } as const;
/** Radians by which a wing is turned downwards: folded, lifted for the beat, and at its end. */
const FOLDED = 1.25;
const LIFTED = -0.24;
const BEATEN = 0.72;

const TURTLE = { wide: 6.3, high: 0.665, sinks: 0.05, bows: 0.13 };

/** The way of the dragon on the picture, to the right and up, from the pond to the top of its coil; from there it goes to its blade. It turns to the right all along, so that its back is always outside. */
const WINDS = [[3.9, -1.4], [3.2, 0.3], [0.8, 0.7], [-1.9, 0.9], [-3, 2.1], [-1.9, 3.3], [0.6, 3.5], [2.6, 2.9], [2.4, 1.7]] as const;
/** Its size next to one that flies with a sword, half the width of its body, its head, and the metres it is long. */
const DRAGON = { grown: 1.9, width: 0.25, head: 1.15, long: 11, sways: 0.15, wave: 1.1 };
/** Points along it, and the seconds that lie between two of them for the brush. */
const POINTS = 44;
const APART = 0.012;

interface Spirit extends Timed {
  family: BladeArchetype;
  /** Where it comes out of the pond, and the blade it goes into, or nothing. */
  readonly at: Vector3;
  into: Vector3 | undefined;
  size: number;
  seed: number;
  /** What it does only once has been done. */
  beaten: boolean;
  readonly trail: Trail;
}

export function createSpirits(kit: Kit): SceneSystem {
  const { blades, clear, clock, ctx, inks, stamps, strokes } = kit;
  const { anchors, camera, env } = ctx;
  const pool = new Pool<Spirit>(5, () => ({ born: 0, life: 1, family: 'slash', at: new Vector3(), into: undefined, size: 1, seed: 0, beaten: false, trail: new Trail(POINTS + 4) }));
  const body = newPrint('bird');
  const wing = newPrint('wing');
  const turtle = newPrint('turtle');
  const head = newPrint('head');
  const bolt = newPrint('vein');
  head.root = POINT;
  bolt.root = 0.03;
  /** The axes of the picture, and level away from the eye. */
  const right = new Vector3();
  const up = new Vector3();
  const away = new Vector3();
  const spot = new Vector3();
  const joint = new Vector3();
  const base = new Vector3();
  const heading = new Vector3();
  const along = new Vector3();
  const curve = new CatmullRomCurve3(Array.from({ length: WINDS.length + 2 }, () => new Vector3()), false, 'centripetal');
  curve.arcLengthDivisions = 90;
  let sized = 1;
  let shown = 1;
  const sway: Sway = { wide: 0, long: 1, begins: 0, tail: 1, front: 0, crest: new Vector3() };
  const look: TrailLook = {
    style: STROKE.body, tint: FAMILY_COLORS.pierce, fades: VIOLET, strength: 1, life: 1, facing: 0, opens: 0, steps: 1, seed: 0, sway,
    veil: (rung) => {
      clear.veil(rung, 0.4, look.facing);
      rung[RUNG.ink] *= shown;
      rung[RUNG.along] /= sized;
    },
  };

  /** To the right and up from a place on the picture. */
  const put = (out: Vector3, from: Vector3, x: number, y: number): Vector3 => out.copy(from).addScaledVector(right, x).addScaledVector(up, y);
  /** A way across the picture. */
  const turn = (out: Vector3, x: number, y: number): Vector3 => out.copy(right).multiplyScalar(x).addScaledVector(up, y);

  const rouse = (family: BladeArchetype, { behind, life, size }: (typeof COMES)[keyof typeof COMES], x: number, z: number, into: Vector3 | undefined): void => {
    const { now } = clock;
    away.setFromMatrixColumn(camera.matrixWorld, 2).negate().setY(0).normalize();
    const spirit = pool.take(now, life);
    Object.assign(spirit, { family, into, size, seed: Math.random(), beaten: false });
    spirit.at.set(x, 0, z).addScaledVector(away, behind);
    // Water and stone leap up where it comes through.
    const tint = FAMILY_COLORS[family];
    const wide = family === 'crush' ? 1.5 : 1;
    for (let i = 0; i < (size > 0.5 ? 3 : 1); i++) {
      const aside = i === 0 ? 0 : (i === 1 ? -1 : 1) * 2.1 * size * wide;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      // The outer ones stand nearer to the eye, so that the three do not share one line.
      put(spot, spirit.at, aside, 0).addScaledVector(away, i === 0 ? 0 : -0.7 * size);
      const crown = stamps.add('crown', now + i * 0.05, 0.75 * (size > 0.5 ? 1 : 0.7), spot.x, 0.03, spot.z, (i ? 2.6 : 4) * size * wide);
      crown.stands = 0.605;
      crown.print.hand = -1;
      crown.starts = 0.25;
      crown.grows = 0.2;
      crown.wears = 0.35;
      crown.seams = 1.2;
      crown.fill = 0.2;
      crown.near = 0.4;
      crown.print.tint.copy(tint);
    }
    if (size > 0.5) env.flash(spirit.at.x, 2 * size, spirit.at.z, tint, 1.7 * size, life * 0.6, 9 * size);
  };

  /** Seen from here on, what a picture has of ink and of light. */
  const lay = (print: typeof body, share: number, cover: number, seams: number, fill: number): void => {
    print.cover = cover * shown;
    print.seams = seams;
    print.fill = fill;
    print.worn = env.glareScale === 0 ? 0 : smooth(0.86, 1, share);
    clear.dim(print, 0.6);
    inks.draw(print);
  };

  /** Where the whole of it is: at its place, and in the end on its way into the blade. Returns how large it is. */
  const settle = ({ at, into, size }: Spirit, share: number, lifts: number): number => {
    const goes = smooth(GOES, 1, share);
    put(base, at, 0, lifts * size);
    if (!into) return size;
    base.lerp(into, goes * goes);
    return size * lerp(1, ENDS, goes);
  };

  const drawBird = (spirit: Spirit, share: number): void => {
    const { family, seed, size: whole } = spirit;
    const rise = easeOut(share / UP);
    const size = settle(spirit, share, lerp(-BIRD.high, 0.3, rise) + (spirit.into ? 0 : 1.6 * smooth(GOES, 1, share)));
    const high = BIRD.high * size;
    const wide = BIRD.wide * high;
    const tint = FAMILY_COLORS[family];
    const lit = 1.3 + 0.9 * Math.exp(-6 * Math.abs(share - 0.46));
    put(body.at, base, 0, high / 2);
    put(joint, body.at, (BIRD.shoulder[0] - 0.5) * wide, (0.5 - BIRD.shoulder[1]) * high);
    // Open, up for the beat, down with it, and open again before they fold.
    const opens = lerp(FOLDED, LIFTED, smooth(0.06, 0.34, share));
    const angle = share < 0.36 ? opens : share < 0.52 ? lerp(LIFTED, BEATEN, smooth(0.36, 0.5, share)) : lerp(lerp(BEATEN, 0, smooth(0.52, 0.68, share)), FOLDED, smooth(GOES, 0.95, share));
    for (const side of [1, -1]) {
      const large = WING.high * high * (side < 0 ? WING.far : 1);
      wing.size = (WING.wide / WING.high) * large * lerp(0.55, 1, smooth(0.03, 0.3, share));
      const tall = wing.size * (WING.high / WING.wide);
      const x = (0.5 - WING.shoulder[0]) * wing.size;
      const y = (WING.shoulder[1] - 0.5) * tall;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      put(wing.at, joint, side * (x * cos - y * sin), x * sin + y * cos);
      turn(wing.way, side * cos, sin);
      // The other one is the same picture seen from behind.
      wing.hand = -side;
      wing.tint.copy(tint);
      wing.seed = seed + side * 0.2;
      lay(wing, share, 0.92, lit, 0.05);
    }
    body.way.copy(right);
    body.hand = -1;
    body.size = wide;
    body.tint.copy(tint);
    body.seed = seed;
    lay(body, share, 0.95, lit, 0.06);
    if (spirit.beaten || share < 0.44 || env.glareScale === 0) return;
    spirit.beaten = true;
    // The beat of its wings lets feathers fly.
    for (let i = 0; i < (whole > 0.5 ? 14 : 5); i++) {
      const side = i % 2 ? 1 : -1;
      put(spot, joint, side * rand(0.4, 1.7) * high * 0.4, rand(-0.1, 0.5) * high * 0.6);
      const feather = stamps.add((['plume', 'curl', 'quill'] as const)[i % 3], clock.now, rand(0.6, 1.1), spot.x, spot.y, spot.z, rand(0.55, 1) * Math.max(0.6, size));
      turn(feather.drift, side * rand(1, 5) * whole, rand(-1.5, 2.4) * whole);
      feather.drag = 2.4;
      feather.sinks = rand(0.6, 1.4);
      feather.turn = rand(0, 6.28);
      feather.spin = rand(-3, 3);
      feather.seams = 1.2;
      feather.fill = 0.12;
      feather.print.tint.copy(tint);
    }
  };

  const drawTurtle = (spirit: Spirit, share: number): void => {
    const { family, seed } = spirit;
    const rise = easeOut(share / (UP * 1.5), 2.4);
    const high = TURTLE.wide * TURTLE.high;
    const size = settle(spirit, share, lerp(-high, -TURTLE.sinks * high, rise) - (spirit.into ? 0 : high * smooth(GOES, 1, share)));
    // It comes with its head bowed and raises it, and the ground trembles under it.
    const bows = lerp(-TURTLE.bows, TURTLE.bows * 0.35, smooth(0.1, 0.5, share));
    const trembles = env.glareScale === 0 ? 0 : 0.05 * Math.sin(share * 90) * (1 - rise);
    turtle.size = TURTLE.wide * size;
    put(turtle.at, base, trembles, (high * size) / 2);
    turn(turtle.way, Math.cos(bows), Math.sin(bows));
    turtle.hand = -1;
    turtle.tint.copy(FAMILY_COLORS[family]);
    turtle.seed = seed;
    lay(turtle, share, 0.94, 0.9 + 0.8 * Math.exp(-7 * Math.abs(share - 0.42)), 0.02);
  };

  const drawDragon = (spirit: Spirit, share: number, now: number): void => {
    const { at, into, seed, size, trail } = spirit;
    sized = size * DRAGON.grown;
    const { points } = curve;
    WINDS.forEach(([x, y], i) => void put(points[i], at, x * size, y * size));
    const last = points[WINDS.length - 1];
    if (into) {
      points[WINDS.length].copy(last).lerp(into, 0.55).addScaledVector(right, 0.25 * size);
      points[WINDS.length + 1].copy(into);
    } else {
      // Without a blade it goes back into the ground that was struck.
      put(points[WINDS.length], at, 0.6 * size, 1 * size);
      put(points[WINDS.length + 1], at, 0, -0.8 * size);
    }
    curve.updateArcLengths();
    const whole = curve.getLength();
    // Fast out of the water, slower round its coil, and fast again into its blade.
    const coil = 0.8;
    const run = share < GOES ? coil * (1 - (1 - share / GOES) ** 1.7) : lerp(coil, 1, smooth(GOES, 0.9, share));
    const front = run * whole;
    const long = Math.min(front, DRAGON.long * size) * (1 - smooth(GOES + 0.1, 1, share));
    if (long < 0.2) return;
    trail.clear(front - long);
    for (let i = 0; i <= POINTS; i++) {
      curve.getPointAt(clamp01((front - long * (1 - i / POINTS)) / whole), spot);
      trail.record(now - (POINTS - i) * APART, spot, spot);
    }
    curve.getTangentAt(clamp01(run), heading);
    const x = heading.dot(right);
    const y = heading.dot(up);
    turn(along, x, y).normalize();
    // Its back is on the left of its way.
    turn(sway.crest, -y, x).normalize();
    sway.wide = DRAGON.sways * sized;
    sway.long = DRAGON.wave * sized;
    sway.begins = 0.9 * sized;
    sway.tail = 1.8 * sized;
    look.facing = DRAGON.width * sized;
    look.life = POINTS * APART * 2.2;
    look.seed = seed;
    look.strength = Math.min(clear.light, 1.5);
    trail.draw(strokes, now, camera.position, look);
    const leaves = smooth(0.84, 0.94, share);
    if (leaves === 1) return;
    curve.getPointAt(clamp01(run), head.at);
    head.way.copy(along);
    head.hand = -1;
    head.size = DRAGON.head * sized * (1 - 0.7 * leaves);
    head.shut = lerp(0.8, AGAPE, smooth(0.2, 0.45, share)) * (1 - smooth(GOES, 0.85, share));
    head.tint.copy(FAMILY_COLORS.pierce);
    head.seed = seed;
    lay(head, share, 0.95, 1.9, 0);
    // Lightning round its head while it coils.
    const beat = Math.floor(share * 26);
    if (share < 0.3 || share > GOES || env.glareScale === 0 || beat % 3 === 2 || clear.calm < 0.5) return;
    for (let i = 0; i < 4; i++) {
      const chance = hash(seed * 90 + beat * 7 + i);
      const angle = ((i + chance) / 4) * Math.PI * 2;
      bolt.at.copy(head.at);
      turn(bolt.way, Math.cos(angle), Math.sin(angle));
      bolt.size = sized * lerp(0.7, 1.4, hash(chance * 31));
      bolt.tint.copy(beat % 2 ? VIOLET : FAMILY_COLORS.pierce);
      bolt.seed = chance;
      lay(bolt, 0, 0.4, 0, 1.6);
    }
  };

  /** Those who awoke this frame. They have a pose only once the poses were refreshed. */
  const waking: { bladeId: number; family: BladeArchetype; first: boolean }[] = [];

  return {
    name: 'vfx.spirits',
    onEvent(event) {
      if (event.type === 'runStart') {
        waking.length = 0;
        for (const spirit of pool.items) spirit.life = 0;
      } else if (event.type === 'awaken') waking.push(event);
      else if (event.type === 'relic') rouse(event.family, COMES.strikes, event.x, event.z, undefined);
    },
    update() {
      const { now } = clock;
      const { root } = anchors;
      for (const { bladeId, family, first } of waking) rouse(family, first ? COMES.first : COMES.again, root.x, root.z, blades.find(bladeId)?.middle);
      waking.length = 0;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      for (const spirit of pool.items) {
        const passed = progress(spirit, now);
        if (passed < 0) continue;
        // For eyes that bear no motion it only comes and goes, as it is at its best.
        const still = env.glareScale === 0;
        const share = still ? 0.6 : passed;
        shown = lerp(DANGER, 1, clear.calm) * (still ? smooth(0, 0.2, passed) * (1 - smooth(0.75, 1, passed)) : 1);
        if (spirit.family === 'slash') drawBird(spirit, share);
        else if (spirit.family === 'crush') drawTurtle(spirit, share);
        else drawDragon(spirit, share, now);
      }
    },
    dispose() {},
  };
}
