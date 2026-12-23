/** The one lantern that burns during an eclipse: how far its light reaches, and the flame on its way to the next. */
import { MathUtils, Vector3 } from 'three';
import { ECLIPSE, LANTERNS } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import type { Kit } from './kit';
import { rand } from './math';
import type { SparkRecipe } from './sparks';

const EMBER: SparkRecipe = { kind: 'mote', life: [1.2, 2.4], size: [0.05, 0.1], speed: [0.1, 0.4], spread: 1, lift: [0.4, 1], drag: 0.5, gravity: -0.35, glow: 1.6, cover: 0.3 };
const TAIL: SparkRecipe = { kind: 'mote', life: [0.3, 0.75], size: [0.07, 0.2], speed: [0.1, 0.7], spread: 1, scatter: 0.12, drag: 1.5, gravity: 0.8, glow: 1.9, cover: 0.3 };
const BURST: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.06, 0.13], speed: [2, 5], spread: 1, lift: [0.5, 2.5], drag: 2.4, gravity: 1, glow: 2, cover: 0.35 };
/** Motes per second that rise in the light, and shreds the flame leaves behind on its way. */
const EMBERS = 9;
const SHREDS = 170;
/** Seconds the flame is on its way, how high it arcs, and the height at which it burns. */
const FLIGHT = { seconds: 0.85, arc: 3.2, flame: 1.15 };

export function createBeacon(kit: Kit): SceneSystem {
  const { ctx, clock, glints, marks, sparks, walls } = kit;
  /** How bright the light of each lantern lies on the ground, 0 to 1. */
  const shine = LANTERNS.map(() => 0);
  const seeds = LANTERNS.map((_, i) => (i * 0.37) % 1);
  const at = new Vector3();
  const last = new Vector3();
  const gap = new Vector3();
  let from = -1;
  let to = -1;
  let left = 0;
  /** Eases in while he stands in the light. */
  let lit = 0;
  let embers = 0;
  let shreds = 0;

  const kindle = (index: number) => {
    const { x, z } = LANTERNS[index];
    const { now } = clock;
    const shaft = walls.add('pillar', now, 1.1, x, 0, z);
    shaft.from = 0.5;
    shaft.to = 1.1;
    shaft.height = 5;
    shaft.tint.copy(SOUL_COLOR);
    shaft.power = 1.3;
    const ring = marks.add('ring', now, 0.9, x, z, ECLIPSE.reach);
    ring.from = 0.4;
    ring.line = 0.3;
    ring.tint.copy(SOUL_COLOR);
    const star = glints.add('star', now, 0.5, x, FLIGHT.flame, z, 2.4);
    star.tint.copy(SOUL_COLOR);
    star.pull = 1;
    sparks.burst(BURST, 26, x, FLIGHT.flame, z, 0, 0.3, 0, SOUL_COLOR);
    ctx.env.flash(x, 1.4, z, SOUL_COLOR, 2.4, 0.7, 8);
  };

  const leap = (e: Extract<GameEvent, { type: 'lightMoves' }>) => {
    from = e.from;
    to = e.to;
    left = 0;
    if (e.from < 0) {
      kindle(e.to);
      return;
    }
    left = FLIGHT.seconds;
    at.set(LANTERNS[from].x, FLIGHT.flame, LANTERNS[from].z);
    const head = glints.add('star', clock.now, FLIGHT.seconds * 1.15, at.x, at.y, at.z, 1.7);
    head.follow = at;
    head.tint.copy(SOUL_COLOR);
    head.power = 1.5;
  };

  /** From flame to flame in an arc. */
  const fly = (dt: number) => {
    if (left <= 0) return;
    left -= dt;
    const t = MathUtils.clamp(1 - left / FLIGHT.seconds, 0, 1);
    const way = t * t * (3 - 2 * t);
    const a = LANTERNS[from];
    const b = LANTERNS[to];
    last.copy(at);
    at.set(MathUtils.lerp(a.x, b.x, way), FLIGHT.flame + Math.sin(way * Math.PI) * FLIGHT.arc, MathUtils.lerp(a.z, b.z, way));
    shreds += SHREDS * dt;
    const count = Math.floor(shreds);
    shreds -= count;
    // All along the way since the last frame, or the tail would come out in beads.
    for (let i = 0; i < count; i++) {
      gap.lerpVectors(last, at, (i + 1) / count);
      sparks.burst(TAIL, 1, gap.x, gap.y, gap.z, 0, 0, 0, SOUL_COLOR);
    }
    marks.glow(at.x, at.z, 1.8, SOUL_COLOR, 0.35, 0.1);
    if (left <= 0) kindle(to);
  };

  return {
    name: 'vfx.beacon',
    onEvent(event) {
      if (event.type === 'lightMoves') leap(event);
      else if (event.type === 'biome' && event.omen !== 'eclipse') left = 0;
    },
    update(frame, { omen }) {
      const burning = omen && left <= 0 ? omen.lantern : -1;
      lit = MathUtils.damp(lit, omen?.lit ? 1 : 0, 7, frame.dt);
      fly(frame.foeDt);
      for (let i = 0; i < LANTERNS.length; i++) {
        shine[i] = MathUtils.damp(shine[i], i === burning ? 1 : 0, 5, frame.dt);
        if (shine[i] < 0.01) continue;
        const { x, z } = LANTERNS[i];
        const breath = 0.94 + 0.06 * Math.sin(frame.time * 1.9);
        const power = shine[i] * breath;
        marks.glow(x, z, ECLIPSE.reach * 1.15, SOUL_COLOR, (0.13 + 0.07 * lit) * power, 0.02);
        marks.circle(x, z, ECLIPSE.reach, 0.09, seeds[i], SOUL_COLOR, (0.5 + 0.7 * lit) * power, 0.25 * shine[i]);
      }
      if (burning < 0) return;
      embers += EMBERS * (1 + lit) * frame.simDt;
      if (embers < 1) return;
      embers -= 1;
      const angle = rand(0, Math.PI * 2);
      const out = Math.sqrt(Math.random()) * ECLIPSE.reach * 0.95;
      const { x, z } = LANTERNS[burning];
      sparks.burst(EMBER, 1, x + Math.sin(angle) * out, 0.1, z + Math.cos(angle) * out, 0, 1, 0, SOUL_COLOR);
    },
    dispose() {},
  };
}
