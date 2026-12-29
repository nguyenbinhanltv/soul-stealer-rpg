import { type InstancedBufferGeometry, type Mesh, Scene, Texture } from 'three';
import { expect, it } from 'vitest';
import { ORDER } from '../../src/render/vfx/shading';
import { sign, WorldGround } from '../../src/render/worldGround';
import { touches } from '../../src/render/worldSigns';
import { WorldThreats } from '../../src/render/worldThreats';
import { HZ, type Frame } from '../../src/world/protocol';
import { covers, type Ground } from '../../src/world/runs';

const lane: Ground = { kind: 'water', x: 1, z: 2, face: 0.7, reach: 12, width: 2.8, lands: 90, ends: 570 };
const bell: Ground = { ...lane, reach: 6, width: 3, lands: 60, ends: 90, blow: true };
const fire: Ground = { ...{ kind: 'fire', x: -2, z: 27, face: 0, reach: 1.8 }, lands: 60, ends: 210, blow: true };
const ice: Ground = { ...fire, kind: 'ice', reach: 2.4 };

it('warns of a blow of the bell where the rules feel it, and of nothing else', () => {
  for (const g of [bell, fire, ice]) {
    const mark = sign(g, 30)!;
    expect([mark.time, mark.duration]).toEqual([0.5, 1]);
    let hits = 0;
    for (let x = -12; x <= 12; x += 0.31)
      for (let z = -12; z <= 40; z += 0.31) {
        const near = covers(g, { x, z });
        if (near) hits++;
        // Within a hair of the line both answers are right.
        if (near !== covers(g, { x, z }, near ? -0.02 : 0.02)) continue;
        expect(touches(mark, { x, z }, 0.001), [g.kind, x, z].join(' ')).toBe(near);
      }
    expect(hits).toBeGreaterThan(50);
    // Once it has landed it is ground, and no warning any more.
    expect(sign(g, 60)).toBeUndefined();
  }
  // The slow water of the ferryman strikes nobody.
  expect(sign(lane, 0)).toBeUndefined();
  // Signs that land together are two warnings, and neither has the number of a foe.
  const ids = [bell, fire, ice, { ...ice, lands: 165 }].map((g) => sign(g, 0)!.id);
  expect(new Set(ids).size).toBe(4);
  expect(Math.min(...ids)).toBeGreaterThan(1e5);
});
it('draws every ground in one call beneath the warnings, and an empty floor not at all', () => {
  const scene = new Scene(),
    ground = new WorldGround(scene, { value: new Texture() }),
    { mesh, data, stride } = ground.batch;
  // Once without anything, so that the picture does not wait for it in a fight.
  ground.draw([], 0, 0);
  ground.draw([], 1, 0);
  expect(mesh.visible).toBe(false);
  ground.draw([lane, fire, ice], 90, 1);
  expect(scene.children).toEqual([mesh]);
  expect(mesh.geometry.instanceCount).toBe(3);
  expect(mesh.renderOrder).toBeLessThan(ORDER.telegraph);
  // The kind picks the shape, so nothing hangs on the colour alone.
  expect([0, 1, 2].map((i) => data[i * stride + 3])).toEqual([0, 1, 2]);
  expect([...data.subarray(0, 3)].map((v) => +v.toFixed(3))).toEqual([1, 2, 0.7]);
  // It is there from the first tick on, waits until it works, and then flows.
  ground.draw([lane], 45, 1);
  expect([...data.subarray(8, 12)]).toEqual([0.75, 0, 8.75, 1]);
  ground.draw([lane], 150, 1);
  expect([...data.subarray(8, 10)]).toEqual([-1, 1]);
  ground.draw([lane], 570, 1);
  expect(mesh.visible).toBe(false);
  // Whatever a room would send, no more is drawn than there is room for.
  ground.draw(Array(40).fill(fire), 90, 1);
  expect(mesh.geometry.instanceCount).toBe(12);
  ground.dispose();
  expect(scene.children).toEqual([]);
});
it('takes the ground off the floor with the room it belongs to', () => {
  const scene = new Scene(),
    threats = new WorldThreats(scene),
    mesh = scene.children.find((o) => o.name === 'vfx.ground') as Mesh<InstancedBufferGeometry>;
  const paint = (frame?: object) =>
    threats.draw([], frame as Frame | undefined, { x: 0, z: 0 }, 0, 1 / HZ, 1, false);
  const draw = (run?: object) => paint({ area: 'shore', tick: 80, run });
  draw({ ground: [lane, fire] });
  expect([mesh.visible, mesh.geometry.instanceCount]).toEqual([true, 2]);
  expect(threats.covers(fire, 0.5)).toBe(false);
  // A blow of the bell counts as a warning until it lands, also for the animals that must not hide it.
  draw({ ground: [{ ...fire, lands: 100 }] });
  expect(threats.covers(fire, 0.5)).toBe(true);
  // A room of the released version says nothing about its floor.
  draw({});
  expect(mesh.visible).toBe(false);
  draw({ ground: [lane] });
  draw();
  expect(mesh.visible).toBe(false);
  draw({ ground: [lane] });
  paint();
  expect(mesh.visible).toBe(false);
  threats.dispose();
  expect(scene.children).toEqual([]);
});
