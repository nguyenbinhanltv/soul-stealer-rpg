import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Environment } from '../src/render/environment';
import { paletteOf } from '../src/render/palette';
import { shineOn } from '../src/render/world/moonpath';

const shape = { x: 0.99955, y: 0.42 };
/** What the pond knows of the disc under this sky. */
function shown(omen: Parameters<typeof paletteOf>[1], hidden = 0) {
  const { uniforms } = new Environment('spring');
  shineOn(uniforms, paletteOf('spring', omen), new Vector3(-0.245, 0.575, -0.785).normalize(), shape, hidden);
  return { ...uniforms.uDiscLight.value, at: uniforms.uDiscAt.value };
}

it('shows nothing until somebody says where it stands', () => {
  expect(new Environment('spring').uniforms.uDiscLight.value.w).toBe(0);
});

it('shows the moon where the sky has it, as large, and as far as the clouds let it through', () => {
  const { at, w } = shown(null);
  expect(at.y).toBeCloseTo(0.58, 1);
  expect(at.w).toBe(shape.x);
  expect(w).toBe(1);
  expect(shown('storm', 1).w).toBeLessThan(0.1);
  // An eclipse is the sky's own: the mirror keeps its ring of light.
  expect(shown('eclipse').w).toBe(0);
});

it('keeps a large red moon far darker than a warning', () => {
  const blood = shown('blood');
  expect(Math.max(blood.x, blood.y, blood.z)).toBeLessThan(0.4);
});
