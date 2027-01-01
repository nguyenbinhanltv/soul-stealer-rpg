import { Vector3 } from 'three';
import type { GiantAnchors } from '../contracts';

/** Room for the bones of both hands, before there is anybody whose hands they are. */
export const boneHands = (): GiantAnchors['hands'] => {
  const hand = () => Array.from({ length: 1 + 5 * 4 }, () => new Vector3());
  return [hand(), hand()];
};
