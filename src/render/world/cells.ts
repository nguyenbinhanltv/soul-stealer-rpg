import { Box3, BufferAttribute, type BufferGeometry, type Frustum, Vector3 } from 'three';

/** Keep the original triangle order for colour. The second half is a compact shadow index.
 * Static positions are world-space. Each box includes whole triangles across cell edges. */
export function shadowCells(geometry: BufferGeometry) {
  const source = geometry.index!;
  const positions = geometry.getAttribute('position');
  const cells = new Map<number, { bounds: Box3; indices: number[]; visible: boolean }>();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < source.count; i += 3) {
    const ia = source.getX(i), ib = source.getX(i + 1), ic = source.getX(i + 2);
    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);
    const key = Math.floor((a.x + b.x + c.x) / 12) + 1000 * Math.floor((a.z + b.z + c.z) / 12);
    let cell = cells.get(key);
    if (!cell) {
      cell = { bounds: new Box3(), indices: [], visible: true };
      cells.set(key, cell);
    }
    cell.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    cell.indices.push(ia, ib, ic);
  }
  const blocks = [...cells.values()].map(({ bounds, indices, visible }) =>
    ({ bounds: bounds.expandByScalar(0.05), indices: Uint32Array.from(indices), visible }));
  const data = source.array instanceof Uint32Array ? new Uint32Array(source.count * 2) : new Uint16Array(source.count * 2);
  data.set(source.array);
  data.set(source.array, source.count);
  const index = new BufferAttribute(data, 1);
  geometry.setIndex(index);
  geometry.setDrawRange(0, source.count);
  let count = source.count;
  return {
    update(frustum: Frustum) {
      let changed = false;
      for (const block of blocks) {
        const visible = frustum.intersectsBox(block.bounds);
        if (block.visible !== visible) changed = true;
        block.visible = visible;
      }
      if (!changed) return;
      count = 0;
      for (const block of blocks) if (block.visible) {
        data.set(block.indices, source.count + count);
        count += block.indices.length;
      }
      index.clearUpdateRanges();
      if (count) {
        index.addUpdateRange(source.count, count);
        index.needsUpdate = true;
      }
    },
    shadow() { geometry.setDrawRange(source.count, count); },
    colour() { geometry.setDrawRange(0, source.count); },
  };
}
