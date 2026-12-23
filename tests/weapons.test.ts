/** The flying weapons are made of parts that move by themselves. What the models say about them must fit what the game does with it. */
import { readFileSync } from 'node:fs';
import { Mesh, Texture, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BladeArchetype } from '../src/game/types';
import { habitsOf, Pieces } from '../src/render/actors/living';

const FAMILIES: BladeArchetype[] = ['slash', 'pierce', 'crush'];
const FORMS = [1, 2, 3];
const NUMBERS_PER_SILK = 5;

/** Pictures do not matter here, and nothing outside a browser can read them. */
const loader = new GLTFLoader().register(() => ({ name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new Texture()) }));
let model: Object3D;

beforeAll(async () => {
  const file = readFileSync('public/assets/blades.glb');
  model = (await loader.parseAsync(new Uint8Array(file).buffer, '')).scene;
});

/** Numbers of the parts the vertices below a node belong to; 0 is the weapon itself. */
function partsOf(name: string): number[] {
  const parts = new Set<number>();
  model.getObjectByName(name)!.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const piece = o.geometry.getAttribute('_piece');
    for (let i = 0; i < piece.count; i++) parts.add(piece.getX(i));
  });
  return [...parts].sort((a, b) => a - b);
}

describe.each(FAMILIES.flatMap((family) => FORMS.map((form) => `${family}_${form}`)))('%s', (name) => {
  const extras = () => model.getObjectByName(`blade_${name}`)!.userData;

  it('says how each of its parts moves, and has no more than the shader holds', () => {
    const habits = habitsOf(extras().pieces);
    expect(partsOf(`blade_${name}`)).toEqual([0, ...habits.map((_, i) => i + 1)]);
    expect(habits.length).toBeLessThan(new Pieces().places.value.length);
    for (const { axis } of habits) expect(axis.length()).toBeCloseTo(1, 2);
  });

  it('wears light on parts it has', () => {
    const parts = partsOf(`blade_${name}`);
    for (const part of partsOf(`light_${name}`)) expect(parts).toContain(part);
  });

  it('knows where its silk is tied and where its edge runs', () => {
    const { base, silks, tip } = extras();
    expect(silks.length % NUMBERS_PER_SILK).toBe(0);
    expect(silks.length).toBeGreaterThan(0);
    expect(tip).toBeGreaterThan(base);
  });
});

it('gains parts with every form', () => {
  for (const family of FAMILIES) {
    const counts = FORMS.map((form) => partsOf(`blade_${family}_${form}`).length);
    expect(counts).toEqual([...new Set(counts)].sort((a, b) => a - b));
  }
});
