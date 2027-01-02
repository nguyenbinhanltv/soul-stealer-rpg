/** Vạn Kiếm Quy Tông in a run: swordRain.ts, told by the simulation whom it strikes, and all that the pond does with it. */
import { Vector3 } from 'three';
import { MYRIAD } from '../../game/config';
import { isHittable } from '../../game/enemies/common';
import type { GameEvent, SimState } from '../../game/types';
import type { Enemy } from '../../game/world';
import { GreatSword } from '../actors/greatSword';
import type { SceneSystem } from '../contracts';
import { longCut } from './cuts';
import type { Kit } from './kit';
import { rand, smooth } from './math';
import { Pen } from './pens';
import { Phantoms } from './phantoms';
import { COLORS } from './shading';
import { scaledCount, type SparkRecipe } from './sparks';
import { STROKE } from './strokes';
import { focus, pillar, RESTS, runsOut, starred } from './threads';
import { beats, crown, dropped, GREAT, greatAt, inkFall, newBearing, OVER, STARTS, SwordRain } from './swordRain';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const TAU = Math.PI * 2;
/** Swords for every beat of the rain, on a fast machine. */
const PER_BEAT = 27;
/** Those without prey hit the pond this far out around him. */
const LONE = { at: 'heart', far: [2.5, 11] } as const;
/** The ink of its fall: how high the column begins, half its width and the seconds it stays. */
const COLUMN = { from: 13, width: 1.5, life: 0.75 };

const FOUNTAIN: SparkRecipe = { kind: 'drop', life: [0.6, 1.3], size: [0.045, 0.12], speed: [3, 11], spread: 1, lift: [5, 13], scatter: 1.2, drag: 0.6, gravity: 15, glow: 1, cover: 0.5 };
const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.25, 0.6], size: [0.08, 0.17], speed: [9, 24], spread: 1, lift: [1, 9], scatter: 0.6, drag: 4, gravity: 6, glow: 2.8, cover: 0.5 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.8, 1.9], size: [0.05, 0.11], speed: [0.4, 2.6], spread: 1, lift: [0.8, 3.6], scatter: 1, drag: 1.2, gravity: -0.8, glow: 2.2, cover: 0.4 };

export function createMyriad(kit: Kit): SceneSystem {
  const { clear, ctx, clock, deep, uniforms, walls, marks, glints, seals, sparks, stamps, strokes, debris } = kit;
  const { camera, env, quality } = ctx;
  const count = scaledCount(PER_BEAT, 0.4 + 0.6 * quality.particles) * beats;
  const host = new Phantoms(ctx, uniforms, { name: 'myriad', model: 'onesword', left: 1, shown: count });
  const great = new GreatSword(ctx);
  const rain = new SwordRain(host, sparks, count);
  const { heart, place } = rain;
  /** The great sword comes down in a column of ink. */
  const column = new Pen(clear, { style: STROKE.fall, tint: COLORS.soul, strength: 0.75, life: COLUMN.life, facing: COLUMN.width, front: 0.6, seed: 0.41 }, 0.5);
  let falling = false;
  let rehearsed = false;
  let began = -1e6;
  const next = new Vector3();
  const bearing = newBearing();

  const begin = ({ x, z }: Event<'myriad'>) => {
    began = clock.now;
    rain.begin(x, z);
    if (!deep) {
      const ring = marks.add('ring', clock.now, 0.7, x, z, 6.4);
      ring.from = 0.4;
      ring.line = 0.16;
      ring.tint.copy(COLORS.soul);
      ring.power = 0.8;
      ring.cover = 0.25;
    }
    env.flash(x, 1.2, z, COLORS.soul, 1.6, 0.7, 7);
  };

  const rise = ({ x, z }: Event<'myriadRise'>) => {
    if (deep) pillar(deep.glints, clock.now, { x, z }, COLORS.soul, 1, quality.level === 'low');
    else {
      crown(walls, clock.now, x, z, 1.4, 1.5, 0.6, 0);
      crown(walls, clock.now, x, z, 4.6, 1.1, 0.8, 0.05);
    }
    const star = glints.add('star', clock.now, deep ? 0.16 : 0.45, x, 2.75, z, deep ? 1 : 2.6);
    star.tint.copy(COLORS.soul);
    star.power = deep ? 1 : 1.5;
    star.pull = 1;
    env.flash(x, 3.5, z, COLORS.soul, 2.2, 1.6, 10);
  };

  const fall = ({ x, z, radius }: Event<'myriadFall'>) => {
    const { now } = clock;
    if (deep) starred(deep.seals, now, { x, z }, radius, 1, 1);
    else {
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
    }
    inkFall(stamps, now, x, z, radius, 1, !deep);
    // The blow runs through the pond in every direction.
    const first = rand(0, TAU);
    for (let k = 0; k < 7; k++) {
      const facing = first + ((k + rand(-0.25, 0.25)) / 7) * TAU;
      if (deep) {
        if (k < 5) runsOut(deep.glints, now + 0.02 * k, { x, z }, facing, radius, 1);
      } else longCut(kit, { x: x + Math.sin(facing) * 0.6, z: z + Math.cos(facing) * 0.6, facing, length: radius * rand(0.8, 1.3), delay: 0.02 * k, weight: 0.8, tint: COLORS.soul });
    }
    sparks.burst(FOUNTAIN, 90, x, 0.1, z, 0, 1, 0, COLORS.slash);
    sparks.burst(NEEDLES, deep ? 40 : 60, x, 0.4, z, 0, 0.6, 0, COLORS.soul);
    sparks.burst(MOTES, 40, x, 0.6, z, 0, 0.8, 0, COLORS.soul, 1.2, 0.05);
    debris.burst(26, x, z, radius * 0.7, 8);
    env.flash(x, 2.2, z, COLORS.soul, deep ? 1.1 : 3, 0.9, 15);
  };

  /** Whom a beat strikes. */
  const preyOf = (beat: number, { enemies }: Readonly<SimState>) =>
    enemies.filter((enemy) => (enemy.id + beat) % 2 === 0 && isHittable(enemy as Enemy) && Math.hypot(enemy.x - heart.x, enemy.z - heart.z) - enemy.radius < MYRIAD.rain.reach);

  const raise = (dt: number, t: number) => {
    const { falls } = MYRIAD;
    if (!greatAt(t, place, bearing)) {
      falling = false;
      return great.hide();
    }
    great.show(dt, bearing);
    const drop = dropped(t);
    if (drop > 0 && t < falls + 0.05) {
      if (!falling) column.begin(COLUMN.from);
      falling = true;
      // A little behind it, so that the steel lies on the ink.
      next.copy(camera.position).sub(place).setY(0).normalize().multiplyScalar(-0.8).add(place);
      next.y = COLUMN.from * (1 - drop);
      column.trail.record(clock.now, next, next);
    }
    if (falling) column.draw(strokes, clock.now, camera.position);
    if (t > falls + GREAT.stands && dt > 0) sparks.burst(MOTES, 2, place.x, rand(0.5, 7), place.z, 0, 0.5, 0, COLORS.soul);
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
      const since = clock.now - began;
      if (since < OVER) {
        // In layers the place is there before the swords leave their prey, so it wanders over to where they come down.
        if (myriad.active && myriad.time >= MYRIAD.gathers) place.lerp(next.set(myriad.x, 0, myriad.z), deep ? 1 - Math.exp(-10 * clock.dt) : 1);
        rain.aim(since, (beat) => preyOf(beat, sim), LONE);
        rain.draw(since, camera.position, 1, deep ? RESTS : 1);
        const { ends, falls, gathers, great: blow, rises } = MYRIAD;
        if (deep) focus(deep.seals, deep.marks, place, since, 1, 1, env.glareScale === 0);
        else if (since < ends) {
          const open = smooth(0.05, rises, since) + smooth(gathers, gathers + 0.7, since);
          seals.show(heart.x, 0.05, heart.z, 6.1, 0, Math.PI / 2, since * 0.55, open, COLORS.soul, 0.78 - 0.33 * smooth(STARTS, STARTS + 0.4, since), 0.22);
        }
        if (!deep && since > gathers && since < falls) {
          const open = smooth(gathers, falls - 0.25, since);
          seals.show(place.x, 0.06, place.z, blow.radius, 0, Math.PI / 2, -since * 1.4, open, COLORS.soul, 0.9 + 0.5 * open, 0.4);
        }
      }
      raise(simDt, since);
      host.flush(clock.now);
    },
    dispose() {
      host.dispose();
      great.dispose();
    },
  };
}
