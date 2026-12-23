/** What a dash leaves behind: copies of the ronin in the exact pose he had, frozen in the air and fading. */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Group,
  Matrix4,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
  type Mesh,
} from 'three';
import { LAYER_REFLECT } from '../contracts';
import { SOUL_COLOR } from '../palette';
import type { Body, Shape } from './body';

const COUNT = 6;
const LIFE = 0.35;
/** Metres of dash between two of them. */
const SPACING = 0.8;

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute float brim;
varying float vBrim;
varying vec3 vNormal;
varying vec3 vView;
varying float vHeight;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vBrim = brim;
  vNormal = transformedNormal;
  vView = -mvPosition.xyz;
  vHeight = transformed.y;
}
`;

// Premultiplied, so the same ghost tints bright snow and lights up dark water.
const FRAGMENT = /* glsl */ `
const vec3 SIDE = vec3(-0.76, 0.42, 0.5);
uniform vec3 uColor;
uniform float uLife;
varying float vBrim;
varying vec3 vNormal;
varying vec3 vView;
varying float vHeight;
void main() {
  vec3 normal = normalize(vNormal);
  float edge = 1.0 - abs(dot(normal, normalize(vView)));
  edge *= edge;
  // From above the hat is most of him, and its slopes all face the eye alike: light from the side makes it a cone again.
  float slope = smoothstep(-0.05, 0.85, dot(normal, SIDE));
  edge = mix(edge, 0.02 + 0.26 * slope + 0.3 * smoothstep(0.86, 1.0, vBrim), smoothstep(0.0, 0.1, vBrim));
  // Thins out towards the ground, and from the ground up as it fades.
  float rise = smoothstep(-0.2 + 0.9 * (1.0 - uLife), 1.5, vHeight);
  float body = (0.12 + 0.95 * edge) * uLife * mix(0.4, 1.0, rise);
  vec3 tint = mix(uColor, vec3(1.0), 0.6 * uLife * edge * rise);
  gl_FragColor = vec4(tint * body * (0.9 + 1.6 * edge * rise * uLife), body * 0.75);
}
`;

/** Holds bone matrices that were copied in, and leaves the living bones alone. */
class FrozenSkeleton extends Skeleton {
  override update(): void {}
}

interface Ghost {
  mesh: SkinnedMesh<BufferGeometry, ShaderMaterial>;
  left: number;
}

export class Afterimages {
  readonly group = new Group();
  private readonly geometry: BufferGeometry;
  private readonly ghosts: Ghost[];
  private readonly last = new Vector3();
  private next = 0;
  private dashing = false;
  private drawn = false;

  constructor(
    private readonly body: Body,
    shape: Shape,
    hat: readonly Mesh[],
  ) {
    const { skeleton: living } = body.mesh;
    this.geometry = silhouette(shape, living, hat);
    this.ghosts = Array.from({ length: COUNT }, () => {
      const material = new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uColor: { value: new Color().copy(SOUL_COLOR) }, uLife: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        // Hides each one inside the ronin until he has moved on.
        polygonOffset: true,
        polygonOffsetFactor: 3,
        polygonOffsetUnits: 60,
      });
      const mesh = new SkinnedMesh(this.geometry, material);
      const skeleton = new FrozenSkeleton(living.bones, living.boneInverses);
      skeleton.computeBoneTexture();
      mesh.bind(skeleton, new Matrix4());
      mesh.boundingSphere = new Sphere(new Vector3(), 1.6);
      mesh.layers.enable(LAYER_REFLECT);
      this.group.add(mesh);
      return { mesh, left: 0 };
    });
  }

  /** Call once the ronin's matrices are final for this frame. */
  update(dt: number, dashing: boolean, at: Vector3): void {
    if (dashing && (!this.dashing || at.distanceToSquared(this.last) > SPACING * SPACING)) this.drop(at);
    this.dashing = dashing;
    for (const ghost of this.ghosts) {
      ghost.left = Math.max(0, ghost.left - dt);
      ghost.mesh.material.uniforms.uLife.value = ghost.left / LIFE;
      // All of them are drawn once, unseen, so the first dash does not have to upload anything.
      ghost.mesh.visible = ghost.left > 0 || !this.drawn;
    }
    this.drawn = true;
  }

  clear(): void {
    for (const ghost of this.ghosts) ghost.left = 0;
    this.dashing = false;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.geometry.dispose();
    for (const { mesh } of this.ghosts) {
      mesh.material.dispose();
      mesh.skeleton.dispose();
    }
  }

  private drop(at: Vector3): void {
    const ghost = this.ghosts[this.next];
    this.next = (this.next + 1) % COUNT;
    const { skeleton } = this.body.mesh;
    skeleton.update();
    ghost.mesh.skeleton.boneMatrices!.set(skeleton.boneMatrices!);
    ghost.mesh.skeleton.boneTexture!.needsUpdate = true;
    ghost.mesh.boundingSphere!.center.set(at.x, 0.95, at.z);
    ghost.left = LIFE;
    this.last.copy(at);
  }
}

/**
 * The ronin's own geometry with two changes. The brim of the hat is marked, and
 * head and neck are left out: under a see-through hat they would shine like a
 * light bulb.
 */
function silhouette({ geometry, starts }: Shape, { bones }: Skeleton, hat: readonly Mesh[]): BufferGeometry {
  const { attributes } = geometry;
  const index = geometry.index!;
  const ghost = new BufferGeometry();
  for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) ghost.setAttribute(name, attributes[name]);

  const brim = new Float32Array(attributes.position.count);
  const worn = new Set<number>();
  for (const { geometry: straw } of hat) {
    const start = starts.get(straw)!;
    const { position } = straw.attributes;
    straw.computeBoundingBox();
    const radius = straw.boundingBox!.max.x;
    for (let i = 0; i < position.count; i++) {
      brim[start + i] = Math.min(1, Math.hypot(position.getX(i), position.getZ(i)) / radius);
      worn.add(start + i);
    }
  }
  ghost.setAttribute('brim', new BufferAttribute(brim, 1));

  const hidden = ['head', 'neck'].map((name) => bones.findIndex((bone) => bone.name === name));
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corner = index.getX(i);
    if (worn.has(corner) || !hidden.includes(attributes.skinIndex.getX(corner))) kept.push(corner, index.getX(i + 1), index.getX(i + 2));
  }
  ghost.setIndex(kept);
  return ghost;
}
