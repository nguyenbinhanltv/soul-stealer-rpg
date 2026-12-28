import * as T from 'three';
import type { Surfaces } from './surfaces';

export type Small = 'bell' | 'boat' | 'lamp' | 'reed' | 'flower' | 'stone';

/** Puts a small copy of something from the shore into a group. */
export function place(
  surfaces: Surfaces,
  group: T.Group,
  what: Small,
  [x, y, z]: readonly [number, number, number],
  scale: number,
  angle = 0,
) {
  const item = new T.Group();
  if (what === 'bell') item.add(surfaces.context.assets.instantiate('bell'));
  if (what === 'boat') item.add(surfaces.prop('ferry', 'ferry_body'), surfaces.prop('ferry', 'ferry_lamp'));
  if (what === 'lamp') item.add(surfaces.prop('props', 'lantern_stone'), surfaces.prop('props', 'lantern_light'));
  if (what === 'reed') item.add(surfaces.prop('grove', 'bamboo_stalk'));
  if (what === 'flower') item.add(surfaces.prop('props', 'lotus_flower'));
  if (what === 'stone') item.add(surfaces.prop('diorama', 'ground'));
  item.position.set(x, y, z);
  item.scale.setScalar(scale);
  item.rotation.y = angle;
  group.add(item);
  return item;
}
