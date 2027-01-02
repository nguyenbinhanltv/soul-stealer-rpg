import * as T from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { Environment } from '../src/render/environment';
import { stageSurface } from '../src/render/world/diorama';
import { createLanterns } from '../src/render/world/lanterns';
import { stylize } from '../src/render/stylized';

afterEach(() => vi.unstubAllGlobals());

const drawn = (material: T.Material) => {
  const shader = { uniforms: {}, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader } as unknown as T.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined as never);
  return shader.fragmentShader;
};
const SWEPT = /#ifdef ST_BANK\n\s*\{\n\s*float stFar = length\(stP\.xz\);/;

it('sweeps the floor of the Tower, and no other stone', () => {
  const env = new Environment('spring'), stone = new T.MeshStandardMaterial({ vertexColors: true });
  stone.name = 'M_Stone';
  const floor = stageSurface(stone, env, 'bank');
  expect(floor.defines).toHaveProperty('ST_BANK');
  expect(drawn(floor)).toMatch(SWEPT);
  // The same lines stand in every shader of scenery, and only the body of paving and rock takes them.
  const arena = stylize(stone.clone(), env, { detail: 0.75, grain: 'stone', wet: true, stage: true });
  expect(arena.defines).not.toHaveProperty('ST_BANK');
});

it('keeps away from the rocks round the pool and from what stands upright', () => {
  const env = new Environment('spring'), stone = new T.MeshStandardMaterial();
  stone.name = 'M_Stone';
  const text = drawn(stageSurface(stone, env, 'bank'));
  const floor = /float stFloor = (.*);/.exec(text)![1];
  expect(floor).toContain('1.0 - smoothstep(6.5, 6.9, stFar)');
  expect(floor).toContain('smoothstep(0.55, 0.85, stNormal.y)');
});

it('darkens the roofs of the lanterns, and not in a workshop, nor the glow of the one that burns for him', () => {
  const env = new Environment('spring'), scene = new T.Scene(), box = new T.BoxGeometry();
  const places = Array.from({ length: 8 }, (_, i) => ({ position: new T.Vector3(8 * Math.cos(i), 0, 8 * Math.sin(i)), yaw: 0, scale: 1 }));
  const ctx = { env, scene, assets: { anchors: () => places, parts: () => [{ geometry: box, material: new T.MeshStandardMaterial({ name: 'M_Stone' }) }] } } as unknown as Parameters<typeof createLanterns>[0];
  const lanterns = createLanterns(ctx), frame = { time: 1, dt: 10, simDt: 10 } as never;
  const stone = scene.getObjectByName('lantern_stone') as T.InstancedMesh, halo = scene.getObjectByName('lantern_halo') as T.InstancedMesh;
  const glow = () => (halo.geometry.getAttribute('aHalo') as T.BufferAttribute), wide = () => ((halo.material as T.ShaderMaterial).uniforms.uCap.value as T.Vector2).x;
  const shader = { uniforms: {} as Record<string, T.IUniform>, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader };
  (stone.material as T.Material).onBeforeCompile(shader as never, undefined as never);

  lanterns.update!(frame, { omen: { lantern: 2 } } as never);
  expect(shader.uniforms.uCaps.value).toBe(1);
  expect(wide()).toBeLessThan(1);
  const [soul, plain] = [glow().getW(2), glow().getW(3)];
  lanterns.update!(frame, { omen: { lantern: 2 }, workshop: { site: 'drum' } } as never);
  expect(shader.uniforms.uCaps.value).toBe(0);
  expect(wide()).toBe(1);
  expect(glow().getW(2)).toBeCloseTo(soul, 3);
  expect(glow().getW(3)).toBeGreaterThan(plain * 1.5);
  lanterns.dispose?.();
});
