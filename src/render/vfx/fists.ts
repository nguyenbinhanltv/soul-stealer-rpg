/**
 * What the fist fighter of the Tower sets off. It is drawn by those who draw it in the open world, worldFists.ts and worldFistSkills.ts,
 * with the pieces of the Tower. All that is done here is to tell them of it in the words of the open world.
 */
import { Vector3 } from 'three';
import type { CutForm, GameEvent, SimState } from '../../game/types';
import { stages } from '../../world/crafts/fist';
import type { Effect } from '../../world/protocol';
import type { SceneSystem } from '../contracts';
import { ascend, Run, WorldFists } from '../worldFists';
import { FistSkills } from '../worldFistSkills';
import { Arcs } from './arcs';
import type { Kit } from './kit';
import { Marks } from './marks';
import { COLORS, ORDER } from './shading';

type Act = Extract<GameEvent, { type: 'act' }>;

/** Ticks from one word on a ward that stands to the next. Without any it would be taken for gone. */
const WORD = 30;
/** How long after a dash the next blow still slides. */
const SLIDES = 0.3;
/** The two forms of the last blow that the open world has as well. The one that lifts them is drawn here. */
const FORMS: Partial<Record<CutForm, Effect['form']>> = { thrust: 'narrow', whirl: 'wide' };
/** Answers of the ground from the same spot belong together. */
const nameOf = (x: number, z: number) => Math.round(x * 50) * 1e5 + Math.round(z * 50);

export function createFists(kit: Kit): SceneSystem {
  const { arcs, clock, ctx, glints, shards, sparks, uniforms, walls } = kit;
  const { anchors, env } = ctx;
  // His cracks and teeth stay for a while, so unlike all other marks of the Tower they lie beneath every warning.
  const marks = new Marks(ctx, uniforms, ORDER.seal);
  const gusts = new Arcs(ctx, uniforms, true);
  const pools = [marks, gusts];
  const pieces = {
    ...{ arcs, gusts, marks, sparks, walls, dangers: marks, lights: glints, splinters: shards },
    get now() {
      return clock.now;
    },
    get plain() {
      return ctx.quality.level === 'low';
    },
  };
  const light = {
    get flash() {
      return env.glareScale;
    },
  };
  let face = 0;
  const hands = [anchors.handL, anchors.bladeBase] as const;
  const field = {
    where: () => anchors.root,
    face: () => face,
    hands: () => hands as readonly [Vector3, Vector3],
    foes: () => [],
    pair: () => [],
    systems: () => ['pierce', 'crush'] as const,
    // How it feels is the business of engine/feel.ts.
    shaken: () => {},
  };
  const fists = new WorldFists(pieces, light);
  fists.dusty = true;
  const skills = new FistSkills(pieces, light, fists, { field });
  const run = new Run();
  let landed = -1;
  let dashed = -Infinity;
  let word = 0;

  const act = (event: Act) => {
    const { x, z, toX, toZ, facing, family, skill, stage } = event;
    const reach = Math.max(0.02, Math.hypot(toX - x, toZ - z));
    const e: Effect = { type: 'act', skill, amount: stage, x, z, family, to: { x: x + Math.sin(facing) * reach, z: z + Math.cos(facing) * reach } };
    if (skill === 'rush') {
      if (stage === 0) fists.rush(e, clock.now, 1);
      else fists.palm({ ...e, type: 'palm', amount: tier }, clock.now, 1);
      return;
    }
    if (skill === 'quake' && stage > 0) e.began = nameOf(x, z);
    skills.act(e, clock.now, 1);
  };
  /** The more his own strength has grown, the larger what his palms leave. */
  let tier = 1;

  /** The moment in which one of the three blows lands, from where he then stands. */
  const strike = ({ contact, player }: Readonly<SimState>) => {
    const { facing, range, x, z } = contact;
    const e: Effect = { type: 'swing', x, z, to: { x: x + Math.sin(facing) * range, z: z + Math.cos(facing) * range }, amount: player.combo + 1, ...(clock.now - dashed < SLIDES && { chained: true }) };
    const form = player.combo === 2 ? FORMS[player.form] : undefined;
    fists.strike(form ? { ...e, form } : e, clock.now, 1);
    if (player.combo !== 2 || player.form !== 'rise') return;
    const spot = { x: x + Math.sin(facing) * range * 0.7, z: z + Math.cos(facing) * range * 0.7 };
    for (const side of [-0.25, 0, 0.25]) {
      const at = { x: spot.x + Math.cos(facing) * side, z: spot.z - Math.sin(facing) * side };
      fists.streak('cut', clock.now + 0.02 * Math.abs(side), 0.34, at, at, 0.16, COLORS.slash, 1.3 * (0.5 + 0.5 * light.flash), 0.1, 2.3 - Math.abs(side));
    }
  };

  return {
    name: 'fist effects',
    onEvent(event, sim) {
      if (event.type === 'act') act(event);
      else if (event.type === 'force') {
        tier = Math.min(3, 1 + Math.floor(event.force / 2));
        ascend({ type: 'ascend', x: event.x, z: event.z, amount: 1 }, clock.now, 1, pieces, light.flash);
      } else if (event.type === 'blowsFull') {
        const ring = fists.ring(clock.now, 0.4, { x: 0, z: 0 }, 0, 0.22, COLORS.soul, 1.1 * light.flash, 1.5);
        ring.follow = anchors.bladeBase;
      } else if (event.type === 'runStart') {
        skills.clear();
        landed = sim.contact.tick;
        tier = 1;
      }
    },
    update(_frame, sim) {
      const { contact, fist, player, tick } = sim;
      face = player.facing;
      if (contact.tick !== landed) {
        if (player.action === 'slash' && tick - contact.tick < 6) strike(sim);
        landed = contact.tick;
      }
      if (player.action === 'dash') {
        dashed = clock.now;
        fists.dash(run, anchors.root, Math.atan2(player.vx, player.vz), clock.now, 1);
      } else run.rest();
      if (fist?.ward && tick - word >= WORD) {
        word = tick;
        const { x, z } = anchors.root;
        skills.act({ type: 'act', skill: 'ward', amount: stages.ward.still + fist.ward.notches, x, z, told: 'echo' }, clock.now, 1);
      }
      if (tick < word) word = tick;
      skills.draw(clock.now, env.glareScale === 0);
      for (const pool of pools) pool.flush(clock.now);
    },
    dispose() {
      for (const pool of pools) pool.dispose();
    },
  };
}
