/**
 * Strokes of the brush in the air: ink outside, and light between their lines while they are fresh. They are a strip of
 * ribbons of their own, which lies beneath every warning: ink under a red field makes it stronger, light over it drowns it.
 */
import { Color, type IUniform } from 'three';
import type { RenderContext } from '../contracts';
import { HAIRS_LONG, inkGlsl, marksGlsl, type Brush } from './brush';
import { clamp01 } from './math';
import { Ribbons, RUNG } from './ribbons';
import { ORDER } from './shading';

/**
 * body    the body of a river dragon, behind a sword that thrusts
 * hairs   what a dry brush leaves, behind one that flies home
 * breath  a thin crescent, split by a thread of light. `along` runs from 0 to 1 on it
 * sweep, fall, line  one stroke from where the brush is set down to where it lifts off, with light along it: that of a sabre,
 *         that of a heavy sword on its way down, and that of a slender one. `along` runs from 0 to 1, see pens.ts
 */
export const STROKE = { body: 0, hairs: 1, breath: 2, sweep: 3, fall: 4, line: 5 } as const;
/** What thunder turns into at the ends of its strokes. */
export const VIOLET = new Color('#8a6bff');

/** Metres of path on the whole width of the picture. A body has twelve fins there. */
const LONG = [2.5, HAIRS_LONG];
/** The body stands in the air, but its skin slides along it, as a snake follows its own track. Metres per second: at half a fin a frame it would seem to run backwards. */
const CREEP = 2.6;
const MOST = 3600;
/** The light of a body between its lines, as a share of its strength: that of one gone dry, and what a fresh one has on top of it. */
const GLOWS = { dry: 0.6, fresh: 1.5 };
/** So many times its strength a body shines at the most. */
export const SHINES = GLOWS.dry + GLOWS.fresh;

const fragment = (brush: Brush) => /* glsl */ `
varying vec4 vEdge;  // age, across, style and share of ink, seed
varying vec4 vTint;  // rgb times strength, metres along
uniform vec2 uSnow;
uniform float uNow;
${inkGlsl(brush)}
${marksGlsl(brush, ['body', 'hairs', 'hairs', 'split', 'torn', 'wet'])}
const float LONG[2] = float[](${LONG.map((v) => v.toFixed(1)).join(', ')});
void main() {
  float age = saturate(vEdge.x);
  float v = saturate(vEdge.y);
  int style = int(vEdge.z);
  // On snow ink is the loudest thing there is, so there is less of it.
  float there = saturate((fract(vEdge.z) - 0.05) / 0.9) * (1.0 - 0.2 * uSnow.y);
  float seed = vEdge.w;
  float along = vTint.w;
  vec2 p = vec2(style > 2 ? along : along / LONG[min(style, 1)] + (style == 1 ? seed : 0.0) - (style == 0 ? fract(uNow * ${(CREEP / LONG[0]).toFixed(4)}) : 0.0), 1.0 - v);
  vec3 s = inkAt(MARKS[style], p, p);
  float last = lasts(s.y, along + seed * 7.0, v);
  float fresh = exp(-age * 4.0);
  float soft = fwidth(v) * 2.0;
  if (style == 0) {
    // It is whole for a while. Then its fins wear away first, and its back last: a wet stroke turns into a dry one.
    written(s, vTint.rgb, 0.92 * there, (${GLOWS.dry} + ${GLOWS.fresh} * fresh) * there, 0.0, stays(last, smoothstep(0.35, 1.0, age)));
  } else if (style == 1) {
    float rim = smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(0.9, 1.0, v));
    written(s, vTint.rgb, 0.78 * there, 1.3 * fresh * there, 0.0, stays(last, 0.12 + 0.88 * age) * rim);
  } else if (style > 2) {
    // Light runs along it a little beside its middle, in hairs, and is the first to go.
    float hair = lasts(1.0, along * 5.0 + seed * 7.0, v) - 0.45;
    float off = (v - 0.58) / (style == 5 ? 0.15 : 0.085);
    float core = exp(-off * off) * (0.35 + 1.3 * hair) * (style == 4 ? 0.7 : 1.0);
    written(s, vTint.rgb, 0.92 * there, (0.3 + 0.8 * fresh) * there, core * (0.35 + 1.9 * fresh) * there, stays(last, smoothstep(0.12, 1.0, age)));
  } else {
    // A crescent of ink that the hairs of the brush have split: dark, light and dark on a few pixels is seen on every ground.
    // The light is no more than a thread, for a broad one leaves nothing of the ink at the size it has in the game.
    float across = (v - 0.5) * 2.0;
    float d = abs(across);
    float hair = lasts(0.0, along * 1.1 + seed * 7.0, v) / 0.55;
    float belly = pow(saturate(4.0 * along * (1.0 - along)), 0.7);
    float torn = belly * (0.45 + 0.62 * hair);
    float ink = 0.88 * (1.0 - smoothstep(torn - soft, torn, d));
    float wide = belly * (0.1 + 0.16 * hair);
    float core = (1.0 - smoothstep(wide - soft * 0.5, wide + soft * 0.5, abs(across - 0.12))) * smoothstep(0.3, 0.75, belly) * smoothstep(0.2, 0.45, hair);
    float left_ = stays(lasts(1.0 - d, along * 1.3 + seed * 5.0, v), 1.0 - there);
    paint((INK * (ink * (1.0 - core)) + mix(vTint.rgb, kindle(vTint.rgb), 0.35 * belly) * (1.15 * core)) * left_, max(ink, core * 0.6) * left_);
  }
}
`;

export class Strokes extends Ribbons {
  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, brush: Brush, order: number = ORDER.stroke, most = MOST) {
    super(ctx, uniforms, { name: 'strokes', order, most, uniforms: { uBrush: brush.uniform, uSnow: uniforms.uSnow, uNow: uniforms.uNow }, fragment: fragment(brush) });
  }

  /** The whole part is its style, and the rest how much of the ink is there, off both ends: multisampling may overshoot. */
  protected override kind(style: number, at: Float64Array): number {
    return style + 0.05 + 0.9 * clamp01(at[RUNG.ink]);
  }
}
