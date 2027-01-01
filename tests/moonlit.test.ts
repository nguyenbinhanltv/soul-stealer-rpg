import { Color, PerspectiveCamera, Scene, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import type { OmenId, SimState } from '../src/game/types';
import type { FrameInfo } from '../src/render/contracts';
import type { Kit } from '../src/render/vfx/kit';
import { createMoonlit, MOONLIT } from '../src/render/vfx/moonlit';

describe('the moon on the stones around him', () => {
  const scene = new Scene(), env = { omen: null as OmenId | null }, root = new Vector3(2, 0, 1), camera = new PerspectiveCamera();
  camera.position.set(2, 12, 11);
  const system = createMoonlit({ ctx: { scene, env, camera, anchors: { root } }, clock: { dt: 1 / 60 } } as unknown as Kit);
  const pool = scene.children[0] as Mesh<never, ShaderMaterial>;
  /** How bright it is after so many seconds under this sky. */
  const after = (seconds: number, omen: OmenId | null, phase: SimState['phase'] = 'playing') => {
    env.omen = omen;
    for (let i = 0; i < seconds * 60; i++) system.update({} as FrameInfo, { phase } as SimState);
    return pool.visible ? (pool.material.uniforms.uMoon.value as Color).b : 0;
  };

  it('is drawn on the first frame, so that nothing is built in the middle of a fight', () => {
    after(1 / 60, null);
    expect(pool.visible).toBe(true);
    expect(after(1 / 60, null)).toBe(0);
  });

  it('comes with a storm and with an eclipse, and goes with them', () => {
    expect(after(4, 'storm')).toBeCloseTo(MOONLIT.storm, 1);
    expect(after(4, 'eclipse')).toBeCloseTo(MOONLIT.eclipse, 1);
    expect(after(4, null)).toBe(0);
    expect(after(4, 'blood')).toBe(0);
  });

  it('stays away from the title', () => expect(after(4, 'eclipse', 'title')).toBe(0));

  it('lies around him, and more of it behind him than in front of him as the eye sees him', () => {
    after(1, 'eclipse');
    expect(pool.position.x).toBeCloseTo(root.x);
    expect(pool.position.z).toBeLessThan(root.z);
    expect(root.z - pool.position.z).toBeLessThan(pool.scale.z / 2);
    root.set(-5, 0, 3);
    after(1 / 60, 'eclipse');
    expect(pool.position.distanceTo(root)).toBeLessThan(1);
  });
});
