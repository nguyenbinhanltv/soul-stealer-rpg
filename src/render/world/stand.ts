import { Box3, Color, Frustum, Matrix4, type InstancedMesh, type Scene } from 'three';

/** Each stand is one static, opaque batch at the world origin. Keep all the trees
 * for shadow casting, but submit only the visible prefix to each colour pass. */
export function cullStands(scene: Scene, meshes: InstancedMesh[]): () => void {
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
      return { matrix, color, box, visible: true };
    });
    let count = total;
    mesh.onBeforeRender = () => { mesh.count = count; };
    mesh.onAfterRender = () => { mesh.count = total; };
    return () => {
      if (!mesh.visible) return;
      let changed = false;
      count = 0;
      for (const tree of trees) {
        const visible = frustum.intersectsBox(tree.box);
        if (tree.visible !== visible) changed = true;
        tree.visible = visible;
        if (visible) count++;
      }
      if (!changed) return;
      let front = 0;
      let back = count;
      for (const tree of trees) {
        const i = tree.visible ? front++ : back++;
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
  scene.onBeforeRender = function (...args) {
    previous.apply(this, args);
    const camera = args[2];
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const update of stands) update();
  };
  return () => { scene.onBeforeRender = previous; };
}
