import { readFileSync } from 'node:fs';
import { ShaderLib, UniformsUtils, type IUniform, type MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { expect, it } from 'vitest';
import { limelit } from '../src/render/actors/limelight';
import { weldedMaterial } from '../src/render/actors/weld';
import type { Environment } from '../src/render/environment';

const env = { uniforms: {} } as Environment;
/** What three would hand to the graphics card for this material. */
function compiled(material: MeshStandardMaterial) {
  const { vertexShader, fragmentShader, uniforms } = ShaderLib.standard;
  const shader = { vertexShader, fragmentShader, uniforms: UniformsUtils.clone(uniforms) } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined!);
  return shader;
}
const share = (shader: WebGLProgramParametersWithUniforms) => (shader.uniforms.uLimelight as IUniform<number>).value;

it('lights whoever is played and nobody else, with one program for both', () => {
  const foe = weldedMaterial(env);
  const played = limelit(weldedMaterial(env));
  expect(share(compiled(foe))).toBe(0);
  expect(share(compiled(played))).toBe(1);
  expect(compiled(played).fragmentShader).toBe(compiled(foe).fragmentShader);
  expect(played.customProgramCacheKey()).toBe(foe.customProgramCacheKey());
});

it('changes light and backlight only under that condition, before the backlight is added and before what is lit is held below the bloom', () => {
  const { fragmentShader: text } = compiled(weldedMaterial(env));
  const [before, rest] = text.split('if (uLimelight > 0.0) {');
  const [block, after] = rest.split(/\n\s*\}/, 2);
  expect(block).toMatch(/stLit = stLit \* [\d.]+ \+ diffuseColor\.rgb \* [\d.]+;/);
  // From above only: what looks down or aside gets none of it.
  expect(block).toMatch(/stRim = .*saturate\(stNormal\.y\)/);
  expect(before).toContain('float stRim =');
  expect(before).not.toContain('stLit += uRimColor');
  expect(after.trimStart().startsWith('stLit += uRimColor * (stRim * uStRim * vSurface.z')).toBe(true);
  expect(text.indexOf('ST_LIT_LIMIT / max')).toBeGreaterThan(text.indexOf('uLimelight > 0.0'));
});

it('reaches the body, the veil and the weapon of a player in all three modes, and not his image in ink', () => {
  const source = (name: string) => readFileSync(`src/render/${name}.ts`, 'utf8');
  // Every material that one of these files makes for a player goes through it.
  for (const name of ['worldActor', 'actors/fighter', 'actors/outfit'])
    for (const [, before] of source(name).matchAll(/(\w*\(?)weldedMaterial\((?:this|ctx)?\.?env/g)) expect(before, name).toBe('limelit(');
  expect(source('worldActor')).toContain('new Body(cast, shape, figure && limelit)');
  for (const name of ['actors/player', 'actors/fighter']) expect(source(name)).toContain('new Body(ctx, shape, limelit)');
  for (const name of ['actors/rival', 'actors/guardian', 'actors/enemyView', 'actors/body']) expect(source(name)).not.toContain('limelit');
});
