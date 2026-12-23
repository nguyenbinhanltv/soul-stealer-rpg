/** Adds to the shader of a material that stylize() has already patched, keeping that patch. */
import type { Material, WebGLProgramParametersWithUniforms } from 'three';

type Shader = WebGLProgramParametersWithUniforms;
type Half = 'vertexShader' | 'fragmentShader';

export function extendShader<M extends Material>(material: M, name: string, edit: (shader: Shader) => void): M {
  const patched = material.onBeforeCompile;
  const key = `${material.customProgramCacheKey()}+${name}`;
  material.onBeforeCompile = (shader, renderer) => {
    patched.call(material, shader, renderer);
    edit(shader);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/** Puts GLSL after a line, which must still be there. */
export function addAfter(shader: Shader, half: Half, line: string | RegExp, code: string): void {
  rewrite(shader, half, line, `$&\n${code}`);
}

/** Replaces a piece of GLSL, which must still be there. */
export function rewrite(shader: Shader, half: Half, from: string | RegExp, to: string): void {
  const source = shader[half];
  if (!(typeof from === 'string' ? source.includes(from) : from.test(source))) throw new Error(`The shader no longer contains "${from}"`);
  shader[half] = source.replace(from, to);
}
