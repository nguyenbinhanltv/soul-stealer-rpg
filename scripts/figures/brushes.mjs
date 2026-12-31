/** The brush of a Seal Master, as long as a man is tall, held near its head. The game shows one of three: the same wood under other colours. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { GRIP } from '../ronin/skeleton.mjs';
import { AHEAD, BRUSH_NAMES } from '../transu/brushes.mjs';

/** Metres from the point of the hair: where the fist holds it, where the hair ends, and where the head of the brush does. */
export const HELD = { 'seal-m': { fist: 0.92, hair: 0.26, head: 0.86 }, 'seal-f': { fist: 0.8, hair: 0.22, head: 0.72 } };
/** Shares of the colours it was painted with: hair, head, and the rest of it. */
const PAINT = {
  reed: [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
  sun: [[0.62, 0.42, 0.3], [1, 0.62, 0.36], [0.85, 0.42, 0.34]],
  mist: [[0.62, 0.86, 1], [0.6, 0.8, 0.95], [0.66, 0.84, 1]],
};

export function brushes(figure) {
  const { doc, parts, all, at, data, name, bones } = figure;
  const { fist, hair, head } = HELD[name];
  const mesh = parts.brush.getMesh();
  const [primitive, ...more] = mesh.listPrimitives();
  if (more.length) throw new Error(`The brush of ${name} is made of more than one thing`);
  const [position, normal] = ['POSITION', 'NORMAL'].map((key) => primitive.getAttribute(key));
  const points = Array.from({ length: position.getCount() }, (_, i) => new Vector3(...position.getElement(i, [])));
  const front = points.reduce((a, b) => (b.z > a.z ? b : a)).clone();
  const back = points.reduce((a, b) => (b.distanceToSquared(front) > a.distanceToSquared(front) ? b : a)).clone();
  const along = back.clone().sub(front).normalize();
  // The hair ends beside the line through both ends: the shaft says where the middle is.
  const shaft = points.filter((p) => { const t = p.clone().sub(front).dot(along); return t > head - 0.03 && t < 1.62; });
  const middle = shaft.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(shaft.length);
  const axis = back.clone().sub(front).normalize();
  const origin = middle.clone().addScaledVector(axis, front.clone().sub(middle).dot(axis));
  const turn = new Quaternion().setFromUnitVectors(axis.clone().negate(), AHEAD);
  const hand = at.hand_R.clone().add(GRIP);
  const far = [];
  points.forEach((p, i) => {
    const t = p.clone().sub(origin).dot(axis);
    far.push(t);
    const to = p.clone().sub(origin).applyQuaternion(turn).add(hand).addScaledVector(AHEAD, fist);
    position.setElement(i, to.toArray());
    normal.setElement(i, new Vector3(...normal.getElement(i, [])).applyQuaternion(turn).toArray());
  });
  const held = all.indexOf('brush');
  primitive.setAttribute('JOINTS_0', data('VEC4', Uint16Array.from({ length: points.length * 4 }, (_, i) => (i % 4 ? 0 : held)))).setAttribute('WEIGHTS_0', data('VEC4', Float32Array.from({ length: points.length * 4 }, (_, i) => (i % 4 ? 0 : 1))));
  figure.worn = BRUSH_NAMES.map((set) => {
    const own = primitive.clone().setAttribute('COLOR_0', data('VEC3', Float32Array.from(far.flatMap((t) => PAINT[set][t < hair ? 0 : t < head ? 1 : 2]))));
    const called = `transu_${set}`;
    return { name: called, mesh: doc.createMesh(called).addPrimitive(own), extras: { loose: true } };
  });
  mesh.removePrimitive(primitive);
  parts.brush.setMesh(null);
  delete parts.brush;
  // What she strikes with: from the end of the shaft to the point.
  for (const [socket, from] of [['socket_blade_base', fist - head + 0.1], ['socket_blade_tip', fist]]) {
    const spot = GRIP.clone().addScaledVector(AHEAD, from);
    bones[socket] = doc.createNode(socket).setTranslation(spot.toArray());
    bones.hand_R.addChild(bones[socket]);
    at[socket] = at.hand_R.clone().add(spot);
    all.push(socket);
  }
}
