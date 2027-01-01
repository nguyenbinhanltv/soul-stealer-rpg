import { Color, MeshStandardMaterial, ShaderLib, UniformsUtils, type BufferGeometry, type WebGLProgramParametersWithUniforms } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { blooming, blossoms } from '../src/render/blossoms';
import { crownOf } from '../src/render/plants';
import { assetsOf } from './figures';

let plain: BufferGeometry, crown: BufferGeometry;
beforeAll(async () => {
  plain = (await assetsOf('trees')).parts('trees', 'foliage_spring_a')[0].geometry;
  crown = blossoms(plain);
});

it('changes nothing of a cherry but its colours, and not those of the file', () => {
  const before = plain.getAttribute('color').getX(0);
  expect(crown.index).toBe(plain.index);
  for (const name of ['position', 'normal', 'uv']) expect(crown.getAttribute(name)).toBe(plain.getAttribute(name));
  expect(crown.getAttribute('color')).not.toBe(plain.getAttribute('color'));
  expect(plain.getAttribute('color').getX(0)).toBe(before);
});

it('makes what closes the clumps the shade of the flowers', () => {
  const colour = crown.getAttribute('color'),
    light = { within: [] as number[], without: [] as number[] },
    c = new Color();
  for (let i = 0; i < colour.count; i++) {
    const { r, g, b } = c.fromBufferAttribute(colour, i);
    light[colour.getW(i) ? 'without' : 'within'].push(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  // A few leaves of a thousand, and every corner of theirs belongs to them alone.
  expect(light.within.length % 3).toBe(0);
  expect(light.within.length / colour.count).toBeGreaterThan(0.05);
  expect(light.within.length / colour.count).toBeLessThan(0.3);
  expect(mean(light.within)).toBeLessThan(mean(light.without) / 6);
});

it('leaves the crowns of other seasons to their own colours', () => {
  expect(crownOf(plain, 'foliage_summer_a')).toBe(plain);
});

it('gives every crown four numbers for a colour, so that one program draws the trees of the whole year', async () => {
  const trees = await assetsOf('trees');
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const name = `foliage_${season}_a`,
      colour = crownOf(trees.parts('trees', name)[0].geometry, name).getAttribute('color'),
      closes = Array.from({ length: colour.count }, (_, i) => colour.getW(i)).filter((way) => way !== 1).length;
    expect(colour.itemSize).toBe(4);
    expect(closes > 0).toBe(season === 'spring');
  }
});

it('draws the flowers within only on shapes that say where', () => {
  const { vertexShader, fragmentShader, uniforms } = ShaderLib.standard,
    shader = { vertexShader, fragmentShader, uniforms: UniformsUtils.clone(uniforms) } as WebGLProgramParametersWithUniforms;
  blooming(new MeshStandardMaterial()).onBeforeCompile(shader, undefined!);
  for (const source of [shader.vertexShader, shader.fragmentShader]) {
    const at = source.indexOf('vBloomAt');
    expect(at).toBeGreaterThan(0);
    expect(source.lastIndexOf('#ifdef USE_COLOR_ALPHA', at)).toBeGreaterThan(source.lastIndexOf('#endif', at));
  }
});
