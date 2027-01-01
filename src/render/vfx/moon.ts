/**
 * Huyền Nguyệt of the swordsman in the Tower. It is drawn by the one who draws it in the open world, worldStills.ts, with the pieces of the
 * Tower. All that is done here is to tell him of it in the words of the open world.
 */
import type { SceneSystem } from '../contracts';
import { WorldStills } from '../worldStills';
import type { Kit } from './kit';
import { piecesOf } from './layered';
import { Marks } from './marks';
import { ORDER } from './shading';

export function createMoon(kit: Kit): SceneSystem {
  const { arcs, clock, ctx, deep, glints, seals, sparks, uniforms } = kit;
  const { anchors, env } = ctx;
  // Its ring lies there for seconds, so unlike the other marks of the Tower it lies beneath every warning.
  const own = deep ? undefined : new Marks(ctx, uniforms, ORDER.seal);
  const pieces = deep ? piecesOf(kit, deep) : {
    ...{ arcs, marks: own!, sparks, faces: seals, lights: glints },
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
  // How it feels is the business of engine/feel.ts.
  const field = { where: () => anchors.root, foes: () => [], shaken: () => {} };
  const stills = new WorldStills(pieces, light, ctx, { field, threads: !!deep });
  return {
    name: 'vfx.moon',
    onEvent(event) {
      if (event.type === 'runStart') stills.clear();
      if (event.type !== 'act' || event.skill !== 'moon') return;
      const { skill, stage, x, z, toX, toZ } = event;
      stills.act({ type: 'act', skill, amount: stage, x, z, to: { x: toX, z: toZ } }, clock.now, 1);
    },
    update() {
      stills.draw(clock.now, env.glareScale === 0);
      own?.flush(clock.now);
    },
    dispose: () => own?.dispose(),
  };
}
