import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';

const groups = {
  bind: [0.1, 0.1], hand: [0.5, 0.5], blade: [1, 1],
  other: [Infinity, Infinity],
};
export const group = (name) => {
  if (name.startsWith('socket_blade_')) return 'blade';
  if (['root', 'hand_R', 'hand_L', 'socket_hand_R', 'socket_hand_L', 'socket_sheath'].includes(name)) return 'hand';
  return 'other';
};

// The GLTF importer has already exchanged Y and Z and converted to cm.
// Express its component transforms in the arena basis via yaw -90°.
export function fromComponent(v) {
  const q = new Quaternion(v(4), -v(3), v(5), v(6));
  assert.ok(Math.abs(q.lengthSq() - 1) < 0.0001);
  return new Matrix4().compose(
    new Vector3(v(1), -v(0), v(2)), q.normalize(), new Vector3(v(8), v(7), v(9)),
  );
}

// Both pinned GLBs store rotations in normalized signed 16-bit components.
// Three may retain the nonunit sample at an exact key. Keep its actual world
// position and report the matrix residual separately from angular error.
export function sourcePose(matrix) {
  const p = new Vector3(), q = new Quaternion(), s = new Vector3();
  matrix.decompose(p, q, s);
  const pose = new Matrix4().compose(p, q.normalize(), s);
  const residual = Math.max(...pose.elements.map((v, i) => Math.abs(v - matrix.elements[i])));
  assert.ok(residual <= 0.0001, 'unexpected shear ' + residual);
  return { pose, residual };
}

export function record(result, category, bone, clip, frame, error) {
  const maxima = result[category] ??= { count: 0, failures: 0 };
  maxima.count++;
  const [cm, degrees] = groups[category];
  if (error.cm > cm || error.degrees > degrees) maxima.failures++;
  for (const [metric, value] of Object.entries(error)) {
    assert.ok(Number.isFinite(value));
    if (!maxima[metric] || value > maxima[metric].value) maxima[metric] = { value, clip, frame, bone };
  }
}
