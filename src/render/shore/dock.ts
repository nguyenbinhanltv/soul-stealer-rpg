import * as T from 'three';
import { flags } from '../../flags';
import { distance, offset, origin, places, pt, stones, trees, type Point } from '../../world/shore';
import { fallTicks, type Frame } from '../../world/protocol';
import { tau } from './ground';
import type { Land } from './land';

/** Metres from the middle of the dock where the water begins, and how wide it is there; how many beds of lotus lie in it, how wide each is
 * in turns of the whole round, and how far one leaf keeps from the next. Between the beds the water is dark and empty. */
const LILIES = { from: 8.9, wide: 3.6, beds: 5, spread: 0.055, apart: 0.8 };

/** The scenery of the shore that is the same for everybody: the dock, its bells and stones, and the five places. */
export class Dock {
  /** The bamboo that a blow can fell. */
  private readonly stalks: T.Object3D[];
  constructor(private readonly land: Land) {
    const { surfaces, cover } = land;
    for (const name of ['ground', ...(land.wild ? [] : ['grass']), 'bridge', 'gate', 'tower', 'boat'])
      land.still(surfaces.prop('diorama', name), origin, name === 'ground' ? 0 : -0.05);
    for (const p of [pt(-8, 67), pt(8, 68), pt(-11, 79), pt(12, 77), pt(15, 69), pt(-12, 71)]) land.tree(p, 1.2);
    for (const p of [pt(-4, 73), pt(4, 73), pt(-4, 83), pt(4, 83), places.shrine, places.grove, places.bridge])
      land.lamp(p);
    // Keep the forge bell's bright glyphs clear of the rank and route at spawn.
    for (const p of [places.forge, places.boss]) {
      const bell = offset(p, p === places.forge ? -Math.PI / 2 : Math.PI, 1.7);
      cover.add(land.add(surfaces.context.assets.instantiate('bell'), bell, 0.1), 2.2, 3.4);
    }
    for (const p of stones) land.rock(p, 2.4, 0.84);
    this.stalks = trees.map((p) => {
      const stalk = land.still(surfaces.prop('grove', 'bamboo_stalk'), p, 0, 0.85);
      cover.add(stalk, 1.3, 5.5);
      return stalk;
    });
    for (const p of [places.gate, places.boss, places.shrine, places.bridge, places.grove]) this.place(p);
    this.lotus();
  }
  /** A round of stone with two lamps, two trees and dark rocks behind it. */
  private place(p: (typeof places)['gate']) {
    const { land } = this,
      { surfaces, rand } = land,
      large = p === places.gate || p === places.boss;
    land.dais(p, large ? 0.85 : 0.49);
    for (const side of [-1, 1]) {
      land.lamp(pt(p.x + side * (large ? 5 : 3), p.z - (large ? 4 : 2.5)));
      land.tree(pt(p.x + side * (large ? 8.3 : 5.4), p.z - 6.7), 1.3);
      for (let i = 0; i < 6; i++)
        land.rock(
          pt(p.x + side * (4.5 + rand() * 5), p.z - 5 - rand() * 4),
          1 + rand() * 2,
          0.6 + rand(),
          surfaces.basalt,
        );
    }
  }
  private lotus() {
    const { land } = this,
      { surfaces, rand } = land;
    const beds: Point[] = [];
    for (let i = 0; i < 90; i++) {
      const turn = rand(), far = rand(), facing = rand() * tau;
      const p = offset(origin, (flags.cleared ? ((i % LILIES.beds) + 0.3) / LILIES.beds + (turn - 0.5) * LILIES.spread : turn) * tau, flags.cleared ? LILIES.from + far * LILIES.wide : 4 + far * 6);
      // On the water round the stones, side by side and not in heaps.
      if (flags.cleared && beds.some((q) => distance(p, q) < LILIES.apart)) continue;
      beds.push(p);
      land.still(surfaces.prop('props', 'lotus_pad'), p, 0.05, 0.7, facing);
      if (i % 5 === 0) land.still(surfaces.prop('props', 'lotus_flower'), p, 0.06, 0.8);
    }
  }
  update(frame: Frame | undefined) {
    this.stalks.forEach((stalk, i) => {
      const state = frame?.trees.find((t) => t.index === i);
      this.land.copies.release(stalk, !!state);
      stalk.visible = !state || state.time > -12;
      stalk.rotation.order = 'YXZ';
      stalk.rotation.y = state?.angle ?? 0;
      stalk.rotation.x = state
        ? (Math.max(0, Math.min(1, 1 - state.time / fallTicks(!!state.hostile))) * Math.PI) / 2
        : 0;
    });
  }
}
