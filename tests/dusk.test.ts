import { expect, it } from 'vitest';
import { paletteOf, PALETTES } from '../src/render/palette';
import type { BiomeId, OmenId } from '../src/game/types';

it('has a warm sun and cool shade in autumn, and leaves the other seasons as they were', () => {
  const { hemiSky, key } = paletteOf('autumn', null);
  expect(key.r).toBeGreaterThan(key.b * 2);
  expect(hemiSky.b).toBeGreaterThan(hemiSky.r);
  for (const season of ['spring', 'summer', 'winter'] as BiomeId[]) {
    const now = paletteOf(season, null);
    for (const part of ['key', 'hemiSky', 'hemiGround', 'fog', 'shadowTint'] as const) expect(now[part].equals(PALETTES[season][part]), season + ' ' + part).toBe(true);
    expect(now.keyIntensity).toBe(PALETTES[season].keyIntensity);
  }
});

it('never changes the palettes that it starts from', () => {
  const before = PALETTES.autumn.hemiSky.getHex();
  for (const omen of [null, 'storm', 'blood', 'eclipse'] as (OmenId | null)[]) paletteOf('autumn', omen).hemiSky.set(0);
  expect(PALETTES.autumn.hemiSky.getHex()).toBe(before);
});
