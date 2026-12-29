/**
 * Haze that is thickest over the ground, so what stands far away loses its feet first and keeps its top, as in a
 * painting in ink. Close to the camera there is none of it, however low the ground lies.
 */
import { Fog, ShaderChunk } from 'three';

/** How deep the haze must be before the mist on the ground begins, and the share of it that is left a metre higher. */
const BEGINS = 0.34;
const HIGHER = 0.55;

/** three's own linear fog is not used anywhere, so its two numbers carry those of the haze to every kind of shader. */
const CHUNKS: readonly (readonly [keyof typeof ShaderChunk, string, string])[] = [
  ['fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogHeight;'],
  [
    'fog_vertex',
    'vFogDepth = - mvPosition.z;',
    'vFogDepth = - mvPosition.z;\n\tvFogHeight = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;',
  ],
  ['fog_pars_fragment', 'varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying float vFogHeight;'],
  [
    'fog_fragment',
    'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
    `float fogWay = fogNear * vFogDepth;
		float fogLow = fogFar * max( 0.0, fogWay - ${BEGINS} ) * exp( - ${HIGHER} * max( 0.0, vFogHeight ) );
		float fogFactor = 1.0 - exp( - fogWay * fogWay - fogLow );`,
  ],
];

let laid = false;
function lay() {
  if (laid) return;
  laid = true;
  for (const [name, plain, low] of CHUNKS) {
    if (!ShaderChunk[name].includes(plain)) throw new Error(`haze: three's ${name} no longer says "${plain}"`);
    ShaderChunk[name] = ShaderChunk[name].replace(plain, low);
  }
}

export class Haze extends Fog {
  constructor() {
    super(0, 0, 0);
    // Before the first shader is put together, whatever it belongs to.
    lay();
  }
  /** Per metre, as in `FogExp2`. */
  set density(density: number) {
    this.near = density;
  }
  get density() {
    return this.near;
  }
  /** How thick the mist on the ground is. */
  set mist(mist: number) {
    this.far = mist;
  }
}
