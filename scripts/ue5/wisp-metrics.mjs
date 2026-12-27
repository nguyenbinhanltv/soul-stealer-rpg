import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';

export function record(result, source, actual, name, clip, frame) {
  const a = new Vector3(), b = new Vector3(), qa = new Quaternion(), qb = new Quaternion();
  source.decompose(a, qa, new Vector3());
  actual.decompose(b, qb, new Vector3());
  // Angular error alone need not detect shear. Measure the three basis
  // columns of the complete affine transform independently.
  const cm = a.distanceTo(b), degrees = qa.normalize().angleTo(qb.normalize()) * 180 / Math.PI;
  const basis = Math.max(...source.elements.slice(0,12).map((v, k) => Math.abs(v - actual.elements[k])));
  for (const [metric, value] of Object.entries({ cm, degrees, basis })) {
    assert.ok(Number.isFinite(value));
    if (!result[metric] || result[metric].value < value) result[metric] = { value, clip, frame, bone: name };
  }
}

export function verify(label, result, samples) {
  const { cm, degrees, basis } = result;
  console.log(label, 'Wisp', samples, 'joint samples, max cm', cm.value, 'degrees', degrees.value, 'basis', basis.value);
  assert.ok(cm.value < .1 && degrees.value < .5 && basis.value < .01);
}
