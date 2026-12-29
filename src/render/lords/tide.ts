/** Water over the floor of the court, a hand deep, so that whoever swims there has something to swim in. One call and no
 * picture of its own: it takes the noise that is there. Every warning lies above it. */
import { CircleGeometry, Mesh, type Group, type IUniform } from 'three';
import { COLORS, effectMaterial } from '../vfx/shading';

/** Metres from the middle to where it runs out on the stone, and how high it stands. */
const reach = 14.2,
  height = 0.028;
const vertex = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragment = /* glsl */ `
uniform float uNow;
uniform float uRisen;
uniform float uStill;
uniform vec3 uTint;
uniform vec3 uKey;
varying vec2 vAt;
void main() {
  float d = length(vAt);
  float swell = spread(texture2D(uNoise, vAt * 0.045 + vec2(uNow * 0.012, -uNow * 0.009)).r);
  float drift = spread(texture2D(uNoise, vAt * 0.11 - vec2(uNow * 0.021, uNow * 0.013) + swell * 0.06).r);
  float fine = spread(texture2D(uNoise, vAt * 0.31 + vec2(-uNow * 0.03, uNow * 0.024) + drift * 0.05).r);
  // It comes from the bank and runs out there again, never along a line drawn with a ruler.
  float shore = ${reach.toFixed(1)} - 1.6 * drift - 0.5;
  float wet = 1.0 - smoothstep(shore - 0.9, shore, d);
  wet *= smoothstep(0.0, 1.0, uRisen * 1.6 - (1.0 - d / ${reach.toFixed(1)}) * 0.6);
  // Light runs along the backs of the ripples, thin and broken, and never lies there as a patch.
  float back = abs(drift * 0.7 + fine * 0.3 - 0.5);
  float crest = (1.0 - smoothstep(0.0, 0.07, back)) * smoothstep(0.35, 0.7, swell) * smoothstep(0.3, 0.6, fine) * (1.0 - uStill);
  float foam = smoothstep(shore - 1.3, shore - 0.5, d) * smoothstep(0.35, 0.75, fine) * wet;
  vec3 deep = mix(vec3(0.004, 0.018, 0.028), vec3(0.010, 0.040, 0.052), 0.5 * swell + 0.25 * drift);
  vec3 light = deep + (0.022 + 0.034 * uKey) * crest + uTint * 0.012 * swell + vec3(0.14, 0.19, 0.20) * foam * 0.6;
  paint(light * wet, 0.84 * wet);
}`;

export class Tide {
  private readonly mesh;
  private readonly risen = { value: 0 };
  private readonly still = { value: 0 };
  constructor(stage: Group, { uNoise, uKey, uNow }: Record<string, IUniform>) {
    const shape = new CircleGeometry(reach, 48),
      uniforms = { uNoise, uKey, uNow, uRisen: this.risen, uStill: this.still, uTint: { value: COLORS.slash } };
    this.mesh = new Mesh(shape, effectMaterial('tide', uniforms, vertex, fragment));
    this.mesh.name = 'lord.tide';
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = height;
    this.mesh.renderOrder = 0.1;
    stage.add(this.mesh);
  }
  rise(dt: number) {
    this.risen.value = Math.min(1, this.risen.value + dt / 1.6);
  }
  /** Nothing stirs in it any more, so that something can be seen in it. */
  calm(share: number) {
    this.still.value = share;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
