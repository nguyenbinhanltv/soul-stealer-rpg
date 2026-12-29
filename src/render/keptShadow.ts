/**
 * The shadow of all that stands still. It is drawn once and kept until something in it has moved, or the sun has.
 *
 * On high it takes over where the map of the fight ends, so that the trees and the banks further out throw shadows as well. On the
 * other levels all of the shadow of the set comes from here, and the map of the fight, if there is one, has only to draw what moves.
 */
import { DirectionalLight, Matrix4, Vector3, Vector4, type DepthTexture, type Frustum, type IUniform, type Object3D, type Scene, type WebGLRenderer } from 'three';
import type { QualityLevel } from './contracts';
import { shadowTarget } from './targets';

/** What throws its shadow into this map. It may be drawn on other layers as well. */
export const LAYER_KEPT = 2;

/** Texels along each side of the map, and metres from its middle to its edge. */
const KEPT: Record<QualityLevel, { size: number; reach: number }> = {
  high: { size: 1024, reach: 34 },
  medium: { size: 1536, reach: 26 },
  low: { size: 1024, reach: 26 },
};
/** Metres of the way of the light in front of what it falls on, and behind that. */
const DEPTH = { before: 44, behind: 40 };
/** Metres that somebody walks before it is drawn around him anew. */
const STEP = 5;
/** How far the sun turns before it does: at the foot of a tree of five metres its shadow has then moved by a finger's breadth. */
const TURN = 0.003;
/** While the sun turns or things change, it is drawn in every so many frames. */
const PACE = 4;
/** How far a surface is lifted off itself, in texels, so that it does not shade itself. */
const LIFT = 1.5;

/** `other` is the place in the map of the fight, which counts first wherever it reaches. */
export const KEPT_SHADOW_GLSL = /* glsl */ `
uniform sampler2DShadow tKept;
uniform mat4 uKeptView;
uniform vec4 uKept; // whether there is one, whether it only counts beyond the other map, metres that a surface is lifted, size of a texel
float keptShadow(vec3 p, vec3 n, vec4 other) {
  vec2 aside = abs(other.xy / other.w - 0.5) * 2.0;
  float share = uKept.x * mix(1.0, smoothstep(0.80, 0.97, max(aside.x, aside.y)), uKept.y);
  if (share <= 0.0) return 1.0;
  vec3 at = (uKeptView * vec4(p + n * uKept.z, 1.0)).xyz;
  aside = abs(at.xy - 0.5) * 2.0;
  share *= 1.0 - smoothstep(0.92, 0.99, max(aside.x, aside.y));
  if (share <= 0.0 || at.z >= 1.0) return 1.0;
  at.z -= 0.0006;
  vec2 r = uKept.w * vec2(0.9, 0.35);
  float lit = textureLod(tKept, at + vec3(r.x, r.y, 0.0), 0.0) + textureLod(tKept, at + vec3(-r.y, r.x, 0.0), 0.0)
            + textureLod(tKept, at + vec3(-r.x, -r.y, 0.0), 0.0) + textureLod(tKept, at + vec3(r.y, -r.x, 0.0), 0.0);
  return 1.0 - share * (1.0 - lit * 0.25);
}
`;
/** What to hand to it as `other`: outside of everything where there is no such map. */
export const OTHER_SHADOW_GLSL = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
#define OTHER_SHADOW vDirectionalShadowCoord[ 0 ]
#else
#define OTHER_SHADOW vec4( 9.0, 9.0, 0.0, 1.0 )
#endif
`;

const right = new Vector3();
const up = new Vector3();
/** Has a light and its map look at a place on the ground, in whole texels, so that edges do not crawl as it follows somebody. */
export function lookAlong(light: DirectionalLight, x: number, z: number, direction: Vector3, distance: number): void {
  const { shadow, target } = light;
  right.set(0, 1, 0).cross(direction).normalize();
  up.copy(direction).cross(right);
  const texel = (shadow.camera.right * 2) / shadow.mapSize.x;
  const snap = (v: number) => Math.round(v / texel) * texel;
  target.position.set(0, 0, 0);
  target.position.addScaledVector(right, snap(right.x * x + right.z * z));
  target.position.addScaledVector(up, snap(up.x * x + up.z * z));
  target.position.addScaledVector(direction, direction.x * x + direction.z * z);
  light.position.copy(target.position).addScaledVector(direction, distance);
}

export class KeptShadow {
  readonly uniforms: { tKept: IUniform<DepthTexture | null>; uKeptView: IUniform<Matrix4>; uKept: IUniform<Vector4> } = {
    tKept: { value: null },
    uKeptView: { value: new Matrix4() },
    uKept: { value: new Vector4() },
  };
  /** In no scene: three would count it among the lights, and every material would need another shader. */
  private readonly light = new DirectionalLight();
  private readonly bodies = new Set<Object3D>();
  private level: QualityLevel | null = null;
  private readonly at = new Vector3();
  private readonly way = new Vector3();
  /** It shows what there is, or at least did a few frames ago. */
  private drawn = false;
  private stale = true;
  private since = 0;
  /** It is drawn together with the next picture. */
  due = false;

  constructor() {
    const { shadow } = this.light;
    shadow.autoUpdate = false;
    shadow.camera.layers.set(LAYER_KEPT);
  }

  get on(): boolean {
    return this.level !== null;
  }
  /** Nothing of the set needs to be in the map of the fight. */
  get covers(): boolean {
    return this.drawn && this.level !== 'high';
  }
  /** What it sees, once it knows where to look. */
  get frustum(): Frustum {
    return this.light.shadow.getFrustum();
  }

  /** Is drawn whenever this scene is, right before all other shadows. The renderer has to be told again after its context was lost. */
  watch(renderer: WebGLRenderer, scene: Scene): void {
    const { shadowMap } = renderer;
    const render = shadowMap.render.bind(shadowMap);
    shadowMap.render = (lights, of, camera) => {
      // Neither for the mirror nor for the one picture that `castOnce` takes.
      if (this.due && of === scene && shadowMap.autoUpdate && camera.layers.isEnabled(0)) {
        for (const body of this.bodies) body.castShadow = true;
        this.light.shadow.needsUpdate = true;
        render([this.light], scene, camera);
        this.show();
      }
      render(lights, of, camera);
    };
    this.restart();
  }

  /** `null` for none at all. */
  setLevel(level: QualityLevel | null): void {
    if (level === this.level) return;
    this.level = level;
    const { shadow } = this.light;
    shadow.map?.dispose();
    shadow.map = null;
    this.restart();
    if (!level) return;
    const { size, reach } = KEPT[level];
    shadow.map = shadowTarget(size);
    shadow.mapSize.setScalar(size);
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: DEPTH.before + DEPTH.behind });
    shadow.camera.updateProjectionMatrix();
  }

  /** Something that stands still and throws a shadow. */
  hold(body: Object3D): void {
    body.layers.enable(LAYER_KEPT);
    this.bodies.add(body);
    this.change();
  }
  /** It moves from now on, or is no longer there. */
  release(body: Object3D): void {
    if (!this.bodies.delete(body)) return;
    body.layers.disable(LAYER_KEPT);
    body.castShadow = true;
    this.change();
  }
  /** Something in it is not what it was. */
  change(): void {
    this.stale = true;
  }
  /** Nothing of what it shows holds any longer. Until it is drawn again there is none. */
  restart(): void {
    this.drawn = this.due = false;
    this.stale = true;
    this.uniforms.uKept.value.x = 0;
    this.uniforms.tKept.value = null;
    for (const body of this.bodies) body.castShadow = true;
  }

  /** Once a frame, before anything is drawn: around which place it is wanted, and from where the light comes. */
  aim(x: number, z: number, direction: Vector3): void {
    if (!this.level || this.due) return;
    const { light, at, way } = this;
    const moved = Math.hypot(x - at.x, z - at.z);
    this.since++;
    if (this.drawn) {
      if (moved < STEP && !this.stale && way.distanceToSquared(direction) < TURN * TURN) return;
      if (moved < KEPT[this.level].reach / 2 && this.since < PACE) return;
    }
    if (moved >= STEP || !this.drawn) at.set(x, 0, z);
    way.copy(direction);
    lookAlong(light, at.x, at.z, direction, DEPTH.before);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    light.shadow.updateMatrices(light);
    this.stale = false;
    this.due = true;
    this.since = 0;
  }

  dispose(): void {
    this.setLevel(null);
    this.bodies.clear();
    this.light.dispose();
  }

  /** From here on the picture goes by what has just been drawn. */
  private show(): void {
    const { shadow } = this.light;
    const { tKept, uKeptView, uKept } = this.uniforms;
    tKept.value = shadow.map!.depthTexture;
    uKeptView.value.copy(shadow.matrix);
    uKept.value.set(1, Number(this.level === 'high'), (LIFT * 2 * shadow.camera.right) / shadow.mapSize.x, 1 / shadow.mapSize.x);
    this.due = false;
    this.drawn = true;
    for (const body of this.bodies) body.castShadow = !this.covers;
  }
}
