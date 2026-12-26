/** Paired lacquer fins at an elite's shoulders. A folded ridge catches light
 * on the upper face. The tips keep the colour of its trait during a windup. */
import { BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import type { EnemyState } from '../../game/types';
import { LAYER_REFLECT, type RenderContext } from '../contracts';
import { TRAIT_COLORS } from '../palette';
import type { EnemyView } from './enemyView';

function fins() {
  const vertices: number[] = [], colors: number[] = [];
  for (const side of [-1, 1]) {
    for (const lift of [0, 0.24]) {
      const root = [0.24 * side, lift, -0.06];
      const tip = [(1.55 - lift) * side, 0.68 + lift * 2, -0.52];
      const ridge = [0.94 * side, 0.18 + lift, 0.04];
      const back = [0.83 * side, 0.39 + lift, -0.35];
      vertices.push(...root, ...ridge, ...tip, ...root, ...tip, ...back, ...back, ...tip, ...ridge);
      for (const tone of [0.05, 0.45, 1, 0.07, 1, 0.2, 0.2, 1, 0.45]) colors.push(tone, tone, tone);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export class Crests {
  private readonly mesh = new InstancedMesh(fins(), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.54 }), 16);
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly scale = new Vector3();

  constructor({ scene }: RenderContext) {
    const { mesh } = this;
    mesh.name = 'elite.crests';
    mesh.count = 0;
    mesh.visible = mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(mesh);
  }

  begin(): void {
    this.mesh.count = 0;
  }

  add(view: EnemyView, enemy: EnemyState): void {
    const { mesh, at, scale, matrix } = this;
    if (!enemy.trait || enemy.anim === 'death' || enemy.anim === 'slip' || mesh.count >= mesh.instanceMatrix.count) return;
    view.locate('socket_core', at);
    const i = mesh.count++;
    scale.setScalar(enemy.radius);
    mesh.setMatrixAt(i, matrix.compose(at, view.model.quaternion, scale));
    mesh.setColorAt(i, TRAIT_COLORS[enemy.trait]);
  }

  flush(): void {
    const { mesh } = this;
    mesh.visible = mesh.count > 0;
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
