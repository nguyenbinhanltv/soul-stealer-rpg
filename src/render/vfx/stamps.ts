/**
 * Pictures from the brush that live for a moment by themselves: a feather that comes loose, the crown of stone round a heavy
 * blow, a stroke wound up where two swords become one. Whoever wants one sets it down here and need not think of it again.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import type { Clear } from './clear';
import { newPrint, type Inks, type Print, type Shown } from './inks';
import { easeOut, lerp, smooth } from './math';
import { Pool, progress, type Timed } from './pool';

const MOST = 120;

export interface Stamp extends Timed {
  readonly print: Print;
  /** It stays with this, if anything: `print.at` is then how far beside it. */
  follow: Vector3 | null;
  /** Its whole size, how much of that it has at first, and the seconds in which it grows. */
  size: number;
  starts: number;
  grows: number;
  /** The share of its life after which it wears away. */
  wears: number;
  /** Turned so far in the picture, and radians per second, if it faces the eye whichever way that looks. Otherwise it lies along `print.way`. */
  faces: boolean;
  turn: number;
  spin: number;
  /** Metres per second at first, the share of that it loses per second, and how fast it sinks in the end. */
  readonly drift: Vector3;
  drag: number;
  sinks: number;
  /** Its light and how much of that it loses per second. */
  fill: number;
  seams: number;
  cools: number;
  cover: number;
  /** What is left of it right beside the ronin. */
  near: number;
  /** It stands with its lower edge where it is, whatever its height for its width is. */
  stands: number;
}

const right = new Vector3();
const up = new Vector3();
const home = new Vector3();

/** Turns a picture that stands upright round, left to right: its upper side stays the upper one. */
export const mirror = (stamp: Stamp): void => {
  stamp.turn += Math.PI;
  stamp.print.hand *= -1;
};

export class Stamps {
  /** For eyes that bear no motion nothing turns, grows or flies: it is there, and wears away. */
  still = false;
  private readonly pool = new Pool<Stamp>(MOST, () => ({
    born: 0, life: 1, print: newPrint('blot'), follow: null, size: 1, starts: 1, grows: 0.1, wears: 0.5, faces: true, turn: 0, spin: 0, drift: new Vector3(), drag: 0, sinks: 0, fill: 0, seams: 0, cools: 0, cover: 0.9, near: 0.5, stands: 0,
  }));

  /** The caller sets what matters to it; the rest is a plain picture that faces the eye and wears away from the middle of its life on. */
  add(mark: Shown, now: number, life: number, x: number, y: number, z: number, size: number): Stamp {
    const stamp = this.pool.take(now, life);
    const { drift, print } = stamp;
    Object.assign(stamp, { follow: null, size, starts: 1, grows: 0.1, wears: 0.5, faces: true, turn: 0, spin: 0, drag: 0, sinks: 0, fill: 0, seams: 0.4, cools: 6, cover: 0.9, near: 0.5, stands: 0 });
    Object.assign(print, { mark, root: 0.5, hand: 1, pull: 0, sweeps: false, flat: false, shut: 0, seed: Math.random() });
    print.at.set(x, y, z);
    drift.set(0, 0, 0);
    return stamp;
  }

  draw(inks: Inks, clear: Clear, camera: PerspectiveCamera, now: number): void {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    for (const stamp of this.pool.items) {
      const share = progress(stamp, now);
      if (share < 0) continue;
      const { drag, drift, follow, print, sinks, stands } = stamp;
      const age = now - stamp.born;
      home.copy(print.at);
      if (follow) print.at.add(follow);
      if (!this.still) {
        print.at.addScaledVector(drift, drag > 0 ? (1 - Math.exp(-drag * age)) / drag : age);
        print.at.y = Math.max(0.05, print.at.y - sinks * age * smooth(0, 0.5, age));
      }
      print.size = stamp.size * (this.still ? 1 : lerp(stamp.starts, 1, easeOut(age / stamp.grows)));
      if (stamp.faces) {
        const turn = stamp.turn + (this.still ? 0 : stamp.spin * age);
        print.way.copy(right).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
      }
      if (stands > 0) print.at.addScaledVector(up, (stands * print.size) / 2);
      const heat = Math.exp(-stamp.cools * age);
      print.fill = stamp.fill * heat;
      print.seams = stamp.seams * (0.25 + 0.75 * heat);
      print.cover = stamp.cover;
      print.worn = smooth(stamp.wears, 1, share);
      clear.dim(print, stamp.near);
      inks.draw(print);
      print.at.copy(home);
    }
  }
}
