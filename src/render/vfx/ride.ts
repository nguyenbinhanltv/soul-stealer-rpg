/** Ngự Kiếm Phi Hành: the light a blade gives off as he steps on to it, the stroke it writes across the pond, and what is left when he leaps off. */
import { Color, Vector3 } from 'three';
import { PLAYER, RIDE } from '../../game/config';
import type { BladeState, BladeTier, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';
import { Trail, type TrailLook } from './trail';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** The water parts to both sides of him, and closes behind. */
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.28, 0.6], size: [0.025, 0.06], speed: [2.2, 5], spread: 0.28, lift: [1.2, 3.4], scatter: 0.16, drag: 0.8, gravity: 13, glow: 0.95, cover: 0.45 };
const BURST: SparkRecipe = { ...SPRAY, speed: [3, 8], spread: 0.7, lift: [2, 5] };
const MIST: SparkRecipe = { kind: 'puff', life: [0.4, 0.8], size: [0.3, 0.55], speed: [0.4, 1.4], spread: 0.7, lift: [0.1, 0.6], scatter: 0.3, drag: 2.6, gravity: -0.1, glow: 0.9, cover: 0.26 };
const MOTES: SparkRecipe = { kind: 'spark', life: [0.2, 0.45], size: [0.05, 0.1], speed: [3, 8], spread: 0.35, lift: [0.2, 1.6], scatter: 0.2, drag: 3, gravity: 3, glow: 2, cover: 0.45 };
const MIST_COLOR = new Color('#cfdbe4');
/** Per second while he rides. */
const RATE = { spray: 110, mist: 16, motes: 26, wind: 9 };

/** Two dry strokes on the water, from the back of the blade outwards. */
const WAKE = { aside: 0.36, wide: 0.3, height: 0.07, life: 0.7, strength: 0.8 };
/** The wet one between them, that of the blade itself: half its width. It wears away like the body of a dragon. */
const TRACK = { half: 0.34, life: 0.55, strength: 1 };
/** Seconds from the leap until his feet touch the water. */
const LANDS = 0.32;

export function createRideEffects(kit: Kit): SceneSystem {
  const { ctx, clear, clock, strokes, walls, marks, glints, sparks } = kit;
  const { anchors, camera, env } = ctx;
  const tint = new Color();
  const look = (style: number, life: number, strength: number, seed: number): TrailLook => ({ style, tint, strength, life, facing: 0, opens: 0.2, steps: 3, seed, veil: (rung) => clear.veil(rung, 1) });
  const lines = [-1, 1].map((side) => ({ side, trail: new Trail(48), look: look(STROKE.hairs, WAKE.life, WAKE.strength, 0.3 + side * 0.17) }));
  const track = { trail: new Trail(48), look: look(STROKE.body, TRACK.life, TRACK.strength, 0.77) };
  const owed = { spray: 0, mist: 0, motes: 0, wind: 0 };
  const a = new Vector3();
  const b = new Vector3();
  let tier: BladeTier = 1;
  let landing = 0;
  const drawn = [...lines, track];

  const crown = (x: number, z: number, radius: number, height: number, power: number) => {
    const wall = walls.add('crown', clock.now, 0.42, x, 0, z);
    wall.from = radius * 0.5;
    wall.to = radius * 1.3;
    wall.height = height;
    wall.lean = 0.5;
    wall.tint.copy(COLORS.slash).lerp(COLORS.soul, 0.25);
    wall.power = power;
    wall.cover = 0.45;
  };

  const ripple = (x: number, z: number, radius: number, power: number) => {
    const ring = marks.add('ring', clock.now, 0.5, x, z, radius);
    ring.from = 0.3;
    ring.line = 0.16;
    ring.tint.copy(tint);
    ring.power = power;
    ring.cover = 0.2;
  };

  const flare = (x: number, y: number, z: number, size: number) => {
    const star = glints.add('star', clock.now, 0.22, x, y, z, size);
    star.tint.copy(tint);
    star.power = 1.3;
    star.heat = 0.7;
    star.turn = rand(-0.3, 0.3);
  };

  /** The water jumps as the blade takes his weight. */
  const mount = (e: Event<'rideStart'>, blade: BladeState | undefined) => {
    tier = blade?.tier ?? 1;
    tint.copy(FAMILY_COLORS[blade?.archetype ?? 'slash']);
    for (const { trail } of lines) trail.clear();
    track.trail.clear();
    crown(e.x, e.z, 0.8, 0.8, 0.95);
    ripple(e.x, e.z, 2.2, 0.8);
    flare(e.x, RIDE.height, e.z, 1.1);
    sparks.burst(BURST, 16, e.x, 0.05, e.z, -e.dirX, 0.4, -e.dirZ, COLORS.slash);
    sparks.burst(MOTES, 12, e.x, RIDE.height, e.z, -e.dirX, 0.2, -e.dirZ, tint);
    env.flash(e.x, 0.8, e.z, tint, 1.1, 0.35, 6);
  };

  /** The blade tears itself away from under him. */
  const leap = (e: Event<'rideEnd'>) => {
    landing = LANDS;
    ripple(e.x, e.z, 1.6, 0.6);
    if (!e.shoots) return;
    const x = e.x + e.dirX;
    const z = e.z + e.dirZ;
    flare(x, RIDE.height + 0.2, z, 1.35);
    sparks.burst(MOTES, 16, x, RIDE.height, z, e.dirX, 0.15, e.dirZ, tint, 1.2);
    sparks.burst(BURST, 12, e.x, 0.05, e.z, e.dirX, 0.4, e.dirZ, COLORS.slash);
    for (const side of [-1, 1]) {
      const cut = glints.add('cut', clock.now, 0.3, e.x + e.dirZ * side * 0.45, 0.5, e.z - e.dirX * side * 0.45, 0.1);
      cut.to.set(x + e.dirX * 4.5 + e.dirZ * side * 0.9, 0.7, z + e.dirZ * 4.5 - e.dirX * side * 0.9);
      cut.tint.copy(tint);
      cut.power = 1.1;
      cut.cover = 0.35;
    }
    env.flash(x, 0.9, z, tint, 1.3, 0.3, 7);
  };

  const due = (what: keyof typeof RATE, dt: number): number => {
    owed[what] += RATE[what] * dt;
    const count = Math.floor(owed[what]);
    owed[what] -= count;
    return count;
  };

  /** Everything that streams off him while he is on his way. */
  const stream = (dt: number, headX: number, headZ: number, lean: number) => {
    const { x, z } = anchors.root;
    const { now } = clock;
    const back = RIDE.length * RIDE.stands * 0.8;
    const tailX = x - headX * back;
    const tailZ = z - headZ * back;
    for (const { side, trail } of lines) {
      const near = WAKE.aside * side;
      const far = (WAKE.aside + WAKE.wide) * side;
      a.set(tailX + headZ * near, WAKE.height, tailZ - headX * near);
      b.set(tailX + headZ * far, WAKE.height, tailZ - headX * far);
      trail.record(now, a, b);
    }
    a.set(tailX + headZ * TRACK.half, WAKE.height, tailZ - headX * TRACK.half);
    b.set(tailX - headZ * TRACK.half, WAKE.height, tailZ + headX * TRACK.half);
    track.trail.record(now, a, b);
    marks.glow(x, z, 1.7, tint, 0.36 + 0.1 * TIER_GLOW[tier], 0.1);

    const noseX = x + headX * 0.7;
    const noseZ = z + headZ * 0.7;
    // He leans to his left when lean is positive, and there the blade cuts deeper.
    for (const side of [-1, 1]) {
      const count = due('spray', dt * (0.5 + 0.5 * side * lean));
      if (count) sparks.burst(SPRAY, count, noseX + headZ * side * 0.25, 0.04, noseZ - headX * side * 0.25, headZ * side - headX * 0.5, 0.25, -headX * side - headZ * 0.5, COLORS.slash, 1 + 0.4 * Math.abs(lean));
    }
    const mist = due('mist', dt);
    if (mist) sparks.burst(MIST, mist, tailX, 0.12, tailZ, -headX, 0.1, -headZ, MIST_COLOR);
    const motes = due('motes', dt);
    if (motes) sparks.burst(MOTES, motes, tailX, RIDE.height, tailZ, -headX, 0.1, -headZ, tint, 0.8);
    for (let i = due('wind', dt); i > 0; i--) {
      const aside = rand(0.6, 1.5) * (rand(-1, 1) < 0 ? -1 : 1);
      const height = rand(0.5, 1.9);
      const fromX = x + headX * 1.6 + headZ * aside;
      const fromZ = z + headZ * 1.6 - headX * aside;
      const cut = glints.add('cut', now, 0.26, fromX, height, fromZ, 0.035);
      cut.to.set(fromX - headX * 2.6, height, fromZ - headZ * 2.6);
      cut.tint.copy(COLORS.slash);
      cut.power = 0.5;
      cut.cover = 0.15;
    }
  };

  return {
    name: 'vfx.ride',
    onEvent(event, sim) {
      if (event.type === 'rideStart') mount(event, sim.blades.find(({ id }) => id === event.bladeId));
      else if (event.type === 'rideEnd') leap(event);
      else if (event.type === 'runStart') landing = 0;
    },
    update(_frame, { player, ride }) {
      const { now, dt } = clock;
      if (player.action === 'ride') stream(dt, ride.headX, ride.headZ, ride.lean);
      if (landing > 0) {
        landing -= dt;
        if (landing <= 0 && player.action !== 'dead') {
          const { x, z } = anchors.root;
          crown(x, z, 0.5, 0.45, 0.7);
          sparks.burst(BURST, 7, x, 0.05, z, player.vx / PLAYER.speed, 0.3, player.vz / PLAYER.speed, COLORS.slash, 0.8);
        }
      }
      const eye = camera.position;
      for (const { trail, look: style } of drawn) {
        if (trail.empty) continue;
        trail.expire(now, style.life);
        trail.draw(strokes, now, eye, style);
      }
    },
    dispose() {},
  };
}
