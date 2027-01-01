import { expect, it } from 'vitest';
import type { FrameInfo, RenderContext } from '../src/render/contracts';
import { Environment } from '../src/render/environment';
import { createHush, duelWith } from '../src/render/world/hush';
import type { SimState } from '../src/game/types';

const fight = (lord: { x: number; z: number } | null) =>
  ({ phase: 'playing', player: { x: 0, z: 2 }, boss: lord && { enemyId: 7 }, enemies: lord ? [{ id: 7, ...lord }] : [] }) as unknown as SimState;
const frame = { dt: 1 / 60 } as FrameInfo;

it('finds the middle between him and the lord, and room for both', () => {
  expect(duelWith(fight(null))).toBeNull();
  expect(duelWith({ ...fight({ x: 0, z: -2 }), phase: 'dead' } as SimState)).toBeNull();
  const { x, z, reach } = duelWith(fight({ x: 0, z: -18 }))!;
  expect([x, z]).toEqual([0, -8]);
  expect(reach).toBeGreaterThan(10);
});

it('grows dark without a jump, and is gone when the lord is', () => {
  const env = new Environment('summer'),
    hush = env.uniforms.uHush.value,
    made = createHush({ env } as RenderContext);
  made.update(frame, fight(null));
  expect(hush.w).toBe(0);
  let last = 0;
  for (let i = 0; i < 360; i++) {
    made.update(frame, fight({ x: 0, z: -4 }));
    expect(hush.w - last).toBeLessThan(0.02);
    last = hush.w;
  }
  expect(hush.w).toBeGreaterThan(0.5);
  for (let i = 0; i < 600; i++) made.update(frame, fight(null));
  expect(hush.w).toBe(0);
});
