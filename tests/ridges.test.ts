import { MeshStandardMaterial, ShaderLib, type WebGLProgramParametersWithUniforms } from 'three';
import { expect, it } from 'vitest';
import { Environment } from '../src/render/environment';
import { stylize } from '../src/render/stylized';

it('draws the boulders with bare ridges, and leaves the stage with its warnings alone', () => {
  const material = stylize(new MeshStandardMaterial(), new Environment('spring'), { detail: 1, grain: 'bank' });
  const shader = { uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader } as unknown as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined as never);
  const text = shader.fragmentShader;
  expect(text).toContain('float stRidge');
  // The stones one fights on reach to about seven metres.
  expect(text).toMatch(/stOff = smoothstep\(7\.6, 8\.6, length\(stP\.xz\)\)/);
  expect(text).toMatch(/stTone \+= stOff \* \(/);
});
