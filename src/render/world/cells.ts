import { Box3, BufferAttribute, type BufferGeometry, Frustum, Vector3 } from 'three';

/** Metres around the picture within which a cell has to be ready, and within which the ones that are written may lie. */
const NEAR = 0.4;
const ROOM = 3.5;

/** Keep the original triangle order for colour. The next two ranges serve shadows and the pond.
 * Static positions are world-space. Each box includes whole triangles across cell edges.
 * `chooses`: a last range holds what the camera sees, for whoever calls `look`. */
export function shadowCells(geometry: BufferGeometry, chooses = false) {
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
  const ranges = chooses ? 4 : 3;
  const data = source.array instanceof Uint32Array ? new Uint32Array(source.count * ranges) : new Uint16Array(source.count * ranges);
  data.set(source.array);
  data.set(source.array, source.count);
  const index = new BufferAttribute(data, 1);
  const reflect = new Uint8Array(blocks.length);
  const offset = source.count * 2;
  let mirrorCount = 0;
  const kept = new Uint8Array(blocks.length);
  const wide = new Frustum();
  const around = (view: Frustum, metres: number) => {
    wide.copy(view);
    for (const plane of wide.planes) plane.constant += metres;
    return wide;
  };
  let seen: number | undefined;
  /** Writes a range with those cells alone. */
  const write = (from: number, cells: Uint8Array) => {
    let written = 0;
    // Preserve source order for coplanar stone and ink details.
    for (let i = 0; i < memberships.length; i++) if (cells[memberships[i]]) {
      const start = 3 * i;
      for (let j = 0; j < 3; j++) data[from + written++] = source.array[start + j];
    }
    if (written) {
      index.addUpdateRange(from, written);
      index.needsUpdate = true;
    }
    return written;
  };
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
      if (!view) { this.colour(); return; }
      let dirty = false;
      for (let i = 0; i < blocks.length; i++) {
        const visible = Number(view.intersectsBox(blocks[i].bounds));
        if (visible !== reflect[i]) dirty = true;
        reflect[i] = visible;
      }
      if (dirty) {
        mirrorCount = write(offset, reflect);
      }
      geometry.setDrawRange(offset, mirrorCount);
    },
    /** Chooses for the camera. Most steps of it bring nothing new into the picture, and then nothing is written. */
    look(view: Frustum) {
      let stale = seen === undefined;
      around(view, NEAR);
      for (let i = 0; i < blocks.length && !stale; i++) stale = !kept[i] && wide.intersectsBox(blocks[i].bounds);
      if (!stale) {
        // After a long look at everything most of it is of no use.
        let all = 0, spare = 0;
        around(view, 2 * ROOM);
        for (let i = 0; i < blocks.length; i++) if (kept[i]) {
          all++;
          if (!wide.intersectsBox(blocks[i].bounds)) spare++;
        }
        stale = spare * 4 > all;
      }
      if (stale) {
        around(view, ROOM);
        blocks.forEach(({ bounds }, i) => { kept[i] = Number(wide.intersectsBox(bounds)); });
        seen = write(source.count * 3, kept);
      }
      this.colour();
    },
    shadow() { geometry.setDrawRange(source.count, count); },
    colour() { if (seen === undefined) this.whole(); else geometry.setDrawRange(source.count * 3, seen); },
    whole() { geometry.setDrawRange(0, source.count); },
  };
}
