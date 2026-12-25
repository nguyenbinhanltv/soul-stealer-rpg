/**
 * Điềm: from the third zone on every season comes with an omen, which changes one rule for as long as it lasts.
 * Thunder that seeks the ronin, a red moon that drives the drowned, or a darkness in which a single lantern burns for him.
 */
import { strikeEnemy } from './combat';
import { ARENA, ECLIPSE, foeDamage, foeHealth, isBossWave, LANTERNS, STORM, TICK } from './config';
import { Math } from './exact';
import { erase, inCircle, isDue, paint, wipe } from './hazards';
import { countDown, length } from './math';
import type { OmenId, TelegraphState } from './types';
import { strikePlayer } from './vitals';
import { emit, nextId, type Omen, type World } from './world';

export function beginOmen(w: World, id: OmenId | null): void {
  dropStrikes(w);
  w.state.omen = id && { id, ownerId: nextId(w), left: id === 'storm' ? STORM.first : 0, strikes: 0, lantern: -1, lit: false };
  if (w.state.omen?.id === 'eclipse') moveLight(w, w.state.omen);
}

/** The storm holds its breath between two waves. */
export function dropStrikes(w: World): void {
  const { omen } = w.state;
  if (omen) wipe(w, omen.ownerId);
}

// --- Time passes ----------------------------------------------------------------------

const isFought = (w: World) => w.state.phase === 'playing' && (w.state.wave.phase === 'fighting' || w.state.wave.phase === 'boss');

/** Runs at the pace of the enemies, so still water holds lightning back as well. */
export function advanceOmen(w: World): void {
  const { omen } = w.state;
  if (omen?.id === 'storm') brew(w, omen);
  else if (omen?.id === 'eclipse') {
    omen.left = countDown(omen.left);
    if (omen.left === 0 && isFought(w)) moveLight(w, omen);
  }
}

/** Whether he stands in the light. Asked every tick, because he moves in still water too. */
export function seekLight(w: World): void {
  const { omen, player } = w.state;
  if (omen?.id !== 'eclipse') return;
  const { x, z } = LANTERNS[omen.lantern];
  omen.lit = length(player.x - x, player.z - z) <= ECLIPSE.reach;
}

/** The flame leaps to another lantern, never far enough to be lost from sight. */
function moveLight(w: World, omen: Omen): void {
  const from = omen.lantern;
  const count = LANTERNS.length;
  omen.lantern = from < 0 ? w.rng.int(count) : (from + w.rng.sign() * (2 + w.rng.int(2)) + count) % count;
  omen.left = ECLIPSE.stays;
  emit(w, { type: 'lightMoves', from, to: omen.lantern });
}

function brew(w: World, omen: Omen): void {
  // Those it kills take their own warnings with them, so the list is not walked while it strikes.
  const isReady = (warning: TelegraphState) => warning.ownerId === omen.ownerId && isDue(warning);
  for (let mark = w.state.telegraphs.find(isReady); mark; mark = w.state.telegraphs.find(isReady)) {
    erase(w, mark);
    strike(w, mark);
  }
  if (!isFought(w)) return;
  omen.left -= TICK;
  if (omen.left > 0) return;
  omen.left += isBossWave(w.state.wave.number) ? STORM.bossEvery : STORM.every;
  aim(w, omen);
}

/** At the ronin and a little ahead of him; every third bolt brings a second one, which goes astray. */
function aim(w: World, omen: Omen): void {
  const { player } = w.state;
  const mark = (x: number, z: number) => {
    const distance = length(x, z);
    const most = ARENA.radius - 0.5;
    const inside = distance > most ? most / distance : 1;
    paint(w, { id: omen.ownerId }, 'circle', x * inside, z * inside, 0, STORM.radius, STORM.notice);
  };
  omen.strikes++;
  mark(player.x + player.vx * STORM.lead, player.z + player.vz * STORM.lead);
  if (omen.strikes % 3 !== 0) return;
  const angle = w.rng.range(0, Math.PI * 2);
  const away = w.rng.range(STORM.radius * 1.6, STORM.radius * 2.6);
  mark(player.x + Math.sin(angle) * away, player.z + Math.cos(angle) * away);
}

/** Lightning spares nobody who stands where it comes down. */
function strike(w: World, { x, z, radius }: TelegraphState): void {
  const { player, enemies, wave, phase } = w.state;
  emit(w, { type: 'skyfall', x, z, radius });
  if (phase !== 'playing') return;
  if (inCircle(w, x, z, radius)) strikePlayer(w, 'sky', STORM.harm * foeDamage(wave.number), player.x - x, player.z - z);
  const { push, stagger, poise } = STORM;
  const damage = STORM.damage * foeHealth(wave.number);
  for (const enemy of enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    if (length(dirX, dirZ) > radius + enemy.radius) continue;
    strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise, crit: false, source: 'sky' });
  }
}
