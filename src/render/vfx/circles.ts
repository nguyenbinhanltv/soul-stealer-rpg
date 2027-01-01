/**
 * What the master of seals of the Tower writes. It is drawn by those who draw it in the open world, worldSeals.ts and
 * worldSealSkills.ts, with the pieces of the Tower. All that is done here is to tell them of it in the words of the open world.
 */
import type { Vector3 } from 'three';
import { flags } from '../../flags';
import { SEAL, STAGES } from '../../game/sealTable';
import type { Blow } from '../../game/callings/calling';
import { isHittable } from '../../game/enemies/common';
import { within } from '../../game/forms';
import { turnBetween } from '../../game/math';
import type { CutForm, DamageSource, GameEvent, SealSkill, SimState } from '../../game/types';
import type { Enemy } from '../../game/world';
import type { Effect } from '../../world/protocol';
import { distance, offset, toward, type Point } from '../../world/shore';
import type { SceneSystem } from '../contracts';
import { ascend } from '../worldFists';
import { inkFor } from '../worldInk';
import { JADE, WorldSeals } from '../worldSeals';
import { SealSkills } from '../worldSealSkills';
import { Shine } from '../worldShine';
import { WorldStills } from '../worldStills';
import { Arcs } from './arcs';
import type { Kit } from './kit';
import { bendsOf, Layered, piecesOf } from './layered';
import { Marks } from './marks';
import { ORDER } from './shading';

type Act = Extract<GameEvent, { type: 'act' }>;
type Stroke = Extract<GameEvent, { type: 'stroke' }>;
type Work = Exclude<SealSkill, 'inscribe' | 'star'>;

/** How long after a dash the next stroke is still written twice. */
const SLIDES = 0.3;
/** The two forms of the last stroke that the open world has as well. The one that lifts them is drawn here. */
const FORMS: Partial<Record<CutForm, Effect['form']>> = { thrust: 'narrow', whirl: 'wide' };
/** The last stage of each, after which nothing can break it off. */
const LAST: Record<Work, number> = { grand: STAGES.grand.strikes, unseal: STAGES.unseal.bursts };

/** What whoever is hit by the end of each is hit by. */
const SOURCES: Partial<Record<Work, DamageSource>> = { grand: 'grand', unseal: 'unseal' };

/** A stroke goes as far as the first one in its way, see `firstOf` in player.ts, unless it goes through all of them. */
const meets = ({ enemies }: Readonly<SimState>, at: Point, facing: number, blow: Blow) => {
  if (blow.bursts === undefined) return blow.range;
  let first = Infinity;
  let far = blow.range;
  for (const enemy of enemies) {
    const away = distance(at, enemy);
    if (away - enemy.radius >= first || !isHittable(enemy as Enemy) || !within(blow, away, turnBetween(facing, toward(at, enemy)), enemy.radius)) continue;
    first = away - enemy.radius;
    far = Math.max(0.5, away);
  }
  return far;
};

export function createCircles(kit: Kit): SceneSystem {
  const { arcs, clock, ctx, deep, glints, shards, sparks, uniforms } = kit;
  const { anchors, env } = ctx;
  // What burns on the ground for seconds lies beneath every warning, unlike the other marks of the Tower.
  const marks = deep?.marks ?? new Marks(ctx, uniforms, ORDER.seal);
  const gusts = new Arcs(ctx, uniforms, true, deep?.depth);
  // Those of the layers are drawn with everything else, see kit.ts.
  const pools = deep ? [gusts] : [marks, gusts];
  const layers = deep && piecesOf(kit, deep);
  const pieces = layers ? Object.assign(layers, { gusts, dangers: marks }) : {
    ...{ arcs, gusts, marks, sparks, dangers: marks, lights: glints, faces: kit.seals, splinters: shards },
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
  const hands = [anchors.bladeBase, anchors.handL] as const;
  const field = {
    where: () => anchors.root,
    face: () => undefined,
    hands: () => hands as readonly [Vector3, Vector3],
    tip: () => anchors.bladeTip,
    foes: () => [],
    pair: () => [],
    systems: () => ['slash', 'pierce'] as const,
    // How it feels is the business of engine/feel.ts.
    shaken: () => {},
    ...bendsOf(ctx),
  };
  const seals = new WorldSeals(pieces, light);
  const layered = layers && new Layered(kit, layers, light, field, meets, flags.shine ? Shine : undefined);
  seals.layers = layered?.blows;
  seals.hand = layered?.depths.hand;
  const skills = new SealSkills(pieces, light, seals, { field });
  const stills = new WorldStills(pieces, light, ctx, { field: { foes: () => [], where: () => undefined, shaken: () => {} }, shine: layered?.shine }, undefined, seals);

  /** The circle that lies there by its number in the rules, and the one she draws. Here each has a number from its first stroke on. */
  let last = 0;
  let lies: { id: number; ring: number } | null = null;
  let drawn = 0;
  /** What she does with it, and how far that has come. `lent`: a circle that opens under a lord, and is not hers to keep. */
  let work: { skill: Work; stage: number; lent: number } | null = null;
  let dashed = -Infinity;
  /** A star is on its way from her brush. */
  let dabs = false;
  /** The more her own strength has grown, the larger her circles look. */
  let tier = 1;

  const left = ({ seal }: Readonly<SimState>) => (seal?.circle ? SEAL.circle.beats - seal.circle.beat : 0);
  const inscribe = ({ stage, x, z, toX, toZ, family, circle }: Act, sim: Readonly<SimState>) => {
    const at = { x: toX, z: toZ };
    if (stage === STAGES.inscribe.begins) {
      drawn = ++last;
      const cast: Effect = { type: 'cast', by: 'seal', x, z, to: at, family, ring: drawn, amount: tier };
      layered?.tell(cast);
      seals.place(cast, clock.now, 1);
    } else if (stage === STAGES.inscribe.gone) {
      // Without a circle of the rules it is the one that she has not closed.
      const ring = circle ? lies?.ring : drawn;
      if (circle) lies = null;
      else drawn = 0;
      seals.fade({ type: 'fade', ...at, ring, family, radius: circle?.radius }, clock.now, 1);
      if (!circle) seals.spill({ type: 'broken', x, z }, clock.now, 1);
    } else if (circle) {
      const closes = stage === STAGES.inscribe.closes;
      if (closes || lies?.id !== circle.id) {
        lies = { id: circle.id, ring: closes && drawn ? drawn : ++last };
        drawn = 0;
      }
      beat({ ...at, ring: lies.ring, family, radius: circle.radius, amount: left(sim), ...(closes && { chained: true }) });
      // Tụ Linh: the ink runs inwards and takes them along.
      if (sim.blessings.gather) seals.ripple({}, clock.now, 0.4, at, circle.radius, 0.5, 0.12, JADE, 0.9 * light.flash, 0.3);
    }
  };
  const beat = (of: Point & Partial<Effect>) => {
    const e: Effect = { type: 'pulse', by: 'seal', ...of };
    layered?.tell(e, 'circle');
    seals.pulse(e, clock.now, 1);
  };

  const act = (event: Act, sim: Readonly<SimState>) => {
    const { skill, stage, x, z, toX, toZ, family, circle } = event;
    if (skill === 'inscribe') return inscribe(event, sim);
    if (skill === 'star') return star(event);
    if (skill !== 'grand' && skill !== 'unseal') return;
    if (stage === 0) work = { skill, stage, lent: 0 };
    if (!circle && skill === 'unseal' && work && !work.lent) {
      // It opens under a lord on his knees, all at once and only for this.
      work.lent = ++last;
      seals.place({ type: 'cast', x, z, to: { x: toX, z: toZ }, family, ring: work.lent, amount: tier }, clock.now, 1);
    }
    if (work) work.stage = stage;
    const ring = work?.lent || lies?.ring;
    if (!ring) return;
    const at = { x: toX, z: toZ };
    const e: Effect = { type: 'act', by: 'seal', skill, amount: stage, ...at, to: { x, z }, family, ring, radius: circle?.radius ?? SEAL.circle.radius };
    layered?.tell(e, SOURCES[skill]);
    skills.act(e, clock.now, 1);
    if (stage !== LAST[skill]) return;
    if (skill === 'unseal' && !work?.lent) lies = null;
    work = null;
  };

  /** Her star, and the line from a circle to it. */
  const star = ({ stage, x, z, toX, toZ, family, count }: Act) => {
    const to = { x: toX, z: toZ };
    const e: Effect = { type: 'act', by: 'seal', skill: 'star', amount: stage, x, z, to, family };
    layered?.tell(e, 'star');
    stills.act(e, clock.now, 1);
    dabs = stage === STAGES.star.begins;
    // Song Trận strikes at both ends of the line.
    if (stage === STAGES.star.beats && count) for (const at of [e, to]) seals.ripple({}, clock.now, 0.45, at, 0.4, SEAL.circle.radius, 0.16, inkFor(e), 1.2 * light.flash, 0.4);
  };

  const strike = ({ combo, form, x, z, toX, toZ }: Stroke) => {
    const to = { x: toX, z: toZ };
    const shape = combo === 2 ? FORMS[form] : undefined;
    if (!layered) seals.strike({ type: 'swing', x, z, to, amount: combo + 1, ...(shape && { form: shape }), ...(clock.now - dashed < SLIDES && { chained: true }) }, clock.now, 1);
    if (combo !== 2 || form !== 'rise') return;
    // Whoever she lifts goes up with three strokes.
    const side = toward({ x, z }, to) + Math.PI / 2;
    for (const off of [-0.3, 0, 0.3]) {
      const foot = offset(to, side, off);
      seals.line('brushed', clock.now + 0.05 * Math.abs(off), 0.36, foot, 0.1, foot, 2.2 - 1.2 * Math.abs(off), 0.16, JADE, 1.4 * (0.5 + 0.5 * light.flash), 0.85);
    }
  };

  /** She was thrown out of it. */
  const giveUp = (skill: SealSkill, lent = 0) => {
    const e: Effect = { type: 'broken', by: 'seal', skill, x: anchors.root.x, z: anchors.root.z };
    layered?.depths.broken(e);
    (skill === 'star' ? stills : skills).broken(e, clock.now);
    if (lent) for (const { x, z } of seals.of(lent)) seals.fade({ type: 'fade', x, z, ring: lent }, clock.now, 1);
    seals.spill({ type: 'broken', x: anchors.root.x, z: anchors.root.z }, clock.now, 1);
  };

  return {
    name: 'seal effects',
    onEvent(event, sim) {
      layered?.hear(event, sim);
      if (event.type === 'act') act(event, sim);
      else if (event.type === 'stroke') strike(event);
      else if (event.type === 'hit') {
        const family = sim.seal?.circle?.family;
        if (event.source === 'circle' && family) seals.touch({ type: 'hit', x: event.x, z: event.z }, family, clock.now, 1);
      } else if (event.type === 'force') {
        tier = Math.min(3, 1 + Math.floor(event.force / 2));
        ascend({ type: 'ascend', x: event.x, z: event.z, amount: 1 }, clock.now, 1, pieces, light.flash);
      } else if (event.type === 'blowsFull') {
        const ring = glints.add('ring', clock.now, 0.45, anchors.bladeTip.x, anchors.bladeTip.y, anchors.bladeTip.z, 0.7);
        ring.start = 0.2;
        ring.line = 0.05;
        ring.tint.copy(JADE);
        ring.power = 1.4 * light.flash;
        ring.follow = anchors.bladeTip;
      } else if (event.type === 'runStart') {
        skills.clear();
        stills.clear();
        lies = work = null;
        dabs = false;
        drawn = 0;
        tier = 1;
      }
    },
    update(_frame, sim) {
      const { blessings, player, seal } = sim;
      if (player.action === 'dash') dashed = clock.now;
      if (work && player.action !== work.skill) {
        giveUp(work.skill, work.lent);
        work = null;
      }
      if (dabs && player.action !== 'star') {
        giveUp('star');
        dabs = false;
      }
      const told = layered?.due(sim);
      if (told) seals.strike(clock.now - dashed < SLIDES ? { ...told, chained: true } : told, clock.now, 1);
      const circle = seal?.circle;
      // A replay that is wound on lands in the middle of one.
      if (circle && lies?.id !== circle.id) {
        lies = { id: circle.id, ring: ++last };
        beat({ x: circle.x, z: circle.z, ring: last, family: circle.family, radius: circle.radius, amount: left(sim) });
      }
      skills.draw(clock.now, env.glareScale === 0);
      stills.draw(clock.now, env.glareScale === 0);
      layered?.land();
      const { x, z } = anchors.root;
      // Trận Nhãn holds her as well, for as long as she stands in it.
      if (blessings.eye && circle && Math.hypot(circle.x - x, circle.z - z) <= circle.radius) marks.circle(x, z, 0.6, 0.08, 0.2, JADE, 0.9, 0.35);
      for (const pool of pools) pool.flush(clock.now);
    },
    dispose() {
      for (const pool of pools) pool.dispose();
    },
  };
}
