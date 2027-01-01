/**
 * With the flag `shine`: an arm of dust as high as a house, which strikes with him. It is his own right arm, the same triangles with the same
 * fist, at several times its size and on bones of its own: straight where his is bent, and swung over his shoulder by whoever draws it.
 */
import { Bone, BufferGeometry, Color, FrontSide, Matrix4, Quaternion, Skeleton, SkinnedMesh, Vector3, type IUniform, type MeshStandardMaterial, type Object3D, type ShaderMaterial } from 'three';
import { effectMaterial, ORDER } from './shading';

/** What it takes from a body, see actors/body.ts. */
export interface Limb {
  readonly model: Object3D;
  readonly mesh: SkinnedMesh<BufferGeometry, MeshStandardMaterial>;
  part(name: string): Object3D;
}
const BONES = /^(upper_arm|lower_arm|hand|index_\d|little_\d|middle_\d|ring_\d|thumb_\d)_R$/;

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uRoot;
uniform float uScale;
varying vec3 vRest;
varying vec3 vTurned;
varying vec3 vWorld;
varying float vFar;
void main() {
  vec3 transformed = position;
  vec3 objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec3 world = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vFar = length(world - uRoot) / uScale;
  vRest = position;
  vTurned = normalize(mat3(modelMatrix) * objectNormal);
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
uniform vec3 uTint;
uniform vec3 uDust;
uniform float uShown;   // how much of it there is
uniform float uPower;
uniform float uEdge;    // 1: nothing but its outline
uniform float uAge;
varying vec3 vRest;
varying vec3 vTurned;
varying vec3 vWorld;
varying float vFar;
void main() {
  vec3 n = normalize(vTurned);
  float faces = abs(dot(n, normalize(cameraPosition - vWorld)));
  // Clouds of dust that roll slowly along it, and finer grain in them.
  float puff = spread(texture2D(uNoise, vec2(vRest.x * 0.9 + vRest.z * 0.7, vRest.y * 0.9 - uAge * 0.22)).r);
  float fine = spread(texture2D(uNoise, vec2(vRest.x * 2.3 - vRest.z * 1.9, vRest.y * 2.6 + uAge * 0.31)).r);
  float grain = puff * 0.65 + fine * 0.35;
  float rim = pow(1.0 - faces, 3.0) * (0.35 + 0.9 * puff);
  // It comes together out of the dust and falls apart into it, and has no end where it leaves the shoulder.
  float gone = 1.0 - uShown;
  float there = smoothstep(gone * 1.25 - 0.2, gone * 1.25 + 0.06, grain);
  there *= smoothstep(0.03, 0.27, vFar + (grain - 0.5) * 0.16);
  if (there < 0.03) discard;
  // Two bands round the forearm, as on the drums, and small lightning between the clouds.
  float along = (vFar - 0.33) * 34.0;
  float band = max(1.0 - smoothstep(0.12, 0.30, abs(along)), 1.0 - smoothstep(0.12, 0.30, abs(along - 3.0)));
  if (along > 0.3 && along < 2.7) band = max(band, 1.0 - smoothstep(0.0, 0.25, abs(abs(fract((vRest.x + vRest.z * 1.7) * 26.0) - 0.5) * 4.0 - along)));
  float vein = (1.0 - smoothstep(0.0, 0.045, abs(puff - 0.52))) * smoothstep(0.45, 0.75, fine);
  float torn = smoothstep(0.0, 0.35, there) * (1.0 - smoothstep(0.35, 0.8, there));
  float form = 0.5 + 0.5 * dot(n, vec3(-0.36, 0.80, 0.48));
  vec3 body = uDust * (0.05 + 0.52 * form * form * form) * (0.25 + 1.15 * grain);
  vec3 light = uTint * (rim * 1.9 + band * 0.75 + vein * 1.6 + torn * 0.8) + vec3(1.0) * (vein * 0.35 + pow(rim, 3.0) * 0.5);
  float solid = 0.92 * (1.0 - uEdge);
  paint((body * solid + light * uPower) * there, max(solid, (rim + band) * 0.35) * there);
}
`;
type Uniforms = Record<'uTint' | 'uDust', IUniform<Color>> & Record<'uRoot', IUniform<Vector3>> & Record<'uShown' | 'uPower' | 'uEdge' | 'uAge' | 'uScale', IUniform<number>>;
/** How it is held: from which shoulder, which way he looks, how far it is swung forwards and up from where it hangs, how far its elbow is bent, and
 * how many times as large it is. */
export type Swing = { x: number; y: number; z: number; face: number; turn: number; bend: number; scale: number };

/** A fist as large as this against the arm says at once what it is. */
const FIST = 1.3;
const STOUT = new Matrix4().makeScale(1.4, 1, 1.4);
const DOWN = new Vector3(0, -1, 0);
const ASIDE = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);
const [part, at, whole] = [new Matrix4(), new Matrix4(), new Matrix4()];
const place = new Vector3();
const turned = new Quaternion();

export class PhantomArm {
  private readonly uniforms: Uniforms & Record<string, IUniform>;
  private readonly material: ShaderMaterial;
  private readonly mesh: SkinnedMesh<BufferGeometry, ShaderMaterial>;
  private readonly bones: Bone[];
  /** Where each of its bones is while it hangs straight down from its shoulder, which is the origin. */
  private readonly hangs: Matrix4[];
  private readonly elbow: Vector3;
  private readonly below: boolean[];
  /** The joints of his fingers, which are closed as his own are. */
  private readonly fingers: { his: Bone; at: number; parent: number; place: Vector3 }[] = [];

  constructor(readonly limb: Limb, uNoise: IUniform) {
    const { mesh } = limb,
      { geometry, skeleton } = mesh,
      ours = skeleton.bones.map(({ name }) => BONES.test(name)),
      { skinIndex, skinWeight } = geometry.attributes,
      index = geometry.index!,
      his: number[] = [],
      share = (v: number) => {
        let sum = 0;
        for (let k = 0; k < 4; k++) if (ours[skinIndex.getComponent(v, k)]) sum += skinWeight.getComponent(v, k);
        return sum;
      };
    // Out of the pose in which he was bound, his arm is turned until it hangs.
    const rest = skeleton.boneInverses.map((m) => m.clone().invert()),
      of = (name: string) => skeleton.bones.findIndex((b) => b.name === name),
      where = (name: string) => new Vector3().setFromMatrixPosition(rest[of(name)]),
      shoulder = where('upper_arm_R'),
      hang = new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(where('hand_R').sub(shoulder).normalize(), DOWN)).multiply(new Matrix4().makeTranslation(shoulder.negate()));
    // Cloth that hangs from it belongs to a sleeve. As large as this it would be a rag.
    const near = (v: number) => {
      place.fromBufferAttribute(geometry.attributes.position, v).applyMatrix4(mesh.bindMatrix).applyMatrix4(hang);
      return Math.hypot(place.x, place.z) < (place.y > -0.22 ? 0.072 : 0.12);
    };
    for (let i = 0; i < index.count; i += 3) {
      const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (three.every((v) => share(v) > 0.6 && near(v))) his.push(...three);
    }
    const arm = new BufferGeometry();
    for (const name of ['position', 'normal', 'skinIndex', 'skinWeight']) arm.setAttribute(name, geometry.attributes[name]);
    arm.setIndex(his);
    hang.premultiply(STOUT);
    this.hangs = rest.map((m) => hang.clone().multiply(m));
    this.hangs[of('hand_R')].multiply(new Matrix4().makeScale(FIST, FIST, FIST));
    this.elbow = new Vector3().setFromMatrixPosition(this.hangs[of('lower_arm_R')]);
    this.below = skeleton.bones.map(({ name }) => BONES.test(name) && name !== 'upper_arm_R');
    skeleton.bones.forEach((bone, i) => {
      const parent = skeleton.bones.indexOf(bone.parent as Bone);
      if (/_\d_R$/.test(bone.name) && parent >= 0) this.fingers.push({ his: bone, at: i, parent, place: new Vector3().setFromMatrixPosition(rest[parent].clone().invert().multiply(rest[i])) });
    });
    // They belong to no scene: nobody but `draw` moves them.
    this.bones = skeleton.bones.map(() => new Bone());
    this.uniforms = {
      uNoise, uRoot: { value: new Vector3() }, uScale: { value: 4 }, uTint: { value: new Color() }, uDust: { value: new Color() },
      uShown: { value: 0 }, uPower: { value: 1 }, uEdge: { value: 0 }, uAge: { value: 0 },
    };
    this.material = effectMaterial('phantom.arm', this.uniforms, VERTEX, FRAGMENT);
    // What lies behind its near side is not seen through it, or its fingers would shine through one another.
    Object.assign(this.material, { side: FrontSide, depthWrite: true });
    this.mesh = new SkinnedMesh(arm, this.material);
    this.mesh.name = 'phantom.arm';
    this.mesh.bind(new Skeleton(this.bones, skeleton.boneInverses), mesh.bindMatrix);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = ORDER.wall + 0.5;
    this.mesh.visible = false;
    mesh.parent!.add(this.mesh);
  }
  /** Triangles of his arm. */
  get size() {
    return this.mesh.geometry.index!.count / 3;
  }
  hide() {
    this.mesh.visible = false;
  }
  /** For this frame. */
  draw(shown: number, { x, y, z, face, turn, bend, scale }: Swing, tint: Color, dust: Color, power: number, edge: boolean, age: number) {
    const { bones, elbow, hangs, uniforms: u } = this;
    this.mesh.visible = shown > 0.01;
    if (!this.mesh.visible) return;
    whole.compose(place.set(x, y, z), turned.setFromAxisAngle(UP, face), one.setScalar(scale)).multiply(part.makeRotationAxis(ASIDE, -turn));
    // The forearm goes round the elbow, and the hand with it.
    at.makeTranslation(elbow.x, elbow.y, elbow.z).multiply(part.makeRotationAxis(ASIDE, -bend)).multiply(part.makeTranslation(-elbow.x, -elbow.y, -elbow.z)).premultiply(whole);
    bones.forEach((bone, i) => bone.matrixWorld.multiplyMatrices(this.below[i] ? at : whole, hangs[i]));
    one.setScalar(1);
    for (const f of this.fingers) bones[f.at].matrixWorld.copy(bones[f.parent].matrixWorld).multiply(part.compose(f.place, f.his.quaternion, one));
    u.uRoot.value.set(x, y, z);
    u.uTint.value.copy(tint);
    u.uDust.value.copy(dust);
    Object.assign(u.uShown, { value: shown });
    Object.assign(u.uScale, { value: scale });
    Object.assign(u.uPower, { value: power });
    Object.assign(u.uEdge, { value: edge ? 1 : 0 });
    Object.assign(u.uAge, { value: age });
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.skeleton.dispose();
    // The attributes are those of his body, and stay.
    this.mesh.geometry.setIndex(null);
    this.material.dispose();
  }
}
