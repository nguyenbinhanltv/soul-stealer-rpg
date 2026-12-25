/** Lantern Wisp: keeps its distance, drifts sideways and spits slow bolts. */
import { TICK } from '../config';
import { Math } from '../exact';
import { fireBolt } from '../hazards';
import { smoothstep } from '../math';
import { emit, type Enemy, type World } from '../world';
import {
  animDone,
  distanceToPlayer,
  facePlayer,
  finishAttack,
  halt,
  release,
  setAnim,
  showGait,
  walk,
  wander,
  windUp,
} from './common';
import { mayShoot } from './director';

const NEAR = 6;
const FAR = 8;
const HOVER = 0.35;
const BOLT = { windup: 0.8, track: 0.85, attack: 0.3, recover: 0.4, speed: 6, radius: 0.28, height: 1.15, spread: 0.3 };

/** Bolts per attack: one at first, a fan of up to three later. */
const boltsIn = (wave: number) => (wave < 6 ? 1 : wave < 16 ? 2 : 3);

export function updateWisp(w: World, wisp: Enemy): void {
  switch (wisp.anim) {
    case 'windup':
      halt(wisp, 6);
      if (wisp.animTime < BOLT.windup * BOLT.track) facePlayer(w, wisp, 5);
      if (animDone(wisp)) {
        release(w, wisp, 'bolt', BOLT.attack);
        spit(w, wisp);
      }
      break;
    case 'attack':
      halt(wisp, 6);
      if (animDone(wisp)) setAnim(wisp, 'recover', BOLT.recover);
      break;
    case 'recover':
      halt(wisp, 6);
      if (animDone(wisp)) finishAttack(w, wisp, w.rng.range(1.6, 2.6));
      break;
    default:
      drift(w, wisp);
  }
}

/** Height of the feet: rises with the spawn, then bobs. */
export function hover(w: World, wisp: Enemy): void {
  const risen = wisp.anim === 'spawn' ? smoothstep(wisp.animTime / wisp.animDuration) : 1;
  wisp.y = risen * (HOVER + 0.1 * Math.sin(w.state.time * 1.7 + wisp.sway));
}

function drift(w: World, wisp: Enemy): void {
  wisp.cooldown -= TICK;
  wander(w, wisp);
  const { player } = w.state;
  const distance = distanceToPlayer(w, wisp);
  facePlayer(w, wisp, 5);
  if (wisp.cooldown <= 0 && distance < FAR + 3 && mayShoot(w, BOLT.windup)) {
    windUp(w, wisp, 'bolt', BOLT.windup);
    return;
  }
  const dx = (player.x - wisp.x) / distance;
  const dz = (player.z - wisp.z) / distance;
  const inwards = distance < NEAR ? -1.4 : distance > FAR ? 1.4 : 0;
  walk(wisp, dx * inwards + dz * wisp.circle, dz * inwards - dx * wisp.circle, wisp.speed, 3);
  showGait(wisp);
}

function spit(w: World, wisp: Enemy): void {
  const count = boltsIn(w.state.wave.number);
  const x = wisp.x + Math.sin(wisp.facing) * 0.6;
  const z = wisp.z + Math.cos(wisp.facing) * 0.6;
  // One of them always comes straight at him: of two, the other one bars a side.
  const first = count === 2 ? w.rng.int(2) - 1 : -(count - 1) / 2;
  for (let i = 0; i < count; i++) {
    const angle = wisp.facing + (first + i) * BOLT.spread;
    fireBolt(w, wisp, 'wisp', x, BOLT.height, z, angle, BOLT.speed, BOLT.radius, wisp.damage);
  }
  emit(w, { type: 'shoot', x, y: BOLT.height, z, kind: 'wisp' });
}
