import { Scene, Texture, Vector4 } from 'three';
import { expect, it } from 'vitest';
import { Foils } from '../src/engine/foils';
import { isBoss, TICK } from '../src/game/config';
import { createTelegraphLayer, type Sign } from '../src/render/vfx/telegraphs';
import { playRun } from './bot';

it('tells what every blow has done to an attack that was being wound up', () => {
  const told = { foiled: 0, stands: 0 };
  for (const calling of ['sword', 'fist', 'seal'] as const) {
    const foils = new Foils();
    const before = new Map<number, string>();
    playRun({
      seed: 311,
      calling,
      skill: { reaction: 0.26, awareness: 0.8 },
      maxSeconds: 150,
      inspect: false,
      onTick({ state }, events) {
        const said = new Map<number, string>();
        for (const event of events) {
          const foil = foils.read(event, state.enemies);
          if (foil && event.type === 'hit') said.set(event.enemyId, foil);
        }
        for (const enemy of state.enemies) {
          const wound = before.get(enemy.id) === 'windup' || events.some((e) => e.type === 'enemyWindup' && e.enemyId === enemy.id);
          const foil = said.get(enemy.id);
          if (foil) told[foil as keyof typeof told]++;
          // What it says is what the rules have done on this very tick.
          if (foil === 'foiled') expect([wound, enemy.anim === 'hurt' || enemy.anim === 'stagger']).toEqual([true, true]);
          if (foil === 'stands') expect([enemy.anim, isBoss(enemy)]).toEqual(['windup', false]);
          // And nothing of it goes by unsaid.
          const struck = events.some((e) => e.type === 'hit' && e.enemyId === enemy.id);
          if (before.get(enemy.id) === 'windup' && struck && enemy.anim === 'windup' && !isBoss(enemy) && enemy.kind !== 'gate') expect(foil).toBe('stands');
          before.set(enemy.id, enemy.anim);
        }
        foils.look(state.enemies);
      },
    });
  }
  expect(told.foiled).toBeGreaterThan(20);
  expect(told.stands).toBeGreaterThan(5);
});

const sign = (id: number, time: number): Sign => ({ id, ownerId: 7, shape: 'circle', x: 0, z: 0, facing: 0, radius: 2, halfAngle: 0, width: 0, time, duration: 0.6 });

it('lets the sign spring apart, flare up, or end as quietly as ever', () => {
  const layer = createTelegraphLayer(new Scene(), { value: new Texture() }, { value: new Vector4() });
  const state = () => {
    const { geometry } = layer.mesh;
    const at = geometry.getAttribute('aState');
    return geometry.instanceCount ? { snap: at.getY(0), presence: at.getZ(0) } : null;
  };
  const draw = (list: Sign[], now: number) => (layer.draw(list, { threatId: 0, x: 0, z: 0 }, { foeAlpha: 1, simDt: TICK }, now, false), state());

  expect(draw([sign(1, 0.3)], 1)).toEqual({ snap: 0, presence: 1 });
  layer.struck(7, false, 1.01);
  expect(draw([sign(1, 0.31)], 1.02)!.presence).toBeGreaterThan(1.5);
  expect(draw([sign(1, 0.55)], 1.4)).toEqual({ snap: 0, presence: 1 });

  layer.struck(7, true, 1.41);
  expect(draw([], 1.42)!.snap).toBeLessThan(0);
  expect(draw([], 1.6)!.snap).toBeLessThan(-0.5);
  expect(draw([], 2)).toBeNull();

  // Nobody has struck him: it fades. And what runs out lands, whoever was struck before.
  draw([sign(2, 0.3)], 3);
  expect(draw([], 3.05)!.snap).toBe(0);
  draw([], 3.3);
  draw([sign(3, 0.6 - TICK)], 4);
  layer.struck(7, false, 4);
  expect(draw([], 4.02)!.snap).toBeGreaterThan(0);
  layer.dispose();
});
