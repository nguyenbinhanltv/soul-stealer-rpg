import * as T from 'three';
import { expect, it, vi } from 'vitest';
import { carve, CUT, POOL } from '../../src/render/arena/floor';
import { banner, bed, frozen } from '../../src/render/arena/shapes';
import { ArenaStage } from '../../src/render/arena/stage';
import { LAYER_REFLECT, type AssetName } from '../../src/render/contracts';
import { Environment, LANTERN_LIGHTS, WATER_LEVEL } from '../../src/render/environment';
import { KeptShadow, LAYER_KEPT } from '../../src/render/keptShadow';
import { Copies } from '../../src/render/shore/copies';
import { stylize } from '../../src/render/stylized';
import type { PondContext } from '../../src/render/world/water';
import { distance, offset, pt } from '../../src/world/shore';
import { ringCenter, ringRadius } from '../../src/world/versus';
import { assetsOf } from '../figures';

/** The stage without a graphics card: every prop is a box, named after what it stands for. */
function stage(floor?: T.Mesh, kept?: KeptShadow) {
  const shapes = new Map<string, T.Mesh>(),
    node = (a: AssetName, n: string) => {
      if (floor && n === 'ground') return floor;
      let mesh = shapes.get(a + n);
      if (!mesh) {
        const solid = new T.BoxGeometry(1, 2, 1).translate(0, 1, 0);
        solid.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(72).fill(1), 3));
        shapes.set(a + n, (mesh = new T.Mesh(solid, new T.MeshStandardMaterial({ name: 'M_Stone' }))));
        mesh.name = n;
      }
      return mesh;
    };
  const scene = new T.Scene(),
    parts = () => [new T.Mesh(new T.PlaneGeometry())],
    env = Object.assign(new Environment('winter'), kept && { kept }),
    context = { env, assets: { node, parts }, scene, quality: { reflection: 0 } };
  const made = new ArenaStage(context as unknown as PondContext, new T.Texture(), false);
  scene.add(made.root);
  return made;
}
const sun = new T.DirectionalLight();
/** The camera of a match over this place. */
function eye(x: number, z: number) {
  const camera = new T.PerspectiveCamera(30, 844 / 390, 0.1, 90);
  camera.position.set(ringCenter.x + x, 17, ringCenter.z + z + 15.5);
  camera.lookAt(ringCenter.x + x, 0.9, ringCenter.z + z);
  camera.updateMatrixWorld();
  return camera;
}

it('puts nothing on the floor, and what is tall behind the fight', () => {
  const made = stage(),
    at = new T.Vector3();
  made.apart = true;
  made.arrange(eye(0, 0), sun);
  made.root.updateMatrixWorld(true);
  const standing: string[] = [];
  made.root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || o.name === 'ground' || o.name === 'ice') return;
    o.getWorldPosition(at);
    // The model of the gate stands away from its own middle.
    if (o.name === 'gate') return;
    standing.push(o.name);
    expect(distance(pt(at.x, at.z), ringCenter), o.name).toBeGreaterThan(ringRadius + 2);
    if (!o.name.startsWith('lantern') && o.material instanceof T.MeshStandardMaterial) expect(at.z, o.name).toBeLessThan(ringCenter.z);
  });
  expect(standing.filter((name) => name === 'lantern_stone')).toHaveLength(8);
  expect(standing).toContain('bell_body');
  // The ice draws what the mirror has seen, so it must not be in the mirror itself.
  expect(made.root.getObjectByName('ice')!.layers.isEnabled(LAYER_REFLECT)).toBe(false);
  expect(made.root.getObjectByName('bell_body')!.layers.isEnabled(LAYER_REFLECT)).toBe(true);
  // Its words belong to the Tower.
  expect(standing).not.toContain('bell_light');
  made.dispose();
});

it('ends where the border is: whoever is held there stands on stone, and ice begins right behind him', async () => {
  const made = stage((await assetsOf('diorama')).node('diorama', 'ground') as T.Mesh);
  made.root.updateMatrixWorld(true);
  const floor = made.root.getObjectByName('ground')!,
    down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  /** On which share of a circle stone can be seen above the ice. */
  const paved = (far: number) => {
    const steps = 120;
    let seen = 0;
    for (let k = 0; k < steps; k++) {
      const { x, z } = offset(ringCenter, (k * 2 * Math.PI) / steps, far);
      down.ray.origin.set(x, 5, z);
      const [top] = down.intersectObject(floor);
      if (top?.point.y > WATER_LEVEL) seen++;
    }
    return seen / steps;
  };
  expect(paved(ringRadius)).toBeGreaterThan(0.85);
  expect(paved(ringRadius + 0.2)).toBeGreaterThan(0.8);
  expect(paved(ringRadius + 0.6)).toBeLessThan(0.25);
  made.dispose();
});

it('is one draw for each kind of piece, wherever the fight goes', () => {
  const made = stage();
  for (const [x, z] of [[0, 0], [0, -11], [0, 11], [-11, 0], [11, 0]]) {
    const camera = eye(x, z);
    made.update(pt(ringCenter.x + x, ringCenter.z + z), undefined, 1 / 60, false, camera.position);
    made.arrange(camera, sun);
    let draws = 0;
    made.root.traverseVisible((o) => {
      if (o.layers.isEnabled(0) && (o instanceof T.Mesh || o instanceof T.Sprite)) draws++;
    });
    expect(draws, x + ', ' + z).toBeLessThanOrEqual(15);
  }
  made.dispose();
});

it('has the shadow of all that stands there kept, and leaves none behind', () => {
  const kept = new KeptShadow(),
    made = stage(undefined, kept),
    camera = eye(0, 0),
    restart = vi.spyOn(kept, 'restart');
  kept.setLevel('low');
  restart.mockClear();
  kept.aim(ringCenter.x, ringCenter.z, new T.Vector3(0.4, 1, -0.3).normalize());
  made.arrange(camera, sun);
  const rows: T.InstancedMesh[] = [];
  made.root.traverse((o) => {
    if (o instanceof T.InstancedMesh && o.layers.mask === 1 << LAYER_KEPT && o.visible) rows.push(o);
  });
  // The eight lanterns are among them.
  expect(Math.max(...rows.map((r) => r.count))).toBeGreaterThanOrEqual(8);
  made.dispose();
  // What it shows belongs to a place that is gone.
  expect(restart).toHaveBeenCalled();
});

it('shows the lanterns around the floor in their whole shape', () => {
  const made = stage(),
    show = vi.spyOn(Copies.prototype, 'show'),
    camera = eye(0, 0);
  made.arrange(camera, sun);
  // Without the eye all would have the shape of what is far away.
  expect(show.mock.lastCall![2]).toBe(camera.position);
  show.mockRestore();
  made.dispose();
});

it('has ice up to the stones and further than anybody sees, which never faces down', () => {
  const sheet = frozen(ringRadius),
    at = sheet.getAttribute('position'),
    near = sheet.getAttribute('uv'),
    far = Array.from({ length: at.count }, (_, i) => Math.hypot(at.getX(i), at.getZ(i)));
  expect(Math.min(...far)).toBeLessThan(ringRadius);
  expect(Math.max(...far)).toBeGreaterThan(150);
  for (let i = 0; i < at.count; i++) expect(near.getX(i) >= 0 && near.getX(i) <= 1).toBe(true);
  const [a, b, c] = [0, 1, 2].map((k) => new T.Vector3().fromBufferAttribute(at, sheet.index!.getX(k)));
  expect(b.sub(a).cross(c.sub(a)).y).toBeGreaterThan(0);
});

it('hangs a cloth that is still at the pole and moves at its end', () => {
  const { cloth, pole } = banner(),
    at = cloth.getAttribute('position'),
    sway = cloth.getAttribute('uv'),
    rows = Array.from({ length: at.count }, (_, i) => [at.getY(i), sway.getX(i)]).sort((a, b) => b[0] - a[0]);
  expect(rows[0][1]).toBe(0);
  expect(rows.at(-1)![1]).toBe(1);
  pole.computeBoundingBox();
  expect(pole.boundingBox!.max.y).toBeGreaterThan(rows[0][0]);
});

it('has its border within the ring, on a bed between the ice and the stones', () => {
  const [from, to] = CUT.band;
  // Whoever is held stands on the band, and not past it.
  expect(from).toBeGreaterThan(ringRadius - 1);
  expect(to).toBeLessThan(ringRadius);
  const under = bed(ringRadius);
  under.computeBoundingBox();
  expect(under.boundingBox!.max.x).toBeLessThan(ringRadius + 0.3);
  // It faces up, or nobody would see it.
  expect(under.getAttribute('normal').getY(0)).toBeCloseTo(1);
  under.dispose();
});

it('shows the strokes of the chisel on its stones, and none on the flower and the band', () => {
  const stone = stylize(new T.MeshStandardMaterial(), new Environment('winter'), { detail: 0.75, grain: 'stone', wet: true, stage: true }),
    shader = { uniforms: {}, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader };
  carve(stone, new T.Vector3(), 14, new T.Color(), true);
  stone.onBeforeCompile(shader as unknown as T.WebGLProgramParametersWithUniforms, undefined as never);
  const text = shader.fragmentShader;
  expect(text).toMatch(/float hTop = .*\(1\.0 - fIn\) \* smoothstep\(2\.7, 3\.2, fR\);/);
  // Lighter and darker, never another colour: that is for what one has to look at.
  expect(text).toMatch(/diffuseColor\.rgb \*= 1\.0 \+ \(.*hCut.*\) \* hTop;/);
});

it('keeps the light on the floor to where the two fight, and the border in sight from everywhere', () => {
  // What judges chose 26 to 0 who did not know which picture was which: see MAP_GRAPHICS_LOOP_STATE.md, round 25.
  expect(POOL.far).toBeLessThan(0.45 * POOL.near);
  expect(POOL.band).toBeGreaterThan(2 * POOL.far);
  // A long sword and both who cross it stand in the light.
  expect(POOL.from).toBeGreaterThan(2);
  const made = stage();
  made.update(ringCenter, undefined, 1 / 60, false, new T.Vector3());
  expect(made['context'].env.uniforms.uHush.value.w).toBeGreaterThan(0.9);
  made.dispose();
});

it('lets the light of the stage follow the middle between the two, without a jump', () => {
  const made = stage(),
    { env } = made['context'],
    slot = env.uniforms.uLightPosition.value[LANTERN_LIGHTS - 1],
    step = () => made.update(ringCenter, undefined, 1 / 60, false, new T.Vector3());
  step();
  const before = slot.x;
  expect(before).toBeCloseTo(ringCenter.x);
  made.aim(pt(ringCenter.x + 8, ringCenter.z));
  step();
  expect(slot.x - before).toBeGreaterThan(0);
  expect(slot.x - before).toBeLessThan(0.6);
  for (let i = 0; i < 240; i++) step();
  expect(slot.x).toBeCloseTo(ringCenter.x + 8, 1);
  expect(env.uniforms.uLightColor.value[LANTERN_LIGHTS - 1].r).toBeGreaterThan(0);
  made.dispose();
});

it('shows the sky behind it only to a camera that comes down to the horizon', () => {
  const made = stage(),
    sky = made.root.getObjectByName('backdrop')!;
  // In a fight, wherever it goes.
  for (const z of [0, -11, 11]) {
    made.arrange(eye(0, z), sun);
    expect(sky.visible, 'z ' + z).toBe(false);
  }
  const low = eye(0, 0);
  low.position.set(ringCenter.x, 3.5, ringCenter.z + 11);
  low.lookAt(ringCenter.x, 1.2, ringCenter.z);
  low.updateMatrixWorld();
  made.arrange(low, sun);
  expect(sky.visible).toBe(true);
  // It goes along with the eye, so no edge of it is ever seen, and the ice does not mirror it.
  expect(sky.position.distanceTo(low.position)).toBeLessThan(1e-6);
  expect(sky.layers.isEnabled(LAYER_REFLECT)).toBe(false);
  made.dispose();
});

it('has ice without snow along the border, and a sign on every banner that hangs with its cloth', () => {
  const shore = (swept: boolean) => frozen(ringRadius, swept).getAttribute('uv').getX(0);
  expect(shore(false)).toBeGreaterThan(0.5);
  expect(shore(true)).toBeLessThan(-0.5);
  const plain = banner().cloth,
    painted = banner(true).cloth,
    at = painted.getAttribute('position'),
    first = plain.getAttribute('position').count;
  expect(at.count).toBeGreaterThan(first);
  plain.computeBoundingBox();
  const { min, max } = plain.boundingBox!;
  for (let i = first; i < at.count; i++) {
    expect(at.getX(i)).toBeGreaterThan(min.x);
    expect(at.getX(i)).toBeLessThan(max.x);
    // In front of the cloth, near enough to cast no light of its own.
    expect(at.getZ(i) - max.z).toBeCloseTo(0.014, 3);
  }
});
