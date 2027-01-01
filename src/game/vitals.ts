/** The ronin's health: being struck, dodging, healing and falling. */
import { isBonded } from './bonds';
import { BOUND, GIFTS, PLAYER, TICK } from './config';
import { absorb } from './schoolCombat';
import { Math } from './exact';
import { takeBlow } from './formation';
import { length } from './math';
import { addFervor } from './progression';
import { honourDodge } from './still';
import { callingOf } from './callings';
import { isUnderWay } from './passing';
import { breakThrust, isDrawing } from './thrust';
import type { Bane, PlayerAction } from './types';
import type { CraftFoe, Move } from './workshops/types';
import { burden } from './vows';
import { emit, type Player, type World } from './world';

const HURT_TIME = 0.3;
const HURT_PUSH = 7;
const DODGE_FERVOR = 0.06;
/** Smaller heals, such as single souls, happen quietly. */
const ANNOUNCED_HEAL = 5;

/** For these the sword is in his hand. One Flash comes from the scabbard and goes back into it. */
const BARES: ReadonlySet<PlayerAction> = new Set(['slash', 'guard', 'parry', 'bear', 'hurt', 'thrust', 'myriad', 'dead']);

export function setAction(player: Player, action: PlayerAction, duration = 0): void {
  if (BARES.has(action)) player.home = false;
  player.calm = 0;
  player.action = action;
  player.actionTime = 0;
  player.actionDuration = duration;
}

function dodge(w: World): void {
  const { x, z } = w.state.player;
  emit(w, { type: 'dodge', x, z });
  addFervor(w, DODGE_FERVOR);
  honourDodge(w);
}

/** Takes off what gets through his armour and his mail, but never the last `spares`, and returns how much that was. */
function lose(w: World, damage: number, spares = 0): number {
  const { player, stats, blessings } = w.state;
  const blow = Math.max(1, Math.round(damage * burden(w, 'hunted', 'wounds') * (1 - GIFTS.bones.armour * blessings.bones)));
  const kept = Math.min(player.mail, blow);
  if (kept > 0) {
    player.mail -= kept;
    emit(w, { type: 'mailStruck', kept, left: player.mail });
  }
  const taken = Math.min(player.hp - spares, blow - kept);
  player.hp -= taken;
  stats.damageTaken += taken;
  return taken;
}

/**
 * An attack reaches the ronin and pushes him along the given direction (any
 * length). Callers make sure each attack gets only one such chance, so a dash
 * through it counts as a single dodge. `mercy`: it leaves him his last breath.
 * Returns whether he has felt it.
 */
export function strikePlayer(w: World, by: Bane, damage: number, dirX: number, dirZ: number, mercy = false, workshopMove?: Move, workshopFoe?: CraftFoe): boolean {
  const { player, phase } = w.state;
  if (phase !== 'playing') return false;
  if (player.dodgeLeft > 0) {
    dodge(w);
    return false;
  }
  if (player.invulnLeft > 0 || w.invulnerable) return false;

  const size = length(dirX, dirZ);
  const nx = size > 0 ? dirX / size : -Math.sin(player.facing);
  const nz = size > 0 ? dirZ / size : -Math.cos(player.facing);
  if (takeBlow(w, nx, nz) || callingOf(w).shield?.stops(w, nx, nz)) return false;
  const spares = mercy ? 1 : 0;
  const taken = lose(w, damage * (callingOf(w).bears?.(w) ?? 1), spares);
  player.invulnLeft = PLAYER.hurtInvuln;
  // The petals have taken all of it, and he does not even break his stride.
  if (taken === 0 && player.hp > spares) return false;
  const held = absorb(w.state, taken) || isUnderWay(player);
  const push = isUnderWay(player) ? 0 : held ? HURT_PUSH * .25 : HURT_PUSH;
  player.pushX = nx * push;
  player.pushZ = nz * push;
  emit(w, { type: 'playerHit', by, damage: taken, dirX: nx, dirZ: nz, ...(workshopMove && { workshopMove }), ...(workshopFoe && { workshopFoe }) });
  if (player.hp <= 0) fall(w);
  else if (!held) {
    if (w.state.school) {
      w.state.school.graceUntil = w.state.school.followUntil = -1;
      player.comboLeft = 0;
    }
    callingOf(w).breaks?.(w);
    setAction(player, 'hurt', HURT_TIME);
  }
  return true;
}

/** Hands close on him. Returns whether they have him: a dodge, a bell or a blow just taken keeps him free. */
export function seizePlayer(w: World, enemyId: number, dirX: number, dirZ: number): boolean {
  const { player, phase } = w.state;
  // No hands reach up to the blade he rides.
  if ((phase !== 'playing' && phase !== 'gallery') || player.heldBy !== 0 || player.action === 'ride' || isUnderWay(player)) return false;
  if (player.dodgeLeft > 0) {
    dodge(w);
    return false;
  }
  if (player.invulnLeft > 0 || w.invulnerable) return false;
  const size = Math.max(1e-6, length(dirX, dirZ));
  if (takeBlow(w, dirX / size, dirZ / size) || callingOf(w).shield?.stops(w, dirX / size, dirZ / size)) return false;
  if (isDrawing(player)) {
    breakThrust(player);
    setAction(player, 'idle');
  }
  player.heldBy = enemyId;
  emit(w, { type: 'seized', enemyId, x: player.x, z: player.z });
  return true;
}

/** Takes health without pushing him about or giving him a moment's peace. */
export function drainPlayer(w: World, by: Bane, damage: number): void {
  const { player, phase } = w.state;
  if (phase !== 'playing' || w.invulnerable) return;
  const taken = lose(w, damage);
  if (taken === 0) return;
  emit(w, { type: 'drain', by, damage: taken, x: player.x, z: player.z });
  if (player.hp <= 0) fall(w);
}

/** Nothing brings him back, not even a soul that reaches him in the very tick in which he falls. */
export function healPlayer(w: World, health: number): void {
  const { phase, player } = w.state;
  if (phase === 'dead') return;
  const amount = health * burden(w, 'soulless', 'mend');
  const healed = Math.min(amount, player.maxHp - player.hp);
  if (isBonded(w.state.blessings, 'mail')) {
    const { share, most } = BOUND.mail;
    player.mail = Math.min(player.maxHp * most, player.mail + (amount - healed) * share);
  }
  if (healed <= 0) return;
  player.hp += healed;
  if (healed >= ANNOUNCED_HEAL) emit(w, { type: 'playerHeal', amount: healed });
}

/** The mail loses its petals one by one. */
export function wearMail(w: World): void {
  const { player } = w.state;
  player.mail = Math.max(0, player.mail - player.maxHp * BOUND.mail.wears * TICK);
}

function fall(w: World): void {
  const { state } = w;
  state.phase = 'dead';
  state.player.hp = 0;
  state.player.invulnLeft = 0;
  state.player.heldBy = 0;
  state.still.left = 0;
  // He can only fall once the great sword is down. What is left of the gesture goes with him.
  state.myriad.active = false;
  state.offer = null;
  callingOf(w).falls?.(w);
  setAction(state.player, 'dead');
  emit(w, { type: 'playerDeath' });
}
