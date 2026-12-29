/**
 * Họa Quyển: what becomes of a moment that is painted. The finished frame comes in, together with its depth, and goes
 * out as ink on paper or as a woodblock print. Nothing of this exists while he plays.
 */
import {
  HalfFloatType,
  LinearFilter,
  Matrix4,
  NoBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type DepthTexture,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** As it is; Thủy Mặc, ink wash; Mộc Bản, a woodblock print. */
export type PaintStyle = 'plain' | 'ink' | 'print';

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tPicture;
uniform sampler2D tDepth;
uniform sampler2D uNoise;
uniform vec2 uTexel;
uniform mat4 uUnproject;
uniform vec3 uEye;
/** How far it is to what he looks at. */
uniform float uReach;

const vec3 PAPER = vec3(0.925, 0.893, 0.812);
const vec3 INK = vec3(0.055, 0.06, 0.075);

float lumaOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** As bright as it looks. The picture has one size only, and Direct3D warns of a loop that would look for another. */
vec3 seen(vec2 p) { return sqrt(clamp(textureLod(tPicture, p, 0.0).rgb, 0.0, 1.0)); }
/** The noise hugs its middle; this spreads it over 0 to 1. */
float spread(float n) { return clamp((n - 0.27) * 2.2, 0.0, 1.0); }

/** Flat patches with clean borders, like colour that has run together: the calmest of four corners wins. */
vec3 patches(vec2 p, float reach) {
  vec2 unit = uTexel * reach / 3.0;
  vec3 best = vec3(0.0);
  float least = 1e9;
  for (int k = 0; k < 4; k++) {
    vec2 way = vec2(k == 0 || k == 3 ? 1.0 : -1.0, k < 2 ? 1.0 : -1.0);
    vec3 sum = vec3(0.0);
    vec3 squares = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      for (int j = 0; j < 4; j++) {
        vec3 c = seen(p + way * vec2(float(i), float(j)) * unit);
        sum += c;
        squares += c * c;
      }
    }
    sum /= 16.0;
    vec3 spreadOut = abs(squares / 16.0 - sum * sum);
    float unrest = spreadOut.r + spreadOut.g + spreadOut.b;
    if (unrest < least) {
      least = unrest;
      best = sum;
    }
  }
  return best;
}

/**
 * How sharply depth bends here. On a flat surface the raw depth runs straight across the screen, whatever its slant,
 * so only creases and silhouettes are left.
 */
float bend(vec2 p, float reach) {
  vec2 o = uTexel * reach;
  float c = texture2D(tDepth, p).r;
  float h = texture2D(tDepth, p + vec2(o.x, 0.0)).r + texture2D(tDepth, p - vec2(o.x, 0.0)).r - 2.0 * c;
  float v = texture2D(tDepth, p + vec2(0.0, o.y)).r + texture2D(tDepth, p - vec2(0.0, o.y)).r - 2.0 * c;
  return (abs(h) + abs(v)) / max(1.0 - c, 1e-5);
}

vec3 placeOf(vec2 p) {
  vec4 at = uUnproject * vec4(vec3(p, texture2D(tDepth, p).r) * 2.0 - 1.0, 1.0);
  return at.xyz / at.w;
}

void main() {
  /** Everything is measured by the height of the sheet, or, held upright, by its width. */
  float measure = min(1.0 / uTexel.y, 1.25 / uTexel.x);
  vec2 full = 1.0 / (uTexel * measure);
  vec2 sheet = vUv * full;
  /** A thousandth of that, in pixels. */
  float unit = 0.001 * measure;
  float grain = texture2D(uNoise, sheet * 5.0).r;
  float cloud = spread(texture2D(uNoise, sheet * 0.8 + 0.31).r);
  float fibre = texture2D(uNoise, vec2(sheet.x * 1.6 + sheet.y * 0.35, sheet.y * 11.0)).r;
  vec2 tremble = (vec2(texture2D(uNoise, sheet * 2.6).r, texture2D(uNoise, sheet * 2.6 + 0.47).r) - 0.5) * uTexel * unit;

  vec3 place = placeOf(vUv);
  float away = distance(place, uEye);
  /** What lies behind the scene sinks into mist. */
  float mist = smoothstep(uReach * 1.15, uReach * 2.3 + 6.0, away);
  float water = 1.0 - smoothstep(-0.03, 0.03, place.y);

  #ifdef PRINT
  vec3 c = patches(vUv + tremble * 4.0, 8.0 * unit);
  #else
  vec3 c = patches(vUv + tremble * 5.0, 5.5 * unit);
  #endif
  float peak = max(max(c.r, c.g), max(c.b, 0.02));
  float low = min(min(c.r, c.g), c.b);
  float vivid = (peak - low) / peak;
  float light = lumaOf(c);

  // The stroke swells and dries out on its way.
  float press = spread(texture2D(uNoise, sheet * 1.7 + 0.13).r);
  vec2 along = vUv + tremble * 3.0;
  float outline = smoothstep(0.012, 0.075, bend(along, (1.3 + 1.5 * press) * unit));
  outline = max(outline, 0.75 * smoothstep(0.02, 0.09, bend(along + tremble * 2.0, 0.9 * unit)));
  outline *= mix(1.0, smoothstep(0.24, 0.5, fibre), 0.55 * (1.0 - press));

  vec3 paper = PAPER * (0.955 + 0.06 * grain + 0.035 * (cloud - 0.5)) + (fibre - 0.5) * 0.02;

  #ifdef PRINT
  // A few blocks of colour, each a step of its own, and the lines on top.
  float steps = 5.0;
  float lifted = pow(light, 0.72) * 1.18;
  float block = (floor(lifted * steps + 0.5 + (cloud - 0.5) * 0.16) + 0.5) / steps;
  vec3 hue = c / max(light, 0.03);
  hue = mix(vec3(1.0), hue, 0.8 + 0.55 * vivid);
  vec3 dye = hue * block;
  // Black is never quite black: the darkest block is indigo.
  dye = mix(dye, vec3(0.1, 0.15, 0.25) + dye * 0.55, 1.0 - smoothstep(0.1, 0.42, block));
  // The printer wipes the block thinner towards the horizon, and leaves the top edge of the sky dark.
  vec3 sky = mix(vec3(0.98, 0.86, 0.72), vec3(0.72, 0.82, 0.82), smoothstep(0.55, 0.8, vUv.y));
  sky = mix(sky, vec3(0.2, 0.36, 0.5), smoothstep(0.8, 1.02, vUv.y + (cloud - 0.5) * 0.05));
  dye = mix(dye, sky, mist * 0.8);
  vec3 sheetColor = clamp(dye, 0.0, 1.0) * mix(vec3(1.0), paper, 0.75) * (0.94 + 0.1 * spread(fibre));
  sheetColor = mix(sheetColor, mix(INK * 1.3, vec3(0.2, 0.3, 0.42), mist), outline * (1.0 - 0.7 * mist) * 0.92);
  float margin = 0.028;
  float rough = (texture2D(uNoise, sheet * 9.0).r - 0.5) * 0.004;
  #else
  // Dark is wet and light is dry. The water stays paper, with only a breath of what is mirrored in it.
  float dark = 1.0 - smoothstep(0.06, 0.62, light + (cloud - 0.5) * 0.09);
  dark = mix(dark * 0.92, dark * 0.36 + 0.05 * cloud, water);
  // Ink gathers at the border of a wash.
  float pool = smoothstep(0.0, 0.09, abs(light - lumaOf(seen(vUv + tremble * 9.0))));
  dark += 0.12 * pool * (1.0 - water);
  dark *= 1.0 - mist * 0.8;
  dark = floor(dark * 6.0 + 0.5 + (grain - 0.5) * 0.9) / 6.0 * 0.45 + dark * 0.55;
  vec3 sheetColor = mix(paper, INK, clamp(dark, 0.0, 1.0) * (0.82 + 0.18 * grain));
  sheetColor = mix(sheetColor, INK, outline * (1.0 - 0.72 * mist) * mix(0.9, 0.5, water));
  // Only what shines like souls and what burns red gets a pigment of its own.
  float red = smoothstep(0.44, 0.66, (c.r - max(c.g, c.b)) / peak) * smoothstep(0.28, 0.55, peak);
  float soul = smoothstep(0.2, 0.5, (min(c.g, c.b) - c.r) / peak) * smoothstep(0.42, 0.72, peak);
  float dyed = max(red, soul) * (1.0 - 0.8 * mist);
  vec3 pigment = mix(vec3(0.05, 0.42, 0.52), vec3(0.74, 0.11, 0.06), step(soul, red));
  pigment = mix(pigment, paper, smoothstep(0.75, 1.0, light) * 0.55);
  sheetColor = mix(sheetColor, pigment * (0.86 + 0.28 * grain), dyed * (0.72 + 0.2 * cloud));
  // A trace of the season in everything else.
  sheetColor *= mix(vec3(1.0), c / peak, 0.16 * vivid * (1.0 - dyed));
  float margin = 0.045;
  float rough = (spread(texture2D(uNoise, sheet * 1.3).r) - 0.5) * 0.05 + (grain - 0.5) * 0.02;
  #endif

  // Bare paper all round.
  vec2 rim = min(sheet, full - sheet);
  float inside = smoothstep(margin + rough, margin + rough + EDGE, min(rim.x, rim.y));
  sheetColor = mix(paper, sheetColor, inside);

  gl_FragColor = vec4(sheetColor * sheetColor, 1.0);
  #include <colorspace_fragment>
}
`;

const EDGE = { ink: '0.05', print: '0.0016' } as const;

export class Painter {
  /** Where the finished frame goes instead of the screen. */
  readonly target: WebGLRenderTarget;
  private readonly materials: Record<Exclude<PaintStyle, 'plain'>, ShaderMaterial>;
  private readonly quad = new FullScreenQuad();
  private readonly uniforms = {
    tPicture: { value: null as Texture | null },
    tDepth: { value: null as DepthTexture | null },
    uNoise: { value: null as Texture | null },
    uTexel: { value: new Vector2() },
    uUnproject: { value: new Matrix4() },
    uEye: { value: new Vector3() },
    uReach: { value: 10 },
  };

  constructor(
    private readonly renderer: WebGLRenderer,
    noise: Texture,
  ) {
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    this.target.texture.name = 'painting.frame';
    this.uniforms.uNoise.value = noise;
    const make = (style: 'ink' | 'print') =>
      new ShaderMaterial({
        name: `painting.${style}`,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: this.uniforms,
        defines: { EDGE: EDGE[style], ...(style === 'print' && { PRINT: '' }) },
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    this.materials = { ink: make('ink'), print: make('print') };
  }

  /** Paints what is in `target` on to the screen. `reach` is how far the camera is from what it looks at. */
  paint(style: Exclude<PaintStyle, 'plain'>, depth: DepthTexture, camera: PerspectiveCamera, reach: number): void {
    const { quad, renderer, target, uniforms } = this;
    uniforms.tPicture.value = target.texture;
    uniforms.tDepth.value = depth;
    uniforms.uTexel.value.set(1 / target.width, 1 / target.height);
    uniforms.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    uniforms.uReach.value = reach;
    renderer.setRenderTarget(null);
    quad.material = this.materials[style];
    quad.render(renderer);
  }

  dispose(): void {
    this.target.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.quad.dispose();
  }
}
