/** The ronin's shape in soul light, seen through whatever hides him: the warden, a crowd, a tree. */
import { Color, CustomBlending, GreaterDepth, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SkinnedMesh, type BufferGeometry } from 'three';
import { SOUL_COLOR } from '../palette';
import type { Body } from './body';

/** Drawn after all that can hide him and before he is, so his own body never counts as cover. */
const SHADE_ORDER = 1;
/** For the ronin himself and what he carries. */
export const RONIN_ORDER = 2;

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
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
  vNormal = transformedNormal;
  vView = -mvPosition.xyz;
  vHeight = transformed.y;
}
`;

// Premultiplied, so it shows on pale snow as well as on dark armour.
const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uSunk;
varying vec3 vNormal;
varying vec3 vView;
varying float vHeight;
void main() {
  float edge = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vView)))), 1.5);
  // Hems and soles dip into the ground, which is not hiding him.
  float body = (0.34 + 0.5 * edge) * smoothstep(0.06, 0.3, vHeight - uSunk);
  gl_FragColor = vec4(uColor * body, body * 0.8);
}
`;

export class Shade {
  private readonly mesh: SkinnedMesh<BufferGeometry, ShaderMaterial>;

  constructor({ mesh: living, model }: Body) {
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uColor: { value: new Color().copy(SOUL_COLOR) }, uSunk: { value: 0 } },
      // Not marked transparent: it has to take its place among the solid things.
      depthFunc: GreaterDepth,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new SkinnedMesh(living.geometry, material);
    this.mesh.bind(living.skeleton, living.bindMatrix);
    this.mesh.boundingSphere = living.boundingSphere;
    this.mesh.renderOrder = SHADE_ORDER;
    living.renderOrder = RONIN_ORDER;
    model.add(this.mesh);
  }

  /** Metres of him that are under water, where nothing should show. */
  set sunk(depth: number) {
    this.mesh.material.uniforms.uSunk.value = depth;
  }

  /** Not where nobody has to keep an eye on him. */
  set visible(on: boolean) {
    this.mesh.visible = on;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
