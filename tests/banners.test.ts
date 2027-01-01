import { Group, Matrix4, Scene, Vector3, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { EliteTrait, EnemyState } from '../src/game/types';
import { Banners } from '../src/render/actors/banners';
import type { EnemyView } from '../src/render/actors/enemyView';
import type { RenderContext } from '../src/render/contracts';

const foe = (trait: EliteTrait | null, more: Partial<EnemyState> = {}) => ({ trait, anim: 'move', animTime: 0, animDuration: 0, radius: 0.5, height: 1.8, ...more }) as EnemyState;

describe('the banner of whoever shields the others', () => {
  const scene = new Scene(), banners = new Banners({ scene, env: { uniforms: { uTime: { value: 0 } } } } as unknown as RenderContext);
  const mesh = scene.children[0] as InstancedMesh;
  /** Those who carry one, and how large and where the first is. He stands at the origin and looks to the south. */
  const carried = (...foes: EnemyState[]) => {
    const view = { model: new Group(), locate: (_: string, out: Vector3) => out.set(0, 1, 0) } as unknown as EnemyView;
    banners.begin();
    for (const it of foes) banners.add(view, it);
    banners.flush();
    const place = new Matrix4();
    if (mesh.count) mesh.getMatrixAt(0, place);
    return { count: mesh.count, seen: mesh.visible, size: mesh.count ? new Vector3().setFromMatrixScale(place).x : 0, at: new Vector3().setFromMatrixPosition(place) };
  };

  it('is there for the first frame, so that nothing is built in the middle of a fight', () => expect(mesh.count).toBe(1));

  it('is carried by him alone, on his back', () => {
    expect(carried(foe('volatile'), foe('shade'), foe(null))).toMatchObject({ count: 0, seen: false });
    const { count, seen, at } = carried(foe('volatile'), foe('aegis'));
    expect({ count, seen }).toEqual({ count: 1, seen: true });
    expect(at.z).toBeLessThan(0);
  });

  it('rises with him and goes down with him', () => {
    const whole = carried(foe('aegis')).size;
    expect(carried(foe('aegis', { anim: 'spawn', animTime: 0.1, animDuration: 1 })).count).toBe(0);
    expect(carried(foe('aegis', { anim: 'spawn', animTime: 1, animDuration: 1 })).size).toBeCloseTo(whole);
    expect(carried(foe('aegis', { anim: 'death', animTime: 0.2, animDuration: 1 })).size).toBeLessThan(whole * 0.6);
    expect(carried(foe('aegis', { anim: 'death', animTime: 0.5, animDuration: 1 })).count).toBe(0);
  });

  it('is no taller than a house on the tallest, and never asks for more room than there is', () => {
    expect(carried(foe('aegis', { height: 9 })).size).toBeLessThanOrEqual(1.25);
    expect(carried(...Array.from({ length: 40 }, () => foe('aegis'))).count).toBe(mesh.instanceMatrix.count);
  });
});
