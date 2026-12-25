/** The soul of a lord: his own shape, as clear as water, with light along its edges and threads of light running up through it. */
import { FrontSide, Matrix4, ShaderMaterial, SkinnedMesh, type BufferGeometry, type Color, type Group, type IUniform, type Object3D, type Scene } from 'three';
import { LAYER_REFLECT, type RenderContext } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { effectMaterial, ORDER } from '../vfx/shading';
import type { Shape } from './body';

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec3 color;
attribute vec4 surface;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vAt;
varying vec3 vPlain;   // how light its skin is, how much it faces the sky, how much it shines by itself
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vNormal = transformedNormal;
  vView = -mvPosition.xyz;
  vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vPlain = vec3(sqrt(dot(color, vec3(0.35, 0.5, 0.15))), normalize(mat3(modelMatrix) * objectNormal).y, surface.w);
}
`;

/** Share of it that is left at a place: it comes and goes from the feet up, in shreds. */
const LEFT = /* glsl */ `
uniform float uLife;
uniform float uTall;
uniform float uFlow;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vAt;
varying vec3 vPlain;
float silkAt() { return spread(texture2D(uNoise, vec2(vAt.x * 0.23 + vAt.z * 0.19, vAt.y * 0.17 - uFlow * 0.3)).r); }
float leftAt(float silk) {
  float height = saturate(vAt.y / uTall);
  return smoothstep(0.0, 0.16, uLife * 1.2 - mix(1.0 - height, silk, 0.45) - 0.02);
}
`;

/** Only its nearest side is to be seen, or its limbs would shine through each other. */
const VEIL = /* glsl */ `
${LEFT}
void main() {
  if (leftAt(silkAt()) < 0.5) discard;
  gl_FragColor = vec4(0.0);
}
`;

const FRAGMENT = /* glsl */ `
${LEFT}
uniform vec3 uColor;
uniform float uHeat;
void main() {
  float silk = silkAt();
  float left = leftAt(silk);
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float edge = pow(1.0 - facing, 2.0);
  float line = pow(1.0 - facing, 4.5);
  float lit = 0.3 + 0.7 * saturate(vPlain.y * 0.6 + 0.4);
  float thread = smoothstep(0.55, 0.95, silk);
  vec3 hot = kindle(uColor);
  // Smoke of the night inside, his own light along every edge.
  vec3 deep = mix(deepen(uColor), uColor * 0.22, 0.45);
  vec3 light = deep * (0.16 + 0.95 * vPlain.x * lit)
    + uColor * (0.5 * edge + 0.24 * thread * lit)
    + hot * (line * 0.95 + vPlain.z * (0.9 + 2.2 * uHeat));
  // The rim of what is left burns.
  light += hot * (1.0 - smoothstep(0.0, 0.6, abs(left - 0.5) * 2.0)) * 0.8;
  float cover = 0.5 + 0.2 * edge;
  paint(light * left * (0.8 + 0.6 * uHeat), cover * left);
}
`;

/** Over everything his enemies announce or throw, so that nothing of it is hidden behind him. */
const SPIRIT_ORDER = ORDER.glint + 1;

export class Spirit {
  readonly model: Group;
  private readonly scene: Scene;
  private rehearsing = false;
  private readonly light: SkinnedMesh<BufferGeometry, ShaderMaterial>;
  private readonly veil: SkinnedMesh<BufferGeometry, ShaderMaterial>;
  private readonly controls: { uLife: IUniform<number>; uHeat: IUniform<number>; uTall: IUniform<number>; uFlow: IUniform<number>; uColor: IUniform<Color> };

  /** `tall`: metres from the water to where the last of it goes. */
  constructor({ env, scene }: RenderContext, shape: Shape, tall: number) {
    const { model, skeleton } = shape.bones();
    this.model = model;
    this.scene = scene;
    this.controls = { uLife: { value: 0 }, uHeat: { value: 0 }, uTall: { value: tall }, uFlow: { value: 0 }, uColor: { value: SOUL_COLOR } };
    const uniforms = { ...this.controls, uNoise: env.uniforms.uNoise };
    const layer = (name: string, fragment: string, order: number) => {
      const material = effectMaterial(name, uniforms, VERTEX, fragment);
      material.side = FrontSide;
      const mesh = new SkinnedMesh(shape.geometry, material);
      mesh.bind(skeleton, new Matrix4());
      // It is only there when there is something to see, and the dragon lies all over the pond.
      mesh.frustumCulled = false;
      mesh.layers.enable(LAYER_REFLECT);
      mesh.renderOrder = order;
      model.add(mesh);
      return mesh;
    };
    this.veil = layer('spirit.veil', VEIL, SPIRIT_ORDER);
    Object.assign(this.veil.material, { colorWrite: false, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
    this.light = layer('spirit', FRAGMENT, SPIRIT_ORDER + 0.1);
  }

  appear(size = 1): void {
    this.rehearsing = false;
    this.model.scale.setScalar(size);
    this.scene.add(this.model);
  }

  /** For whoever has taken its bones in hand, at their full size: one frame with it, too small for any eye, so that it does not arrive with a hitch. */
  rehearse(): void {
    this.appear(1e-4);
    this.rehearsing = true;
  }

  /** There is nothing of it to be seen, but for the frame in which it rehearses. */
  leave(): void {
    if (!this.rehearsing) this.model.removeFromParent();
    this.rehearsing = false;
  }

  /** A bone or socket by name. */
  part(name: string): Object3D {
    const found = this.model.getObjectByName(name);
    if (!found) throw new Error(`The soul has nothing called "${name}"`);
    return found;
  }

  /** `life` is the share of it that is there, `heat` how brightly it burns, `dt` runs with the game. */
  burn(life: number, heat: number, dt: number): void {
    const { uFlow, uHeat, uLife } = this.controls;
    uLife.value = life;
    uHeat.value = heat;
    uFlow.value += dt;
  }

  dispose(): void {
    this.model.removeFromParent();
    this.light.skeleton.dispose();
    this.light.material.dispose();
    this.veil.material.dispose();
  }
}
