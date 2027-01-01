/**
 * What lies under shallow water: silt and round stones, seen through the surface and moved by it, and the web of light that the waves
 * throw on them. Deep water hides it, so that it is seen where the water is shallow and how far one can go. It is part of the program
 * of water.ts.
 */
import { Color } from 'three';
import type { BiomeId } from '../../game/types';

/** Metres of water where the data of the surface says 1, how fast it takes the sight of the bed, and how strong the web of light is. */
export const BED = { metres: 1.5, hides: 3.4, web: 0.55, clears: 0.5 } as const;
/**
 * Autumn water is cool under its red sky. With the water as red as the stone, the floor one fights on and what lies around it were one
 * colour, and so were the red signs on it.
 */
export const COOL: Partial<Record<BiomeId, { waterDeep: Color; waterShallow: Color }>> = {
  autumn: { waterDeep: new Color('#090c13'), waterShallow: new Color('#2a3b40') },
};

const n = (v: number) => v.toFixed(3);

/** Comes after `body` has its colour and before the light on it. Needs p, view, slope, depth, shallow, grit and shadow of water.ts. */
export const BED_GLSL = /* glsl */ `
  #ifdef BED
  float clear = exp(-depth * ${n(BED.hides)}) * (1.0 - glass) * (1.0 - ice);
  if (clear > 0.02) {
    float under_ = depth * ${n(BED.metres)};
    // The bed lies lower than the surface, so it is seen shifted away from the eye, and every wave bends it.
    vec2 sunk = p - view.xz / max(view.y, 0.4) * under_ * 0.75 + slope * (0.05 + under_ * 0.4);
    vec4 silt = texture2D(uNoise, sunk * 0.19 + 0.21);
    vec4 set = texture2D(uNoise, sunk * 0.36 + 0.63 + (silt.ba - 0.5) * 0.05);
    float some = smoothstep(0.38, 0.56, silt.r);
    float pebble = (1.0 - smoothstep(0.27, 0.33, set.g)) * some;
    float line = (1.0 - smoothstep(0.33, 0.42, set.g)) * some - pebble;
    vec3 floor_ = shallow * (0.55 + 0.95 * silt.r);
    floor_ = mix(floor_ * (1.0 - 0.55 * line), (shallow * 0.9 + 0.045) * (0.75 + 0.9 * set.r), pebble);
    // Two nets of waves over each other leave a web of light where they meet.
    vec2 q = sunk * 0.30;
    float net = abs(texture2D(uNoise, q + vec2(uTime * 0.011, uTime * 0.007)).r - texture2D(uNoise, q * 1.17 + vec2(0.4 - uTime * 0.009, uTime * 0.010)).r);
    float web = (1.0 - smoothstep(0.004, 0.050, net)) * smoothstep(0.0, 0.12, depth);
    floor_ += uKey * (shallow * 1.4 + 0.02) * web * ${n(BED.web)} * (0.25 + 0.75 * shadow);
    body = mix(body, floor_, clear);
  }
  #endif
`;
