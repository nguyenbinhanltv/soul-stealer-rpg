import { Color } from 'three';
import { expect, it } from 'vitest';
import { Environment } from '../src/render/environment';
import { paletteOf, PALETTES } from '../src/render/palette';

const warm = ({ r, b }: Color) => r - b;

it('keeps the water of autumn cooler than the light that falls on its stone', () => {
  const { waterDeep, waterShallow, key } = paletteOf('autumn', null);
  expect(warm(waterDeep)).toBeLessThan(0);
  expect(warm(waterShallow)).toBeLessThan(0);
  expect(warm(key)).toBeGreaterThan(0.3);
});

it('leaves the other seasons as they are, and the table they are made from', () => {
  for (const season of ['spring', 'summer', 'winter'] as const)
    expect(paletteOf(season, null).waterShallow.equals(PALETTES[season].waterShallow)).toBe(true);
  const shallow = PALETTES.autumn.waterShallow.clone();
  paletteOf('autumn', null).waterShallow.set(1, 1, 1);
  expect(PALETTES.autumn.waterShallow.equals(shallow)).toBe(true);
});

it('is there from the first frame of a run that begins in autumn', () => {
  const env = new Environment('autumn'),
    { waterShallow } = paletteOf('autumn', null);
  expect(env.palette.waterShallow.equals(waterShallow)).toBe(true);
  expect(env.before.waterShallow.equals(waterShallow)).toBe(true);
  env.dispose();
});
