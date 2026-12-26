/**
 * A body cut in two. Both halves are the whole body, drawn once each with the
 * same bones: the shader leaves out what lies beyond the cut, and moves the
 * rest. Looking into the opening one sees the inside of the skin, which is
 * painted as if it lay in the plane of the cut.
 */
import { DoubleSide, MathUtils, Matrix4, SkinnedMesh, Sphere, Vector3, Vector4, type IUniform, type MeshStandardMaterial } from 'three';
import { LAYER_REFLECT, type RenderContext } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { STANDS, type Cut } from '../severed';
import { fxOf } from '../stylized';
import type { Body, Shape } from './body';
import { addAfter, extendShader, rewrite } from './patch';
import { weldedMaterial } from './weld';

interface Controls {
  /** The plane in the model's space: where it points, and how far from the origin it lies. */
  uCut: IUniform<Vector4>;
  /** Where it meets the middle of the body, and the size of what glows there. */
  uCutHeart: IUniform<Vector4>;
  uCutHeat: IUniform<number>;
  uCutTint: IUniform;
}

interface Half {
  mesh: SkinnedMesh;
  material: MeshStandardMaterial;
  /** The way this half has gone, in the model's space, and the way back from the world. */
  moved: Matrix4;
  back: Matrix4;
}

const VERTEX_PARS = /* glsl */ `
uniform mat4 uHalf;
uniform mat4 uHalfBack;
varying vec3 vCutAt;
varying vec3 vCutEye;
`;

const VERTEX_MOVE = /* glsl */ `
vCutAt = transformed;
vCutEye = (uHalfBack * vec4(cameraPosition, 1.0)).xyz;
transformed = (uHalf * vec4(transformed, 1.0)).xyz;
`;

const FRAGMENT_PARS = /* glsl */ `
uniform vec4 uCut;
uniform vec4 uCutHeart;
uniform float uCutHeat;
uniform vec3 uCutTint;
uniform float uCutSide;
varying vec3 vCutAt;
varying vec3 vCutEye;
`;

const FRAGMENT_LEAVE = /* glsl */ `
float cutDeep = (dot(vCutAt, uCut.xyz) - uCut.w) * uCutSide;
if (cutDeep < 0.0) discard;
`;

/** The noise by which stylize() decides what burns first: here the edge of the cut. */
const NOISE = /float stN = .*;/;

const LAST_LINE = 'vec3 outgoingLight = stLit + totalEmissiveRadiance;';
const FRAGMENT_FACE = /* glsl */ `
totalEmissiveRadiance += mix(uCutTint, vec3(1.0), 0.55) * (exp(-cutDeep * 75.0) * 2.0 * uCutHeat);
// Whoever looks through the plane on to the inside of the skin sees the cut. A leaf seen from below is only a leaf.
if (!gl_FrontFacing && (dot(vCutEye, uCut.xyz) - uCut.w) * uCutSide < 0.0) {
  // Where the eye meets the plane: ink all through, and the light of the soul at its heart.
  vec3 cutWay = vCutAt - vCutEye;
  float cutFar = (uCut.w - dot(uCut.xyz, vCutEye)) / dot(uCut.xyz, cutWay);
  vec3 cutSpot = vCutEye + cutWay * cutFar - uCutHeart.xyz;
  float cutOut = length(cutSpot) / uCutHeart.w;
  float cutGrain = texture2D(uNoise, cutSpot.xz * 0.9 + cutSpot.y * 0.7).r;
  float cutGlow = exp(-cutOut * cutOut * 24.0) + 0.1 * smoothstep(0.42, 0.7, cutGrain);
  stLit = vec3(0.010, 0.014, 0.022);
  totalEmissiveRadiance = mix(uCutTint, vec3(1.0), 0.6 * cutGlow * cutGlow) * (cutGlow * 1.5 * uCutHeat);
}
${LAST_LINE}`;

const severable = (material: MeshStandardMaterial, controls: Controls, side: 1 | -1, moved: Matrix4, back: Matrix4) =>
  extendShader(material, 'halves', (shader) => {
    Object.assign(shader.uniforms, controls, { uCutSide: { value: side }, uHalf: { value: moved }, uHalfBack: { value: back } });
    addAfter(shader, 'vertexShader', '#include <common>', VERTEX_PARS);
    addAfter(shader, 'vertexShader', '#include <skinnormal_vertex>', 'objectNormal = mat3(uHalf) * objectNormal;');
    addAfter(shader, 'vertexShader', '#include <skinning_vertex>', VERTEX_MOVE);
    addAfter(shader, 'fragmentShader', '#include <common>', FRAGMENT_PARS);
    addAfter(shader, 'fragmentShader', '#include <clipping_planes_fragment>', FRAGMENT_LEAVE);
    addAfter(shader, 'fragmentShader', NOISE, 'stN = mix(stN, 1.0 - exp(-cutDeep * 2.4 / uCutHeart.w), 0.7);');
    rewrite(shader, 'fragmentShader', LAST_LINE, FRAGMENT_FACE);
  });

/** Metres per second squared at which the upper half slides down the cut and later falls, and seconds until it has left it. */
const SLIDE = 11;
const FALL = 9;
const LEAVES = 0.2;
/** Metres by which the halves part at once, so that the cut can be seen, and how fast the blow carries the upper one along. */
const GAP = 0.07;
const CARRIED = 1.25;
/** Whoever is this tall falls as said here; others in proportion. */
const TALL = 1.6;

const UP = new Vector3(0, 1, 0);

export class Halves {
  private readonly controls: Controls = {
    uCut: { value: new Vector4(0, 1, 0, 0) },
    uCutHeart: { value: new Vector4(0, 0, 0, 1) },
    uCutHeat: { value: 0 },
    uCutTint: { value: SOUL_COLOR },
  };
  private readonly halves: readonly [Half, Half];
  /** All in the model's space: across the plane, down along it, the way of the blow, and what the halves turn about. */
  private readonly normal = new Vector3();
  private readonly slope = new Vector3();
  private readonly front = new Vector3();
  private readonly axis = new Vector3();
  private readonly heart = new Vector3();
  private readonly rotated = new Vector3();
  private size = 1;
  private steep = 0;
  private body: Body | null = null;

  /** `finish` adds to the material what the whole body has. */
  constructor(ctx: RenderContext, shape: Shape, finish: (material: MeshStandardMaterial) => MeshStandardMaterial) {
    const build = (side: 1 | -1): Half => {
      const [moved, back] = [new Matrix4(), new Matrix4()];
      const plain = weldedMaterial(ctx.env, shape.look);
      plain.side = DoubleSide;
      const material = severable(finish(plain), this.controls, side, moved, back);
      const mesh = new SkinnedMesh(shape.geometry, material);
      const { center, radius } = shape.geometry.boundingSphere!;
      mesh.boundingSphere = new Sphere(center.clone(), radius * 2.2);
      mesh.receiveShadow = true;
      // The lower one stands for both.
      mesh.castShadow = side < 0;
      mesh.layers.enable(LAYER_REFLECT);
      return { mesh, material, moved, back };
    };
    this.halves = [build(1), build(-1)];
  }

  /** Takes the place of a body, which keeps the pose it is in. */
  replace(body: Body, { front, roll }: Cut, facing: number, height: number): void {
    this.show(body);
    const heading = front - facing;
    this.front.set(Math.sin(heading), 0, Math.cos(heading));
    // The plane holds the way of the blow and this line across it.
    const rise = new Vector3(this.front.z, 0, -this.front.x).multiplyScalar(Math.cos(roll)).addScaledVector(UP, Math.sin(roll));
    this.normal.crossVectors(this.front, rise).normalize();
    if (this.normal.y < 0) this.normal.negate();
    this.slope.copy(rise).multiplyScalar(roll > 0 ? -1 : 1);
    this.steep = Math.abs(Math.sin(roll));
    this.size = height / TALL;
    this.heart.set(0, height * 0.55, 0);
    // The upper half topples the way it slides, and with the blow.
    const over = new Vector3(this.slope.x, 0, this.slope.z).multiplyScalar(0.4 + this.steep).addScaledVector(this.front, 0.55);
    this.axis.crossVectors(UP, over).normalize();
    this.controls.uCut.value.set(this.normal.x, this.normal.y, this.normal.z, this.normal.dot(this.heart));
    this.controls.uCutHeart.value.set(this.heart.x, this.heart.y, this.heart.z, this.size);
    this.fall(0);
  }

  /** Puts both halves on the bones of a body, and hides the whole. */
  show(body: Body): void {
    this.body = body;
    body.mesh.visible = false;
    for (const { mesh } of this.halves) {
      mesh.bind(body.mesh.skeleton, new Matrix4());
      body.model.add(mesh);
    }
  }

  release(): void {
    if (this.body) this.body.mesh.visible = true;
    this.body = null;
    for (const { mesh } of this.halves) mesh.removeFromParent();
  }

  /** `time` is the number of seconds since the blow. */
  fall(time: number): void {
    const { normal, slope, front, heart, size, steep } = this;
    // The taller, the slower.
    const t = Math.max(0, time - STANDS) / Math.sqrt(size);
    const parted = GAP * MathUtils.smoothstep(t, 0, 0.08);
    const slid = 0.5 * SLIDE * (0.25 + steep) * t * t;
    const fallen = 0.5 * FALL * Math.max(0, t - LEAVES) ** 2;
    const turned = 0.9 * t + 3.2 * t * t;

    const [upper, lower] = this.halves;
    const move = new Vector3().addScaledVector(normal, parted).addScaledVector(slope, slid).addScaledVector(front, CARRIED * t);
    move.y -= fallen;
    this.turn(upper.moved, heart, Math.min(1.9, turned), move.multiplyScalar(size));
    // What is left standing leans the other way, the more the closer the cut came to splitting it from top to bottom.
    move.set(0, 0, 0).addScaledVector(normal, -parted * 0.5).addScaledVector(front, 0.12 * t);
    this.turn(lower.moved, new Vector3(), -Math.min(1.2, turned * (0.16 + 0.42 * steep)), move.multiplyScalar(size));
    this.controls.uCutHeat.value = 0.75 + 1.5 * Math.exp(-time * 9);
  }

  /** Takes over the light of the body it stands for. Comes last, once the model has its place. */
  follow(gone: number): void {
    const { body } = this;
    if (!body) return;
    body.model.updateWorldMatrix(true, false);
    const { fx, mesh } = body;
    for (const { material, moved, back, mesh: half } of this.halves) {
      const own = fxOf(material);
      own.flash.value = fx.flash.value;
      own.aura.value.copy(fx.aura.value);
      own.edge.value.copy(fx.edge.value);
      own.dissolve.value = gone;
      material.emissive.copy(mesh.material.emissive);
      material.emissiveIntensity = mesh.material.emissiveIntensity;
      back.multiplyMatrices(body.model.matrixWorld, moved).invert();
      if (half === this.halves[1].mesh) half.castShadow = gone < 0.4;
    }
  }

  dispose(): void {
    this.release();
    for (const { material } of this.halves) material.dispose();
  }

  private turn(out: Matrix4, about: Vector3, angle: number, move: Vector3): void {
    out.makeRotationAxis(this.axis, angle);
    const away = this.rotated.copy(about).applyMatrix4(out);
    out.setPosition(about.x - away.x + move.x, about.y - away.y + move.y, about.z - away.z + move.z);
  }
}
