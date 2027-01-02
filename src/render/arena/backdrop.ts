/**
 * What lies behind the arena once the camera comes down to look at who has won: a night sky, ridges in ink with mist at their feet, and
 * the moon that lights the floor. During a fight the camera looks down and none of it is drawn.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector3, type Camera, type PerspectiveCamera } from 'three';
import type { Environment } from '../environment';

/** Where the moon stands: to the right of the gate, half behind the ridges. */
const MOON = new Vector3(Math.sin(0.25), 0.031, -Math.cos(0.25)).normalize();
/** Radians: the radius of the moon, and how far below the horizon the ice may still end. */
const WIDE = 0.021,
  BELOW = 0.09;

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
  gl_Position.z = 0.0;
}
`;
const FRAGMENT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uDisc;
uniform vec3 uMoonAt;
uniform sampler2D uNoise;

float fell(float way, float scale, float seed) {
  return texture2D(uNoise, vec2(way * scale + seed, seed * 0.37)).r * 0.75 + texture2D(uNoise, vec2(way * scale * 3.7 + seed, seed * 0.71)).r * 0.25;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y, way = atan(d.x, -d.z) * 0.3183;
  vec3 mist = uFog * 1.25;
  vec3 c = mix(mix(uMid, uHorizon, 0.20), uMid * 0.72, smoothstep(0.0, 0.16, h));
  c = mix(c, uTop, smoothstep(0.10, 0.6, h));

  float off = length(d - uMoonAt) / ${WIDE.toFixed(3)};
  float soft = fwidth(off) + 0.01;
  float seas = smoothstep(0.34, 0.66, textureLod(uNoise, (d.xy - uMoonAt.xy) * 2.6 + 0.3, 2.0).r);
  c += uDisc * (0.30 * exp(-max(off - 1.0, 0.0) * 0.75) + 0.10 * exp(-off * 0.16));
  c = mix(c, uDisc * (0.58 + 0.30 * seas), 1.0 - smoothstep(1.0 - soft, 1.0 + soft, off));

  // Nearer ridges are darker, and each of them stands in mist.
  float edge = fwidth(h) * 1.2 + 1e-4;
  // They leave a gap for the moon.
  float gap = (d.x - uMoonAt.x) / 0.085;
  gap = exp(-gap * gap);
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float top = 0.032 - f * 0.010 + (fell(way, 0.9 + f * 0.55, 2.3 + f * 1.9) - 0.5) * (0.080 - f * 0.018);
    top = mix(top, 0.016 - f * 0.004, gap * 0.85);
    vec3 ink = mix(mix(uMid, uHorizon, 0.14), uTop, 0.15 + f * 0.30);
    ink = mix(ink, mist, 0.85 * (1.0 - smoothstep(-0.015, 0.026 - f * 0.004, h)));
    c = mix(ink, c, smoothstep(top - edge, top + edge, h));
  }
  c = mix(c, mist, 1.0 - smoothstep(-0.035, 0.012, h));
  gl_FragColor = vec4(c, 1.0);
}
`;

export function backdrop(env: Environment) {
  const { palette, uniforms } = env;
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTop: { value: palette.skyTop },
      uMid: { value: palette.skyMid },
      uHorizon: { value: palette.skyHorizon },
      uFog: { value: palette.fog },
      uDisc: { value: palette.disc },
      uMoonAt: { value: MOON },
      uNoise: uniforms.uNoise,
    },
  });
  const dome = new Mesh(new SphereGeometry(60, 24, 12), material);
  dome.name = 'backdrop';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  const looks = new Vector3();
  return {
    dome,
    /** Only what reaches up to the horizon can show any of it. */
    seenBy(camera: Camera) {
      const up = Math.asin(camera.getWorldDirection(looks).y) + ((camera as PerspectiveCamera).fov * Math.PI) / 360;
      dome.visible = up > -BELOW;
      dome.position.setFromMatrixPosition(camera.matrixWorld);
      dome.updateMatrixWorld();
    },
    dispose() {
      dome.geometry.dispose();
      material.dispose();
    },
  };
}
