import { Box3, Color, DirectionalLight, Frustum, Matrix4, type InstancedMesh, type Scene } from 'three';

/** Each stand is one static, opaque batch at the world origin. Pack visible trees first,
 * then offscreen casters. The shadow pass can use the union without a second upload. */
export function cullStands(scene: Scene, meshes: InstancedMesh[]): () => void {
  const key = scene.children.find((o): o is DirectionalLight => o instanceof DirectionalLight && o.castShadow);
  const frustum = new Frustum();
  const projection = new Matrix4();
  const stands = meshes.map((mesh) => {
    const total = mesh.count;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const margin = mesh.name.startsWith('trunk_') ? 0 : 2.5;
    const trees = Array.from({ length: total }, (_, i) => {
      const matrix = new Matrix4();
      const color = new Color();
      mesh.getMatrixAt(i, matrix);
      mesh.getColorAt(i, color);
      // Wind displacement is in local coordinates, before the instance transform.
      const box = new Box3().copy(geometry.boundingBox!).expandByScalar(margin).applyMatrix4(matrix);
      return { matrix, color, box, group: 0 };
    });
    let count = total;
    let casters = total;
    mesh.onBeforeShadow = () => { mesh.count = casters; };
    mesh.onAfterShadow = () => { mesh.count = total; };
    mesh.onBeforeRender = () => { mesh.count = count; };
    mesh.onAfterRender = () => { mesh.count = total; };
    return () => {
      if (!mesh.visible) return;
      let changed = false;
      count = casters = 0;
      for (const tree of trees) {
        const group = frustum.intersectsBox(tree.box) ? 0 : !key || key.shadow.getFrustum().intersectsBox(tree.box) ? 1 : 2;
        if (tree.group !== group) changed = true;
        tree.group = group;
        if (group === 0) count++;
        if (group < 2) casters++;
      }
      if (!changed) return;
      let front = 0;
      let middle = count;
      let back = casters;
      for (const tree of trees) {
        const i = tree.group === 0 ? front++ : tree.group === 1 ? middle++ : back++;
        mesh.setMatrixAt(i, tree.matrix);
        mesh.setColorAt(i, tree.color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    };
  });

  // Runs before Three uploads instance attributes. The oblique pond camera
  // and the regular camera need different lists, even within the same frame.
  const previous = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    previous.call(this, renderer, scene, camera, geometry, material, group);
    // World matrices are current here, before the renderer uploads instances.
    if (key && renderer?.shadowMap.autoUpdate !== false) key.shadow.updateMatrices(key);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const update of stands) update();
  };
  return () => { scene.onBeforeRender = previous; };
}
