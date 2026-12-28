import type { SpriteMaterial } from 'three';

/** From the shader of three's own sprites to one that takes their place and size from an instance. */
const PLACED: readonly (readonly [string, string])[] = [
  [
    'vec4 mvPosition = modelViewMatrix[ 3 ];',
    'mat4 placed = modelMatrix * instanceMatrix;\n\tvec4 mvPosition = viewMatrix * placed[ 3 ];',
  ],
  ['length( modelMatrix[ 0 ].xyz )', 'length( placed[ 0 ].xyz )'],
  ['length( modelMatrix[ 1 ].xyz )', 'length( placed[ 1 ].xyz )'],
  ['( center - vec2( 0.5 ) )', 'vec2( 0.0 )'],
];

/** The same light for any number of sprites in one draw. It follows the colour of the material it is made from. */
export function billboards(source: SpriteMaterial): SpriteMaterial {
  const material = source.clone();
  material.color = source.color;
  material.onBeforeCompile = (shader) => {
    for (const [own, placed] of PLACED) {
      if (!shader.vertexShader.includes(own)) throw new Error(`billboards: three's sprites no longer say "${own}"`);
      shader.vertexShader = shader.vertexShader.replace(own, placed);
    }
  };
  material.customProgramCacheKey = () => 'billboards';
  return material;
}
