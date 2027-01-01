/**
 * Where a storm or an eclipse takes the light away the ground is as dark as he is, and whoever plays loses himself in it.
 * So the moon finds a gap above him: the stones around him and behind him are brighter than his clothes, and his outline
 * is whole again. It is the ground that is lit and not he, so he keeps his colours.
 */
import { AddEquation, Color, CustomBlending, DstColorFactor, Mesh, OneFactor, PlaneGeometry, ShaderMaterial, ZeroFactor } from 'three';
import type { OmenId } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { ORDER } from './shading';

/** How many times brighter the stones are in the middle, on top of what they are. The ground under a red moon is bright enough. */
export const MOONLIT: Record<OmenId, number> = { storm: 1.6, eclipse: 3.4, blood: 0 };
const MOON = new Color('#e6ecff');
/** Metres: how far it reaches to both sides and in depth, and how far behind him its middle lies. His head hides what is there. */
const SIZE = { across: 2.1, deep: 2.5, behind: 0.75 };
const LIFT = 0.025;
/** How fast it comes and goes, per second. */
const COMES = 2.5;

const VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xz * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/** What is there already is multiplied, so stones stay stones and the gaps between them stay black. */
const FRAGMENT = /* glsl */ `
varying vec2 vAt;
uniform vec3 uMoon;
void main() {
  float near = max(0.0, 1.0 - dot(vAt, vAt));
  gl_FragColor = vec4(uMoon * near * near * (1.5 - 0.5 * near), 1.0);
}
`;

export function createMoonlit({ ctx, clock }: Kit): SceneSystem {
  const light = new Color();
  const material = new ShaderMaterial({
    name: 'vfx.moonlit',
    uniforms: { uMoon: { value: light } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: DstColorFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
  });
  const pool = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
  pool.name = 'vfx.moonlit';
  pool.renderOrder = ORDER.scar - 0.1;
  pool.scale.set(SIZE.across * 2, 1, SIZE.deep * 2);
  ctx.scene.add(pool);
  let strength = 0;
  let first = true;

  return {
    name: 'vfx.moonlit',
    update(_, sim) {
      const { omen } = ctx.env, fights = sim.phase === 'playing';
      strength += ((fights && omen ? MOONLIT[omen] : 0) - strength) * (1 - Math.exp(-COMES * clock.dt));
      light.copy(MOON).multiplyScalar(strength);
      // Drawn on the very first frame as well, so that nothing is built in the middle of a fight.
      pool.visible = first || strength > 0.01;
      first = false;
      if (!pool.visible) return;
      const { root } = ctx.anchors, { position } = ctx.camera;
      const x = root.x - position.x, z = root.z - position.z, far = Math.hypot(x, z) || 1;
      pool.position.set(root.x + (x / far) * SIZE.behind, LIFT, root.z + (z / far) * SIZE.behind);
      pool.rotation.y = Math.atan2(x, z);
    },
    dispose() {
      pool.removeFromParent();
      pool.geometry.dispose();
      material.dispose();
    },
  };
}
