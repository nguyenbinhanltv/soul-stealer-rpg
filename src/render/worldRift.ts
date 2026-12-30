/** How a rift looks: the light goes down over its camp, and a golden line runs once round it. No model of its own. */
import { Mesh, PlaneGeometry, type IUniform, type Scene } from 'three';
import { edge, lasts, placeOf } from '../world/rift';
import { HZ, type Frame } from '../world/protocol';
import { distance, type Point } from '../world/shore';
import { GOLD } from './palette';
import { BRUSH_GLSL, effectMaterial, ORDER } from './vfx/shading';

/** The share of the light that goes. */
const shade = 0.25;
/** Metres outside the line over which it comes back. */
const dusk = 12;
/** Seconds: until the light has gone down, the line is drawn, and it has worn off after the end. */
const dims = 0.6,
  draws = 1.2,
  fades = 1.4;
const half = edge + 1;

const vertex = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy * 2.0 * ${half.toFixed(1)};
  vec4 at = modelMatrix * vec4(vAt.x, 0.026, -vAt.y, 1.0);
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;
const fragment = /* glsl */ `
varying vec2 vAt;
uniform vec3 uTint;
uniform float uDrawn;
uniform float uWorn;
uniform float uLeft;
${BRUSH_GLSL}
void main() {
  vec3 stroke = brushRing(vAt, ${edge.toFixed(1)}, 0.17, uDrawn, uWorn * 0.8, 0.31);
  // A thin line inside it runs back with the time that is left, so it can be read from the ground too.
  float l = length(vAt), a = fract(atan(vAt.x, vAt.y) / 6.28318);
  float px = max(fwidth(l), 1e-4);
  float line = (1.0 - smoothstep(0.03, 0.03 + px, abs(l - ${(edge - 0.42).toFixed(2)}))) * step(a, uLeft) * uDrawn;
  float gone = 1.0 - uWorn;
  vec3 light = uTint * (stroke.x * 0.5 + stroke.y * 0.55 + stroke.z * 0.8 + line * 0.5) * gone;
  // The ink under it keeps the gold readable on snow.
  paint(light, max(stroke.x * 0.72, line * 0.7) * gone);
}
`;

export class WorldRift {
  private mesh?: Mesh;
  private readonly look: Record<'uDrawn' | 'uWorn' | 'uLeft', IUniform<number>> = {
    uDrawn: { value: 0 },
    uWorn: { value: 0 },
    uLeft: { value: 1 },
  };
  private camp = -1;
  /** How far the light is down, 0 to 1. */
  private down = 0;
  constructor(private readonly scene: Scene, private readonly noise: IUniform) {}
  /** What is left of the light where the player stands. `still`: nothing runs, it is there or not. */
  draw({ rift, area }: Frame, p: Point, dt: number, still: boolean): number {
    const open = !!rift && rift.left > 0,
      { uDrawn, uWorn, uLeft } = this.look;
    let near = 0;
    if (rift) {
      const at = placeOf(area, rift.camp);
      if (this.camp !== rift.camp) {
        this.camp = rift.camp;
        uDrawn.value = uWorn.value = 0;
        // Drawn at the first one, for most who come here never see any.
        this.mesh ??= this.make();
        this.mesh.position.set(at.x, 0, at.z);
      }
      near = open ? 1 - Math.min(1, Math.max(0, (distance(p, at) - edge) / dusk)) : 0;
      if (open) uLeft.value = Math.min(uLeft.value, (rift.left * HZ) / lasts);
    } else {
      this.camp = -1;
      uLeft.value = 1;
    }
    uDrawn.value = open ? (still ? 1 : Math.min(1, uDrawn.value + dt / draws)) : uDrawn.value;
    uWorn.value = open ? 0 : still ? 1 : Math.min(1, uWorn.value + dt / fades);
    if (this.mesh) this.mesh.visible = uDrawn.value > 0 && uWorn.value < 1;
    const step = still ? 1 : dt / dims;
    this.down += Math.min(step, Math.max(-step, near - this.down));
    return 1 - shade * this.down;
  }
  private make() {
    const mesh = new Mesh(
      new PlaneGeometry(1, 1),
      effectMaterial('rift', { ...this.look, uNoise: this.noise, uTint: { value: GOLD } }, vertex, fragment),
    );
    mesh.renderOrder = ORDER.seal;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }
  dispose() {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as ReturnType<typeof effectMaterial>).dispose();
  }
}
