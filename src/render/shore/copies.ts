import * as T from 'three';
import { LAYER_REFLECT } from '../contracts';
import { drawPlainly, farShadow } from '../farShape';
import { LAYER_KEPT, type KeptShadow } from '../keptShadow';

type Leaf = T.Mesh | T.Sprite;

/** Where pieces belong. Whether it is shown is asked once a frame for all that it holds. */
interface Home {
  readonly node: T.Object3D;
  shown: boolean;
}

interface Piece {
  readonly leaf: Leaf;
  readonly home: Home;
  readonly solid: T.Material;
  readonly bounds: T.Sphere;
  /** One matrix, or those of a whole patch, with its colours. */
  readonly places: Float32Array;
  readonly tints?: Float32Array;
  readonly mirrored: boolean;
  /** Set for what may be left out where there is no time for all of it: from which share on it is there. A patch has something at every share. */
  readonly rank?: number;
  /** It stands in its home again and is drawn by itself. */
  alone: boolean;
}

/** How many of a piece there are when only this share of what may be left out is shown. The first ones are the same at every share. */
const held = ({ places, rank }: Piece, share: number) => {
  const all = places.length / 16;
  if (rank === undefined) return all;
  return all > 1 ? Math.ceil(all * share) : rank < share ? 1 : 0;
};
const size = (pieces: readonly Piece[], share = 1) => pieces.reduce((sum, p) => sum + held(p, share), 0);
const same = (a: readonly Piece[], b: readonly Piece[]) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** The copies that one view needs, in one draw. They are written again only when others are to be seen. */
class Row {
  readonly mesh: T.InstancedMesh;
  /** What it shall hold, filled anew by whoever asks for a view. */
  wanted: Piece[] = [];
  count = 0;
  private held: Piece[] = [];
  private share = 1;
  constructor(
    geometry: T.BufferGeometry,
    material: T.Material,
    private readonly most: number,
    tinted: boolean,
  ) {
    const mesh = (this.mesh = new T.InstancedMesh(geometry, material, 0));
    if (tinted) mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(0), 3);
    mesh.matrixAutoUpdate = false;
    // Every piece is looked for by itself, so three has nothing left to cull or to measure.
    mesh.frustumCulled = false;
    mesh.boundingSphere = new T.Sphere();
    mesh.visible = false;
  }
  /** Says whether it was something else before. */
  write(share: number): boolean {
    const { mesh, wanted } = this;
    if (share === this.share && same(wanted, this.held)) return false;
    this.share = share;
    [this.held, this.wanted] = [wanted, this.held];
    const count = (this.count = size(wanted, share));
    this.hold(count);
    const { instanceMatrix, instanceColor } = mesh;
    let at = 0;
    for (const piece of wanted) {
      const { places, tints } = piece,
        n = held(piece, share);
      instanceMatrix.array.set(n * 16 < places.length ? places.subarray(0, n * 16) : places, at * 16);
      if (tints) instanceColor!.array.set(n * 3 < tints.length ? tints.subarray(0, n * 3) : tints, at * 3);
      at += n;
    }
    for (const attribute of [instanceMatrix, instanceColor]) {
      if (!attribute) continue;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    mesh.count = count;
    mesh.visible = count > 0;
    return true;
  }
  /** Room for so many, at least half as many again as before, so that a walk soon stops asking for more. */
  private hold(count: number) {
    const { mesh } = this,
      room = mesh.instanceMatrix.count;
    if (count <= room) return;
    const next = Math.min(this.most, Math.max(count, Math.ceil(room * 1.5), 16));
    mesh.dispose();
    const attribute = (size: number) => {
      const buffer = new T.InstancedBufferAttribute(new Float32Array(next * size), size);
      buffer.setUsage(T.DynamicDrawUsage);
      return buffer;
    };
    mesh.instanceMatrix = attribute(16);
    if (mesh.instanceColor) mesh.instanceColor = attribute(3);
  }
}

/** All pieces of one shape and one material. The mirror looks from elsewhere, so it has a row of its own. */
class Kind {
  readonly pieces: Piece[] = [];
  /** Those whose home is shown, in the same order. */
  near: Piece[] = [];
  view!: Row;
  mirror?: Row;
  /** Those whose shadow is kept. */
  kept?: Row;
  /** How many of the row the camera sees. After them come those that only throw a shadow into the picture. */
  seen = 0;
  /** Metres from the eye to the first that it sees, if the shape has a simpler one. */
  nearest = 0;
  /** How much of the index the simpler shape needs, see `farShape.ts`. */
  readonly simple?: number;
  constructor(readonly first: Leaf) {
    this.simple = first.geometry.userData.simple;
  }
  build(material: T.Material, root: T.Object3D, far: () => number, shadow: () => T.Material, keeps: boolean) {
    const { geometry, castShadow, receiveShadow, renderOrder } = this.first,
      mirrored = this.pieces.filter((p) => p.mirrored);
    const row = (pieces: readonly Piece[]) => {
      const made = new Row(geometry, material, size(pieces), !!pieces[0].tints);
      made.mesh.name = this.first.name;
      made.mesh.receiveShadow = receiveShadow;
      made.mesh.renderOrder = renderOrder;
      root.add(made.mesh);
      return made;
    };
    this.view = row(this.pieces);
    const { mesh } = this.view;
    mesh.castShadow = castShadow;
    if (castShadow) {
      mesh.onBeforeShadow = () => (mesh.count = this.view.count);
      mesh.onBeforeRender = () => (mesh.count = this.seen);
    }
    const { simple } = this;
    if (simple) drawPlainly(mesh, simple, () => this.nearest >= far());
    if (simple && castShadow) mesh.customDepthMaterial = shadow();
    if (keeps && castShadow) {
      const { mesh } = (this.kept = row(this.pieces));
      if (simple) drawPlainly(mesh, simple, () => true);
      if (simple) mesh.customDepthMaterial = shadow();
      mesh.castShadow = true;
      mesh.layers.set(LAYER_KEPT);
    }
    if (!mirrored.length) return;
    this.mirror = row(mirrored);
    if (simple) drawPlainly(this.mirror.mesh, simple, () => false);
    this.mirror.mesh.layers.set(LAYER_REFLECT);
  }
}

const shown = (node: T.Object3D | null): boolean => !node || (node.visible && shown(node.parent));

/** Parts that move only together with the body they hang on, as one draw for each shape. */
export function joined(parts: readonly Leaf[], body: T.Object3D, shared: (material: T.Material) => T.Material) {
  body.updateWorldMatrix(true, true);
  const from = body.matrixWorld.clone().invert(),
    rows = new Map<string, Leaf[]>();
  for (const part of parts) {
    const key = part.geometry.id + ',' + (part.material as T.Material).id;
    rows.set(key, [...(rows.get(key) ?? []), part]);
  }
  return [...rows.values()].map((row) => {
    const [{ geometry, material, name, castShadow, receiveShadow }] = row,
      mesh = new T.InstancedMesh(geometry, shared(material as T.Material), row.length);
    row.forEach((part, i) => {
      mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(from, part.matrixWorld));
      part.removeFromParent();
    });
    body.add(Object.assign(mesh, { name, castShadow, receiveShadow }));
    return mesh;
  });
}

/**
 * Scenery that never moves: whatever has the same shape and the same material is one draw, however much of it is in
 * view. Pieces leave the scene for as long as they are drawn that way. One that is faded, or let go because it moves,
 * comes back and is drawn by itself, and so does everything while `apart`, which checks use to compare the two ways.
 */
export class Copies {
  apart = false;
  /** Of whatever may be left out, the share that is there. */
  share = 1;
  /** Metres from the eye at which everything has its simpler shape. */
  far = Infinity;
  private readonly taken = new Set<T.Object3D>();
  private readonly loose = new Set<T.Object3D>();
  private readonly homes = new Map<T.Object3D, Home>();
  private readonly kinds: Kind[] = [];
  private readonly shadowOnly: Piece[] = [];
  /** What throws a shadow and is drawn by itself, always or while something is done with it: whether the map that is kept has it. */
  private readonly singles = new Map<Leaf, boolean>();
  /** Throws the shadow of whatever has a simpler shape. */
  private shadow?: T.Material;
  /** `shared` gives the material that draws many of what this one draws one of. */
  constructor(
    private readonly root: T.Object3D,
    private readonly shared: (material: T.Material) => T.Material,
    /** Where there is one, it holds the shadow of all this. */
    private readonly shadows?: KeptShadow,
  ) {}
  /** This and all it holds stands still from now on. */
  take<O extends T.Object3D>(body: O): O {
    this.taken.add(body);
    return body;
  }
  /** Whether a piece is to be left alone for now, as something is done with it. */
  release(body: T.Object3D, free: boolean) {
    if (free) this.loose.add(body);
    else this.loose.delete(body);
    if (free && this.shadows && body instanceof T.Mesh && body.castShadow && !this.singles.has(body)) this.singles.set(body, false);
  }
  /** Once all is in its place. What there is only one of stays where it is. */
  settle() {
    this.root.updateMatrixWorld(true);
    const kinds = new Map<string, Kind>();
    for (const body of this.taken)
      body.traverse((leaf) => {
        if (!(leaf instanceof T.Mesh || leaf instanceof T.Sprite) || Array.isArray(leaf.material)) return;
        const key = [leaf.geometry.id, leaf.material.id, leaf.castShadow, leaf.receiveShadow, leaf.renderOrder].join();
        let kind = kinds.get(key);
        if (!kind) kinds.set(key, (kind = new Kind(leaf)));
        kind.pieces.push(this.piece(leaf));
      });
    this.taken.clear();
    for (const kind of kinds.values()) {
      if (kind.pieces.length < 2) {
        if (this.shadows && kind.first.castShadow) this.singles.set(kind.first, false);
        continue;
      }
      kind.build(this.shared(kind.first.material as T.Material), this.root, () => this.far, () => (this.shadow ??= farShadow()), !!this.shadows);
      for (const { leaf } of kind.pieces) leaf.removeFromParent();
      this.kinds.push(kind);
    }
  }
  private piece(leaf: Leaf): Piece {
    const node = leaf.parent!;
    let home = this.homes.get(node);
    if (!home) this.homes.set(node, (home = { node, shown: false }));
    const patch = leaf instanceof T.InstancedMesh ? leaf : undefined,
      places = new Float32Array(16 * (patch?.count ?? 1)),
      place = new T.Matrix4();
    for (let i = 0; i < places.length / 16; i++) {
      if (patch) patch.getMatrixAt(i, place);
      else place.identity();
      place.premultiply(leaf.matrixWorld).toArray(places, i * 16);
    }
    // The same bounds that three would ask about.
    const bounds = new T.Sphere();
    if (patch) {
      patch.computeBoundingSphere();
      bounds.copy(patch.boundingSphere!);
    } else if (leaf instanceof T.Sprite) bounds.set(bounds.center, Math.SQRT1_2);
    else {
      if (!leaf.geometry.boundingSphere) leaf.geometry.computeBoundingSphere();
      bounds.copy(leaf.geometry.boundingSphere!);
    }
    return {
      leaf,
      home,
      solid: leaf.material as T.Material,
      bounds: bounds.applyMatrix4(leaf.matrixWorld),
      places,
      tints: patch?.instanceColor ? (patch.instanceColor.array.slice(0, patch.count * 3) as Float32Array) : undefined,
      mirrored: leaf.layers.isEnabled(LAYER_REFLECT),
      rank: (leaf.userData as { rank?: number }).rank,
      alone: false,
    };
  }
  /** Puts together what the camera sees, and what the light sees if it throws shadows. `eye` is where the camera is. */
  show(camera: T.Frustum, light?: T.Frustum, eye?: T.Vector3) {
    let changed = false;
    for (const home of this.homes.values()) {
      const now = shown(home.node);
      changed ||= now !== home.shown;
      home.shown = now;
    }
    if (changed) for (const kind of this.kinds) kind.near = kind.pieces.filter((p) => p.home.shown);
    const { shadowOnly, share } = this;
    for (const kind of this.kinds) {
      const { view } = kind,
        sun = view.mesh.castShadow ? light : undefined,
        from = kind.simple ? eye : undefined;
      view.wanted.length = shadowOnly.length = 0;
      kind.nearest = Infinity;
      for (const piece of kind.near) {
        if (this.single(piece)) continue;
        if (camera.intersectsSphere(piece.bounds)) {
          view.wanted.push(piece);
          if (from) kind.nearest = Math.min(kind.nearest, Math.hypot(piece.places[12] - from.x, piece.places[13] - from.y, piece.places[14] - from.z));
        } else if (sun?.intersectsSphere(piece.bounds)) shadowOnly.push(piece);
      }
      if (view.mesh.castShadow) kind.seen = size(view.wanted, share);
      for (const piece of shadowOnly) view.wanted.push(piece);
      view.write(share);
    }
  }
  /** The same for the map that is kept, which has to be drawn again if that is not what it was. */
  keep() {
    const { shadows } = this;
    if (!shadows?.on) return;
    const { frustum } = shadows;
    let changed = false;
    for (const { near, kept: row } of this.kinds) {
      if (!row) continue;
      row.wanted.length = 0;
      // One that is only faded still stands where it was.
      for (const p of near) if (p.leaf.visible && !this.loose.has(p.leaf) && frustum.intersectsSphere(p.bounds)) row.wanted.push(p);
      if (row.write(this.share)) changed = true;
    }
    for (const [leaf, was] of this.singles) {
      const now = !!leaf.parent && shown(leaf);
      if (now && this.loose.has(leaf)) shadows.change();
      if (now === was) continue;
      this.singles.set(leaf, now);
      if (now) shadows.hold(leaf);
      else shadows.release(leaf);
    }
    if (changed && !shadows.due) shadows.change();
  }
  /** Puts together what is seen in the water, after `show` and before the mirror is drawn. */
  reflect(mirror: T.Frustum) {
    for (const { near, mirror: row } of this.kinds) {
      if (!row) continue;
      row.wanted.length = 0;
      for (const p of near)
        if (p.mirrored && !p.alone && p.leaf.visible && mirror.intersectsSphere(p.bounds))
          row.wanted.push(p);
      row.write(this.share);
    }
  }
  /** Whether a piece is none of the copies in this frame: hidden, or on its own. */
  private single(piece: Piece) {
    const { leaf } = piece,
      alone = this.apart || leaf.material !== piece.solid || this.loose.has(leaf);
    if (alone !== piece.alone) {
      piece.alone = alone;
      if (alone) piece.home.node.add(leaf);
      else leaf.removeFromParent();
    }
    return alone || !leaf.visible;
  }
  dispose() {
    this.shadow?.dispose();
    for (const leaf of this.singles.keys()) this.shadows!.release(leaf);
    for (const { view, mirror, kept } of this.kinds)
      for (const row of [view, mirror, kept]) {
        row?.mesh.removeFromParent();
        row?.mesh.dispose();
      }
  }
}
