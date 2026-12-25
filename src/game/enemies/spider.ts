/**
 * Nhện Tinh, the silk spider. She keeps her distance and goes round him, and hangs a web between the two of them whenever there is room
 * for one. With her webs in place, or with him caught in one, she leaps.
 */
import { SPIDER, TICK } from '../config';
import { Math } from '../exact';
import type { Enemy, World } from '../world';
import { hangWeb, placeFor } from '../webs';
import { animDone, distanceToPlayer, facePlayer, finishAttack, halt, release, setAnim, showGait, walk, wander, windUp } from './common';
import { beginPounce, crouch, fly, mayPounce, type PounceSpec } from './pounce';

const TURN = 7;
const AGILITY = 8;
/** She goes back and forth while she is further off than this from where she would like to be, in metres, and otherwise only round him. */
const SLACK = 1.2;
const ROUND = 0.62;
/** Nearer to him than this times her distance she runs. */
const HUNTED = 0.6;
const SPIN = { windup: 0.7, track: 0.6, attack: 0.4, recover: 0.4, rest: [1.2, 2.2] as const, far: 11 };
const POUNCE: PounceSpec = { min: 1.2, max: 6.4, windup: 0.75, track: 0.55, attack: 0.5, height: 1.5, recover: 0.8, radius: SPIDER.pounce, turn: TURN };
const POUNCE_REST = [2, 3.2] as const;
/** With him in the silk she does not wait for long. */
const EAGER = 0.25;

export function updateSpider(w: World, spider: Enemy): void {
  switch (spider.anim) {
    case 'windup':
      halt(spider, 14);
      if (spider.attack === 'pounce') crouch(w, spider, POUNCE);
      else spin(w, spider);
      break;
    case 'attack':
      halt(spider, 14);
      if (spider.attack === 'pounce') fly(w, spider, POUNCE);
      else if (animDone(spider)) setAnim(spider, 'recover', SPIN.recover);
      break;
    case 'recover':
      halt(spider, 14);
      if (animDone(spider)) {
        const [least, most] = spider.attack === 'pounce' ? POUNCE_REST : SPIN.rest;
        finishAttack(w, spider, w.rng.range(least, most));
      }
      break;
    default:
      prowl(w, spider);
  }
}

function prowl(w: World, spider: Enemy): void {
  const caught = w.state.player.webbed > 0;
  spider.cooldown -= TICK;
  if (caught) spider.cooldown = Math.min(spider.cooldown, EAGER);
  wander(w, spider);
  facePlayer(w, spider, TURN);
  if (spider.cooldown <= 0) {
    const distance = distanceToPlayer(w, spider);
    const place = distance < SPIN.far ? placeFor(w, spider) : null;
    if ((caught || !place) && mayPounce(w, spider, POUNCE)) {
      beginPounce(w, spider, POUNCE);
      return;
    }
    if (place) {
      windUp(w, spider, 'spin', SPIN.windup);
      return;
    }
  }
  roam(w, spider);
  showGait(spider);
}

/** Eight legs go in any direction, so she never turns her back on him. */
function roam(w: World, spider: Enemy): void {
  const { player } = w.state;
  const distance = distanceToPlayer(w, spider);
  const towardsX = (player.x - spider.x) / distance;
  const towardsZ = (player.z - spider.z) / distance;
  const off = Math.max(-1, Math.min(1, (distance - SPIDER.lurks) / SLACK));
  const round = ROUND * spider.circle;
  const pace = distance < SPIDER.lurks * HUNTED ? 1 : Math.max(ROUND, Math.abs(off));
  walk(spider, towardsX * off + towardsZ * round, towardsZ * off - towardsX * round, spider.speed * pace, AGILITY);
}

function spin(w: World, spider: Enemy): void {
  if (spider.animTime < SPIN.windup * SPIN.track) facePlayer(w, spider, TURN);
  if (!animDone(spider)) return;
  // He may stand there by now, or another web may hang there.
  const place = placeFor(w, spider);
  release(w, spider, 'spin', SPIN.attack);
  if (place) hangWeb(w, spider, place);
}
