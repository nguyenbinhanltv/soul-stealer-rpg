/**
 * What the pond shows of somebody where it has no mirror, on the lowest quality: the body itself, upside down beneath the water, and
 * drawn on its surface.
 */
import { BackSide, Matrix4, SkinnedMesh, type BufferGeometry, type Group, type ShaderMaterial } from 'three';
import type { RenderContext } from '../contracts';
import { effectMaterial } from '../vfx/shading';
import type { Body, Shape } from './body';

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uWaterLevel;
uniform float uTime;
attribute vec3 color;
attribute vec4 surface;
varying vec3 vTint;
varying float vLit;
varying float vGlow;
varying vec2 vAt;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec3 at = (modelMatrix * vec4(transformed, 1.0)).xyz;
  float up = max(0.0, at.y - uWaterLevel);
  at.y = uWaterLevel - up;
  // Even still water moves a little, and the more the further it is to what it shows.
  at.x += 0.035 * up * sin(uTime * 1.7 + at.y * 5.0);
  // The same spot on the screen, but as near as the water itself, and what is closest to it in front.
  vec3 eye = at - cameraPosition;
  vec3 on = cameraPosition + eye * (cameraPosition.y - uWaterLevel) / max(1e-3, cameraPosition.y - at.y);
  vec4 seen = projectionMatrix * viewMatrix * vec4(at, 1.0);
  vec4 surfaceAt = projectionMatrix * viewMatrix * vec4(on, 1.0);
  seen.z = (surfaceAt.z / surfaceAt.w - 0.0004 + 0.00006 * length(at - on)) * seen.w;
  gl_Position = seen;
  vTint = color;
  vLit = 0.45 + 0.55 * saturate(normalize(mat3(modelMatrix) * objectNormal).y * 0.5 + 0.5);
  vGlow = surface.w;
  vAt = on.xz;
}
`;

const FRAGMENT = /* glsl */ `
uniform float uShare;
uniform vec3 uGlow;
varying vec3 vTint;
varying float vLit;
varying float vGlow;
varying vec2 vAt;
void main() {
  float soft = 0.86 + 0.14 * spread(texture2D(uNoise, vAt * 0.35).r);
  float cover = 0.72 * uShare * soft;
  paint((vTint * vLit * 0.55 + uGlow * vGlow) * cover, cover);
}
`;

/** Right after the water, and beneath everything that is painted on it. */
const JUST_ABOVE = 0.3;

export class Likeness {
  private readonly mesh: SkinnedMesh<BufferGeometry, ShaderMaterial>;

  constructor({ env }: RenderContext, shape: Shape, { mesh: { material, skeleton }, model }: Body) {
    const look = effectMaterial('likeness', { uNoise: env.uniforms.uNoise, uTime: env.uniforms.uTime, uWaterLevel: env.uniforms.uWaterLevel, uShare: { value: 0 }, uGlow: { value: material.emissive } }, VERTEX, FRAGMENT);
    // Turned over, its outer faces run the other way round.
    look.side = BackSide;
    look.depthWrite = true;
    this.mesh = new SkinnedMesh(shape.geometry, look);
    this.mesh.bind(skeleton, new Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = JUST_ABOVE;
    (model as Group).add(this.mesh);
  }

  /** Share of it that is to be seen. */
  show(share: number): void {
    this.mesh.visible = share > 0;
    this.mesh.material.uniforms.uShare.value = share;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
