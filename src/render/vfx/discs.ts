/** The disc of a sword wheel: a ring of strokes on the ground, one for each blade, and a rim that shows how far the edges cut. */
import { Color, PlaneGeometry, type IUniform } from 'three';
import { MAX_BLADES, WHEEL } from '../../game/config';
import type { BladeArchetype } from '../../game/types';
import type { RenderContext } from '../contracts';
import { FAMILY_COLORS } from '../palette';
import { LiveBatch } from './batch';
import { inkGlsl, marksGlsl, type Brush } from './brush';
import { COLORS, effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, presence, angle of the first blade
attribute vec4 aTurn;  // number of blades, brightness, whose disc it is, size
attribute float aShare; // how much of it is seen
varying vec2 vAt;
varying vec4 vPlace;
varying vec4 vTurn;
varying float vShare;
void main() {
  vShare = aShare;
  vAt = position.xy * 2.0 * ${WHEEL.draw.toFixed(2)};
  vPlace = aPlace;
  vTurn = aTurn;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x * aTurn.w, 0.048, aPlace.y + vAt.y * aTurn.w, 1.0);
}
`;

const fragment = (brush: Brush, most: number) => /* glsl */ `
varying vec2 vAt;
varying vec4 vPlace;
varying vec4 vTurn;
varying float vShare;
uniform float uNow;
uniform float uStream;
uniform vec3 uRims[${most}];
uniform vec3 uBlades[${MAX_BLADES * most}];
${inkGlsl(brush)}
${marksGlsl(brush, ['split', 'torn', 'wet'])}
const float TURN = 6.28318;
const float GRIP = ${WHEEL.radius.toFixed(2)};
const float REACH = ${WHEEL.reach.toFixed(2)};
const float DRAW = ${WHEEL.draw.toFixed(2)};
/** The strokes reach from here to here. */
const float INNER = GRIP * 0.55;
const float OUTER = REACH * 1.04;
void main() {
  float l = length(vAt);
  if (l > DRAW) discard;
  float here = vPlace.z;
  float a = atan(vAt.x, vAt.y);
  float px = fwidth(l);

  // It opens from the ronin outwards and closes the same way.
  float open = 1.0 - smoothstep(here * 1.5 - 0.35, here * 1.5, l / DRAW);
  float whole = open * smoothstep(0.0, 0.25, here);

  // Every blade writes one stroke on the water, wet where it is now and dry at the end; the points trail behind the grips.
  float lag = 0.34 * max(0.0, l - GRIP);
  float turned = (vPlace.w - lag - a) / TURN * vTurn.x;
  float behind = fract(turned);
  int blade = int(mod(-floor(turned) + 0.5, vTurn.x));
  float arc = TURN / vTurn.x * mix(GRIP, REACH, 0.6);
  vec2 p = vec2(0.02 + 0.98 * behind, (OUTER - l) / (OUTER - INNER));
  vec3 s = inkAt(MARKS[blade % 3], p, vAt / vec2(arc, OUTER - INNER)) * step(0.0, p.y) * step(p.y, 1.0);
  float fresh = exp(-behind * 4.0);
  float hair = lasts(1.0, behind * arc + float(blade) * 2.3, p.y) - 0.45;
  float off = (p.y - 0.36) / 0.05;
  float core = exp(-off * off) * (0.35 + 1.3 * hair);
  written(s, uBlades[int(vTurn.z + 0.5) * ${MAX_BLADES} + blade] * vTurn.y, 0.85, 0.25 + 0.65 * fresh, core * (0.15 + 1.1 * fresh), whole * stays(lasts(s.y, behind * arc + float(blade) * 1.7, p.y), smoothstep(0.35, 1.0, behind)));
  vec4 strokes = gl_FragColor;

  // The rim: how far the edges cut. One dry stroke that runs round with the wheel.
  float round_ = fract((a - vPlace.w) / TURN + 1.0);
  float press = 0.35 + 0.65 * round_;
  float dry = spread(texture2D(uNoise, vec2(round_ * 2.0, (l - REACH) * 0.35 + 0.5)).r);
  float far = (l - REACH) / (0.06 * press + px);
  float rim = exp(-far * far) * smoothstep(0.02, 0.30, dry + press * 0.45 - 0.2);

  // Beyond the rim the water runs inwards, winding up as it comes.
  float wind = a + 1.9 * log(max(l, 0.1)) + uNow * 0.9;
  float flow = texture2D(uNoise, vec2(wind / TURN * 8.0, l * 0.085 + uNow * 0.42)).r;
  float strand = uStream * pow(spread(flow), 5.0) * smoothstep(REACH, REACH + 0.5, l) * (1.0 - smoothstep(REACH + 0.8, DRAW, l));
  paint((uRims[int(vTurn.z + 0.5)] * (rim * 0.4 + strand * 0.1) * vTurn.y + INK * (rim * 0.4 + strand * 0.3)) * whole, saturate(rim * 0.6 + strand * 0.35) * whole);
  gl_FragColor += strokes * (1.0 - gl_FragColor.a);
  gl_FragColor *= vShare;
}
`;

export class Discs {
  private readonly batch: LiveBatch;
  private readonly tints: Color[];
  private readonly rims: Color[];

  /** `most`: how many wheels may turn at a time. Each has a place of its own for the colours of its blades. `stream`: how much is
   * seen of the water that runs inwards, which is less on dry land. */
  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, brush: Brush, private readonly most: number, stream = 1) {
    this.tints = Array.from({ length: MAX_BLADES * most }, () => new Color());
    this.rims = Array.from({ length: most }, () => new Color());
    this.batch = new LiveBatch(ctx.scene, {
      name: 'wheel',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('wheel', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uRims: { value: this.rims }, uStream: { value: stream }, uBrush: brush.uniform, uBlades: { value: this.tints } }, VERTEX, fragment(brush, most)),
      layout: { aPlace: 4, aTurn: 4, aShare: 1 },
      capacity: most,
      kept: 1,
      // Beneath the warnings, like all ink.
      order: ORDER.stroke,
    });
  }

  /** Which family the blade in this place of the wheel belongs to, or its colour. */
  wear(disc: number, slot: number, tint: BladeArchetype | Color): void {
    if (disc < this.most && slot < MAX_BLADES) this.tints[disc * MAX_BLADES + slot].copy(typeof tint === 'string' ? FAMILY_COLORS[tint] : tint);
  }

  /** For this frame only. `size` is 1 for the wheel of the Tower, `angle` that of its first blade, `share` less than 1 for those of others. */
  show(disc: number, x: number, z: number, size: number, presence: number, angle: number, arms: number, power: number, share = 1, rim: Color = COLORS.soul): void {
    if (disc >= this.most) return;
    this.rims[disc].copy(rim);
    const { data } = this.batch;
    let i = this.batch.next();
    data[i++] = x;
    data[i++] = z;
    data[i++] = presence;
    data[i++] = angle;
    data[i++] = arms;
    data[i++] = power;
    data[i++] = disc;
    data[i++] = size;
    data[i] = share;
  }

  flush(): void {
    this.batch.flush();
  }

  dispose(): void {
    this.batch.dispose();
  }
}
