import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Scene, Vector3, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { ARENA, LANTERNS, TOLL } from '../src/game/config';
import type { SimState } from '../src/game/types';
import type { FrameInfo, RenderContext } from '../src/render/contracts';
import { createLamps, lampsOf, MOST, placeOf } from '../src/render/world/lamps';

const petal = () => new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new Float32BufferAttribute(new Float32Array(9), 3)).setAttribute('color', new Float32BufferAttribute(new Float32Array(9), 3)).setIndex([0, 1, 2]);

/** The pond with so many lords felled, and what is drawn on it after some time. */
function pond() {
  const scene = new Scene();
  const env = { uniforms: { uWaterLevel: { value: -0.06 } }, palette: { lantern: new Color(1, 0.7, 0.4), lanternIntensity: 1, eclipse: 0 }, gustAt: () => 0 };
  const system = createLamps({ scene, env, assets: { parts: () => [{ geometry: petal() }] } } as unknown as RenderContext);
  const lotus = scene.children.find(({ name }) => name === 'lamps') as InstancedMesh;
  const state = { duel: null, dragon: null, giant: null, fox: null, ordeal: null, wave: { phase: 'fighting' }, ferry: null, enemies: [] as { x: number; z: number }[], player: { x: 0, z: 0 }, stats: { bossKills: 0 } };
  const sim = state as unknown as SimState;
  let time = 0;
  const pass = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) system.update({ dt: 1 / 60, simDt: 1 / 60, time: (time += 1 / 60) } as FrameInfo, sim);
  };
  const flames = lotus.geometry.getAttribute('aFlame');
  const at = (k: number) => {
    const matrix = new Matrix4(), spot = new Vector3();
    lotus.getMatrixAt(k, matrix);
    return Object.assign(spot.setFromMatrixPosition(matrix), { size: new Vector3().setFromMatrixScale(matrix).x, flame: flames.getX(k) });
  };
  return { at, env, lotus, pass, sim, state, system };
}
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('a light on the pond for every lord he has felled', () => {
  it('has a place for each that is on the water, clear of stone, bell and bridge, and of one another', () => {
    const places = Array.from({ length: MOST }, (_, k) => placeOf(k));
    for (const place of places) {
      expect(Math.hypot(place.x, place.z)).toBeGreaterThan(8.8);
      expect(Math.hypot(place.x, place.z)).toBeLessThan(ARENA.radius);
      for (const stone of [...LANTERNS, TOLL]) expect(gap(place, stone)).toBeGreaterThan(stone.radius + 1);
      if (place.z < 0) expect(Math.abs(place.x)).toBeGreaterThan(1.8);
      for (const other of places) if (other !== place) expect(gap(place, other)).toBeGreaterThan(2);
    }
  });

  it('counts the lords of this run, never in a duel, and no more than there is room for', () => {
    const of = (bossKills: number, duel: unknown = null) => lampsOf({ duel, stats: { bossKills } } as unknown as SimState);
    expect([of(0), of(3), of(3, {}), of(500)]).toEqual([0, 3, 0, MOST]);
  });

  it('sets one on the water by the grave, and it drifts to its place while the next floor begins', () => {
    const { at, lotus, pass, state, sim, system } = pond();
    pass(1);
    expect(lotus.visible).toBe(false);
    state.stats.bossKills = 1;
    system.onEvent!({ type: 'bossDefeated', x: 0, z: 4 }, sim);
    pass(0.5);
    expect(at(0).flame).toBe(0);
    pass(1.2);
    expect(gap(at(0), { x: 0, z: 7.6 })).toBeLessThan(1);
    expect(at(0).flame).toBeGreaterThan(0.2);
    // Round the stones and everything that stands on the water, no faster than the boat of the dead.
    for (let i = 0, last = at(0); i < 200; i++, last = at(0)) {
      pass(0.1);
      const here = at(0);
      expect(gap(here, last)).toBeLessThan(0.25);
      if (i < 30) continue;
      for (const stone of [...LANTERNS, TOLL]) expect(gap(here, stone)).toBeGreaterThan(stone.radius + 0.5);
    }
    expect(gap(at(0), placeOf(0))).toBeLessThan(0.3);
    expect(at(0).size).toBeGreaterThan(0.8);
  });

  it('has them all in their places at once in a run that goes on from where it was left', () => {
    const { at, lotus, pass, state } = pond();
    state.stats.bossKills = 4;
    pass(2);
    expect(lotus.count).toBe(4);
    for (let k = 0; k < 4; k++) expect(gap(at(k), placeOf(k))).toBeLessThan(0.3);
  });

  it('makes way for whoever comes close, and floats back', () => {
    const { at, pass, state } = pond();
    state.stats.bossKills = 1;
    pass(2);
    state.enemies.push({ x: placeOf(0).x + 0.2, z: placeOf(0).z });
    pass(1);
    expect(gap(at(0), state.enemies[0])).toBeGreaterThan(0.6);
    state.enemies.length = 0;
    pass(6);
    expect(gap(at(0), placeOf(0))).toBeLessThan(0.3);
  });

  it('goes out while the water belongs to a lord, burns low before the others and before heaven, and gutters in an eclipse', () => {
    const { at, env, lotus, pass, sim, state } = pond();
    state.stats.bossKills = 1;
    const bright = () => (pass(3), at(0).flame);
    const open = bright();
    for (const sign of [{ ordeal: {} }, { ordeal: null, wave: { phase: 'boss' } }]) {
      Object.assign(sim, sign);
      expect(bright()).toBeLessThan(open * 0.65);
    }
    Object.assign(sim, { dragon: {} });
    pass(3);
    expect(lotus.visible).toBe(false);
    Object.assign(sim, { wave: { phase: 'fighting' }, dragon: null });
    env.palette.eclipse = 1;
    expect(bright()).toBeLessThan(open * 0.2);
  });

  it('starts anew with the next run', () => {
    const { lotus, pass, sim, state, system } = pond();
    state.stats.bossKills = 2;
    pass(1);
    state.stats.bossKills = 0;
    system.onEvent!({ type: 'runStart' }, sim);
    pass(0.1);
    expect(lotus.visible).toBe(false);
  });
});
