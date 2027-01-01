/**
 * Life that comes back to him, whatever it is from: a circle closes round his feet, and young light climbs out of it, all round him.
 * The more of his health it is, the more there is to see. What single souls bring is too little for that, and the rules do not tell of it.
 */
import { Color } from 'three';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { clamp01, lerp, rand } from './math';
import type { SparkRecipe } from './sparks';

/** The green of young leaves. Souls are blue, whoever means him harm is red, and health is neither. */
const LIFE = new Color(0.34, 1, 0.5);
const LEAVES: SparkRecipe = { kind: 'mote', life: [0.8, 1.4], size: [0.045, 0.085], speed: [0.05, 0.25], spread: 1, lift: [1, 2.3], scatter: 0.6, drag: 0.5, gravity: -0.3, glow: 1.5, cover: 0.55 };
/** From a little to this share of his health, or more, there are so many threads and leaves. */
const FULL = 0.3;
const COUNT = { threads: [4, 9], leaves: [9, 26] } as const;
/** Seconds until the circle is at his feet and everything has set off, metres round him, and how high it climbs. */
const CLOSES = 0.35;
const ROUND = [0.45, 0.75] as const;
const HEIGHT = [1.3, 2.4] as const;

/** 0 for the least that is told of, 1 for a third of his health and more. */
export const largeness = (amount: number, maxHp: number): number => clamp01(amount / maxHp / FULL);

export function createMends({ ctx, clock, glints, marks, sparks }: Kit): SceneSystem {
  const { anchors, env } = ctx;
  /** Several of one moment are shown as one. */
  let back = 0;
  return {
    name: 'vfx.mends',
    onEvent(event) {
      if (event.type === 'playerHeal') back += event.amount;
      if (event.type === 'runStart') back = 0;
    },
    update(_, { player }) {
      if (!back) return;
      const large = largeness(back, player.maxHp);
      back = 0;
      const { now } = clock;
      const { chest, root } = anchors;
      // A circle that closes on him: blows send theirs outwards.
      const ring = marks.add('ring', now, CLOSES * 1.6, root.x, root.z, ROUND[0]);
      ring.from = lerp(1.1, 1.7, large);
      ring.line = 0.1;
      ring.tint.copy(LIFE);
      ring.power = 0.7;
      const threads = Math.round(lerp(...COUNT.threads, large)), turn = rand(0, Math.PI * 2);
      for (let i = 0; i < threads; i++) {
        const angle = turn + (i / threads) * Math.PI * 2, far = rand(...ROUND), x = Math.cos(angle) * far, z = Math.sin(angle) * far;
        const thread = glints.add('comet', now, rand(0.55, 0.85), x, 0.1, z, 0.045);
        thread.born += CLOSES * rand(0.3, 1);
        thread.to.set(x, rand(...HEIGHT), z);
        thread.follow = root;
        thread.tint.copy(LIFE);
        thread.power = 0.6;
        thread.cover = 0.5;
        thread.pull = 0;
      }
      sparks.burst(LEAVES, Math.round(lerp(...COUNT.leaves, large)), root.x, 0.4, root.z, 0, 1, 0, LIFE, 1, CLOSES * 0.4, 0.45);
      env.flash(chest.x, chest.y, chest.z, LIFE, lerp(0.35, 0.8, large), 0.6, 3);
    },
    dispose() {},
  };
}
