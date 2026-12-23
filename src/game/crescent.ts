/**
 * Phệ Hồn Trảm. The katana drinks of every soul the sheath devours. Once its
 * edge is full, the next finishing cut lets them all go: a crescent that flies
 * straight on, through everyone in its way.
 */
import { strikeEnemy } from './combat';
import { ARENA, CRESCENT, TICK } from './config';
import { shatterBolts } from './hazards';
import { emit, nextId, type Crescent, type World } from './world';

/** It sets off this far in front of him, and fades this far beyond the rim of the arena. */
const START = 0.5;
const BEYOND = 1.5;
/** Its tips trail behind the middle by this share of the way out to them, squared. */
const BOW = 0.6;

export function whet(w: World, souls: number): void {
  const { soul } = w.state;
  const before = soul.edge;
  soul.edge = Math.min(CRESCENT.souls, before + souls);
  if (soul.edge === CRESCENT.souls && before < CRESCENT.souls) emit(w, { type: 'edgeFull' });
}

/** The finishing cut has landed. Lets the crescent go if the edge is full. */
export function loose(w: World, facing: number): void {
  const { player, soul, crescents } = w.state;
  if (soul.edge < CRESCENT.souls) return;
  soul.edge = 0;
  const dirX = Math.sin(facing);
  const dirZ = Math.cos(facing);
  const x = player.x + dirX * START;
  const z = player.z + dirZ * START;
  const range = Math.min(CRESCENT.range, wayOut(x, z, dirX, dirZ));
  crescents.push({ id: nextId(w), x, z, px: x, pz: z, dirX, dirZ, flown: 0, range, damage: CRESCENT.damage * player.damageMul, struck: [] });
  emit(w, { type: 'crescent', x, z, facing });
}

/** Metres from a point to just outside the arena, along a direction. */
function wayOut(x: number, z: number, dirX: number, dirZ: number): number {
  const limit = ARENA.radius + BEYOND;
  const along = x * dirX + z * dirZ;
  return Math.sqrt(along * along + limit * limit - x * x - z * z) - along;
}

export function updateCrescents(w: World): void {
  const { crescents, phase } = w.state;
  let kept = 0;
  for (const crescent of crescents) {
    const step = Math.min(CRESCENT.speed * TICK, crescent.range - crescent.flown);
    crescent.x += crescent.dirX * step;
    crescent.z += crescent.dirZ * step;
    crescent.flown += step;
    // After the fall it only fades away.
    if (phase === 'playing') cutThrough(w, crescent, step);
    if (crescent.flown < crescent.range) crescents[kept++] = crescent;
  }
  crescents.length = kept;
}

function cutThrough(w: World, crescent: Crescent, step: number): void {
  const { x, z, dirX, dirZ, damage, struck } = crescent;
  for (const enemy of w.state.enemies) {
    const dx = enemy.x - x;
    const dz = enemy.z - z;
    const aside = Math.max(0, Math.abs(dx * dirZ - dz * dirX) - enemy.radius);
    if (aside > CRESCENT.halfSpan || struck.includes(enemy.id)) continue;
    // How far in front of the edge the body is, where it is closest.
    const ahead = dx * dirX + dz * dirZ + (aside * aside * BOW) / CRESCENT.halfSpan;
    if (ahead > enemy.radius || ahead < -enemy.radius - step - START) continue;
    const { push, stagger, poise } = CRESCENT;
    if (strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise, crit: false, source: 'crescent' })) struck.push(enemy.id);
  }
  shatterBolts(w, x, z, CRESCENT.halfSpan * 0.75);
}
