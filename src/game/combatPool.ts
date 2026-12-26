import type { Enemy, Projectile, ReturnedBolt, World } from './world';

// Owned by one simulation. Dead objects and scratch geometry never enter snapshots.
function blank() {
  return { id: 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vz: 0, radius: 0, age: 0, damage: 0, kind: 'wisp' as const };
}
export const blankShot = (): Projectile => ({ ...blank(), ownerId: 0, spent: false });
export const blankReturn = (): ReturnedBolt => ({ ...blank(), preyId: 0 });

function createPool() {
  return {
    shots: Array.from({ length: 32 }, blankShot),
    returns: Array.from({ length: 16 }, blankReturn),
    aim: { x:0, z:1, moving:false },
    arc: { range: 0, halfAngle: 0, halfWidth: 0 },
    opened: [] as Enemy[],
    blow: { technique: undefined as 'flank'|'backstab'|'finisher'|undefined, source: 'katana' as const, damage: 0, dirX: 0, dirZ: 0, push: 0, stagger: 0, poise: 0, crit: false },
  };
}
const pools = new WeakMap<World, ReturnType<typeof createPool>>();
export function combatPool(w: World) {
  let pool = pools.get(w);
  if (!pool) pools.set(w, pool = createPool());
  return pool;
}

// Never discard live gameplay objects on overflow. Only limit retained idle capacity.
export function releaseShot(w: World, bolt: Projectile) {
  const free = combatPool(w).shots;
  if (free.length < 128) free.push(bolt);
}

export function releaseReturn(w: World, bolt: ReturnedBolt) {
  const free = combatPool(w).returns;
  if (free.length < 64) free.push(bolt);
}
