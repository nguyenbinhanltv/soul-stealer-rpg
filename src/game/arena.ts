/** Where bodies may stand: inside the pond, and outside the stone lanterns and the rack of the bell. */
import { ARENA, OBSTACLES } from './config';
import { Math } from './exact';
import { length } from './math';

interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** Whatever stands closer than this is walked around. */
const LOOK_AHEAD = 2.4;
const CLEARANCE = 0.3;

/** Removes the speed that points into an obstacle, so the body slides along it. */
function slide(body: Body, intoX: number, intoZ: number): void {
  const speed = body.vx * intoX + body.vz * intoZ;
  if (speed <= 0) return;
  body.vx -= speed * intoX;
  body.vz -= speed * intoZ;
}

/** The way to whatever a body has just been pushed out of. */
const against = { x: 0, z: 0 };

/** Pushes a body out of what stands in the pond and back inside the rim. Returns the direction in which something stopped it, or null. */
export function constrain(body: Body, radius: number): Readonly<{ x: number; z: number }> | null {
  let stopped = false;
  for (const stone of OBSTACLES) {
    const dx = body.x - stone.x;
    const dz = body.z - stone.z;
    const min = stone.radius + radius;
    if (dx * dx + dz * dz >= min * min) continue;
    const distance = length(dx, dz);
    const nx = distance > 0 ? dx / distance : 1;
    const nz = distance > 0 ? dz / distance : 0;
    body.x = stone.x + nx * min;
    body.z = stone.z + nz * min;
    slide(body, -nx, -nz);
    against.x = -nx;
    against.z = -nz;
    stopped = true;
  }
  const limit = ARENA.radius - radius;
  const distance = length(body.x, body.z);
  if (distance > limit) {
    const nx = body.x / distance;
    const nz = body.z / distance;
    body.x = nx * limit;
    body.z = nz * limit;
    slide(body, nx, nz);
  }
  return stopped ? against : null;
}

/** The nearest place to a point where a body of this size can stand. */
export function freeSpot(x: number, z: number, radius: number): { x: number; z: number } {
  const body = { x, z, vx: 0, vz: 0 };
  constrain(body, radius);
  return { x: body.x, z: body.z };
}

/** Bends a unit direction round any lantern standing in the way of the next few metres. */
export function bendRoundLanterns(way: { x: number; z: number }, x: number, z: number, radius: number, distance: number): void {
  for (const stone of OBSTACLES) {
    const dx = stone.x - x;
    const dz = stone.z - z;
    const width = stone.radius + radius + CLEARANCE;
    const reach = Math.min(distance, LOOK_AHEAD) + width;
    const ahead = dx * way.x + dz * way.z;
    if (ahead <= 0 || ahead > reach) continue;
    // How far the lantern lies to the side of the line walked, signed.
    const aside = dx * way.z - dz * way.x;
    if (Math.abs(aside) >= width) continue;
    const bend = (aside > 0 ? -2.2 : 2.2) * (1 - Math.abs(aside) / width) * (1 - ahead / reach);
    const { x: wx, z: wz } = way;
    way.x += wz * bend;
    way.z -= wx * bend;
    const size = length(way.x, way.z);
    way.x /= size;
    way.z /= size;
  }
}

/** How far a body of this size gets along a unit direction, up to `reach`, and whether a lantern is what stops it. */
export function freeRun(x: number, z: number, dirX: number, dirZ: number, radius: number, reach: number): { distance: number; stone: boolean } {
  let distance = Math.min(reach, Math.max(0, distanceToRim(x, z, dirX, dirZ, ARENA.radius - radius)));
  let stone = false;
  for (const block of OBSTACLES) {
    const dx = block.x - x;
    const dz = block.z - z;
    const ahead = dx * dirX + dz * dirZ;
    const aside = dx * dirZ - dz * dirX;
    const room = block.radius + radius;
    if (ahead <= 0 || Math.abs(aside) >= room) continue;
    const touch = Math.max(0, ahead - Math.sqrt(room * room - aside * aside));
    if (touch > distance) continue;
    distance = touch;
    stone = true;
  }
  return { distance, stone };
}

/** Distance along a unit direction until a point leaves a circle around the origin; negative when already outside. */
export function distanceToRim(x: number, z: number, dirX: number, dirZ: number, radius: number): number {
  const along = x * dirX + z * dirZ;
  const gap = radius * radius - x * x - z * z;
  const root = along * along + gap;
  return root > 0 ? Math.sqrt(root) - along : -1;
}
