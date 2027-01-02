/** What Giao Long does to the water: it breaks out of it, foams along its back, spits it, and calls it up in walls. */
import { Color, Vector3 } from 'three';
import { flags } from '../../flags';
import { DRAGON } from '../../game/config';
import type { BillowState, EnemyState, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { Billows } from './billows';
import { HAND } from './hands';
import type { Kit } from './kit';
import { hash, lerp, rand, smooth } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.45, 0.95], size: [0.035, 0.085], speed: [1.5, 4.5], spread: 0.6, lift: [3, 7.5], scatter: 0.6, drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 };
const DRIPS: SparkRecipe = { kind: 'drop', life: [0.25, 0.5], size: [0.025, 0.05], speed: [0.3, 1.2], spread: 0.8, lift: [0.8, 2.2], scatter: 0.4, drag: 0.6, gravity: 11, glow: 0.8, cover: 0.35 };
const SPURT: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.03, 0.07], speed: [6, 15], spread: 0.18, lift: [0.2, 2.6], scatter: 0.25, drag: 1.2, gravity: 11, glow: 0.9, cover: 0.45 };
const MIST: SparkRecipe = { kind: 'puff', life: [0.6, 1.2], size: [0.6, 1.2], speed: [0.6, 2.2], spread: 0.8, lift: [0.4, 1.6], scatter: 0.6, drag: 2.4, gravity: -0.1, glow: 1, cover: 0.28 };
const GATHER: SparkRecipe = { kind: 'mote', life: [0.3, 0.6], size: [0.04, 0.09], speed: [0.2, 0.9], spread: 1, lift: [0.4, 1.4], scatter: 0.55, drag: 1, gravity: -1, glow: 2.4, cover: 0.45 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.3, 0.6], size: [0.04, 0.09], speed: [2, 7], spread: 0.5, lift: [0.6, 2.6], scatter: 0.3, drag: 1, gravity: 12, glow: 1, cover: 0.9 };
/** What flies aside where its jaws meet, and the water that is pressed out between them. */
const TORN: SparkRecipe = { kind: 'blot', life: [0.34, 0.7], size: [0.05, 0.12], speed: [3, 8.5], spread: 0.35, lift: [1, 3.6], scatter: 0.3, drag: 1.1, gravity: 12, glow: 1, cover: 0.92 };
const SNAPPED: SparkRecipe = { kind: 'spark', life: [0.16, 0.36], size: [0.04, 0.08], speed: [4, 11], spread: 0.4, lift: [0.4, 3], scatter: 0.3, drag: 4, gravity: 8, glow: 2.2, cover: 0.5 };
const SLAVER: SparkRecipe = { kind: 'drop', life: [0.4, 0.7], size: [0.03, 0.06], speed: [0.1, 0.5], spread: 1, lift: [-0.2, 0.3], scatter: 0.3, drag: 0.3, gravity: 11, glow: 0.8, cover: 0.5 };
/** Share of the blow at which the jaws shut (actors/dragon.ts shuts them then), and how long before that the strokes begin. */
const JAWS = { shut: 0.45, leads: 0.06, reach: 2.05, drips: 34 };
const MIST_COLOR = new Color('#9fc0c8');

/** The water as the body meets it, and how near to it a part of the body has to be to stir it. */
const FOAM = { reach: 0.55, size: 0.85, power: 0.16, cover: 0.05, drips: 26 };
/** Seconds a wall takes to rise out of the pond, metres before the far bank at which it sinks, and drops torn off its lip a second. */
/** How high its tail has to have been, and where it goes in. */
const TAIL = { up: 0.8, in: 0.1 };
const WALL = { rises: 0.55, sinks: 4, drops: 60 };

export function createDragonWaters(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks, debris } = kit;
  const { env, dragon: body } = ctx;
  const waters = new Billows(ctx, uniforms);

  const crown = (x: number, z: number, from: number, to: number, height: number, life: number, power: number, delay = 0) => {
    const wall = walls.add('crown', clock.now, life, x, 0, z);
    wall.born += delay;
    wall.from = from;
    wall.to = to;
    wall.height = height;
    wall.lean = 0.45;
    wall.tint.copy(COLORS.slash);
    wall.power = power;
    wall.cover = 0.45;
  };

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, hostile = false, delay = 0) => {
    const mark = marks.add('ring', clock.now, life, x, z, Math.max(from, to));
    mark.born += delay;
    mark.from = Math.min(from, to);
    mark.line = 0.16;
    mark.tint.copy(hostile ? COLORS.hostile : COLORS.slash);
    mark.power = power;
    mark.cover = 0.2;
  };

  const splash = ({ x, z, up, size }: Event<'splash'>) => {
    crown(x, z, 0.6 * size, 1.5 * size, (up ? 2.2 : 1.7) * size, 0.75, 0.95);
    crown(x, z, 0.9 * size, 2.3 * size, 1.1 * size, 0.6, 0.7, 0.08);
    sparks.burst(SPRAY, 26 * size, x, 0.1, z, 0, 0.6, 0, COLORS.slash, size);
    sparks.burst(MIST, 6 * size, x, 0.3, z, 0, 0.3, 0, MIST_COLOR, size);
    ring(x, z, 0.5, 3.4 * size, 0.8, 0.45);
    debris.burst(8, x, z, 1.2 * size, 4.5);
  };

  const windUp = ({ attack, duration, x, z }: Event<'enemyWindup'>) => {
    const { mouth } = body;
    if (attack === 'jets' || attack === 'bite') {
      const star = glints.add('star', clock.now, 0.3, 0, 0, 0, attack === 'jets' ? 1.7 : 1.2);
      star.follow = mouth;
      star.born += duration * (attack === 'jets' ? 0.7 : 0.5);
      star.turn = rand(-0.25, 0.25);
      star.tint.copy(COLORS.hostile);
      star.power = 1.5;
      star.heat = 0.8;
      star.cover = 0.45;
      star.pull = 0.9;
      if (attack === 'jets') sparks.burst(GATHER, 22, mouth.x, mouth.y, mouth.z, 0, 0.4, 0, COLORS.hostile, 1, 0, duration * 0.7);
    } else if (attack === 'breach') ring(x, z, 0.6, 3, duration, 0.5, true);
  };

  /** The corner of its mouth, around which the jaws go. */
  const hinge = new Vector3();
  let bitten = false;

  /** Two rows of teeth that come together from either side, as far as they can hold somebody. */
  const teeth = (foe: EnemyState) => {
    for (const side of [1, -1]) {
      for (let i = 0; i < 2; i++) {
        const arc = kit.arcs.add(clock.now, 0.08, i ? 0.3 : 0.42);
        arc.hand = i ? HAND.nails : HAND.brush;
        arc.follow = hinge;
        arc.attached = 0.07;
        arc.lift = i ? 0.25 : 0.05;
        arc.facing = foe.facing;
        arc.from = side * 1.5;
        arc.to = side * 0.03;
        arc.roll = side * (i ? 0.62 : 0.34);
        arc.reach = JAWS.reach * (i ? 0.92 : 1);
        arc.width = JAWS.reach * (i ? 0.42 : 0.3);
        arc.gather = 0.1;
        arc.thick = i ? 0 : 0.12;
        arc.power = i ? 1.1 : 1.05;
        arc.tint.copy(COLORS.hostile);
      }
    }
  };

  /** What is between them is torn, and the water under them jumps. */
  const shut = (foe: EnemyState) => {
    const [dx, dz] = [Math.sin(foe.facing), Math.cos(foe.facing)];
    const [x, z] = [hinge.x + dx * JAWS.reach * 0.85, hinge.z + dz * JAWS.reach * 0.85], { y } = body.mouth;
    for (const side of [1, -1]) {
      sparks.burst(TORN, 8, x, y, z, dz * side + dx * 0.5, 0.3, -dx * side + dz * 0.5, INK);
      sparks.burst(SNAPPED, 6, x, y, z, dz * side + dx * 0.4, 0.3, -dx * side + dz * 0.4, COLORS.hostile);
    }
    const star = glints.add('star', clock.now, 0.16, x, y, z, 1.5);
    star.turn = rand(-0.25, 0.25);
    star.tint.copy(COLORS.hostile);
    star.power = 1.3;
    star.cover = 0.45;
    crown(x, z, 0.35, 1.5, 1.5, 0.55, 0.9);
    ring(x, z, 0.4, 2.6, 0.55, 0.5);
    sparks.burst(SPRAY, 18, x, 0.15, z, dx * 0.4, 0.8, dz * 0.4, COLORS.slash, 0.9);
    sparks.burst(MIST, 4, x, 0.3, z, dx, 0.3, dz, MIST_COLOR, 0.9);
    env.flash(x, y, z, COLORS.hostile, 1.7, 0.3, 5.5);
  };

  /** Goes by the clock of the beast, so it holds when time does. */
  const bites = (foe: EnemyState, dt: number) => {
    hinge.copy(body.mouth).lerp(body.spine[0], 0.9);
    const biting = foe.attack === 'bite' && foe.anim === 'attack';
    const left = JAWS.shut * foe.animDuration - foe.animTime;
    if (!biting) bitten = false;
    else if (!bitten && left <= JAWS.leads) {
      bitten = true;
      teeth(foe);
      shutIn = Math.max(0.001, left);
    }
    if (shutIn > 0 && (shutIn -= dt) <= 0) shut(foe);
    // Water runs out between its teeth as it lifts its head again.
    if (foe.attack === 'bite' && foe.anim === 'recover' && Math.random() < JAWS.drips * dt * (1 - foe.animTime / foe.animDuration)) sparks.burst(SLAVER, 1, body.mouth.x, body.mouth.y - 0.1, body.mouth.z, 0, 0, 0, COLORS.slash);
  };
  let shutIn = 0;

  const strike = ({ attack }: Event<'enemyAttack'>, coilX: number, coilZ: number) => {
    const { mouth } = body;
    if (attack === 'bite' && flags.savage) return;
    if (attack === 'bite') {
      sparks.burst(BLOTS, 8, mouth.x, mouth.y, mouth.z, 0, 0.3, 0, INK);
      sparks.burst(SPRAY, 14, mouth.x, 0.2, mouth.z, 0, 0.5, 0, COLORS.slash, 0.8);
      env.flash(mouth.x, mouth.y, mouth.z, COLORS.hostile, 1.4, 0.3, 5);
    } else if (attack === 'coil') {
      const { ring: out, radius } = DRAGON.coil;
      crown(coilX, coilZ, out, radius * 0.72, 1.9, 0.6, 0.85);
      ring(coilX, coilZ, 0.6, out, 0.5, 0.9, true);
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        sparks.burst(SPRAY, 3, coilX + Math.sin(angle) * out, 0.2, coilZ + Math.cos(angle) * out, -Math.sin(angle), 0.8, -Math.cos(angle), COLORS.slash, 0.8);
      }
      env.flash(coilX, 1.2, coilZ, COLORS.hostile, 1.4, 0.4, 7);
    } else if (attack === 'art') {
      const pillar = walls.add('pillar', clock.now, 1.5, mouth.x, 0, mouth.z);
      pillar.from = pillar.to = 1.8;
      pillar.height = 7;
      pillar.tint.copy(COLORS.hostile);
      pillar.power = 0.9;
      sparks.burst(SPRAY, 30, mouth.x, 0.2, mouth.z, 0, 0.8, 0, COLORS.slash, 1.3);
    }
  };

  const jet = ({ x, z, facing, length, width }: Event<'jet'>) => {
    const dx = Math.sin(facing);
    const dz = Math.cos(facing);
    waters.jet(clock.now, 0.42, body.mouth, x + dx * length, 0.25, z + dz * length, width * 0.62);
    for (let at = 1.5; at < length; at += 1.8) sparks.burst(SPURT, 3, x + dx * at, lerp(1.4, 0.3, at / length), z + dz * at, dx, 0.12, dz, COLORS.slash);
    crown(x + dx * length, z + dz * length, 0.5, 1.5, 1.8, 0.6, 0.9, 0.05);
    const wake = marks.add('wake', clock.now, 0.8, x + (dx * length) / 2, z + (dz * length) / 2, width / 2);
    wake.yaw = facing;
    wake.length = length / 2;
    wake.stroke = 0.12;
    wake.tint.copy(COLORS.slash);
    wake.power = 0.6;
    wake.cover = 0.35;
    env.flash(x + dx * 2.5, 1.2, z + dz * 2.5, COLORS.hostile, 1.2, 0.25, 6);
  };

  /** Whether its tail is in the air: after a leap it is the last of it to go in, and throws up water of its own. */
  let tailUp = false;
  const tail = () => {
    const { x, y, z } = body.spine[body.spine.length - 1];
    if (y > TAIL.up) tailUp = true;
    else if (tailUp && y < TAIL.in) {
      tailUp = false;
      crown(x, z, 0.35, 1.5, 1.7, 0.6, 0.85);
      ring(x, z, 0.4, 2.4, 0.7, 0.45);
      sparks.burst(SPRAY, 12, x, 0.1, z, 0, 0.7, 0, COLORS.slash, 0.9);
    }
  };

  /** Drops fly wherever its back or its flanks part the water. */
  const foam = (dt: number) => {
    const { spine } = body;
    for (let i = 1; i < spine.length; i += 2) {
      const { x, y, z } = spine[i];
      const near = 1 - Math.abs(y - 0.05) / FOAM.reach;
      if (near <= 0) continue;
      marks.glow(x, z, FOAM.size * (1.1 - i / (spine.length * 1.8)), COLORS.slash, FOAM.power * near, FOAM.cover);
      if (Math.random() < (FOAM.drips * near * dt) / 6) sparks.burst(DRIPS, 2, x, 0.12, z, 0, 0.5, 0, COLORS.slash);
    }
  };

  const wall = ({ id, x, z, px, pz, dirX, dirZ, gap }: BillowState, alpha: number, dt: number, left: number) => {
    const { starts, speed, opening } = DRAGON.billow;
    const atX = lerp(px, x, alpha);
    const atZ = lerp(pz, z, alpha);
    const along = atX * dirX + atZ * dirZ;
    const age = (along + starts) / speed;
    const risen = left * smooth(0, WALL.rises, age) * (1 - smooth(starts - WALL.sinks, starts, along));
    waters.wall(atX, atZ, dirX, dirZ, gap, risen, hash(id), age);
    const count = Math.floor(WALL.drops * dt + Math.random());
    const chord = Math.sqrt(Math.max(0, 15 ** 2 - along ** 2));
    for (let i = 0; i < count; i++) {
      const aside = rand(-chord, chord);
      if (Math.abs(aside - gap) < opening + 0.3) continue;
      sparks.burst(SPURT, 1, dirX * (along + 0.4) + dirZ * aside, 1.7 * risen, dirZ * (along + 0.4) - dirX * aside, dirX, 0.5, dirZ, COLORS.slash, 0.7);
    }
  };

  return {
    name: 'vfx.dragon',
    onEvent(event, sim) {
      // The giant sees to his own.
      if (event.type === 'splash' && !sim.giant) splash(event);
      else if (event.type === 'jet') jet(event);
      else if (event.type === 'enemyWindup' && event.enemyId === sim.dragon?.enemyId) windUp(event);
      else if (event.type === 'enemyAttack' && event.enemyId === sim.dragon?.enemyId) strike(event, sim.dragon.coilX, sim.dragon.coilZ);
    },
    update({ foeAlpha, foeDt }, sim) {
      if (body.present) foam(foeDt);
      if (flags.savage && body.present) tail();
      else tailUp = false;
      const biter = flags.savage && body.present && sim.dragon ? sim.enemies.find(({ id }) => id === sim.dragon!.enemyId) : undefined;
      if (biter) bites(biter, foeDt);
      if (sim.billows.length > 0) {
        const caller = sim.enemies.find(({ kind }) => kind === 'dragon');
        const left = caller?.anim === 'death' ? 1 - smooth(0, DRAGON.billow.falls, caller.animTime) : 1;
        for (const billow of sim.billows) wall(billow, foeAlpha, foeDt, left);
      }
      waters.flush(clock.now);
    },
    dispose() {
      waters.dispose();
    },
  };
}
