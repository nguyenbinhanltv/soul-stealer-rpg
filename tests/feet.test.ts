/** Feet that stand must stay where they are while the body moves on. Measured on the models as they ship. */
import { readFileSync } from 'node:fs';
import { AnimationMixer, SkinnedMesh, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { ENEMIES, PLAYER } from '../src/game/config';
import { feetOf, strideOf } from '../src/render/actors/stride';

const STEPS = 200;
/** A sole lower than this touches the ground. */
const TOUCHING = 0.012;
/** Metres per second: five millimetres in a frame, which nobody sees at this distance. */
const UNSEEN = 0.3;

/** Pictures do not matter here, and nothing outside a browser can read them. */
const loader = new GLTFLoader().register(() => ({ name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new Texture()) }));

interface Point {
  bone: Object3D;
  at: Vector3;
}

/** Vertices that move with a bone alone, in the space of that bone. */
function skinOf(model: Object3D, foot: Object3D): Point[] {
  const sole: Point[] = [];
  model.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return;
    const bone = o.skeleton.bones.indexOf(foot as never);
    const { skinIndex, skinWeight, position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      for (let k = 0; k < 4; k++) {
        if (skinIndex.getComponent(i, k) !== bone || skinWeight.getComponent(i, k) < 0.9) continue;
        sole.push({ bone: foot, at: new Vector3().fromBufferAttribute(position, i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[bone]) });
      }
    }
  });
  return sole;
}

/** Mean speed over the ground of whatever part of a foot touches it, in metres per second. */
async function slide(asset: string, clipName: string, speed: number): Promise<number> {
  const file = readFileSync(`public/assets/${asset}.glb`);
  const { scene: model, animations } = await loader.parseAsync(new Uint8Array(file).buffer, '');
  const clip = animations.find(({ name }) => name === clipName)!;
  model.updateMatrixWorld(true);
  const soles = ['L', 'R'].map((side) => ['foot', 'toes'].flatMap((part) => model.getObjectByName(`${part}_${side}`) ?? []).flatMap((bone) => skinOf(model, bone)));
  const stride = strideOf(model, clip, feetOf(model));
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).play();
  let way = 0;
  let steps = 0;
  let before: { y: number; z: number }[][] = [];
  for (let i = 0; i <= STEPS; i++) {
    action.time = ((i / STEPS) % 1) * clip.duration;
    mixer.update(0);
    model.updateMatrixWorld(true);
    const now = soles.map((sole) =>
      sole.map(({ at, bone }) => {
        const { y, z } = at.clone().applyMatrix4(bone.matrixWorld);
        return { y, z: z + (i / STEPS) * stride };
      }),
    );
    now.forEach((sole, f) => {
      const low = sole.reduce((lowest, { y }, k) => (y < sole[lowest].y ? k : lowest), 0);
      if (i === 0 || sole[low].y > TOUCHING) return;
      way += Math.abs(sole[low].z - before[f][low].z);
      steps++;
    });
    before = now;
  }
  expect(steps).toBeGreaterThan(STEPS * 0.2);
  return (way / steps) * STEPS * (speed / stride);
}

describe('feet', () => {
  it.each([
    ['ronin', 'run', PLAYER.speed],
    ['brute', 'move', ENEMIES.brute.speed],
    ['warden', 'move', ENEMIES.warden.speed],
  ])('of the %s stand still on the ground', async (asset, clip, speed) => {
    expect(await slide(asset, clip, speed)).toBeLessThan(UNSEEN);
  });
});
