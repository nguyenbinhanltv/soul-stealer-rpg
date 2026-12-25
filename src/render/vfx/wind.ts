/** What a whirl of leaves stirs up: dust where it winds up, the light of souls once he has set it off, spray and leaves where it goes. */
import { Color } from 'three';
import { WIND } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const DUST: SparkRecipe = { kind: 'puff', life: [0.5, 1], size: [0.4, 0.95], speed: [1, 3], spread: 0.9, lift: [0.2, 1.1], scatter: 0.6, drag: 2.8, gravity: -0.1, glow: 0.8, cover: 0.35 };
const DROPS: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.03, 0.065], speed: [1.5, 4], spread: 0.7, lift: [2, 5], scatter: 0.6, drag: 0.6, gravity: 13, glow: 0.85, cover: 0.45 };

const SAND = new Color('#e6d0b2');
const PALE = new Color('#e8f0ff');

export function createWindEffects(kit: Kit): SceneSystem {
  const { clock, ctx, glints, marks, sparks } = kit;
  const { env } = ctx;

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, tint: Color) => {
    const mark = marks.add('ring', clock.now, life, x, z, to);
    mark.from = from;
    mark.line = 0.1;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = 0.3;
  };

  const windUp = ({ x, z }: Event<'whirl'>) => {
    ring(x, z, 2.2, 0.5, 0.7, 0.45, SAND);
    sparks.burst(DUST, 7, x, 0.15, z, 0, 0.4, 0, SAND, 0.8);
  };

  const setOff = ({ heading, x, z }: Event<'whirlRuns'>) => {
    ring(x, z, 0.4, 2.6, 0.35, 1.1, COLORS.soul);
    const halo = glints.add('halo', clock.now, 0.25, x, 1.1, z, 2);
    halo.tint.copy(COLORS.soul);
    halo.power = 1;
    sparks.burst(DUST, 8, x, 0.2, z, -Math.sin(heading), 0.4, -Math.cos(heading), SAND, 0.6);
    env.flash(x, 1.2, z, COLORS.soul, 1.6, 0.35, 6);
  };

  const fallApart = ({ x, z }: Event<'whirlSpent'>) => {
    ring(x, z, 0.5, 2.3, 0.45, 0.4, SAND);
    sparks.burst(DUST, 6, x, 0.5, z, 0, 0.3, 0, SAND, 0.8);
  };

  return {
    name: 'vfx.wind',
    onEvent(event) {
      if (event.type === 'whirl') windUp(event);
      else if (event.type === 'whirlRuns') setOff(event);
      else if (event.type === 'whirlSpent') fallApart(event);
    },
    update({ alpha, simDt }, { whirls }) {
      for (const whirl of whirls) {
        const x = whirl.px + (whirl.x - whirl.px) * alpha;
        const z = whirl.pz + (whirl.z - whirl.pz) * alpha;
        if (whirl.runs < 0) {
          marks.glow(x, z, WIND.whirl.radius * 1.3, SAND, 0.1, 0.12);
          continue;
        }
        marks.glow(x, z, WIND.runs.reach * 1.5, COLORS.soul, 0.55, 0.15);
        if (rand() < simDt * 45) sparks.burst(DROPS, 2, x, 0.05, z, -Math.sin(whirl.heading) * 0.4, 1, -Math.cos(whirl.heading) * 0.4, PALE, 0.7);
        if (rand() < simDt * 22) sparks.burst(DUST, 1, x, 0.2, z, 0, 0.3, 0, SAND, 0.6);
      }
    },
    dispose() {},
  };
}
