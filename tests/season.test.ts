import { describe, expect, it } from 'vitest';
import { ARENA, BIOME_ORDER } from '../src/game/config';
import { Environment } from '../src/render/environment';
import { paletteOf, PALETTES } from '../src/render/palette';

const TICK = 1 / 60;
/** Further out than the last tree, from the middle of the pond. */
const LAST_TREE = 26;

function run(env: Environment, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += TICK) {
    env.update(TICK);
    each?.();
  }
}

describe('a new season', () => {
  it('runs outwards from where it set out, never backwards', () => {
    const env = new Environment('spring');
    env.setBiome('autumn', 3, -2, true);
    env.update(TICK);
    expect(env.passed(3, -2)).toBeLessThan(0);
    let last = -Infinity;
    let near = 0;
    let far = 0;
    let time = 0;
    run(env, 4, () => {
      time += TICK;
      const passed = env.passed(3, -2);
      expect(passed).toBeGreaterThanOrEqual(last);
      last = passed;
      if (!near && env.passed(5, -2) > 0) near = time;
      if (!far && env.passed(-12, 10) > 0) far = time;
    });
    expect(near).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(near + 0.4);
    expect(env.blend).toBe(1);
  });

  it('has passed everything by the time it settles, so nothing jumps', () => {
    for (const passage of [true, false]) {
      const env = new Environment('autumn');
      env.setBiome('winter', ARENA.radius, 0, passage);
      let before = 0;
      run(env, 4, () => {
        if (env.blend < 1) before = env.passed(-LAST_TREE, 0);
      });
      // New crowns are whole 8 m behind the front.
      expect(before).toBeGreaterThan(8 - 1);
      expect(env.gustAt(0, 0)).toBe(0);
      expect(env.uniforms.uSnow.value.y).toBe(1);
    }
  });

  it('ends in exactly its own colours', () => {
    const env = new Environment('spring');
    for (const biome of [...BIOME_ORDER.slice(1), BIOME_ORDER[0]]) {
      env.setBiome(biome);
      run(env, 3);
      expect(env.biome).toBe(biome);
      expect(env.palette.fog.getHex()).toBe(paletteOf(biome, null).fog.getHex());
      expect(env.after.waterDeep.getHex()).toBe(paletteOf(biome, null).waterDeep.getHex());
      expect(env.palette.snow).toBe(PALETTES[biome].snow);
    }
  });

  it('waits for the one under way, which hurries, and then sets out from its own place', () => {
    const env = new Environment('spring');
    env.setBiome('autumn');
    run(env, 0.5);
    env.setBiome('winter', 4, 5);
    expect(env.biome).toBe('autumn');
    run(env, 0.8);
    expect(env.biome).toBe('winter');
    expect(env.previous).toBe('autumn');
    expect(env.uniforms.uFront.value).toMatchObject({ x: 4, y: 5 });
    run(env, 3);
    expect(env.blend).toBe(1);
  });

  it('is felt by the wind while it blows, and no longer', () => {
    const env = new Environment('spring');
    const calm = () => env.uniforms.uWind.value.length();
    env.update(TICK);
    const usual = calm();
    env.setBiome('autumn', 0, 0, true);
    run(env, 1);
    expect(calm()).toBeGreaterThan(usual + 1);
    run(env, 3);
    expect(calm()).toBeLessThan(usual + 1);
  });
});
