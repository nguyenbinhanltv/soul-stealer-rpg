import * as T from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { LAYER_REFLECT, type AssetLibrary, type AssetName } from '../../src/render/contracts';
import { Environment } from '../../src/render/environment';
import { KeptShadow, LAYER_KEPT } from '../../src/render/keptShadow';
import { billboards } from '../../src/render/shore/billboards';
import { pitch } from '../../src/render/shore/camps';
import { Copies } from '../../src/render/shore/copies';
import { Dock } from '../../src/render/shore/dock';
import { rng } from '../../src/render/shore/ground';
import { Lamps } from '../../src/render/shore/lamps';
import { Land } from '../../src/render/shore/land';
import { Surfaces } from '../../src/render/shore/surfaces';
import { Grass, scatter } from '../../src/render/shore/wilds';
import type { PondContext } from '../../src/render/world/water';
import { stylize } from '../../src/render/stylized';
import { WorldCover } from '../../src/render/worldCover';
import { UNDER } from '../../src/render/worldQuality';
import type { Frame } from '../../src/world/protocol';
import { origin, places, pt, trees, type Point } from '../../src/world/shore';
import { assetsOf } from '../figures';

afterEach(() => vi.unstubAllGlobals());
const stone = new T.MeshStandardMaterial(),
  box = new T.BoxGeometry(1, 1, 1);
/** Sees ten metres to either side of a point, whatever the height. */
const around = (x: number) => {
  const eye = new T.OrthographicCamera(x - 10, x + 10, 50, -50, -50, 50);
  return new T.Frustum().setFromProjectionMatrix(eye.projectionMatrix);
};
function row(xs: readonly number[], change: (piece: T.Mesh, i: number) => void = () => {}, shadows?: KeptShadow) {
  const root = new T.Group(),
    tile = new T.Group(),
    copies = new Copies(root, (material) => material, shadows);
  root.add(tile);
  const pieces = xs.map((x, i) => {
    const piece = new T.Mesh(box, stone);
    piece.position.x = x;
    change(piece, i);
    tile.add(piece);
    return piece;
  });
  copies.take(tile);
  copies.settle();
  const rows = root.children.filter((m): m is T.InstancedMesh => m instanceof T.InstancedMesh),
    held = (mesh: T.InstancedMesh, count = mesh.count) =>
      Array.from({ length: count }, (_, i) => mesh.instanceMatrix.array[i * 16 + 12]);
  return { root, tile, copies, pieces, rows, held };
}
/** What three would do before it draws the row for the light, and then for the camera. */
const counts = (mesh: T.InstancedMesh) => {
  const nothing = [] as unknown as Parameters<T.InstancedMesh['onBeforeShadow']>;
  mesh.onBeforeShadow(...nothing);
  const cast = mesh.count;
  mesh.onBeforeRender(...(nothing as unknown as Parameters<T.InstancedMesh['onBeforeRender']>));
  return { cast, seen: mesh.count };
};

it('draws only the copies that are in view, and writes them again only when others come', () => {
  const { copies, rows, held } = row([0, 8, 30, 38]);
  expect(rows).toHaveLength(1);
  const [mesh] = rows;
  copies.show(around(0));
  expect(held(mesh)).toEqual([0, 8]);
  const { version } = mesh.instanceMatrix;
  copies.show(around(1));
  expect(mesh.instanceMatrix.version).toBe(version);
  copies.show(around(34));
  expect(held(mesh)).toEqual([30, 38]);
  expect(mesh.instanceMatrix.version).toBe(version + 1);
  copies.show(around(100));
  expect(mesh.visible).toBe(false);
});

it('keeps the shadow of what stands about, and has it drawn again only when that is not what it was', () => {
  const shadows = new KeptShadow(),
    change = vi.spyOn(shadows, 'change'),
    { copies, pieces, rows, held } = row([0, 8, 30, 300], (piece) => (piece.castShadow = true), shadows);
  const kept = rows.find((mesh) => mesh.layers.mask === 1 << LAYER_KEPT)!;
  expect(rows).toHaveLength(2);
  copies.show(around(0));
  copies.keep();
  // No level, so there is no such map.
  expect(kept.visible).toBe(false);
  shadows.setLevel('low');
  shadows.aim(0, 0, new T.Vector3(0, 1, 0.01).normalize());
  shadows.due = false;
  change.mockClear();
  copies.keep();
  // It reaches further than the picture does.
  expect(held(kept)).toEqual([0, 8]);
  expect(change).toHaveBeenCalledTimes(1);
  copies.show(around(4));
  copies.keep();
  expect(change).toHaveBeenCalledTimes(1);
  pieces[1].visible = false;
  copies.show(around(0));
  copies.keep();
  expect(held(kept)).toEqual([0]);
  expect(change).toHaveBeenCalledTimes(2);
  copies.dispose();
  expect(kept.parent).toBeNull();
});

it('has the shadow that is kept drawn again as long as something falls', () => {
  const shadows = new KeptShadow(),
    { copies, pieces, rows, held } = row([0, 4], (piece) => (piece.castShadow = true), shadows),
    kept = rows.find((mesh) => mesh.layers.mask === 1 << LAYER_KEPT)!,
    [stalk] = pieces;
  shadows.setLevel('low');
  shadows.aim(0, 0, new T.Vector3(0, 1, 0.01).normalize());
  const frame = (falls: boolean) => {
    copies.release(stalk, falls);
    copies.show(around(0));
    shadows.due = false;
    const change = vi.spyOn(shadows, 'change');
    copies.keep();
    const changed = change.mock.calls.length > 0;
    change.mockRestore();
    return changed;
  };
  expect([frame(false), frame(false)]).toEqual([true, false]);
  expect([frame(true), frame(true), frame(true)]).toEqual([true, true, true]);
  expect(held(kept)).toEqual([4]);
  expect(stalk.layers.isEnabled(LAYER_KEPT)).toBe(true);
  stalk.visible = false;
  expect([frame(true), frame(true)]).toEqual([true, false]);
  stalk.visible = true;
  expect([frame(false), frame(false)]).toEqual([true, false]);
  expect(held(kept)).toEqual([0, 4]);
  expect(stalk.layers.isEnabled(LAYER_KEPT)).toBe(false);
});

it('keeps the shadow of what there is only one of as long as that is seen', () => {
  const shadows = new KeptShadow(),
    { copies, pieces } = row([0], (piece) => (piece.castShadow = true), shadows),
    [piece] = pieces;
  shadows.setLevel('low');
  copies.keep();
  expect(piece.layers.isEnabled(LAYER_KEPT)).toBe(true);
  piece.visible = false;
  copies.keep();
  expect(piece.layers.isEnabled(LAYER_KEPT)).toBe(false);
  piece.visible = true;
  copies.keep();
  copies.dispose();
  expect(piece.layers.isEnabled(LAYER_KEPT)).toBe(false);
});

it('gives the light what stands outside the picture and throws a shadow into it, and the camera only what it sees', () => {
  const { copies, rows, held } = row([0, 16, 40], (piece) => (piece.castShadow = true));
  const [mesh] = rows;
  copies.show(around(0), around(10));
  expect(held(mesh, 2)).toEqual([0, 16]);
  expect(counts(mesh)).toEqual({ cast: 2, seen: 1 });
  // The same pieces for the light, and one more of them in the picture.
  copies.show(around(10), around(10));
  expect(counts(mesh)).toEqual({ cast: 2, seen: 2 });
  // At a level without shadows nobody asks for them.
  copies.show(around(0));
  expect(counts(mesh)).toEqual({ cast: 1, seen: 1 });
});

it('keeps a row of its own for the mirror, which looks from elsewhere and not at everything', () => {
  const { copies, rows, held } = row([0, 8, 30], (piece, i) => {
    if (i) piece.layers.enable(LAYER_REFLECT);
  });
  const [view, mirror] = rows;
  expect(view.layers.isEnabled(LAYER_REFLECT)).toBe(false);
  expect(mirror.layers.isEnabled(0)).toBe(false);
  copies.show(around(0));
  copies.reflect(around(5));
  expect(held(view)).toEqual([0, 8]);
  expect(held(mirror)).toEqual([8]);
});

it('leaves out what is hidden, alone or with all around it, and lets go of what moves', () => {
  const { tile, copies, pieces, rows, held } = row([0, 2, 4]);
  const [mesh] = rows;
  pieces[1].visible = false;
  copies.show(around(0));
  expect(held(mesh)).toEqual([0, 4]);
  copies.release(pieces[0], true);
  copies.show(around(0));
  expect(held(mesh)).toEqual([4]);
  expect(pieces.map((p) => p.parent === tile)).toEqual([true, false, false]);
  copies.release(pieces[0], false);
  tile.visible = false;
  copies.show(around(0));
  expect(mesh.visible).toBe(false);
  tile.visible = true;
  copies.show(around(0));
  expect(held(mesh)).toEqual([0, 4]);
  expect(tile.children).toHaveLength(0);
});

it('leaves single things where they are, and joins patches with their colours', () => {
  const root = new T.Group(),
    copies = new Copies(root, (material) => material),
    single = new T.Mesh(new T.BoxGeometry(), stone);
  const patches = [0, 5, 60].map((x, i) => {
    const patch = new T.InstancedMesh(box, stone, 4);
    patch.count = 2;
    for (let k = 0; k < 2; k++) {
      patch.setMatrixAt(k, new T.Matrix4().setPosition(k, 0, 0));
      patch.setColorAt(k, new T.Color(i, k, 1));
    }
    patch.position.x = x;
    return patch;
  });
  root.add(single, ...patches);
  for (const body of [single, ...patches]) copies.take(body);
  copies.settle();
  copies.show(around(0));
  const [mesh] = root.children.filter((m): m is T.InstancedMesh => m instanceof T.InstancedMesh);
  expect(root.children).toEqual([single, mesh]);
  expect([0, 1, 2, 3].map((i) => mesh.instanceMatrix.array[i * 16 + 12])).toEqual([0, 1, 5, 6]);
  expect([...mesh.instanceColor!.array.slice(0, 12)]).toEqual([0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1]);
  expect(mesh.count).toBe(4);
});

it('still speaks the language of the shaders it changes', () => {
  const lamp = new T.SpriteMaterial(),
    many = billboards(lamp),
    { vertexShader, fragmentShader } = T.ShaderLib.sprite;
  const shader = { vertexShader, fragmentShader, uniforms: {} } as T.WebGLProgramParametersWithUniforms;
  many.onBeforeCompile(shader, null as never);
  expect(shader.vertexShader).toContain('modelMatrix * instanceMatrix');
  expect(shader.vertexShader).not.toContain('modelViewMatrix');
  lamp.color.set(0x123456);
  expect(many.color.getHex()).toBe(0x123456);
  // The leaves of all trees sway as one, as they did when each tree was drawn by itself. With the scenery a gust goes over them.
  const { surfaces } = land();
  const leaves = (surfaces.prop('trees', 'foliage_autumn_a') as T.Mesh).material as T.Material;
  const standard = T.ShaderLib.standard,
    tree = { ...standard, uniforms: {} } as unknown as T.WebGLProgramParametersWithUniforms;
  leaves.onBeforeCompile(tree, null as never);
  expect(tree.vertexShader).toContain('if (false) stPhase += instanceMatrix[3]');
  expect(leaves.customProgramCacheKey()).toMatch(/^stylized:.*in step$/);
});

/** Ground without a graphics card: every prop is a box with the material its file would bring, or with the switch `scenery` what is in
 * its file, as crowns and lanterns are then worked on. */
function land(library?: AssetLibrary) {
  const shapes = new Map<string, T.Mesh>(),
    leaf = new Map<string, T.MeshStandardMaterial>();
  const node = library?.node ?? ((a: AssetName, n: string) => {
    let mesh = shapes.get(a + n);
    if (!mesh) {
      const kind = a + (n.startsWith('foliage') ? 'leaf' : n);
      if (!leaf.has(kind)) leaf.set(kind, new T.MeshStandardMaterial({ name: 'M_Stone' }));
      shapes.set(a + n, (mesh = new T.Mesh(new T.BoxGeometry(1, 2, 1).translate(0, 1, 0), leaf.get(kind))));
    }
    return mesh;
  });
  const context = { env: new Environment('spring', false, !!library), assets: { ...library, node, instantiate: () => new T.Group() } };
  const surfaces = new Surfaces(context as unknown as PondContext, new T.Texture());
  return { surfaces, land: new Land(surfaces, new Lamps(), false, rng(40)) };
}
/** The camera of a fight at the gate, and how many draws the scenery then takes. */
function look(at: Point, scenery: Land) {
  const camera = new T.PerspectiveCamera(32, 16 / 9, 0.1, 120),
    view = new T.Frustum(),
    drawn = { copies: 0, single: 0 };
  camera.position.set(at.x, 15, at.z + 14);
  camera.lookAt(at.x, 0, at.z);
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  scenery.update(at, camera.position, false);
  scenery.copies.show(view);
  scenery.root.updateMatrixWorld(true);
  scenery.root.traverseVisible((o) => {
    if (!o.layers.isEnabled(0) || !(o instanceof T.Mesh || o instanceof T.Sprite)) return;
    if (o instanceof T.InstancedMesh) drawn.copies++;
    else if (view.intersectsObject(o as T.Mesh)) drawn.single++;
  });
  return drawn;
}
it.each([false, true])('takes a handful of draws for all that stands around each place, near or far, with the switch scenery %s', async (open) => {
  const { land: scenery } = land(open ? await assetsOf('diorama', 'props', 'trees', 'grove') : undefined);
  const landmarks = Object.values(places);
  scatter(scenery, landmarks);
  new Grass(scenery, landmarks);
  const dock = new Dock(scenery);
  pitch(scenery);
  scenery.copies.settle();
  dock.update({ trees: [] as Frame['trees'] } as Frame);
  for (const at of [places.gate, places.boss, places.shrine, places.grove, origin]) {
    const { copies, single } = look(at, scenery);
    expect(copies, JSON.stringify(at)).toBeGreaterThan(4);
    expect(copies, JSON.stringify(at)).toBeLessThanOrEqual(16);
    expect(single, JSON.stringify(at)).toBeLessThanOrEqual(8);
  }
  // A stalk that was cut falls by itself, and stands among the others again once it has grown back.
  const at = pt(trees[0].x, trees[0].z + 3);
  const { single } = look(at, scenery);
  dock.update({ trees: [{ index: 0, angle: 1, time: 6 }] } as Frame);
  expect(look(at, scenery).single).toBe(single + 1);
  dock.update({ trees: [] as Frame['trees'] } as Frame);
  expect(look(at, scenery).single).toBe(single);
  scenery.dispose();
});

it('fades every part of a body between the camera and the player, even one that was lifted out of the scene', () => {
  const cover = new WorldCover(),
    body = new T.Group(),
    parts = [new T.Mesh(box, stone), new T.Mesh(box, stone)],
    lights = new T.InstancedMesh(box, new T.SpriteMaterial() as unknown as T.Material, 1);
  const { material } = lights;
  body.add(...parts, lights);
  body.position.z = 3;
  cover.add(body, 1, 5);
  parts[1].removeFromParent();
  const eye = new T.Vector3(0, 8, 12);
  cover.update(pt(0, 0), eye);
  for (const { material: faded } of parts) expect(faded).toMatchObject({ transparent: true, opacity: 0.2, alphaHash: false });
  // The light around a lamp is no body.
  expect(lights.material).toBe(material);
  cover.update(pt(8, 0), eye);
  expect(parts.map((part) => part.material)).toEqual([stone, stone]);
  cover.dispose();
});

it('takes the leaves off a tree that hides the player or a foe close by, and leaves its shadow', () => {
  const cover = new WorldCover(),
    bark = new T.MeshStandardMaterial(),
    green = new T.MeshStandardMaterial(),
    trunk = new T.Mesh(box, bark),
    crown = new T.Mesh(box, green),
    eye = new T.Vector3(0, 14, 13),
    hero = pt(0, 0);
  green.defines = { ST_OWN: '' };
  crown.castShadow = true;
  for (const part of [trunk, crown]) part.position.set(0.5, 0, 3);
  cover.add(trunk, 1.7, 5.6);
  cover.add(crown, 3.4, 6.1, 1);
  const gone = { colorWrite: false, depthWrite: false };
  // It goes grain by grain, and what has been done to its shader stays with it.
  const steps = new Set<T.Material>();
  for (let i = 0; i < 20; i++) {
    cover.update(hero, eye, [], 1 / 60);
    steps.add(crown.material);
  }
  expect(steps.size).toBe(4);
  for (const step of steps) expect((step as T.MeshStandardMaterial).defines).toHaveProperty('ST_OWN');
  expect([...steps].filter((step) => step.alphaHash)).toHaveLength(3);
  expect(crown.material).toMatchObject(gone);
  expect(crown.visible && crown.castShadow).toBe(true);
  expect(trunk.material).toMatchObject({ transparent: true });
  // Out of the way again, both are as they were.
  cover.update(pt(20, 0), eye.clone().setX(20));
  expect([trunk.material, crown.material]).toEqual([bark, green]);
  // Nor does he need to see what is behind him.
  cover.update(pt(0.5, 5.6), eye.clone().setZ(18.6));
  expect(crown.material).toBe(green);
  // Boughs hang before the head of a lord from a tree at his back, and not before somebody smaller.
  for (const [kind, left] of [['husk', green], ['warden', undefined]] as const) {
    cover.update(pt(9, 5.4), eye.clone().setX(9), [{ ...pt(0.5, 5.4), kind }]);
    if (left) expect(crown.material).toBe(left);
    else expect(crown.material).toMatchObject(gone);
  }
  cover.update(pt(20, 0), eye.clone().setX(20));
  // He stands free, but not whoever is about to strike him. Somebody far off does not count.
  const free = pt(-9, 0),
    beside = eye.clone().setX(-9);
  cover.update(free, beside);
  expect(crown.material).toBe(green);
  cover.update(free, beside, [pt(2, -1)]);
  expect(crown.material).toMatchObject(gone);
  cover.update(free, beside, [pt(12, -12)]);
  expect(crown.material).toBe(green);
  cover.dispose();
});

it('lays shade under everything see-through, first that of the scenery and then that of the fighters', () => {
  expect(UNDER.shade).toBeLessThan(UNDER.actor);
  expect(UNDER.actor).toBeLessThan(UNDER.glow);
  expect(UNDER.glow).toBeLessThan(0);
  const { land: scenery, surfaces } = land();
  scenery.shade(origin, 2);
  const spot = scenery.root.getObjectByProperty('material', surfaces.shadow as never)!;
  expect(spot.renderOrder).toBe(UNDER.shade);
  // From below there is nothing to see of it.
  expect(spot.layers.isEnabled(LAYER_REFLECT)).toBe(false);
});

it('leaves neither bare boughs nor a lit pane before a fight, whatever else is made of the same', () => {
  const cover = new WorldCover(),
    wood = stylize(new T.MeshStandardMaterial(), new Environment('winter'), { detail: 1, grain: 'wood' }),
    [hut, trunk, pane] = [new T.Mesh(box, wood), new T.Mesh(box, wood), new T.Mesh(box, new T.MeshBasicMaterial())];
  for (const part of [hut, trunk, pane]) part.position.z = 3;
  cover.add(hut, 1, 5);
  cover.add(trunk, 1, 5, 0, 'boughs');
  cover.add(pane, 1, 5, 0, 'light');
  cover.update(pt(0, 0), new T.Vector3(0, 8, 12));
  expect(hut.material).toMatchObject({ opacity: 0.2, alphaHash: false });
  expect(pane.material).toMatchObject({ opacity: 0, transparent: true });
  const text = (of: T.Material) => {
    const shader = { uniforms: {}, vertexShader: T.ShaderLib.physical.vertexShader, fragmentShader: T.ShaderLib.physical.fragmentShader } as unknown as T.WebGLProgramParametersWithUniforms;
    of.onBeforeCompile(shader, undefined as never);
    return shader.fragmentShader;
  };
  // Only its foot is left, and what the wood looks like stays in the shader.
  expect(text(trunk.material as unknown as T.Material)).toMatch(/diffuseColor\.a \*= 1\.0 - smoothstep\(0\.7, 2\.3, vStWorld\.y\)/);
  expect(text(hut.material as unknown as T.Material)).not.toContain('smoothstep(0.7, 2.3, vStWorld.y)');
  expect((trunk.material as unknown as T.Material).customProgramCacheKey()).not.toBe((hut.material as unknown as T.Material).customProgramCacheKey());
  cover.dispose();
});
