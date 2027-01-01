/** What a robe and a jade do to the look of a fighter. The robe gives his cloth another colour and another weave, the jade
 * lays a light on his weapon. The shader finds both by what the vertices already say, so no model gains a triangle. */
import { Color, type MeshStandardMaterial } from 'three';
import type { Jade, Robe } from '../world/relics';
import { addAfter, extendShader } from './actors/patch';

/** Cold and earthen colours only: whatever is red or amber in the field is a danger. */
export const cloths: Record<Robe, { dye: number; thread: number; weave: number }> = {
  leaf: { dye: 0x4f8a5e, thread: 0xb9d8a4, weave: 1 },
  cloud: { dye: 0x8fa6c4, thread: 0xf2f7ff, weave: 2 },
  ember: { dye: 0x9aa1ac, thread: 0x23262e, weave: 3 },
  shade: { dye: 0x5b4b86, thread: 0xa99be0, weave: 4 },
  ferry: { dye: 0x2f7f8c, thread: 0xa6e3e0, weave: 5 },
  bone: { dye: 0x4a5260, thread: 0xd9d6c6, weave: 6 },
};
export const lights: Record<Jade, number> = { drop: 0x7fe4ff, calm: 0x4f7dff, twin: 0xc6b4ff, bell: 0x4fd6a0, tide: 0x3fb6e8, veil: 0xdbe6f7 };

const dressed = () => ({
  uDye: { value: new Color() },
  uThread: { value: new Color() },
  uWeave: { value: 0 },
  uGleam: { value: new Color(0, 0, 0) },
});
export type Dress = ReturnType<typeof dressed>;

/** Lines of the weave at `p`, in metres on the figure as he stands in his file. Each is a few centimetres wide, or nobody
 * would see it from where the camera hangs. */
const WEAVE = /* glsl */ `
varying vec3 vRobe;
uniform vec3 uDye, uThread, uGleam;
uniform float uWeave;
float line(float d, float wide) { float w = fwidth(d); return 1.0 - smoothstep(wide - w, wide + w, abs(d)); }
float weave(vec3 p) {
  vec2 q = vec2(p.x + p.z * 0.6, p.y);
  if (uWeave < 1.5) {
    // Bamboo leaves, each row leaning the other way.
    vec2 c = q * vec2(7.0, 5.0);
    float row = floor(c.y), lean = mod(row, 2.0) * 2.0 - 1.0;
    vec2 f = fract(vec2(c.x + row * 0.37, c.y)) - 0.5;
    f.x += lean * f.y * 0.7;
    return line(length(f * vec2(2.6, 1.0)) - 0.2, 0.16);
  }
  if (uWeave < 2.5) {
    // Banks of cloud, one behind the other.
    vec2 c = q * vec2(6.0, 9.0);
    float row = floor(c.y);
    vec2 f = vec2(fract(c.x + row * 0.5) - 0.5, fract(c.y));
    return max(line(length(f * vec2(1.0, 0.62)) - 0.46, 0.07), line(length(f * vec2(1.0, 0.62)) - 0.24, 0.05));
  }
  if (uWeave < 3.5) {
    // The cracks in burnt wood.
    vec2 c = q * vec2(9.0, 7.0), at = floor(c), f = fract(c);
    float near = 9.0, next = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y)), s = at + o;
      vec2 r = o + 0.5 + 0.42 * sin(vec2(dot(s, vec2(12.7, 31.1)), dot(s, vec2(26.9, 18.3)))) - f;
      float d = dot(r, r);
      if (d < near) { next = near; near = d; } else next = min(next, d);
    }
    return line(sqrt(next) - sqrt(near), 0.09);
  }
  // Folds of a shadow, then the ripples of the river.
  if (uWeave < 4.5) return line(fract(q.x * 6.5 + 0.35 * sin(q.y * 9.0)) - 0.5, 0.13);
  if (uWeave < 5.5) return line(fract(q.y * 8.0 + 0.24 * sin(q.x * 16.0)) - 0.5, 0.12);
  // Ribs that hang down on both sides of a spine.
  float side = abs(p.x);
  return max(line(fract(p.y * 8.0 + side * 4.0) - 0.5, 0.17), line(side, 0.014));
}`;
/** Among the parts of a fighter only cloth is this rough, and the feet, which are left out by their height. The painted
 * folds stay, only the colour goes. */
const CLOTH = /* glsl */ `if (uWeave > 0.5 && vSurface.x > 0.88) {
  float worn = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.6 + 0.32, 0.32, 1.2);
  vec3 cloth = mix(uDye, uThread, 0.75 * weave(vRobe)) * worn;
  diffuseColor.rgb = mix(diffuseColor.rgb, cloth, smoothstep(0.1, 0.16, vRobe.y));
}`;
/** Steel is the only thing on him with this much metal. A weapon that is drawn by itself shines all over. */
const gleam = (whole: boolean) => /* glsl */ `{
  float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
  totalEmissiveRadiance += uGleam * (${whole ? '0.06 + 0.8 * edge * edge' : 'step(0.55, vSurface.y) * (0.6 + 1.0 * edge)'});
}`;

/** Lets a robe and a jade show on this material. As long as nothing is worn it looks as it did. */
export function dress(material: MeshStandardMaterial, whole = false): Dress {
  const worn = dressed();
  extendShader(material, whole ? 'gleam' : 'dress', (shader) => {
    Object.assign(shader.uniforms, worn);
    if (whole) addAfter(shader, 'fragmentShader', '#include <common>', 'uniform vec3 uGleam;');
    else {
      addAfter(shader, 'vertexShader', '#include <common>', 'varying vec3 vRobe;');
      addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vRobe = position;');
      addAfter(shader, 'fragmentShader', '#include <common>', WEAVE);
      addAfter(shader, 'fragmentShader', '#include <color_fragment>', CLOTH);
    }
    // The welded material settles what glows right after the map of it, so this has to come later.
    addAfter(shader, 'fragmentShader', '#include <lights_physical_fragment>', gleam(whole));
  });
  material.needsUpdate = true;
  return worn;
}
export function put(on: Dress, robe?: Robe, jade?: Jade) {
  const cloth = robe && cloths[robe];
  on.uWeave.value = cloth?.weave ?? 0;
  if (cloth) {
    on.uDye.value.set(cloth.dye);
    on.uThread.value.set(cloth.thread);
  }
  if (jade) on.uGleam.value.set(lights[jade]);
  else on.uGleam.value.setRGB(0, 0, 0);
}
