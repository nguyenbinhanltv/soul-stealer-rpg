/**
 * Less light of the sky gets into corners, and under whoever stands on the ground: ground truth ambient occlusion (Jimenez and
 * others, 2016), worked out at half of the resolution, or at a quarter where the pixels are many and fine.
 *
 * It is laid over the picture when all that is solid is there and nothing yet of what is see-through. So it never darkens a
 * warning on the ground, a stroke of ink or a glow, which are drawn over it. What is solid and glows is left as it is, and so is
 * the haze that lies between the eye and everything else.
 */
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DepthTexture,
  Mesh,
  NoBlending,
  OneFactor,
  RedFormat,
  ShaderMaterial,
  SrcAlphaFactor,
  UniformsLib,
  UniformsUtils,
  UnsignedIntType,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  ZeroFactor,
  type Object3D,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Metres within which one surface takes light from another, how much of it at the most, and how fast that grows. */
const REACH = 0.75;
const SHARE = 0.85;
const CURVE = 1.35;
/** From so many pixels on a quarter of the resolution is as fine as half of it is elsewhere. */
const MANY = 4e6;
/** How bright something has to be to be left alone, and from where on that begins. */
const BRIGHT = { from: 0.5, to: 1.02 };

const VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** `place` is where a pixel of the picture lies, seen from the camera. */
const DEPTH_GLSL = /* glsl */ `
uniform sampler2D tDepth;
uniform vec4 uLens;
uniform vec2 uRange;
uniform int uStep; // pixels of the picture to one of these
float away(ivec2 p) { return uRange.x * uRange.y / (uRange.y - texelFetch(tDepth, p, 0).r * (uRange.y - uRange.x)); }
vec3 place(ivec2 p) {
  ivec2 size = textureSize(tDepth, 0);
  p = clamp(p, ivec2(0), size - 1);
  vec2 at = (vec2(p) + 0.5) / vec2(size) * 2.0 - 1.0;
  float z = away(p);
  return vec3((at * uLens.xy + uLens.zw) * z, -z);
}
`;

/** Looks along the surface in two directions on either side for what stands up from it. Every pixel of a square of four by four turns them another way. */
const GATHER = /* glsl */ `
#define TURNS 2
#define STEPS 3
${DEPTH_GLSL}
uniform float uMetre; // of its own pixels that a metre takes at a distance of one
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  ivec2 c = at * uStep, x = ivec2(uStep, 0), y = ivec2(0, uStep);
  vec3 here = place(c);
  if (-here.z > uRange.y * 0.9) { gl_FragColor = vec4(1.0); return; }
  vec3 west = place(c - x), east = place(c + x), south = place(c - y), north = place(c + y);
  // Of two neighbours the one that lies on the same surface.
  vec3 along = abs(west.z - here.z) < abs(east.z - here.z) ? here - west : east - here;
  vec3 across = abs(south.z - here.z) < abs(north.z - here.z) ? here - south : north - here;
  vec3 normal = normalize(cross(along, across));
  vec3 eye = normalize(-here);
  float reach = min(uMetre * ${REACH.toFixed(3)} / -here.z, 96.0);
  float turn = float((((at.x + at.y) & 3) << 2) + (at.x & 3)) / 16.0;
  float start = float((at.y - at.x) & 3) / 4.0;
  float open = 0.0;
  for (int i = 0; i < TURNS; i++) {
    float angle = (float(i) + turn) * PI / float(TURNS);
    vec2 way = vec2(cos(angle), sin(angle));
    vec3 ahead = vec3(way, 0.0);
    vec3 side = normalize(cross(ahead, eye));
    vec3 cut = normal - side * dot(normal, side);
    float size = max(length(cut), 1e-4);
    float lean = sign(dot(ahead - eye * dot(ahead, eye), cut)) * acos(clamp(dot(cut, eye) / size, 0.0, 1.0));
    // The lowest that light can come from on each side, and then as low as something lets it.
    float low0 = cos(lean + PI * 0.5), low1 = cos(lean - PI * 0.5);
    float high0 = low0, high1 = low1;
    for (int k = 0; k < STEPS; k++) {
      float far = (float(k) + 0.25 + start * 0.75) / float(STEPS);
      ivec2 off = ivec2(round(way * (1.2 + reach * far * far))) * uStep;
      vec3 a = place(c + off) - here, b = place(c - off) - here;
      vec2 gone = vec2(length(a), length(b));
      // What stands further away than that is something else, such as the ground far behind somebody.
      vec2 counts = clamp((${REACH.toFixed(3)} - gone) / ${(REACH * 0.6).toFixed(3)}, 0.0, 1.0);
      high0 = max(high0, mix(low0, dot(a, eye) / max(gone.x, 1e-4), counts.x));
      high1 = max(high1, mix(low1, dot(b, eye) / max(gone.y, 1e-4), counts.y));
    }
    float h0 = -acos(clamp(high1, -1.0, 1.0)), h1 = acos(clamp(high0, -1.0, 1.0));
    open += size * 0.25 * (2.0 * cos(lean) + 2.0 * (h0 + h1) * sin(lean) - cos(2.0 * h0 - lean) - cos(2.0 * h1 - lean));
  }
  // A leaf that is thinner than a few pixels has no surface to go by, and would glitter as soon as the camera moves.
  float torn = max(min(abs(west.z - here.z), abs(east.z - here.z)), min(abs(south.z - here.z), abs(north.z - here.z)));
  open = mix(open / float(TURNS), 1.0, smoothstep(0.03, 0.15, torn));
  gl_FragColor = vec4(pow(clamp(open, 0.0, 1.0), ${CURVE.toFixed(2)}));
}
`;

/** The mean of such a square, so nothing is left of the pattern, without what lies in front of it or behind. */
const SOFTEN = /* glsl */ `
${DEPTH_GLSL}
uniform sampler2D tOpen;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(tOpen, 0) - 1;
  float z = away(at * uStep);
  float same = 1.0 / (0.4 + 0.02 * z);
  vec2 sum = vec2(0.0);
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    ivec2 p = clamp(at + ivec2(x, y), ivec2(0), last);
    float w = max(0.001, 1.0 - abs(away(p * uStep) - z) * same);
    sum += vec2(texelFetch(tOpen, p, 0).r, 1.0) * w;
  }
  gl_FragColor = vec4(sum.x / sum.y);
}
`;

/** The picture keeps `alpha` of what it has, and gets back what of that was haze. */
const LAY = /* glsl */ `
${DEPTH_GLSL}
uniform sampler2D tOpen;
uniform sampler2D tScene;
#ifdef USE_FOG
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;
float vFogDepth;
float vFogHeight;
#endif
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 here = place(p);
  if (-here.z > uRange.y * 0.9) discard;
  ivec2 last = textureSize(tOpen, 0) - 1;
  vec2 at = floor(gl_FragCoord.xy) / float(uStep);
  ivec2 base = ivec2(at);
  vec2 f = at - vec2(base);
  vec2 sum = vec2(0.0);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    ivec2 q = min(base + ivec2(x, y), last);
    float w = (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y);
    w *= 1.0 / (0.02 + abs(away(q * uStep) + here.z));
    sum += vec2(texelFetch(tOpen, q, 0).r, 1.0) * w;
  }
  float open = 1.0 - ${SHARE.toFixed(2)} * (1.0 - sum.x / max(sum.y, 1e-5));
  vec3 seen = texelFetch(tScene, p, 0).rgb;
  open = mix(open, 1.0, smoothstep(${BRIGHT.from.toFixed(2)}, ${BRIGHT.to.toFixed(2)}, max(seen.r, max(seen.g, seen.b))));
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_FOG
  vFogDepth = -here.z;
  vFogHeight = dot(viewMatrix[1].xyz, here) + cameraPosition.y;
  #endif
  #include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * (1.0 - open), open);
}
`;

const triangle = () => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export class Occlusion {
  private readonly depth = new DepthTexture(1, 1, UnsignedIntType);
  private readonly rough = this.half('rough');
  private readonly soft = this.half('soft');
  private readonly gather: ShaderMaterial;
  private readonly soften: ShaderMaterial;
  private readonly veil: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly quad = new FullScreenQuad();
  /** What is being drawn, and has to have several samples: only then can its picture be read while it is drawn on. */
  private target: WebGLRenderTarget | null = null;

  constructor(private readonly renderer: WebGLRenderer) {
    const seen = { tDepth: { value: this.depth }, uLens: { value: new Vector4() }, uRange: { value: new Vector2() }, uStep: { value: 2 } };
    const pass = (fragmentShader: string, uniforms = {}) =>
      new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `#define PI 3.14159265\n${fragmentShader}`, uniforms: { ...seen, ...uniforms }, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false });
    this.gather = pass(GATHER, { uMetre: { value: 1 } });
    this.soften = pass(SOFTEN, { tOpen: { value: this.rough.texture } });
    const lay = pass(LAY, { ...UniformsUtils.clone(UniformsLib.fog), tOpen: { value: this.soft.texture }, tScene: { value: null } });
    Object.assign(lay, {
      fog: true,
      transparent: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: SrcAlphaFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    });
    this.veil = new Mesh(triangle(), lay);
    this.veil.name = 'occlusion';
    this.veil.frustumCulled = false;
    // Before everything else that is see-through.
    this.veil.renderOrder = -1000;
    this.veil.onBeforeRender = (_renderer, _scene, camera) => this.look(camera as PerspectiveCamera);
  }

  /** The passes and what each of them is drawn into, for whoever compiles them ahead. The last one is part of the scene. */
  get passes(): [ShaderMaterial, WebGLRenderTarget][] {
    return [
      [this.gather, this.rough],
      [this.soften, this.soft],
    ];
  }

  setSize(width: number, height: number): void {
    const { image } = this.depth;
    if (image.width === width && image.height === height) return;
    // A texture that hangs on a framebuffer stays on the card for as long as that does.
    this.free();
    Object.assign(image, { width, height });
    const step = (this.gather.uniforms.uStep.value = width * height < MANY ? 2 : 4);
    for (const target of [this.rough, this.soft]) target.setSize(Math.ceil(width / step), Math.ceil(height / step));
  }

  /** Whether it is laid over the pictures that are drawn of this scene into this target from now on. */
  over(scene: Object3D, target: WebGLRenderTarget | null): void {
    this.target = target;
    this.veil.visible = !!target;
    if (target && this.veil.parent !== scene) scene.add(this.veil);
  }

  /** Gives back what it needs on the graphics card, but for its shaders. */
  rest(): void {
    this.target = null;
    this.veil.visible = false;
    this.free();
  }

  dispose(): void {
    this.free();
    this.veil.removeFromParent();
    this.veil.geometry.dispose();
    for (const material of [this.gather, this.soften, this.veil.material]) material.dispose();
    this.quad.dispose();
  }

  private half(name: string): WebGLRenderTarget {
    const target = new WebGLRenderTarget(1, 1, { format: RedFormat, depthBuffer: false });
    target.texture.name = `occlusion.${name}`;
    return target;
  }

  private free(): void {
    const { frame } = this.renderer.properties.get(this.depth) as { frame?: WebGLFramebuffer };
    if (frame) (this.renderer.getContext() as WebGL2RenderingContext).deleteFramebuffer(frame);
    this.depth.dispose();
    this.rough.dispose();
    this.soft.dispose();
  }

  /** In the middle of the picture: all that is solid has been drawn. */
  private look(camera: PerspectiveCamera): void {
    const { renderer, target } = this;
    if (!target) return;
    this.copy(target);
    const e = camera.projectionMatrix.elements;
    const { uLens, uRange, uMetre } = this.gather.uniforms;
    uLens.value.set(1 / e[0], 1 / e[5], e[8] / e[0], e[9] / e[5]);
    uRange.value.set(camera.near, camera.far);
    uMetre.value = (e[5] * this.rough.height) / 2;
    this.veil.material.uniforms.tScene.value = target.texture;
    for (const [material, into] of this.passes) {
      this.quad.material = material;
      renderer.setRenderTarget(into);
      this.quad.render(renderer);
    }
    renderer.setRenderTarget(target);
  }

  /** The depth of the picture so far, and its light, which goes where all of it will be in the end anyway. */
  private copy(target: WebGLRenderTarget): void {
    const { renderer, depth } = this;
    const { state, properties } = renderer;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    depth.needsUpdate ||= !(properties.get(depth) as { __webglTexture?: WebGLTexture }).__webglTexture;
    renderer.initTexture(depth);
    const notes = properties.get(depth) as { __webglTexture: WebGLTexture; frame?: WebGLFramebuffer; light?: WebGLTexture };
    const from = properties.get(target) as { __webglMultisampledFramebuffer?: WebGLFramebuffer };
    const { __webglTexture: light } = properties.get(target.texture) as { __webglTexture: WebGLTexture };
    if (!from.__webglMultisampledFramebuffer) return;
    const { width, height } = target;
    notes.frame ??= gl.createFramebuffer()!;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, from.__webglMultisampledFramebuffer);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, notes.frame);
    if (notes.light !== light) {
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, notes.__webglTexture, 0);
      notes.light = light;
    }
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }
}
