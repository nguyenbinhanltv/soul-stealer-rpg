import { readFileSync } from 'node:fs';
import { Color, MeshStandardMaterial, ShaderLib, UniformsUtils, type WebGLProgramParametersWithUniforms } from 'three';
import { expect, it } from 'vitest';
import { weldedMaterial } from '../../src/render/actors/weld';
import type { Environment } from '../../src/render/environment';
import { cloths, dress, lights, put } from '../../src/render/worldRobes';
import { jades, robes, type Jade, type Robe } from '../../src/world/relics';

const env = { uniforms: {} } as Environment;
/** What three would hand to the graphics card for this material. */
function compiled(material: MeshStandardMaterial) {
  const { vertexShader, fragmentShader, uniforms } = ShaderLib.standard;
  const shader = { vertexShader, fragmentShader, uniforms: UniformsUtils.clone(uniforms) } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined!);
  return shader;
}

it('has a cold or earthen colour and a weave of its own for every robe, and a cold light for every jade', () => {
  expect(Object.keys(cloths).sort()).toEqual(Object.keys(robes).sort());
  expect(Object.keys(lights).sort()).toEqual(Object.keys(jades).sort());
  const colours = Object.values(cloths).flatMap(({ dye, thread }) => [dye, thread]);
  for (const colour of [...colours, ...Object.values(lights)]) {
    const { h, s } = new Color(colour).getHSL({ h: 0, s: 0, l: 0 });
    // Red, orange and amber belong to danger.
    if (s > 0.2) expect(h * 360).toSatisfy((hue: number) => hue > 80 && hue < 280);
  }
  expect(new Set(Object.values(cloths).map(({ weave }) => weave)).size).toBe(Object.keys(robes).length);
});
it('draws a fighter without robe and jade as before, and leaves the bare material alone', () => {
  const bare = compiled(weldedMaterial(env)),
    material = weldedMaterial(env),
    key = material.customProgramCacheKey();
  const worn = dress(material);
  expect(material.customProgramCacheKey()).not.toBe(key);
  expect(weldedMaterial(env).customProgramCacheKey()).toBe(key);
  const shader = compiled(material);
  expect(shader.vertexShader).toContain('vRobe = position;');
  expect(bare.fragmentShader).not.toContain('uWeave');
  // The cloth is only touched under this condition, and the light of a jade is added after what glows is settled.
  expect(shader.fragmentShader).toContain('if (uWeave > 0.5 && vSurface.x > 0.88)');
  expect(shader.fragmentShader.indexOf('uGleam * (')).toBeGreaterThan(shader.fragmentShader.indexOf('totalEmissiveRadiance = fire'));
  expect(worn.uWeave.value).toBe(0);
  expect(worn.uGleam.value.getHex()).toBe(0);
  for (const robe of Object.keys(robes) as Robe[])
    for (const jade of Object.keys(jades) as Jade[]) {
      put(worn, robe, jade);
      expect(worn.uWeave.value).toBe(cloths[robe].weave);
      expect(worn.uGleam.value.getHex()).toBe(lights[jade]);
    }
  put(worn);
  expect(worn.uWeave.value).toBe(0);
  expect(worn.uGleam.value.getHex()).toBe(0);
});
it('declares every name once, or the card refuses the shader and nobody is seen', () => {
  const material = weldedMaterial(env);
  dress(material);
  const { vertexShader, fragmentShader } = compiled(material);
  for (const source of [vertexShader, fragmentShader]) {
    const names = [...source.matchAll(/^\s*(?:varying|uniform|attribute)\s+(?:(?:low|medium|high)p\s+)?\w+\s+(\w+)/gm)].map(([, name]) => name);
    expect(names).toContain('vSurface');
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  }
});
it('knows cloth and steel by the numbers the three models are made with', () => {
  for (const [name, steel] of [['ronin', 1], ['vophu', 0], ['transu', 0]] as const) {
    const file = readFileSync(`public/assets/${name}.glb`),
      { materials } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as {
        materials: { name: string; pbrMetallicRoughness: { roughnessFactor?: number; metallicFactor?: number } }[];
      };
    const share = (n = 1) => Math.round(n * 255) / 255;
    const cloth = materials.filter((m) => share(m.pbrMetallicRoughness.roughnessFactor) > 0.88).map((m) => m.name);
    expect(cloth).toEqual(['M_Cloth']);
    expect(materials.filter((m) => share(m.pbrMetallicRoughness.metallicFactor) >= 0.55).length).toBe(steel);
  }
});
