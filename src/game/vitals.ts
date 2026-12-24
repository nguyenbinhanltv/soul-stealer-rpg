/** The ronin's health: being struck, dodging, healing and falling. */
import { GIFTS, PLAYER } from './config';
import { takeBlow } from './formation';
import { length } from './math';
import { addFervor } from './progression';
import { honourDodge } from './still';
import type { PlayerAction } from './types';
import { emit, type Player, type World } from './world';

const HURT_TIME = 0.3;
const HURT_PUSH = 7;
const DODGE_FERVOR = 0.06;
/** Smaller heals, such as single souls, happen quietly. */
const ANNOUNCED_HEAL = 5;

export function setAction(player: Player, action: PlayerAction, duration = 0): void {
  player.action = action;
  player.actionTime = 0;
  player.actionDuration = duration;
}

/**
 * An attack reaches the ronin and pushes him along the given direction (any
 * length). Callers make sure each attack gets only one such chance, so a dash
 * through it counts as a single dodge.
 */
export function strikePlayer(w: World, damage: number, dirX: number, dirZ: number): void {
  const { player, stats, phase, blessings } = w.state;
  if (phase !== 'playing') return;
  if (player.dodgeLeft > 0) {
    emit(w, { type: 'dodge', x: player.x, z: player.z });
    addFervor(w, DODGE_FERVOR);
    honourDodge(w);
    return;
  }
  if (player.invulnLeft > 0 || w.invulnerable) return;

  const size = length(dirX, dirZ);
  const nx = size > 0 ? dirX / size : -Math.sin(player.facing);
  const nz = size > 0 ? dirZ / size : -Math.cos(player.facing);
  if (takeBlow(w, nx, nz)) return;
  const taken = Math.min(player.hp, Math.max(1, Math.round(damage * (1 - GIFTS.bones.armour * blessings.bones))));
  player.hp -= taken;
  stats.damageTaken += taken;
  player.pushX = nx * HURT_PUSH;
  player.pushZ = nz * HURT_PUSH;
  emit(w, { type: 'playerHit', damage: taken, dirX: nx, dirZ: nz });
  if (player.hp <= 0) {
    fall(w);
    return;
  }
  player.invulnLeft = PLAYER.hurtInvuln;
  setAction(player, 'hurt', HURT_TIME);
}

export function healPlayer(w: World, amount: number): void {
  const { player } = w.state;
  const healed = Math.min(amount, player.maxHp - player.hp);
  if (healed <= 0) return;
  player.hp += healed;
  if (healed >= ANNOUNCED_HEAL) emit(w, { type: 'playerHeal', amount: healed });
}

function fall(w: World): void {
  const { state } = w;
  state.phase = 'dead';
  state.player.hp = 0;
  state.player.invulnLeft = 0;
  state.still.left = 0;
  state.offer = null;
  setAction(state.player, 'dead');
  emit(w, { type: 'playerDeath' });
}
