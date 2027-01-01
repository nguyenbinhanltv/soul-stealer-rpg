/** Whoever shields the others carries a banner on his back that stands over the heads of the crowd, so that he is found at a glance. */
import { BufferAttribute, BoxGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { EnemyState } from '../../game/types';
import { LAYER_REFLECT, type RenderContext } from '../contracts';
import { TRAIT_COLORS } from '../palette';
import type { EnemyView } from './enemyView';
import { addAfter, extendShader } from './patch';

/** At most so many at once, more than there have ever been. */
const MOST = 8;
/** Metres above the middle of the body at which the cloth begins and ends, for whoever is a metre and a half tall. */
const CLOTH = { width: 0.56, top: 2.02, bottom: 0.94 };
const SIZE = { least: 0.45, more: 0.36, most: 1.25 };
/** How far behind his back it is stuck, in radii, and how far it leans that way. */
const BEHIND = 0.55;
const LEANS = 0.16;
/** Seconds in which it is raised, and those in which it goes down with him. */
const RISES = 0.35;
const FALLS = 0.4;
const WOOD = new Color('#1c1512');

function banner(): BufferGeometry {
  const cloth = new PlaneGeometry(CLOTH.width, CLOTH.top - CLOTH.bottom, 2, 8).translate(0, (CLOTH.top + CLOTH.bottom) / 2, 0.03);
  const pole = new BoxGeometry(0.045, CLOTH.top + 0.3, 0.045).translate(0, CLOTH.top / 2, 0);
  const bar = new BoxGeometry(CLOTH.width + 0.14, 0.05, 0.05).translate(0, CLOTH.top, 0.02);
  const head = new OctahedronGeometry(0.09).scale(0.8, 1.5, 0.8).translate(0, CLOTH.top + 0.24, 0);
  const parts = [cloth, pole, bar, head].map((part, i) => {
    const solid = part.index ? part.toNonIndexed() : part;
    // How far down the cloth it is, and -1 for what is of wood; the head of the pole is of brass.
    const { position } = solid.attributes, down = new Float32Array(position.count);
    for (let k = 0; k < down.length; k++) down[k] = i === 0 ? (CLOTH.top - position.getY(k)) / (CLOTH.top - CLOTH.bottom) : i === 3 ? -2 : -1;
    return solid.setAttribute('aDown', new BufferAttribute(down, 1));
  });
  return mergeGeometries(parts)!;
}

const VERTEX_PARS = /* glsl */ `
attribute float aDown;
varying float vDown;
varying vec2 vCloth;
uniform float uTime;
`;
const VERTEX = /* glsl */ `
vDown = aDown;
vCloth = uv;
if (aDown > 0.0) {
  float own = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4;
  transformed.z += sin(uTime * 4.4 - aDown * 4.2 + own) * 0.13 * aDown;
  transformed.x += sin(uTime * 2.3 - aDown * 1.8 + own) * 0.06 * aDown;
}
`;
const FRAGMENT_PARS = /* glsl */ `
varying float vDown;
varying vec2 vCloth;
uniform vec3 uGold;
uniform vec3 uWood;
`;
/** Cloth of gold with a dark hem, two tails, and the leaf that also goes round in the ring of his shield. */
const FRAGMENT = /* glsl */ `
float bannerGold = 1.0;
if (vDown > -0.5) {
  float across = abs(vCloth.x * 2.0 - 1.0);
  if (vDown > 0.80 + 0.20 * across) discard;
  float hem = max(smoothstep(0.76, 0.82, across), 1.0 - smoothstep(0.04, 0.07, vDown));
  float leaf = across / 0.46 + abs(vDown - 0.42) / 0.27;
  float ink = max(hem, smoothstep(1.06, 0.98, leaf) * smoothstep(0.42, 0.50, leaf));
  bannerGold = 1.0 - 0.88 * ink;
} else bannerGold = vDown < -1.5 ? 1.0 : 0.0;
diffuseColor.rgb = mix(uWood, uGold, bannerGold);
`;

export class Banners {
  private readonly mesh: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();
  private readonly axis = new Vector3();

  constructor({ scene, env }: RenderContext) {
    const uniforms = { uTime: env.uniforms.uTime, uGold: { value: TRAIT_COLORS.aegis }, uWood: { value: WOOD } };
    const material = extendShader(new MeshStandardMaterial({ side: DoubleSide, roughness: 0.62 }), 'banner', (shader) => {
      Object.assign(shader.uniforms, uniforms);
      addAfter(shader, 'vertexShader', '#include <common>', VERTEX_PARS);
      addAfter(shader, 'vertexShader', '#include <begin_vertex>', VERTEX);
      addAfter(shader, 'fragmentShader', '#include <common>', FRAGMENT_PARS);
      addAfter(shader, 'fragmentShader', '#include <color_fragment>', FRAGMENT);
      // It is seen at night as well.
      addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', 'totalEmissiveRadiance += uGold * bannerGold * 0.42;');
    });
    this.mesh = new InstancedMesh(banner(), material, MOST);
    const { mesh } = this;
    mesh.name = 'elite.banners';
    mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Drawn once, too small for any eye, so that the first comes without a hitch.
    mesh.setMatrixAt(0, this.matrix.makeScale(1e-4, 1e-4, 1e-4));
    mesh.count = 1;
    scene.add(mesh);
  }

  begin(): void {
    this.mesh.count = 0;
  }

  add(view: EnemyView, enemy: Readonly<EnemyState>): void {
    const { mesh, at, size, turn, axis, matrix } = this;
    if (enemy.trait !== 'aegis' || mesh.count >= MOST) return;
    const { anim, animTime, animDuration } = enemy, falls = anim === 'death' ? MathUtils.smoothstep(animTime, 0, FALLS) : 0;
    const up = (anim === 'spawn' ? MathUtils.smoothstep(animTime, animDuration - RISES, animDuration) : 1) * (1 - falls);
    if (up === 0) return;
    view.locate('socket_core', at);
    const { y: yaw } = view.model.rotation, sin = Math.sin(yaw), cos = Math.cos(yaw);
    at.x -= sin * enemy.radius * BEHIND;
    at.z -= cos * enemy.radius * BEHIND;
    // It faces the eye, whichever way he turns, and leans off his back.
    turn.setFromAxisAngle(axis.set(-cos, 0, sin), LEANS + falls * 1.2);
    mesh.setMatrixAt(mesh.count++, matrix.compose(at, turn, size.setScalar(Math.min(SIZE.most, SIZE.least + SIZE.more * enemy.height) * up)));
  }

  flush(): void {
    const { mesh } = this;
    mesh.visible = mesh.count > 0;
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
