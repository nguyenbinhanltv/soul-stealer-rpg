import { Color, MeshStandardMaterial, ShaderLib, UniformsUtils, Vector3, type WebGLProgramParametersWithUniforms } from 'three';
import { expect, it } from 'vitest';
import type { Environment } from '../src/render/environment';
import { massed, TONES } from '../src/render/inkLeaves';

const hsl = (hex: number) => new Color(hex).getHSL({ h: 0, s: 0, l: 0 });

it('has three tones far apart for every kind of leaf, and the darkest is cold', () => {
  for (const tones of Object.values(TONES)) {
    const [dark, mass, light] = tones.map((hex) => {
      const { r, g, b } = new Color(hex).convertLinearToSRGB();
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    });
    expect(mass / dark).toBeGreaterThan(2);
    expect(light / mass).toBeGreaterThan(2);
    const { r, b } = new Color(tones[0]);
    expect(b).toBeGreaterThan(r);
  }
});

it('leaves the red of danger and the blue of the hero to them', () => {
  for (const hex of Object.values(TONES).flat()) {
    const { h, s, l } = hsl(hex),
      strong = s * Math.min(l, 1 - l) * 2;
    for (const meaning of [0xff4a26, 0x6fe3ff]) {
      const away = Math.abs(h - hsl(meaning).h);
      expect(Math.min(away, 1 - away) > 0.06 || strong < 0.2).toBe(true);
    }
  }
});

it('works after the normal of a leaf is known, and only on what is not snow', () => {
  const { vertexShader, fragmentShader, uniforms } = ShaderLib.standard,
    shader = { vertexShader, fragmentShader, uniforms: UniformsUtils.clone(uniforms) } as WebGLProgramParametersWithUniforms,
    grain = { value: {} },
    keyDirection = new Vector3(0, 1, 0),
    material = new MeshStandardMaterial();
  massed(material, { uniforms: { uNoise: grain }, palette: { keyDirection } } as unknown as Environment).onBeforeCompile(shader, undefined!);
  const at = shader.fragmentShader.indexOf('inkTones');
  expect(at).toBeGreaterThan(shader.fragmentShader.indexOf('#include <normal_fragment_maps>'));
  expect(shader.fragmentShader.lastIndexOf('if (diffuseColor.r > diffuseColor.b * 0.98)', at)).toBeGreaterThan(0);
  // The light of the season moves, and the crowns go with it.
  expect(shader.uniforms.uInkKey.value).toBe(keyDirection);
  expect(shader.uniforms.uInkGrain).toBe(grain);
  expect(material.customProgramCacheKey()).toContain('massed');
});
