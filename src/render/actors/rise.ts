/** Makes a stylised material burn away from one end to the other instead of everywhere at once. */
import type { IUniform, MeshStandardMaterial, Vector2 } from 'three';
import { addAfter, extendShader } from './patch';

/** The noise by which stylize() decides what burns first. */
const NOISE = /float stN = .*;/;

/**
 * `span` holds where on the model's Y axis the burning starts and how far it is to
 * the other end. Both count for the model at rest, so a body that collapses still
 * burns in order.
 */
export const riseWhenBurning = (material: MeshStandardMaterial, span: IUniform<Vector2>) =>
  extendShader(material, 'rise', (shader) => {
    shader.uniforms.uStSpan = span;
    addAfter(shader, 'vertexShader', '#include <common>', 'uniform vec2 uStSpan;\nvarying float vStLevel;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vStLevel = (position.y - uStSpan.x) / uStSpan.y;');
    addAfter(shader, 'fragmentShader', '#include <common>', 'varying float vStLevel;');
    addAfter(shader, 'fragmentShader', NOISE, 'stN = mix(stN, saturate(vStLevel), 0.7);');
  });
