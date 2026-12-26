import { BoxGeometry, Color, DirectionalLight, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three';
import { expect, it } from 'vitest';
import { cullStands } from '../src/render/world/stand';

it('selects instances for each camera, retaining their tint and the full shadow batch', () => {
  const scene = new Scene();
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2);
  const prev = scene.onBeforeRender;
  mesh.setMatrixAt(0, new Matrix4().makeTranslation(0, 0, 10));
  mesh.setMatrixAt(1, new Matrix4().makeTranslation(0, 0, -10));
  mesh.setColorAt(0, new Color(1, 0, 0));
  mesh.setColorAt(1, new Color(0, 1, 0));
  const release = cullStands(scene, [mesh]);
  const camera = new PerspectiveCamera(60, 1, 0.1, 50);
  for (const sign of [-1, 1, -1]) {
    camera.lookAt(0, 0, sign);
    camera.updateMatrixWorld();
    scene.onBeforeRender(null!, scene, camera, null!, null!, null!);
    expect(mesh.count).toBe(2);
    mesh.onBeforeRender(null!, scene, camera, mesh.geometry, mesh.material, null!);
    expect(mesh.count).toBe(1);
    const matrix = new Matrix4();
    const color = new Color();
    mesh.getMatrixAt(0, matrix);
    mesh.getColorAt(0, color);
    expect(matrix.elements[14]).toBe(sign * 10);
    expect(color.g).toBe(sign === -1 ? 1 : 0);
    mesh.onAfterRender(null!, scene, camera, mesh.geometry, mesh.material, null!);
    expect(mesh.count).toBe(2);
  }
  release();
  expect(scene.onBeforeRender).toBe(prev);
});

it('keeps an offscreen caster but rejects trees outside both cameras', () => {
  const scene = new Scene();
  const key = new DirectionalLight();
  key.castShadow = true;
  key.position.set(0, 10, 0);
  scene.add(key, key.target);
  scene.updateMatrixWorld();
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
  mesh.name = 'trunk_a';
  [100, 3, -8].forEach((z, i) => {
    mesh.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, z));
    mesh.setColorAt(i, new Color());
  });
  cullStands(scene, [mesh]);
  const camera = new PerspectiveCamera(60, 1, 0.1, 50);
  scene.onBeforeRender(null!, scene, camera, null!, null!, null!);
  mesh.onBeforeShadow(null!, scene, camera, key.shadow.camera, mesh.geometry, mesh.material, null!);
  expect(mesh.count).toBe(2);
  const caster = new Matrix4();
  mesh.getMatrixAt(1, caster);
  expect(caster.elements[14]).toBe(3);
  mesh.onAfterShadow(null!, scene, camera, key.shadow.camera, mesh.geometry, mesh.material, null!);
  expect(mesh.count).toBe(3);
});
