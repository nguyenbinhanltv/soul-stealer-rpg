/** The ronin's last clips come in a file of their own, after him. The six who took the places of the three have all of theirs from the start. */
import { Group, Scene, Vector3, type AnimationClip } from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import { boneOf } from '../../src/render/actors/clips';
import type { Settings } from '../../src/engine/settings';
import { clipOf, WorldActor, WorldCast } from '../../src/render/worldActor';
import type { Calling } from '../../src/world/callings';
import type { Pose } from '../../src/world/protocol';
import { openingOf } from '../../src/render/assets';
import { assetsOf, FIGHTERS, FIGURES } from '../figures';

vi.mock('../../src/flags', async (original) => {
  const all = await original<typeof import('../../src/flags')>();
  return { ...all, flags: { ...all.flags, figures: false } };
});

function castOf(footwork: boolean, assets: Awaited<ReturnType<typeof assetsOf>>, ownClips = false) {
  const cast = new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings);
  cast.footwork = footwork;
  cast.ownClips = ownClips;
  return cast;
}
let assets: Awaited<ReturnType<typeof assetsOf>>;
beforeAll(async () => {
  vi.stubGlobal('window', new EventTarget());
  assets = await assetsOf(...FIGHTERS, 'bearing');
});
const poseOf = (calling: Calling, more: Partial<Pose> = {}) =>
  ({ id: 'p', kind: 'ronin', calling, x: 0, z: 0, hp: 100, max: 100, face: 0, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0, ...more }) as Pose;

/** Somebody who stands in the world. */
function placed(cast: WorldCast, calling: Calling, own = false) {
  const actor = new WorldActor(cast, poseOf(calling), own);
  const root = new Group();
  root.add(actor.body.model);
  return { actor, root };
}

it('teaches the ronin to fall as soon as his last clips have come, whatever else he is to show', () => {
  let come = false;
  const cast = castOf(true, { ...assets, has: (name) => assets.has(name) && (come || name !== 'bearing') });
  const known = () => cast.clips('ronin').map(({ name }) => name);
  expect(clipOf({ calling: 'sword', anim: 'fall' }, (clip) => known().includes(clip))).toBe('hurt');
  expect(cast.learned()).toBe(false);
  come = true;
  expect(cast.learned()).toBe(true);
  expect(cast.learned()).toBe(false);
  expect(known()).toEqual(expect.arrayContaining(['fall', 'get_up', 'stagger']));
  expect(known()).not.toContain('stance');
  expect(clipOf({ calling: 'sword', anim: 'fall' }, (clip) => known().includes(clip))).toBe('fall');
});

it('lets whoever is there already learn them, in the body he has', () => {
  for (const footwork of [true, false])
    for (const own of [true, false]) {
      let come = false,
        gone = 0;
      const cast = castOf(footwork, { ...assets, has: (name) => assets.has(name) && (come || name !== 'bearing') });
      const { actor, root } = placed(cast, 'sword', own),
        { geometry, material } = actor.body.mesh,
        label = `footwork ${footwork}, own ${own}`;
      geometry.addEventListener('dispose', () => gone++);
      const lies = (from: number) => {
        for (let tick = from; tick < from + 20; tick++) actor.pose(poseOf('sword'), 1 / 60, tick, 0, 0, 0, 4);
        for (let tick = from + 20; tick <= from + 52; tick++) actor.pose(poseOf('sword', { anim: 'fall', until: from + 52 }), 1 / 60, tick, 0, 0, 0, 4);
        root.updateMatrixWorld(true);
        return actor.body.part('hips').getWorldPosition(new Vector3()).y < 0.45;
      };
      expect(lies(0), label).toBe(false);
      come = true;
      cast.learned();
      actor.learn();
      expect(lies(100), label).toBe(true);
      expect(actor.body.mesh.geometry).toBe(geometry);
      expect(actor.body.mesh.material).toBe(material);
      // Whoever comes later is drawn with the same body, and it leaves with the page.
      expect(placed(cast, 'sword').actor.body.mesh.geometry).toBe(geometry);
      expect(gone).toBe(0);
      actor.dispose();
      cast.dispose();
      expect(gone, label).toBe(1);
    }
});
it('has clips to learn that move only what was moved before, or a joint would stay where they left it', () => {
  const known = castOf(true, { ...assets, has: (name) => assets.has(name) && name !== 'bearing' });
  const bonesOf = (clips: readonly AnimationClip[]) => new Set(clips.flatMap(({ tracks }) => tracks.map(boneOf)));
  for (const all of [castOf(true, assets), castOf(true, assets, true)]) {
    const before = bonesOf(known.pattern('ronin').clips);
    expect([...bonesOf(all.pattern('ronin').clips)].filter((bone) => !before.has(bone))).toEqual([]);
    all.kit('ronin').layers.forEach((layer, i) => {
      const had = bonesOf(known.kit('ronin').layers[i]);
      expect([...bonesOf(layer)].filter((bone) => !had.has(bone))).toEqual([]);
    });
  }
});

it('leaves the six alone while nobody is drawn with them', () => {
  for (const figure of ['ronin', 'vophu', 'transu'] as const)
    for (const name of FIGURES) expect(openingOf(figure), `${name} with ${figure}`).not.toContain(name);
});
