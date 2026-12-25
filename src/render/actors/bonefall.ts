/** Loose bones: how those of Vạn Cốt fly together out of the pond when he gets up, and fall back into it when nothing holds them any more. */
import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { DAIS } from '../vfx/ground';
import { hash } from '../vfx/math';

/** Somewhere a bone goes through the water. `size` is about that of the bone. */
export interface Splash {
  x: number;
  z: number;
  size: number;
}

const smooth = MathUtils.smoothstep;

/** When each of them sets out as he rises, and how large it is. What stands higher comes later. */
const SORTS: readonly (readonly [RegExp, number, number])[] = [
  [/^spine/, 0, 0.9],
  [/^rib/, 0.07, 0.7],
  [/^collar/, 0.12, 0.6],
  [/^arm/, 0.14, 1.1],
  [/^fore/, 0.18, 1],
  [/^sternum/, 0.21, 0.5],
  [/^heart/, 0.24, 0.5],
  [/^palm/, 0.22, 0.8],
  [/^finger/, 0.27, 0.35],
  [/^neck/, 0.25, 0.5],
  [/^skull/, 0.31, 1.3],
  [/^jaw/, 0.37, 0.7],
  [/^bead/, 0.35, 0.4],
];
/** The last of them. */
const LATEST = 0.37;
/** Share of his rising that each is on its way, and how far apart those of one sort set out. */
const FLIGHT = { takes: 0.24, apart: 0.05 };
/** Metres round him from which they come, how deep they lie there, and how high above their way they fly. */
const POND = { near: 1.5, far: 6.5, deep: -1.6, arch: 1.7 };
/** Metres a second squared at which they fall, how far they are flung, and how fast they go down once they are in the water. */
const FALL = { pull: 17, flung: 1.3, sinks: 0.9 };
/** The stone in the middle, on which they stay. */
const STONE = { radius: DAIS, height: 0.16 };

interface Loose {
  readonly bone: Object3D;
  readonly size: number;
  readonly sets: number;
  /** Where it lies in the pond. */
  readonly from: Vector3;
  /** What it tumbles about, and how fast. */
  readonly axis: Vector3;
  readonly spin: number;
  /** A number of its own, 0 to 1. */
  readonly own: number;
  /** Which side of the water it was on when it was last drawn. */
  under: boolean;
}

export class Bonefall {
  /** Those that have gone through the water since the last frame. */
  readonly splashes: Splash[] = [];
  private readonly loose: Loose[];
  private readonly q = new Quaternion();

  /** `home`: where on the pond the model stands. */
  constructor(
    bones: readonly Object3D[],
    private readonly home: Readonly<{ x: number; z: number }>,
  ) {
    this.loose = bones.map((bone, i) => {
      const own = hash(i * 7 + 3);
      const [, starts, size] = SORTS.find(([name]) => name.test(bone.name)) ?? SORTS[0];
      const angle = hash(i * 13 + 1) * Math.PI * 2;
      const away = MathUtils.lerp(POND.near, POND.far, Math.sqrt(hash(i * 5 + 11)));
      return {
        bone,
        size,
        sets: starts + own * FLIGHT.apart,
        from: new Vector3(Math.sin(angle) * away, POND.deep, Math.cos(angle) * away * 0.7 + 1.2),
        axis: new Vector3(hash(i * 3) - 0.5, hash(i * 17) - 0.5, hash(i * 29) - 0.5).normalize(),
        spin: 3 + 5 * hash(i * 31),
        own,
        under: true,
      };
    });
  }

  begin(): void {
    for (const scrap of this.loose) scrap.under = true;
    this.splashes.length = 0;
  }

  /** Takes the bones, which are where they belong, back to where they are at this moment of his rising, 0 to 1. */
  gather(t: number): void {
    this.splashes.length = 0;
    for (const scrap of this.loose) {
      const { axis, bone, from, sets, spin } = scrap;
      const share = MathUtils.clamp((t - sets) / FLIGHT.takes, 0, 1);
      if (share >= 1) {
        scrap.under = bone.position.y < 0;
        continue;
      }
      const way = MathUtils.smootherstep(share, 0, 1);
      const { x, y, z } = bone.position;
      bone.position.set(MathUtils.lerp(from.x, x, way), MathUtils.lerp(from.y, y, way) + POND.arch * Math.sin(Math.PI * share), MathUtils.lerp(from.z, z, way));
      bone.quaternion.multiply(this.q.setFromAxisAngle(axis, spin * (1 - way)));
      this.cross(scrap);
    }
  }

  /** Drops them. `age`: seconds since nothing holds them any more, `after`: how much longer the last of them hang on. */
  drop(age: number, after: number): void {
    this.splashes.length = 0;
    for (const scrap of this.loose) {
      const { axis, bone, from, own, sets, spin } = scrap;
      // From the top down.
      const falling = age - after * (0.25 * own + 0.75 * (1 - sets / LATEST));
      if (falling <= 0) {
        scrap.under = bone.position.y < 0;
        continue;
      }
      const { position } = bone;
      const flung = FALL.flung * Math.min(falling, 0.8);
      position.x += from.x * 0.2 * flung;
      position.z += from.z * 0.2 * flung;
      const onStone = Math.hypot(position.x + this.home.x, position.z + this.home.z) < STONE.radius;
      const floor = onStone ? STONE.height : -0.15;
      const height = Math.max(0.01, position.y - floor);
      const lands = Math.sqrt((2 * height) / FALL.pull);
      const airborne = Math.min(falling, lands);
      position.y = Math.max(position.y - 0.5 * FALL.pull * airborne * airborne, Math.min(position.y, floor));
      // On the stone they roll out; in the water they are gone.
      if (falling > lands && !onStone) position.y -= FALL.sinks * (falling - lands);
      bone.quaternion.multiply(this.q.setFromAxisAngle(axis, spin * 0.6 * (airborne + (onStone ? 0.15 * smooth(falling, lands, lands + 0.4) : 0))));
      this.cross(scrap);
    }
  }

  private cross(scrap: Loose): void {
    const { bone, size } = scrap;
    const under = bone.position.y < 0;
    if (under !== scrap.under) this.splashes.push({ x: bone.position.x + this.home.x, z: bone.position.z + this.home.z, size });
    scrap.under = under;
  }
}
