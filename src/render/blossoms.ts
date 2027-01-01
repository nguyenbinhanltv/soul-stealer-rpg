/**
 * The crown of a cherry. Its clumps are closed from within by large plain leaves, each of which is a face of its own. As pink as the
 * flowers they look like balls in the crown to whoever looks down on it. So here they are its shade, with the flowers drawn on them that
 * grow further in. The flowers outside are paler the more they face the sky.
 */
import { BufferAttribute, BufferGeometry, Color, MathUtils, type Material } from 'three';
import { addAfter, extendShader } from './actors/patch';

const linear = (hex: number) => new Color(hex);
/** Inside, from where no light comes to where some does. */
const WITHIN = [linear(0x2a1626), linear(0x5f2f4a)];
/** What a flower looks like that faces the ground, as a share of its colour, and what it goes towards against the sky. */
const BELOW = new Color(0.62, 0.46, 0.72),
  ABOVE = linear(0xfff3ef),
  WHITE = new Color(1, 1, 1);

/** The corners of all faces that share none of them with another face. */
function alone(shape: BufferGeometry): Uint8Array {
  const index = shape.index!,
    uses = new Uint8Array(shape.getAttribute('position').count),
    found = new Uint8Array(uses.length);
  for (let i = 0; i < index.count; i++) uses[index.getX(i)]++;
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (corners.every((k) => uses[k] === 1)) for (const k of corners) found[k] = 1;
  }
  return found;
}

/** Shares all but the colours with the first. Where the fourth number of a colour is 0, `blooming` draws flowers in the shade. */
export function blossoms(shape: BufferGeometry): BufferGeometry {
  const from = shape.getAttribute('color'),
    facing = shape.getAttribute('normal'),
    closes = alone(shape),
    colours = new Uint16Array(from.count * 4),
    c = new Color(),
    share = new Color();
  for (let i = 0; i < from.count; i++) {
    c.fromBufferAttribute(from, i);
    if (closes[i]) c.lerpColors(WITHIN[0], WITHIN[1], MathUtils.clamp((c.r - 0.1) * 2.2, 0, 1));
    // Leaves stay as green as they are.
    else if (c.g < c.r) {
      const up = MathUtils.smoothstep(facing.getY(i), -0.35, 0.95);
      c.multiply(share.lerpColors(BELOW, WHITE, up)).lerp(ABOVE, 0.34 * up * up * c.r);
    }
    colours.set([c.r, c.g, c.b, closes[i] ? 0 : 1].map((v) => Math.round(v * 65535)), i * 4);
  }
  const shared = new BufferGeometry().setIndex(shape.index);
  for (const [name, attribute] of Object.entries(shape.attributes)) shared.setAttribute(name, attribute);
  return shared.setAttribute('color', new BufferAttribute(colours, 4, true));
}

const PARS = /* glsl */ `
#ifdef USE_COLOR_ALPHA
varying vec3 vBloomAt;
/** How much of a flower is here, in a square of its own, and how light it is. */
vec2 bloomIn(vec2 p, float soft) {
  float h = fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453);
  vec2 q = fract(p) - 0.5 - (vec2(h, fract(h * 17.0)) - 0.5) * 0.26;
  float petals = 0.37 * (0.74 + 0.26 * cos(atan(q.y, q.x) * 5.0 + h * 6.2832));
  return vec2(1.0 - smoothstep(petals - soft, petals + soft, length(q)), fract(h * 71.0));
}
#endif`;
const BLOOM = /* glsl */ `
#ifdef USE_COLOR_ALPHA
{
  vec3 bN = abs(cross(dFdx(vBloomAt), dFdy(vBloomAt)));
  vec2 bAt = (bN.y > max(bN.x, bN.z) ? vBloomAt.xz : bN.x > bN.z ? vBloomAt.zy : vBloomAt.xy) * 4.4;
  float bSoft = 0.03 + length(fwidth(vBloomAt)) * 3.0;
  if (vColor.a < 0.5) {
    vec2 far = bloomIn(bAt * 1.15 + 3.7, bSoft), near = bloomIn(bAt + 0.5, bSoft);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (2.0 + far.y) + vec3(0.03, 0.01, 0.02), far.x * 0.9);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.15, 0.22) * (0.6 + 0.6 * near.y), near.x * 0.9);
  }
}
#endif`;

/** For the material of crowns. It changes only those shapes that come from `blossoms`. */
export const blooming = <M extends Material>(material: M): M =>
  extendShader(material, 'blossoms', (shader) => {
    addAfter(shader, 'vertexShader', '#include <common>', '#ifdef USE_COLOR_ALPHA\nvarying vec3 vBloomAt;\n#endif');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', '#ifdef USE_COLOR_ALPHA\nvBloomAt = position;\n#endif');
    addAfter(shader, 'fragmentShader', '#include <common>', PARS);
    addAfter(shader, 'fragmentShader', '#include <color_fragment>', BLOOM);
  });
