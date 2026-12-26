import type { TelegraphState } from '../../game/types';

export function threats(list: readonly TelegraphState[], focus: number, x: number, z: number, max: number) {
  if (list.length <= max) return list;
  const cost = (t: TelegraphState) => {
    if (focus && focus === t.ownerId) return -100;
    const clearance = Math.hypot(t.x - x, t.z - z) - t.radius;
    return Math.max(0, clearance) + Math.max(0, t.duration - t.time) * 4;
  };
  // Sort a copy only in overload. Never reorder the simulation or its replay.
  return [...list].sort((a,b) => cost(a) - cost(b) || a.id - b.id).slice(0, max);
}
