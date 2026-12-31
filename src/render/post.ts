/** HDR scene target -> thresholded bloom chain -> one final grade to the screen. */
import {
  AdditiveBlending,
  Color,
  DepthTexture,
  InstancedMesh,
  Light,
  LinearFilter,
  Mesh,
  NoBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { QualitySettings } from './contracts';
import type { PassMeter } from './meter';
import { Occlusion } from './occlusion';
import { Painter, type PaintStyle } from './painting';
import type { BiomePalette } from './palette';
import { lightFormat, withoutSpareDepth } from './targets';

/** Used for a single picture, see `castOnce`. */
const LAYER_CHOSEN = 31;

const MIPS = 6;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// 13-tap downsample. The first pass also keeps only what is brighter than a lit surface can be.
const DOWN = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uTexel;
#ifdef PREFILTER
vec3 tap(vec2 o) {
  vec3 c = min(texture2D(tInput, vUv + o * uTexel).rgb, vec3(24.0));
  c = max(c - 1.0, 0.0);
  return c / (1.0 + 0.25 * max(c.r, max(c.g, c.b)));
}
#else
vec3 tap(vec2 o) { return texture2D(tInput, vUv + o * uTexel).rgb; }
#endif
void main() {
  vec3 center = tap(vec2(0.0));
  vec3 inner = tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0));
  vec3 edges = tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0));
  vec3 corners = tap(vec2(-2.0, -2.0)) + tap(vec2(2.0, -2.0)) + tap(vec2(-2.0, 2.0)) + tap(vec2(2.0, 2.0));
  gl_FragColor = vec4(center * 0.125 + inner * 0.125 + edges * 0.0625 + corners * 0.03125, 1.0);
}
`;

const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 uTexel;
uniform float uWeight;
void main() {
  vec3 c = texture2D(tInput, vUv).rgb * 4.0;
  c += (texture2D(tInput, vUv + vec2(uTexel.x, 0.0)).rgb + texture2D(tInput, vUv - vec2(uTexel.x, 0.0)).rgb
      + texture2D(tInput, vUv + vec2(0.0, uTexel.y)).rgb + texture2D(tInput, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
  c += texture2D(tInput, vUv + uTexel).rgb + texture2D(tInput, vUv - uTexel).rgb
     + texture2D(tInput, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tInput, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  gl_FragColor = vec4(c / 16.0 * uWeight, 1.0);
}
`;

const FINAL = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec2 uTexel;
uniform float uBloom;
uniform float uTime;
uniform float uHurt;
uniform float uDrain;
uniform float uFade;
uniform float uStill;
uniform vec3 uWeather;
uniform float uGust;
uniform float uInk;
uniform float uYellow;
uniform float uFrame;
uniform vec4 uRing; // centre, radius in screen heights, strength
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uExposure;
#ifdef SLIPS
uniform vec4 uSlip; // centre, reach in screen heights, strength
uniform vec3 uWay;  // which way it is slit, or a dent if the last of them is 0
#endif

vec3 filmic(vec3 x) {
  x *= 0.74;
  return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
}
// A per-channel curve bleaches bright saturated light to white. Carrying part of
// the original hue through keeps souls cyan and embers red at any brightness.
vec3 toneMap(vec3 c) {
  float peak = max(max(c.r, c.g), max(c.b, 1e-4));
  return mix(filmic(c), c / peak * filmic(vec3(peak)).r, 0.5);
}

/** The season loses its colour, red maples and all; only what warns him or shines like souls keeps it. */
vec3 hush(vec3 c) {
  float peak = max(max(c.r, c.g), max(c.b, 1e-3));
  float heat = mix(smoothstep(0.5, 0.74, (c.r - max(c.g, c.b)) / peak), smoothstep(0.46, 0.66, (min(c.r, c.g) - c.b) / peak), uYellow);
  float danger = heat * smoothstep(0.4, 0.75, peak);
  float soul = smoothstep(0.34, 0.62, (min(c.g, c.b) - c.r) / peak) * smoothstep(0.25, 0.6, peak);
  vec3 ink = dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.7, 0.9, 1.1) * (1.0 - 0.72 * uInk);
  return mix(c, ink, 0.8 * (1.0 - max(danger, soul)));
}

float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 3.1) * 43758.5453); }

void main() {
  // A ring of water runs through the picture and bends what lies behind it.
  vec2 at = vUv;
  float crest = 0.0;
  if (uRing.w != 0.0) {
    vec2 away = (vUv - uRing.xy) * vec2(uTexel.y / uTexel.x, 1.0);
    float far = max(length(away), 1e-4);
    float swell = (far - uRing.z) / 0.055;
    crest = exp(-swell * swell) * uRing.w;
    at += away / far * vec2(uTexel.x / uTexel.y, 1.0) * swell * crest * 0.03;
  }
  #ifdef SLIPS
  if (uSlip.w != 0.0) {
    vec2 wide = vec2(uTexel.y / uTexel.x, 1.0);
    vec2 away = (vUv - uSlip.xy) * wide;
    if (uWay.z > 0.5) {
      // Both sides of a slit slip along it, the less the farther off they are.
      float side = dot(away, vec2(-uWay.y, uWay.x));
      float along = dot(away, uWay.xy) / uSlip.z;
      at += uWay.xy / wide * sign(side) * uSlip.w * exp(-abs(side) * 6.0 - along * along * 1.5);
    } else at -= away / wide * uSlip.w * exp(-dot(away, away) / (uSlip.z * uSlip.z));
  }
  #endif
  vec3 c = texture2D(tScene, at).rgb;
  // Light unsharp mask on the capped range only, so glows do not ring.
  vec3 n = min(texture2D(tScene, at + vec2(uTexel.x, 0.0)).rgb, 1.0) + min(texture2D(tScene, at - vec2(uTexel.x, 0.0)).rgb, 1.0)
         + min(texture2D(tScene, at + vec2(0.0, uTexel.y)).rgb, 1.0) + min(texture2D(tScene, at - vec2(0.0, uTexel.y)).rgb, 1.0);
  c = max(c + (min(c, 1.0) - n * 0.25) * 0.22, 0.0);
  #ifdef BLOOM
  c += texture2D(tBloom, at).rgb * uBloom;
  #endif

  vec2 q = vUv - 0.5;
  float edge = dot(q, q);
  if (uGust > 0.0) {
    float veil = 0.68 + 0.22*sin(q.x*19.0 + q.y*6.0 + uTime*.9)
                       + 0.1*sin(q.y*32.0 - q.x*11.0 + uTime);
    c += uWeather * uGust * veil * smoothstep(.085,.4,edge);
  }
  if (max(uStill, uInk) > 0.0) c = mix(c, hush(c) * (1.0 - 0.5 * smoothstep(0.03, 0.42, edge)), max(uStill, uInk));
  c *= 1.0 - smoothstep(0.12, 0.62, edge) * 0.62 * uFrame;
  #ifdef SLIPS
  // It only bends what is there. A veil of light over the field would hide the blow it comes from.
  c *= 1.0 + 0.22 * crest;
  #else
  c += vec3(0.16, 0.42, 0.5) * crest * 0.35;
  #endif
  c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), uDrain);
  c += vec3(0.55, 0.03, 0.01) * smoothstep(0.08, 0.5, edge) * uHurt;

  c = toneMap(c * uExposure);
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += uShadowTint * (1.0 - smoothstep(0.0, 0.35, luma));
  c *= mix(vec3(1.0), uHighlightTint, smoothstep(0.3, 1.0, luma));
  c *= 1.0 - uFade;

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  #include <colorspace_fragment>
  // Hides banding in the dark gradients.
  gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) * (1.6 / 255.0);
}
`;

/** Screen feedback, set by the app: 0..1 each. */
export interface Feedback {
  hurt: number;
  drain: number;
  fade: number;
  still: number;
  /** Night falls on everything that is neither soul nor danger. */
  ink: number;
  /** Yellow is what warns him, instead of red. */
  yellow: boolean;
  /** A ring of bent light: its centre on the screen, its radius in screen heights, its strength. */
  readonly ring: Vector4;
}

/** Where the picture gives way: see `uSlip` and `uWay`. */
export type Slip = { readonly place: Vector4; readonly way: Vector3 };

export class PostPipeline {
  readonly feedback: Feedback = { hurt: 0, drain: 0, fade: 0, still: 0, ink: 0, yellow: false, ring: new Vector4() };
  /** Counts only where `slips` is on. */
  readonly slip: Slip = { place: new Vector4(), way: new Vector3() };

  private sceneTarget: WebGLRenderTarget;
  private readonly mips: WebGLRenderTarget[] = [];
  private readonly prefilter: ShaderMaterial;
  private readonly down: ShaderMaterial;
  private readonly up: ShaderMaterial;
  private readonly final: ShaderMaterial;
  private readonly quad = new FullScreenQuad();
  private readonly size = new Vector2(1, 1);
  /** Only while a picture is being painted. */
  private painter: Painter | null = null;
  /** The dark in the corners, once a level has had it. */
  private occlusion: Occlusion | null = null;
  private corners = false;
  private bloom: boolean;
  private samples: number;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly meter: PassMeter,
    quality: QualitySettings,
  ) {
    this.bloom = quality.bloom;
    this.samples = quality.samples;
    this.setCorners(quality);
    this.sceneTarget = this.createSceneTarget();
    this.createMips();
    const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, extra = {}) =>
      new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    const sampling = () => ({ tInput: { value: null }, uTexel: { value: new Vector2() } });
    this.prefilter = pass(DOWN, sampling(), { defines: { PREFILTER: '' } });
    this.down = pass(DOWN, sampling());
    this.up = pass(UP, { ...sampling(), uWeight: { value: 1 } }, { blending: AdditiveBlending, transparent: true });
    this.final = pass(FINAL, {
      tScene: { value: null },
      tBloom: { value: null },
      uTexel: { value: new Vector2() },
      uBloom: { value: 0.8 },
      uTime: { value: 0 },
      uHurt: { value: 0 },
      uDrain: { value: 0 },
      uFade: { value: 0 },
      uStill: { value: 0 },
      uWeather: { value: new Color() },
      uGust: { value: 0 },
      uInk: { value: 0 },
      uYellow: { value: 0 },
      /** How dark the corners are. A painter wants them light. */
      uFrame: { value: 1 },
      uRing: { value: this.feedback.ring },
      uSlip: { value: this.slip.place },
      uWay: { value: this.slip.way },
      uShadowTint: { value: new Color() },
      uHighlightTint: { value: new Color(1, 1, 1) },
      uExposure: { value: 1 },
    });
    this.applyDefines();
  }

  weather(kind:string | undefined, phase:number, dt:number, enabled:boolean) {
    const u=this.final.uniforms;
    if (!enabled) { u.uGust.value=0; return; }
    if (kind) u.uWeather.value.setHex(kind==='fox'?0xe59bcb:kind==='dragon'?0x6ad3f1:
      kind==='giant'?0xc0c5ad:kind==='rival'?0xa482ee:0xf3aa62);
    const target=kind ? (phase===2?.36:.16) : 0;
    u.uGust.value += (target-u.uGust.value)*Math.min(1,dt*2);
    if(!target && u.uGust.value<.001)u.uGust.value=0;
  }

  setQuality(quality: QualitySettings): void {
    if (quality.bloom !== this.bloom) {
      this.bloom = quality.bloom;
      this.applyDefines();
    }
    if (quality.samples !== this.samples) {
      this.samples = quality.samples;
      this.sceneTarget.dispose();
      this.sceneTarget = this.createSceneTarget();
    }
    this.setCorners(quality);
  }

  /** Gets ready to paint, which takes the depth of the scene as well, or puts everything away again. */
  setPainting(noise: Texture | null): void {
    if (Boolean(noise) === Boolean(this.painter)) return;
    this.painter?.dispose();
    this.painter = noise && new Painter(this.renderer, noise);
    this.sceneTarget.dispose();
    this.sceneTarget = this.createSceneTarget();
    this.painter?.target.setSize(this.size.x, this.size.y);
  }

  /** Size in device pixels. */
  setSize(width: number, height: number): void {
    this.size.set(Math.max(1, width), Math.max(1, height));
    if (this.corners) this.occlusion!.setSize(this.size.x, this.size.y);
    if (this.format().type === this.sceneTarget.texture.type) this.sceneTarget.setSize(this.size.x, this.size.y);
    else {
      this.sceneTarget.dispose();
      this.sceneTarget = this.createSceneTarget();
      this.createMips();
    }
    this.painter?.target.setSize(this.size.x, this.size.y);
    let w = this.size.x;
    let h = this.size.y;
    for (const mip of this.mips) {
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
      mip.setSize(w, h);
    }
  }

  /**
   * Compiles every material, hidden ones included, for the target it will really be drawn into.
   * All of them are asked for at once and nobody stops to wait for one: where that takes more than 15 seconds, Safari gives the whole context up.
   */
  async compile(scene: Scene, camera: PerspectiveCamera): Promise<void> {
    const { renderer, quad } = this;
    const asked: Promise<unknown>[] = [];
    const ask = (target: WebGLRenderTarget | null, what: Object3D, view: Camera) => {
      if (target === this.sceneTarget) withoutSpareDepth(renderer, target);
      renderer.setRenderTarget(target);
      asked.push(renderer.compileAsync(what, view));
    };
    if (this.corners) this.occlusion!.over(scene, this.sceneTarget);
    ask(this.sceneTarget, scene, camera);
    const passes: [ShaderMaterial, WebGLRenderTarget | null][] = [[this.final, null]];
    if (this.corners) passes.push(...this.occlusion!.passes);
    if (this.bloom) for (const pass of [this.prefilter, this.down, this.up]) passes.push([pass, this.mips[0]]);
    for (const [material, target] of passes) {
      quad.material = material;
      // The quad keeps what it draws to itself, but hands it to whoever draws it.
      quad.render({ render: (what: Object3D, view: Camera) => ask(target, what, view) } as unknown as WebGLRenderer);
    }
    renderer.setRenderTarget(null);
    await Promise.all(asked);
    this.castOnce(scene, camera);
  }

  /** Use the real scene lights and fog but skip the previously compiled world,
   * combat effects and fullscreen passes. Restore the target before yielding. */
  compileEncounters(scene: Scene, camera: Camera, encounters: Object3D): Promise<Object3D> {
    const { renderer } = this;
    const target = renderer.getRenderTarget();
    this.aimAtScene();
    try {
      return renderer.compileAsync(encounters, camera, scene);
    } finally {
      renderer.setRenderTarget(target);
    }
  }

  /**
   * What throws a shadow is drawn a second time with a shader of its own, which `compile` leaves out: three makes it when the shadow first
   * falls. So one of each sort throws one now, in a picture that nobody sees, and not when the first foes rise. Only one, because
   * whatever is drawn also goes to the memory of the graphics card. All of them share one material, and three does not look at it again
   * when only its side has changed, so it has to be told.
   */
  castOnce(scene: Scene, camera: PerspectiveCamera, root: Object3D = scene): void {
    const { renderer } = this;
    if (!renderer.shadowMap.enabled || renderer.getContext().isContextLost()) return;
    const sorts = new Set<string>();
    const chosen: Object3D[] = [];
    const hidden: Object3D[] = [];
    const culled: Object3D[] = [];
    scene.traverseVisible((it) => {
      if (it instanceof Light) chosen.push(it);
    });
    root.traverse((it) => {
      if (!it.castShadow || !(it instanceof Mesh)) return;
      const many = it instanceof InstancedMesh && (it.instanceColor ? 'tinted' : 'many');
      const sort = [it.type, many, it.morphTargetInfluences?.length, it.customDepthMaterial?.customProgramCacheKey(), [it.material].flat().map(({ side, alphaTest }: Material) => `${side} ${alphaTest > 0}`)].join();
      if (sorts.has(sort)) return;
      sorts.add(sort);
      chosen.push(it);
      if (it.frustumCulled) culled.push(it);
      for (let above: Object3D | null = it; above; above = above.parent) if (!above.visible) hidden.push(above);
    });
    for (const it of chosen) it.layers.enable(LAYER_CHOSEN);
    const before = chosen.map((it) => it.onBeforeShadow);
    for (const it of chosen) it.onBeforeShadow = (_renderer, _object, _camera, _light, _geometry, shadow) => {
      shadow.needsUpdate = true;
    };
    for (const it of culled) it.frustumCulled = false;
    for (const it of hidden) it.visible = true;
    const { mask } = camera.layers;
    camera.layers.set(LAYER_CHOSEN);
    this.aimAtScene();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    camera.layers.mask = mask;
    for (const it of hidden) it.visible = false;
    for (const it of culled) it.frustumCulled = true;
    chosen.forEach((it, i) => {
      it.layers.disable(LAYER_CHOSEN);
      it.onBeforeShadow = before[i];
    });
  }

  /** `style` and `reach`, how far the camera is from what it looks at, count only for a painting. */
  render(scene: Scene, camera: PerspectiveCamera, palette: BiomePalette, time: number, style: PaintStyle = 'plain', reach = 1): void {
    const { renderer, meter } = this;
    const painter = style === 'plain' ? null : this.painter;
    meter.begin('scene');
    this.aimAtScene();
    if (this.corners) this.occlusion!.over(scene, this.sceneTarget);
    if (!renderer.autoClear) renderer.clear();
    renderer.render(scene, camera);
    meter.end();

    if (this.bloom) {
      meter.begin('bloom');
      this.blit(this.prefilter, this.sceneTarget, this.mips[0]);
      for (let i = 1; i < MIPS; i++) this.blit(this.down, this.mips[i - 1], this.mips[i]);
      this.up.uniforms.uWeight.value = 0.8;
      for (let i = MIPS - 1; i > 0; i--) this.blit(this.up, this.mips[i], this.mips[i - 1], false);
      meter.end();
    }

    meter.begin('grade');
    const u = this.final.uniforms;
    u.tScene.value = this.sceneTarget.texture;
    u.tBloom.value = this.bloom ? this.mips[0].texture : null;
    u.uTexel.value.set(1 / this.size.x, 1 / this.size.y);
    u.uTime.value = time % 60;
    u.uHurt.value = this.feedback.hurt;
    u.uDrain.value = this.feedback.drain;
    u.uFade.value = this.feedback.fade;
    u.uStill.value = this.feedback.still;
    u.uInk.value = this.feedback.ink;
    u.uYellow.value = Number(this.feedback.yellow);
    u.uShadowTint.value.copy(palette.shadowTint);
    u.uHighlightTint.value.copy(palette.highlightTint);
    u.uExposure.value = palette.exposure;
    u.uFrame.value = painter ? 0 : 1;
    renderer.setRenderTarget(painter?.target ?? null);
    this.quad.material = this.final;
    this.quad.render(renderer);
    const { depthTexture } = this.sceneTarget;
    // To the inspector the brush is part of the grading.
    if (painter && depthTexture && style !== 'plain') painter.paint(style, depthTexture, camera, reach);
    meter.end();
  }

  dispose(): void {
    this.painter?.dispose();
    this.occlusion?.dispose();
    this.sceneTarget.dispose();
    for (const mip of this.mips) mip.dispose();
    for (const material of [this.prefilter, this.down, this.up, this.final]) material.dispose();
    this.quad.dispose();
  }

  /** Needs several samples, as it reads the picture while that is drawn on. */
  private setCorners({ corners, samples }: QualitySettings): void {
    this.corners = !!corners && samples > 0;
    if (this.corners) (this.occlusion ??= new Occlusion(this.renderer)).setSize(this.size.x, this.size.y);
    else this.occlusion?.rest();
  }

  private aimAtScene(): void {
    withoutSpareDepth(this.renderer, this.sceneTarget);
    this.renderer.setRenderTarget(this.sceneTarget);
  }

  private format() {
    return lightFormat(this.renderer, this.size.x, this.size.y, this.samples);
  }

  private createSceneTarget(): WebGLRenderTarget {
    const target = new WebGLRenderTarget(this.size.x, this.size.y, { ...this.format(), samples: this.samples });
    target.texture.name = 'scene.hdr';
    if (this.painter) target.depthTexture = new DepthTexture(this.size.x, this.size.y);
    return target;
  }

  private createMips(): void {
    for (const mip of this.mips) mip.dispose();
    this.mips.length = 0;
    for (let i = 0; i < MIPS; i++) {
      const target = new WebGLRenderTarget(1, 1, { ...this.format(), depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
      target.texture.name = `bloom.${i}`;
      this.mips.push(target);
    }
  }

  private applyDefines(): void {
    this.final.defines = { ...(this.bloom && { BLOOM: '' }), ...(this.slipping && { SLIPS: '' }) };
    this.final.needsUpdate = true;
  }
  private slipping = false;
  /** Whether the picture can give way at all. Without it nothing of that is even compiled. */
  set slips(on: boolean) {
    if (on === this.slipping) return;
    this.slipping = on;
    this.applyDefines();
  }

  private blit(material: ShaderMaterial, from: WebGLRenderTarget, to: WebGLRenderTarget, clear = true): void {
    material.uniforms.tInput.value = from.texture;
    material.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
    this.renderer.setRenderTarget(to);
    if (clear && !this.renderer.autoClear) this.renderer.clear();
    this.quad.material = material;
    this.quad.render(this.renderer);
  }
}
