/**
 * Haze that is thickest over the ground, so what stands far away loses its feet first and keeps its top, as in a
 * painting in ink. It begins behind whatever the camera looks at, so a fight and its warnings stay out of it.
 */
import { Fog, ShaderChunk } from 'three';

/** How soon the mist on the ground ends above it (per metre), and its colour: paler than the haze in the air, most of all where that is dark. */
const HIGHER = 0.9;
const PALER = 'fogColor * 1.4 + 0.03';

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
    // Where the middle of the picture meets the ground. A mirror looks at it from below.
    `float fogBegins = abs( cameraPosition.y ) / max( 0.05, abs( viewMatrix[ 1 ].z ) );
		float fogLow = fogFar * fogNear * max( 0.0, vFogDepth - fogBegins ) * exp( - ${HIGHER} * max( 0.0, vFogHeight ) );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, ${PALER}, 1.0 - exp( - fogLow ) );
		float fogWay = fogNear * vFogDepth;
		float fogFactor = 1.0 - exp( - fogWay * fogWay );`,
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
