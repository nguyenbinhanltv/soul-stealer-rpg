/** The wind that brings a new season: it bursts out where the warden fell and runs over the pond in a ring. */
import { Color } from 'three';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { rand } from './math';
import type { SparkRecipe } from './sparks';

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.03, 0.06], speed: [2, 5], spread: 0.8, lift: [1.5, 4], scatter: 0.6, drag: 0.6, gravity: 12, glow: 0.8, cover: 0.45 };
const PALE = new Color('#e8f0ff');
/** Metres between two places where the front throws up water. */
const STEP = 1.6;
const PER_STEP = 14;

export function createPassage(kit: Kit): SceneSystem {
  const { ctx, clock, walls, marks, sparks, debris } = kit;
  const { env } = ctx;
  const tint = new Color();
  let sprayed = 0;

  const begin = (e: Extract<GameEvent, { type: 'biome' }>) => {
    sprayed = 0;
    if (!e.passage) return;
    tint.copy(env.after.rim).lerp(PALE, 0.35);
    const { now } = clock;
    const shaft = walls.add('pillar', now, 1.8, e.x, 0, e.z);
    shaft.from = 0.4;
    shaft.to = 1.6;
    shaft.height = 7;
    shaft.tint.copy(tint);
    shaft.power = 1.6;
    const crown = walls.add('crown', now, 0.9, e.x, 0, e.z);
    crown.from = 0.5;
    crown.to = 2.2;
    crown.height = 2.2;
    crown.tint.copy(tint);
    const ring = marks.add('ring', now, 1.2, e.x, e.z, 4);
    ring.from = 0.3;
    ring.line = 0.2;
    ring.tint.copy(tint);
    debris.burst(16, e.x, e.z, 1.2, 6);
    env.flash(e.x, 1.6, e.z, tint, 2.4, 1.4, 10);
  };

  return {
    name: 'vfx.passage',
    onEvent(event) {
      if (event.type === 'biome') begin(event);
    },
    update() {
      const { x, y: z, z: radius, w: gust } = env.uniforms.uFront.value;
      if (env.blend >= 1 || radius <= 0.2) return;
      tint.copy(env.after.rim).lerp(PALE, 0.35);
      // Two hems of light, one on the water and one that leans over it.
      walls.draw('ripple', x, 0, z, radius, 3, 0.55, 0, tint, 0.2, gust * 0.8, 0, 0.3, clock.now);
      walls.draw('ripple', x, 0, z, Math.max(0.1, radius - 2.2), 4.5, 0.25, 0, tint, 0.1, gust * 0.4, 0.2, 0.7, clock.now);
      for (; sprayed < radius && sprayed < 14; sprayed += STEP) {
        for (let i = 0; i < PER_STEP; i++) {
          const angle = rand(0, Math.PI * 2);
          const [dirX, dirZ] = [Math.sin(angle), Math.cos(angle)];
          sparks.burst(SPRAY, 1, x + dirX * radius, 0.05, z + dirZ * radius, dirX, 0.4, dirZ, tint);
        }
      }
    },
    dispose() {},
  };
}
