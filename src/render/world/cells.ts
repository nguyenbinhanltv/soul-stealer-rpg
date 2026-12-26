import { Box3, BufferAttribute, type BufferGeometry, type Frustum, Vector3 } from 'three';

/** Keep the original triangle order for colour. The next two ranges serve shadows and the pond.
 * Static positions are world-space. Each box includes whole triangles across cell edges. */
export function shadowCells(geometry: BufferGeometry) {
  const source = geometry.index!;
  const positions = geometry.getAttribute('position');
  const cells = new Map<number, { bounds: Box3; indices: number[]; visible: boolean; id: number }>();
  const memberships = new Int32Array(source.count / 3);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < source.count; i += 3) {
    const ia = source.getX(i), ib = source.getX(i + 1), ic = source.getX(i + 2);
    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);
    const key = Math.floor((a.x + b.x + c.x) / 12) + 1000 * Math.floor((a.z + b.z + c.z) / 12);
    let cell = cells.get(key);
    if (!cell) {
      cell = { bounds: new Box3(), indices: [], visible: true, id: cells.size };
      cells.set(key, cell);
    }
    memberships[i / 3] = cell.id;
    cell.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    cell.indices.push(ia, ib, ic);
  }
  const blocks = [...cells.values()].map(({ bounds, indices, visible }) =>
    ({ bounds: bounds.expandByScalar(0.05), indices: Uint32Array.from(indices), visible }));
  const data = source.array instanceof Uint32Array ? new Uint32Array(source.count * 3) : new Uint16Array(source.count * 3);
  data.set(source.array);
  data.set(source.array, source.count);
  const index = new BufferAttribute(data, 1);
  const reflect = new Uint8Array(blocks.length);
  const offset = source.count * 2;
  let mirrorCount = 0;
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

      if (count) {
        index.addUpdateRange(source.count, count);
        index.needsUpdate = true;
      }
    },
    mirror(view: Frustum | null) {
      if (!view) { geometry.setDrawRange(0, source.count); return; }
      let dirty = false;
      for (let i = 0; i < blocks.length; i++) {
        const visible = Number(view.intersectsBox(blocks[i].bounds));
        if (visible !== reflect[i]) dirty = true;
        reflect[i] = visible;
      }
      if (dirty) {
        mirrorCount = 0;
        // Preserve source order for coplanar stone and ink details.
        for (let i = 0; i < memberships.length; i++) if (reflect[memberships[i]]) {
          const start = 3 * i;
          for (let j = 0; j < 3; j++) data[offset + mirrorCount++] = source.array[start + j];
        }
        if (mirrorCount) {
          index.addUpdateRange(offset, mirrorCount);
          index.needsUpdate = true;
        }
      }
      geometry.setDrawRange(offset, mirrorCount);
    },
    shadow() { geometry.setDrawRange(source.count, count); },
    colour() { geometry.setDrawRange(0, source.count); },
  };
}
