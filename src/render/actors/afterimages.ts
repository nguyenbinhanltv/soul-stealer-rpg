/** What a dash leaves behind: copies of a body in the exact pose it had, frozen in the air and fading. */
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
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import type { Body, Shape } from './body';

export interface GhostStyle {
  count: number;
  color: Color;
  /** What the brightest edges burn to. */
  hot: Color;
  /** How much of what lies behind the body blots out, 0 for pure light. */
  ink: number;
}

export const SOUL_GHOSTS: GhostStyle = { count: 6, color: SOUL_COLOR, hot: new Color(1, 1, 1), ink: 0 };
/** Whoever writes leaves himself behind in ink, with a little of the light of jade along its edges. */
export const WRITTEN_GHOSTS: GhostStyle = { count: 6, color: new Color('#bfe6cf').multiplyScalar(0.35), hot: new Color('#bfe6cf'), ink: 0.92 };
/** The rival leaves shapes cut out of the night, with embers along their edges. */
export const INK_GHOSTS: GhostStyle = { count: 28, color: HOSTILE_COLOR, hot: new Color(1, 0.52, 0.17), ink: 0.85 };

const LIFE = 0.35;
/** Metres of dash between two of them. */
const SPACING = 0.8;
/** Seconds in which a shadow that waits takes shape, and is gone again when its time is up. */
const FORMING = 0.22;
const LEAVING = 0.06;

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
uniform vec3 uHot;
uniform float uInk;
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
  vec3 tint = mix(uColor, uHot, 0.6 * uLife * edge * rise);
  float light = body * (0.9 + 1.6 * edge * rise * uLife) * mix(1.0, 0.1 + 2.6 * edge * edge, uInk);
  gl_FragColor = vec4(tint * light, max(body * 0.75, uInk * uLife * mix(0.55, 1.0, rise)));
}
`;

/** Holds bone matrices that were copied in, and leaves the living bones alone. */
class FrozenSkeleton extends Skeleton {
  override update(): void {}
}

interface Ghost {
  mesh: SkinnedMesh<BufferGeometry, ShaderMaterial>;
  /** Below zero it is still to come. */
  age: number;
  life: number;
  /** Stands and waits instead of fading from the start. */
  waits: boolean;
}

/** The bones of a body in one pose, as seen from where it stands. */
export type Pose = Float32Array;

function strengthOf({ age, life, waits }: Ghost): number {
  if (age < 0 || age >= life) return 0;
  return waits ? 0.9 * Math.min(1, age / FORMING, (life - age) / LEAVING) : 1 - age / life;
}

export class Afterimages {
  readonly group = new Group();
  /** Of all there are, so many at a time: a weak machine draws each of them for itself. */
  most = Infinity;
  private readonly geometry: BufferGeometry;
  private readonly ghosts: Ghost[];
  private readonly last = new Vector3();
  private readonly place = new Matrix4();
  private readonly bone = new Matrix4();
  private next = 0;
  private dashing = false;
  private drawn = false;

  constructor(
    private readonly body: Body,
    shape: Shape,
    hat: readonly Mesh[],
    { count, color, hot, ink }: GhostStyle,
  ) {
    const { skeleton: living } = body.mesh;
    this.geometry = silhouette(shape, living, hat);
    this.ghosts = Array.from({ length: count }, () => {
      const material = new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uColor: { value: color }, uHot: { value: hot }, uInk: { value: ink }, uLife: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        // Hides each one inside the body until that has moved on.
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
      return { mesh, age: 0, life: 0, waits: false };
    });
  }

  /** Call once the matrices of the body are final for this frame. */
  update(dt: number, dashing: boolean, at: Vector3): void {
    if (dashing && (!this.dashing || at.distanceToSquared(this.last) > SPACING * SPACING)) this.drop(at);
    this.dashing = dashing;
    for (const ghost of this.ghosts) {
      ghost.age += dt;
      const strength = strengthOf(ghost);
      ghost.mesh.material.uniforms.uLife.value = strength;
      // All of them are drawn once, unseen, so the first dash does not have to upload anything.
      ghost.mesh.visible = strength > 0 || !this.drawn;
    }
    this.drawn = true;
  }

  clear(): void {
    for (const ghost of this.ghosts) ghost.life = 0;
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

  /** The pose the body has now. The model must stand at the origin, facing ahead. */
  capture(): Pose {
    const { skeleton } = this.body.mesh;
    this.body.model.updateMatrixWorld(true);
    skeleton.update();
    return new Float32Array(skeleton.boneMatrices!);
  }

  /** Puts a copy somewhere the body never was. `waits` keeps it there until its life is over. */
  cast(pose: Pose, x: number, z: number, facing: number, life: number, delay = 0, waits = false): void {
    const { bone, place } = this;
    const { boneMatrices } = this.take(x, z, life, delay, waits).mesh.skeleton;
    place.makeRotationY(facing).setPosition(x, 0, z);
    for (let i = 0; i < pose.length; i += 16) bone.fromArray(pose, i).premultiply(place).toArray(boneMatrices!, i);
  }

  private drop(at: Vector3): void {
    const { skeleton } = this.body.mesh;
    skeleton.update();
    this.take(at.x, at.z, LIFE, 0, false).mesh.skeleton.boneMatrices!.set(skeleton.boneMatrices!);
    this.last.copy(at);
  }

  private take(x: number, z: number, life: number, delay: number, waits: boolean): Ghost {
    const ghost = this.ghosts[this.next];
    this.next = (this.next + 1) % Math.min(this.most, this.ghosts.length);
    ghost.mesh.skeleton.boneTexture!.needsUpdate = true;
    ghost.mesh.boundingSphere!.center.set(x, 0.95, z);
    ghost.age = -delay;
    ghost.life = life;
    ghost.waits = waits;
    return ghost;
  }
}

/** Bones of the head and of the hair on it. */
const HEAD = /^(head|neck|tail_\d|lock_[LR]_\d|hair_\w+|fringe_\w+)$/;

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

  const hidden = new Set(bones.flatMap(({ name }, i) => (HEAD.test(name) ? [i] : [])));
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corner = index.getX(i);
    if (worn.has(corner) || !hidden.has(attributes.skinIndex.getX(corner))) kept.push(corner, index.getX(i + 1), index.getX(i + 2));
  }
  ghost.setIndex(kept);
  return ghost;
}
