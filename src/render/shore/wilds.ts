import * as T from 'three';
import type { BiomeId } from '../../game/types';
import { distance, origin, places, pt, trails, type Point } from '../../world/shore';
import { rng, tau } from './ground';
import { tuftsOf } from '../plants';
import type { Land } from './land';

/** Trees, reeds and rocks all over the area, clear of its landmarks. */
export function scatter(land: Land, landmarks: readonly Point[]) {
  const { rand, lake, surfaces } = land;
  for (let i = 0; i < 830; i++) {
    const p = pt(rand() * 320 - 160, rand() * 236 - 118);
    if (landmarks.some((v) => distance(p, v) < 7) || distance(p, origin) < 17 || (lake && Math.abs(p.z + 15) < 7))
      continue;
    if (i % 4 === 0) land.tree(p, 0.65 + rand() * 0.64, true);
    else if (i % 3 && land.wild) land.plant(p, 'tall', 0.35 + rand() * 0.8, tau * rand());
    else if (i % 3) land.still(surfaces.prop('props', 'reeds'), p, -0.05, 0.35 + rand() * 0.8, tau * rand());
    else land.rock(p, 0.35 + rand() * 0.8);
  }
}

/** Metres along the side of what `strew` deals at once, and how many tufts it tries to put there. */
const FIELD = 32,
  TRIES = 350;
interface Tuft {
  x: number;
  z: number;
  /** Metres that its foot is above the ground, on a bank. */
  y?: number;
  turn: number;
  size: number;
  /** Which of the shades there are, as a share of all of them. */
  shade: number;
}
/** Deals out the tufts, field by field. What they look like changes nothing in the row of chance. */
function strew({ rand, lake }: Land, landmarks: readonly Point[], put: (center: Point, tufts: Tuft[]) => void) {
  for (let ix = -5; ix < 5; ix++)
    for (let iz = -4; iz < 4; iz++) {
      const center = pt(FIELD * ix + FIELD / 2, FIELD * iz + FIELD / 2),
        tufts: Tuft[] = [];
      for (let i = 0; i < TRIES; i++) {
        const x = rand() * FIELD - FIELD / 2,
          z = rand() * FIELD - FIELD / 2;
        const p = pt(center.x + x, center.z + z);
        if (
          Math.abs(p.z) > 112 ||
          distance(p, origin) < 15 ||
          landmarks.some((q) => distance(p, q) < 4.3) ||
          (lake ? Math.abs(p.z + 15) < 8 : distance(p, places.ferry) < 14)
        )
          continue;
        tufts.push({ x, z, turn: rand() * tau, size: 0.53 + rand() * 0.79, shade: rand() });
      }
      put(center, tufts);
    }
}

/** Small tufts, in patches that are looked for as a whole. */
export class Grass {
  private readonly material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  private readonly geometry = new T.BufferGeometry();
  constructor(land: Land, landmarks: readonly Point[]) {
    const { rand, lake } = land;
    const blades: number[] = [];
    for (let i = 0; i < 7; i++) {
      const theta = (i * tau) / 7,
        x = Math.sin(theta),
        z = Math.cos(theta),
        h = 0.17 + 0.12 * rand();
      blades.push(0.08 * x - 0.03 * z, 0, 0.08 * z + 0.03 * x);
      blades.push(0.08 * x + 0.03 * z, 0, 0.08 * z - 0.03 * x);
      blades.push(0.22 * x, h, 0.22 * z);
    }
    this.geometry.setAttribute('position', new T.Float32BufferAttribute(blades, 3));
    this.geometry.computeVertexNormals();
    const twig = new T.Object3D();
    const shades = (lake ? [0x94adb2, 0xb1cedc, 0xd8e0df] : [0x405b41, 0x729051, 0xa49d5a, 0xa2b877]).map(
      (c) => new T.Color(c),
    );
    strew(land, landmarks, (center, tufts) => {
      const patch = new T.InstancedMesh(this.geometry, this.material, TRIES);
      patch.count = tufts.length;
      tufts.forEach(({ x, z, turn, size, shade }, i) => {
        twig.position.set(x, -0.13, z);
        twig.rotation.y = turn;
        twig.scale.setScalar(size);
        twig.updateMatrix();
        patch.setMatrixAt(i, twig.matrix);
        patch.setColorAt(i, shades[Math.floor(shade * shades.length)]);
      });
      land.still(patch, center);
    });
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Metres along the side of a cell. Each is looked for by itself, and all of one season are one draw, so they can be small. */
const CELL = 8;
/** What grows in the shelter of a trunk or a rock: how many, and how far around it. */
const SHELTER = { most: 4, far: 1.35 };
const SHADES = [0xdcdcd8, 0xffffff, 0xf0ece4, 0xcdd0cb].map((c) => new T.Color(c));
/** Metres from one thicket to the next, and how thick it has to be for anything to grow, for company, and for more of it. */
const THICKET = { apart: 11, grows: 0.36, company: 0.52, crowd: 0.68 };
/** Metres to either side of a trail that are trodden down. */
const TRODDEN = 1.7;
/** Metres around the middle of a fight where nothing grows, so that a warning lies on bare ground. */
const FLOOR = 7;

/** How thickly it grows at a place, 0 to 1. It has nothing to do with the row of chance, so it moves nothing else. */
function thick({ x, z }: Point) {
  const corner = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const layer = (size: number) => {
    const [u, v] = [x / size, z / size],
      [i, j] = [Math.floor(u), Math.floor(v)],
      ease = (t: number) => t * t * (3 - 2 * t),
      [s, t] = [ease(u - i), ease(v - j)];
    return T.MathUtils.lerp(T.MathUtils.lerp(corner(i, j), corner(i + 1, j), s), T.MathUtils.lerp(corner(i, j + 1), corner(i + 1, j + 1), s), t);
  };
  return 0.68 * layer(THICKET.apart) + 0.32 * layer(THICKET.apart / 3.7);
}
/** Whether somebody who follows a trail walks over it. */
const trodden = (p: Point, ways: readonly (readonly Point[])[]) =>
  ways.some((way) =>
    way.some((b, i) => {
      if (!i) return false;
      const a = way[i - 1];
      // Nearly all of them are nowhere near.
      if (p.x < Math.min(a.x, b.x) - TRODDEN || p.x > Math.max(a.x, b.x) + TRODDEN || p.z < Math.min(a.z, b.z) - TRODDEN || p.z > Math.max(a.z, b.z) + TRODDEN) return false;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = T.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) < TRODDEN;
    }),
  );

/** The undergrowth of a season. It grows where `Grass` has its tufts, but in thickets, and at the feet of whatever stands there. */
export class Meadow {
  private readonly cells = new Map<string, { center: Point; season: BiomeId; tufts: Tuft[] }>();
  private readonly rand = rng(41);
  private readonly ways: readonly (readonly Point[])[];
  constructor(
    private readonly land: Land,
    private readonly landmarks: readonly Point[],
    winter: boolean,
  ) {
    this.ways = trails(land.lake ? 'lake' : 'shore', winter);
    // The seven heights of the plain blades, which are the same row of chance.
    for (let i = 0; i < 7; i++) land.rand();
    const { rand } = this;
    strew(land, landmarks, (center, tufts) => {
      for (const { x, z, ...rest } of tufts) {
        const p = pt(center.x + x, center.z + z),
          here = thick(p);
        if (here < THICKET.grows) continue;
        const size = rest.size * (0.7 + 0.75 * here);
        this.sow({ ...rest, ...p, size });
        const others = here < THICKET.company ? 0 : here < THICKET.crowd ? 1 : 2;
        for (let i = 0; i < others; i++) {
          const way = rand() * tau,
            far = 0.3 + rand() * 0.6;
          this.sow({ x: p.x + Math.sin(way) * far, z: p.z + Math.cos(way) * far, turn: rand() * tau, size: size * (0.55 + 0.4 * rand()), shade: rand() });
        }
      }
    });
  }
  private put(tuft: Tuft) {
    const ix = Math.floor(tuft.x / CELL),
      iz = Math.floor(tuft.z / CELL),
      season = this.land.season(tuft),
      key = [ix, iz, season].join();
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, (cell = { center: pt((ix + 0.5) * CELL, (iz + 0.5) * CELL), season, tufts: [] }));
    cell.tufts.push(tuft);
  }
  /** As `put`, but not where people walk or fight. */
  private sow(tuft: Tuft) {
    if (!trodden(tuft, this.ways) && this.land.fights.every((p) => distance(tuft, p) > FLOOR)) this.put(tuft);
  }
  /** On the banks around the dock, where its model has grass. */
  private bank() {
    const { land, rand } = this,
      shape = (land.surfaces.context.assets.node('diorama', 'grass') as unknown as { geometry: T.BufferGeometry }).geometry;
    // Its own place is a little below the ground, see `Dock`, and so is that of a cell.
    for (const { at, size } of tuftsOf(shape)) this.put({ x: at.x, y: at.y + 0.08, z: at.z, turn: rand() * tau, size, shade: rand() });
  }
  /** Once everything else is in its place. The order within a cell is that of chance, so any first part of it is spread evenly. */
  settle() {
    const { land, rand } = this;
    if (!land.lake) this.bank();
    for (const [x, z, radius, strength] of land.rests) {
      // Of a tree there are two: the shade of the crown, and the darker one of the trunk.
      if (strength !== 0.5) continue;
      for (let i = 0; i < SHELTER.most; i++) {
        const way = rand() * tau,
          far = radius * (0.7 + SHELTER.far * rand()),
          tuft = { x: x + Math.sin(way) * far, z: z + Math.cos(way) * far, turn: rand() * tau, size: 0.7 + rand() * 0.8, shade: rand() };
        if (Math.abs(tuft.z) < 112 && distance(tuft, origin) > 15 && this.landmarks.every((p) => distance(tuft, p) > 4.3)) this.sow(tuft);
      }
    }
    const twig = new T.Object3D();
    for (const { center, season, tufts } of this.cells.values()) {
      const patch = land.surfaces.plant(season, 'low', tufts.length);
      tufts.forEach(({ x, y = 0, z, turn, size, shade }, i) => {
        twig.position.set(x - center.x, y, z - center.z);
        twig.rotation.y = turn;
        twig.scale.setScalar(size);
        twig.updateMatrix();
        patch.setMatrixAt(i, twig.matrix);
        patch.setColorAt(i, SHADES[Math.floor(shade * SHADES.length)]);
      });
      patch.userData.rank = 0;
      land.still(patch, center, -0.13);
    }
  }
}
