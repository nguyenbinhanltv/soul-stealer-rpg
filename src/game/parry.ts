/**
 * Phản Kiếm, the answering blade: a sword that meets a blow at the right moment
 * turns it aside, and whoever dealt it reels. Only a single, deliberate press
 * counts, so hammering on the key is no help.
 */
import { boltIn } from './bolts';
import { callingOf } from './callings';
import { strikeEnemy } from './combat';
import { isBoss, PARRY, RUSH } from './config';
import { interrupt, isAlive, isHittable } from './enemies/common';
import { BITE_SPEED } from './enemies/dragon';
import { sweepsBy } from './enemies/giant';
import { Math } from './exact';
import { covers } from './hazards';
import { length } from './math';
import { addFervor } from './progression';
import type { AttackId, PlayerAction } from './types';
import { justGuard } from './schoolCombat';
import { healPlayer, setAction } from './vitals';
import { emit, type Enemy, type World } from './world';

/** Blades, claws and jaws, and the arm of a giant that comes from the side. What comes down on the ground under his feet cannot be turned. */
const TURNS: ReadonlySet<AttackId | null> = new Set<AttackId>(['claw', 'rush', 'cleave', 'cut', 'iai', 'bite', 'gnaw', 'sweep']);
/** What threatens him is no foe, but comes out of the sky. */
export const SKY = -1;
/** Whatever else he is doing, it goes on. */
const BUSY: ReadonlySet<PlayerAction> = new Set(['dash', 'ride', 'issen', 'thrust', 'myriad', 'hurt', 'dead']);

/** Seconds until this enemy's blow is upon him, or Infinity if none is, or he can do nothing about it. */
function dueIn(w: World, enemy: Enemy): number {
  const { warning, attack } = enemy;
  if (!warning || enemy.struck || !TURNS.has(attack) || !isHittable(enemy) || !covers(w, warning)) return Infinity;
  const { player } = w.state;
  const left = warning.duration - warning.time;
  if (attack === 'sweep') return left + sweepsBy(w, enemy);
  if (attack === 'gnaw') return left;
  // These have some way to go once they have set off.
  const speed = attack === 'rush' ? RUSH.speed : attack === 'bite' ? BITE_SPEED : Infinity;
  return left + Math.max(0, length(player.x - enemy.x, player.z - enemy.z) - enemy.radius) / speed;
}

/** The blow that would land on him next, if it does so within this many seconds. */
function comingBlow(w: World, within: number): Enemy | null {
  let next: Enemy | null = null;
  let soonest = within;
  for (const enemy of w.state.enemies) {
    const time = dueIn(w, enemy);
    if (time >= soonest) continue;
    next = enemy;
    soonest = time;
  }
  return next;
}

/** Keeps an eye on whoever is about to strike him, for the picture to show. Runs once per tick. */
export function watchBlades(w: World): void {
  const { player, phase } = w.state;
  const free = phase === 'playing' && player.heldBy === 0;
  const foe = free ? comingBlow(w, PARRY.shows) : null;
  const bolt = free ? boltIn(w) : Infinity;
  const blow = foe ? dueIn(w, foe) : Infinity;
  if (bolt < PARRY.shows && bolt < blow) {
    player.threatId = SKY;
    player.threatIn = bolt;
    return;
  }
  player.threatId = foe ? foe.id : 0;
  player.threatIn = foe ? blow : 0;
}

/** The key goes down. Returns whether he raises his sword against a blow instead of striking one. */
export function tryGuard(w: World): boolean {
  if (callingOf(w).shield) return false;
  const { player, phase } = w.state;
  const deliberate = player.restless === 0;
  player.restless = PARRY.calm;
  if (!deliberate || phase !== 'playing' || player.heldBy !== 0 || BUSY.has(player.action)) return false;
  const foe = comingBlow(w, PARRY.notice);
  if (!foe && boltIn(w) >= PARRY.notice) return false;
  player.slashFacing = foe ? Math.atan2(foe.x - player.x, foe.z - player.z) : player.facing;
  setAction(player, 'guard', PARRY.holds);
  emit(w, { type: 'guard', x: player.x, z: player.z, facing: player.slashFacing, enemyId: foe ? foe.id : SKY });
  return true;
}

/** In still water blows take their time. He waits for them. */
export const keepsGuard = (w: World) => comingBlow(w, PARRY.notice) !== null || boltIn(w) < PARRY.notice;

/** A blow is about to land. Returns whether his sword is in its way, or whatever else he holds up. */
import { answer } from './arts';
export function turnsAside(w: World, enemy: Enemy): boolean {
  const { player, phase } = w.state;
  const { shield } = callingOf(w);
  if (shield) return phase === 'playing' && shield.stopsFoe(w, enemy);
  const { attack } = enemy;
  // One that has just been turned leaves the sword where it can take the next.
  const ready = player.action === 'guard' || (player.action === 'parry' && player.actionTime < PARRY.holds);
  if (!ready || phase !== 'playing' || !attack || !TURNS.has(attack)) return false;
  const { x, z } = player;
  const dirX = enemy.x - x;
  const dirZ = enemy.z - z;
  const away = Math.max(1e-6, length(dirX, dirZ));
  const reach = Math.min(PARRY.reach, away);
  player.slashFacing = Math.atan2(dirX, dirZ);
  player.parrySide = player.parrySide === 0 ? 1 : 0;
  player.pushX = (-dirX / away) * PARRY.recoil;
  player.pushZ = (-dirZ / away) * PARRY.recoil;
  const chain = w.arts && player.action === 'guard' ? answer(w.arts, w.state.tick, w.state.stats.damageTaken) : undefined;
  const { school } = w.state;
  const perfect = school ? justGuard(school, player) : false;
  const power = (perfect ? 1.35 : 1) * (chain === 3 ? 2 : 1) * (w.state.stance === 'Guard' ? 1.5 : w.state.stance === 'Edge' ? .8 : 1);
  setAction(player, 'parry', PARRY.lasts);
  // The next blow may be answered at once, and so may this one: with the third cut.
  player.restless = 0;
  player.nextCombo = 2;
  player.comboLeft = PARRY.lasts + PARRY.answer;
  emit(w, { type: 'parry', perfect, chain, enemyId: enemy.id, attack, x: x + (dirX / away) * reach, z: z + (dirZ / away) * reach, facing: player.slashFacing, side: player.parrySide });
  if (perfect && school?.skills.includes('riposte')) healPlayer(w,2);
  addFervor(w, PARRY.fervor);
  const { damage, push, stagger } = PARRY;
  const { strength, crit, posture } = callingOf(w);
  const poise = posture.answered[attack] ?? 0;
  strikeEnemy(w, enemy, { damage: strength * crit.harm * damage * player.damageMul * power, dirX, dirZ, push, stagger, poise: poise * power, crit: true, source: 'parry' });
  // Thrown off balance even in the middle of a rush. A boss has a balance of his own.
  if (isAlive(enemy) && !isBoss(enemy) && enemy.anim !== 'stagger') interrupt(w, enemy, 'stagger', stagger);
  return true;
}
