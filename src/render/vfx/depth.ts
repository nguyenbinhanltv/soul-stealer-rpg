/**
 * What the shaders of marks and faces share once effects have depth, with the flag `layers`: a dark body, light on its edges only, and an
 * end that tears instead of fading.
 *
 * How far something has come and the colour of its edges differ from one effect to the next, so they stay with each instance (`aPhase.x`
 * or `aFacing.w`, and `aTint`), and everything of a kind is still one draw call. What is the same for all of them stands here.
 */
import { Color, Vector4, type IUniform, type ShaderMaterial } from 'three';

/** The white of a core. Only what is in the middle has it. */
export const CORE = new Color('#f4fbff');
/** Metres from his feet: up to the first of them hardly anything of a pattern is left, and from the second on all of it. */
const FEET = { bare: 0.7, whole: 2.2 } as const;

export class Depth {
  readonly uniforms: Record<string, IUniform> = {
    uCoreColor: { value: CORE },
    /** How wide an edge tears while something goes, as a share of its life. */
    uInkErode: { value: 0.3 },
    /** How bright thin edges are. */
    uRimIntensity: { value: 1 },
    /** Where he stands, and how far from there a pattern gives way: x, z, bare, whole. */
    uGroundMask: { value: new Vector4(0, 0, FEET.bare, FEET.whole) },
  };

  private readonly worn: ShaderMaterial[] = [];
  private deep = false;

  /** This material has a part of its own for depth, between `#ifdef DEEP` and `#endif`. While it is off nothing of that is even compiled,
   * so everything is drawn as it was without it. */
  wears<M extends ShaderMaterial>(material: M): M {
    this.worn.push(material);
    this.turn(material);
    return material;
  }
  private turn(material: ShaderMaterial) {
    if (this.deep) material.defines.DEEP = '';
    else delete material.defines.DEEP;
    material.needsUpdate = true;
  }
  get on() {
    return this.deep;
  }
  set on(on: boolean) {
    if (on === this.deep) return;
    this.deep = on;
    for (const material of this.worn) this.turn(material);
  }
  /** Once a frame. */
  feet(x: number, z: number) {
    const mask = this.uniforms.uGroundMask.value as Vector4;
    mask.x = x;
    mask.y = z;
  }
}

/** For a shader that has the uniforms above. */
export const DEPTH_GLSL = /* glsl */ `
uniform vec3 uCoreColor;
uniform float uInkErode;
uniform float uRimIntensity;
uniform vec4 uGroundMask;

/** Cast metal: \`mark\` is a drawing, and \`deep\` the same drawing out of focus. A thin line is all edge, and inside a wide shape there is none. */
float edgeOf(float mark, float deep) {
  return mark * (1.0 - smoothstep(0.55, 0.92, deep));
}
/** What is left of something of which the share \`gone\` has gone: it tears where the grain is thin. */
float inkLeft(float gone, float grain) {
  float at = gone * (1.0 + uInkErode);
  return smoothstep(at - uInkErode, at, grain + 1e-3);
}
/** How much of a pattern on the ground there is at this place, so that whoever stands on it can be told from it. */
float groundLeft(vec2 at) {
  return mix(0.16, 1.0, smoothstep(uGroundMask.z, uGroundMask.w, distance(at, uGroundMask.xy)));
}
`;
