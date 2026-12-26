// Matrices are column-major, acting on column vectors. Do not convert again at import.
import { Matrix4, Quaternion, Vector3 } from 'three';

const C = new Matrix4().set(
  0, 0, 100, 0,
  -100, 0, 0, 0,
  0, 100, 0, 0,
  0, 0, 0, 1,
);
const inverse = C.clone().invert();

export function centimeters(matrix) {
  return new Matrix4().multiplyMatrices(C, matrix).multiply(inverse);
}

export function toUE([x, y, z]) {
  return [z * 100, -x * 100, y * 100];
}

// B reflects the basis. A single swap restores the transformed face normal.
export function triangle([a, b, c]) {
  return [a, c, b];
}

function pose(matrix) {
  if (matrix.elements.length !== 16 || !matrix.elements.every(Number.isFinite) || matrix.determinant() <= 0) {
    throw Error('Invalid or reflected pose');
  }
  const p = new Vector3(), q = new Quaternion(), s = new Vector3();
  matrix.decompose(p, q, s);
  q.normalize();
  const trs = new Matrix4().compose(p, q, s);
  if (trs.elements.some((value, i) => Math.abs(matrix.elements[i] - value) > 1e-5)) {
    throw Error('Unexpected shear or perspective');
  }
  return { p, q, s };
}

// Both arguments are in target world space (cm). q and -q express the same rotation.
export function difference(reference, actual) {
  const a = pose(reference), b = pose(actual);
  return {
    cm: a.p.distanceTo(b.p),
    degrees: 2 * Math.acos(Math.min(1, Math.abs(a.q.dot(b.q)))) * 180 / Math.PI,
    scale: a.s.distanceTo(b.s),
  };
}
