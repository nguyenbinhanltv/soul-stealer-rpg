/** Đoạn Hồn: souls work loose from a lord on his knees, and one line of light goes through him, wider than he is tall. */
import { ENEMIES, LAST } from '../../game/config';
import type { GameEvent } from '../../game/types';
import { cuts } from '../callings';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** What leaves him while he waits, and all the rest at once. */
const LEAVES: SparkRecipe = { kind: 'mote', life: [0.9, 1.9], size: [0.035, 0.08], speed: [0.1, 0.5], spread: 0.9, lift: [0.7, 1.9], scatter: 0.5, drag: 0.7, gravity: -0.7, glow: 2.2, cover: 0.4 };
const FLOOD: SparkRecipe = { kind: 'mote', life: [0.8, 1.8], size: [0.05, 0.12], speed: [1.5, 6], spread: 0.8, lift: [0.6, 4.4], scatter: 0.5, drag: 1.7, gravity: -0.5, glow: 2.4, cover: 0.4 };
const INKFALL: SparkRecipe = { kind: 'blot', life: [0.5, 1], size: [0.07, 0.17], speed: [4, 12], spread: 0.3, lift: [0.6, 3.6], scatter: 0.2, drag: 1.1, gravity: 11, glow: 1, cover: 0.95 };
/** How many leave him in a second, at first and in the end. */
const RATE = [10, 34] as const;
/** The line, for one as tall as the warden: how far beyond him it reaches on either side, how it lies, and how wide it is. */
const LINE = { half: 6.5, slope: 0.3, width: 0.2 };

export function createLastStroke(kit: Kit): SceneSystem {
  const { ctx, clock, debris, glints, marks, sparks, walls } = kit;
  let due = 0;

  const goDown = ({ x, z }: Event<'kneel'>) => {
    const { now } = clock;
    const splash = walls.add('crown', now, 0.55, x, 0, z);
    splash.from = 0.9;
    splash.to = 2.4;
    splash.height = 1.1;
    splash.lean = 0.5;
    splash.tint.copy(COLORS.slash);
    splash.power = 0.9;
    splash.cover = 0.45;
    for (const [radius, life, delay] of [[4, 0.7, 0], [7, 1.1, 0.12]] as const) {
      const ring = marks.add('ring', now + delay, life, x, z, radius);
      ring.from = 0.8;
      ring.line = 0.12;
      ring.tint.copy(COLORS.soul);
      ring.power = 0.75;
      ring.cover = 0.3;
    }
    debris.burst(16, x, z, 1.4, 5);
  };

  /** Nothing is cut: his fist goes in at the front, and what it carries comes out of the back in one straight line. */
  const pierced = ({ x, y, z, dirX, dirZ }: Event<'lastStroke'>, half: number, size: number) => {
    const { now } = clock;
    for (const [life, width, power] of [[0.5, 0.22, 2], [0.34, 0.6, 0.8]]) {
      const line = glints.add('comet', now, life, x - dirX * 1.2, y, z - dirZ * 1.2, width * size);
      line.to.set(x + dirX * half, y, z + dirZ * half);
      line.tint.copy(COLORS.soul);
      line.power = power;
      line.cover = 0.6;
      line.pull = 1.4;
    }
    for (let i = 0; i < 4; i++) {
      const ring = glints.add('ring', now + 0.05 * i, 0.42, x + dirX * 1.3 * i, y, z + dirZ * 1.3 * i, (1.7 - 0.3 * i) * size);
      ring.start = 0.15;
      ring.line = 0.07;
      ring.stroke = 0.8;
      ring.tint.copy(COLORS.soul);
      ring.power = 1.3;
      ring.pull = 1.4;
    }
  };

  const fell = (e: Event<'lastStroke'>, armed: boolean) => {
    const { kind, x, y, z, dirX, dirZ } = e;
    const { now } = clock;
    const size = Math.sqrt(ENEMIES[kind].height / ENEMIES.warden.height);
    const half = LINE.half * size;
    if (!armed) pierced(e, half, size);
    else if (ctx.env.finisher) {
      // Taper the cut and let its ink lift off in the same direction, using existing batches.
      for (let i = 0; i < 16; i++) {
        const t = i / 15, across = (2 * t - 1) * half;
        const px = x + dirX * across, pz = z + dirZ * across;
        const py = y - across * LINE.slope;
        const width = (0.12 + Math.sin(Math.PI * t) * 0.62) * size;
        const stroke = glints.add('cut', now + t * 0.12, 0.48, px, py, pz, width);
        stroke.to.set(px + dirX * half * 0.18, py - half * LINE.slope * 0.18, pz + dirZ * half * 0.18);
        stroke.tint.copy(INK);
        stroke.cover = 0.9;
        stroke.power = 0.35;
        sparks.burst(INKFALL, 2, px, py, pz, dirX, 0.5, dirZ, INK, width, t * 0.14);
      }
    }
    // Across the way he came, so it is seen from the side as a slash through everything.
    if (armed) {
      const line = glints.add('cut', now, 0.5, x - dirX * half, y + half * LINE.slope, z - dirZ * half, LINE.width * size);
      line.to.set(x + dirX * half, y - half * LINE.slope, z + dirZ * half);
      line.tint.copy(COLORS.soul);
      line.power = 2;
      line.cover = 0.6;
      line.pull = 1.4;
    }
    const star = glints.add('star', now, 0.4, x, y, z, 3.9 * size * size);
    star.turn = -Math.atan(LINE.slope);
    star.tint.copy(COLORS.soul);
    star.power = 1.5;
    star.heat = 0.9;
    star.cover = 0.5;
    star.pull = 1.6;
    const ring = marks.add('ring', now, 0.9, x, z, 9);
    ring.from = 1;
    ring.line = 0.14;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.9;
    ring.cover = 0.3;
    sparks.burst(FLOOD, 46, x, y, z, dirX * 0.4, 0.8, dirZ * 0.4, COLORS.soul, 1.2 * size, 0.05);
    sparks.burst(INKFALL, 26, x, y, z, dirX, 0.3, dirZ, INK, 1.2 * size);
    sparks.burst(INKFALL, 12, x, y, z, -dirX, 0.4, -dirZ, INK, size);
    ctx.env.flash(x, y, z, COLORS.soul, 3, 0.8, 11);
  };

  return {
    name: 'vfx.last',
    onEvent(event, sim) {
      if (event.type === 'kneel') goDown(event);
      else if (event.type === 'lastStroke') fell(event, cuts(sim));
    },
    update(_, { enemies }) {
      const lord = enemies.find(({ kneels }) => kneels > 0);
      if (!lord) {
        due = 0;
        return;
      }
      const spent = 1 - Math.min(1, lord.kneels / LAST.waits);
      due += clock.dt * (RATE[0] + (RATE[1] - RATE[0]) * spent * spent);
      for (; due >= 1; due--) {
        const angle = rand(0, Math.PI * 2);
        const out = lord.radius * rand(0.2, 0.9);
        sparks.burst(LEAVES, 1, lord.x + Math.sin(angle) * out, lord.y + lord.height * rand(0.15, 0.7), lord.z + Math.cos(angle) * out, 0, 1, 0, COLORS.soul);
      }
    },
    dispose() {},
  };
}
