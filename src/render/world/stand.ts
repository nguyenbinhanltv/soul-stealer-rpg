import { Box3, Color, DirectionalLight, Frustum, Matrix4, Vector3, type InstancedMesh, type Scene } from 'three';
import { drawPlainly } from '../farShape';
import { LAYER_KEPT } from '../keptShadow';

/** For stands that know a simpler shape: how much of the index of each mesh that needs, and the metres from the eye at which it is there. */
export interface Plainer {
  simple: ReadonlyMap<InstancedMesh, number>;
  far(): number;
}

/** Where the shadow of a box lies, down to the bed of the pond, together with the box. */
function withShadow(box: Box3, key: DirectionalLight, out: Box3): Box3 {
  const way = key.target.position.clone().sub(key.position);
  const down = Math.max(0, box.max.y + 0.4) / Math.max(0.05, -way.y);
  return out.copy(box).translate(way.multiplyScalar(down)).union(box);
}

/** Each stand is one static, opaque batch at the world origin. Pack visible trees first,
 * then offscreen casters. The shadow pass can use the union without a second upload. */
export function cullStands(scene: Scene, meshes: InstancedMesh[], plainer?: Plainer): () => void {
  const key = scene.children.find((o): o is DirectionalLight => o instanceof DirectionalLight && o.castShadow);
  const frustum = new Frustum();
  const projection = new Matrix4();
  const eye = new Vector3();
  const fallen = new Box3();
  const foot = new Vector3();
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
    /** Metres to the first of those in view. */
    let nearest = 0;
    mesh.onBeforeShadow = (_renderer, _object, _camera, light) => { mesh.count = light.layers.isEnabled(LAYER_KEPT) ? total : casters; };
    mesh.onAfterShadow = () => { mesh.count = total; };
    mesh.onBeforeRender = () => { mesh.count = count; };
    mesh.onAfterRender = () => { mesh.count = total; };
    const simple = plainer?.simple.get(mesh);
    if (simple) drawPlainly(mesh, simple, () => nearest >= plainer!.far());
    return () => {
      if (!mesh.visible) return;
      let changed = false;
      count = casters = 0;
      nearest = Infinity;
      for (const tree of trees) {
        let group = frustum.intersectsBox(tree.box) ? 0 : !key || key.shadow.getFrustum().intersectsBox(tree.box) ? 1 : 2;
        // Nobody sees a shadow that falls outside of the picture either.
        if (plainer && key && group === 1 && !frustum.intersectsBox(withShadow(tree.box, key, fallen))) group = 2;
        if (tree.group !== group) changed = true;
        tree.group = group;
        if (group === 0) {
          count++;
          nearest = Math.min(nearest, eye.distanceTo(foot.setFromMatrixPosition(tree.matrix)));
        }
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
    eye.setFromMatrixPosition(camera.matrixWorld);
    for (const update of stands) update();
  };
  return () => { scene.onBeforeRender = previous; };
}
