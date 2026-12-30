/**
 * Thiên La, the net of heaven: the webs of a silk spider. They stand upright in the pond, and what flies low sticks in them, two blades in
 * each. A moon sabre cuts its way through. So does his katana, and whoever has a blade in there gets it back in full flight: it goes for
 * the one who hung the web. He can also walk through, but then what is left of it clings to him.
 */
import { moveTo, setBladePhase, settleRoll } from './blade';
import { ARENA, HURL, RIDE, SPIDER, TICK, type FormSpec } from './config';
import { interrupt, isAlive, isAloft, isHeavy } from './enemies/common';
import { Math } from './exact';
import { startReturn } from './flight';
import { within } from './forms';
import { sweptBySteel } from './grove';
import { clamp, countDown, EPSILON, length, turnBetween } from './math';
import { isUnderWay } from './passing';
import type { WebCause } from './types';
import { emit, findEnemy, nextId, type Blade, type Enemy, type Web, type World } from './world';

type Arc = Pick<FormSpec, 'range' | 'halfAngle' | 'halfWidth'>;

const { half: HALF, hangs: HANGS, height: HEIGHT } = SPIDER.web;
/** Places on a web at which his cuts are felt, as shares of its half-width. */
const STRANDS = [0, -0.4, 0.4, -0.8, 0.8] as const;
/** How thick it is for whatever cuts it. */
const GIRTH = 0.15;
/** Metres by which the point of a blade goes through before it is held. */
const PASSES = 0.12;
/** What a slash is for that is meant for nobody: nothing further round than this. */
const BEHIND = 1.2;

export const isHung = ({ age, torn }: Pick<Web, 'age' | 'torn'>) => torn < 0 && age >= HANGS;

/** A point of it on the ground, so many metres from its middle to the left of its heading. */
export const footOf = ({ x, z, heading }: Pick<Web, 'x' | 'z' | 'heading'>, at: number) => ({ x: x + Math.cos(heading) * at, z: z - Math.sin(heading) * at });

/** Where something that goes from one point to another passes through it, and which way; null if it does not. */
function crossing(web: Web, fromX: number, fromZ: number, toX: number, toZ: number): { at: number; share: number; blown: 1 | -1 } | null {
  const nx = Math.sin(web.heading);
  const nz = Math.cos(web.heading);
  const before = (fromX - web.x) * nx + (fromZ - web.z) * nz;
  const after = (toX - web.x) * nx + (toZ - web.z) * nz;
  if (before === after || before * after > 0) return null;
  const share = before / (before - after);
  const at = (fromX + (toX - fromX) * share - web.x) * nz - (fromZ + (toZ - fromZ) * share - web.z) * nx;
  return Math.abs(at) <= HALF ? { at, share, blown: after > before ? 1 : -1 } : null;
}

// --- Hanging ----------------------------------------------------------------------

/** Where this spider would hang her next web, or null if there is no room for it, or enough of them. */
export function placeFor(w: World, spider: Enemy): { x: number; z: number } | null {
  const { ahead, apart, each, most, off } = SPIDER.web;
  const { player, webs } = w.state;
  const x = spider.x + Math.sin(spider.facing) * ahead;
  const z = spider.z + Math.cos(spider.facing) * ahead;
  if (length(x, z) > ARENA.radius - 1 || length(x - player.x, z - player.z) < off) return null;
  let hers = 0;
  let all = 0;
  for (const web of webs) {
    if (web.torn >= 0) continue;
    all++;
    if (web.ownerId === spider.id) hers++;
    if (length(web.x - x, web.z - z) < apart) return null;
  }
  return hers < each && all < most ? { x, z } : null;
}

export function hangWeb(w: World, spider: Enemy, { x, z }: { x: number; z: number }): Web {
  const heading = spider.facing;
  const web: Web = { id: nextId(w), ownerId: spider.id, x, z, heading, age: 0, torn: -1, by: 'age', at: 0, blown: 1, held: [] };
  w.state.webs.push(web);
  emit(w, { type: 'webSpun', webId: web.id, enemyId: spider.id, x, z, heading });
  return web;
}

// --- Blades that stick in it ------------------------------------------------------

/** On its own way home, whatever the others are doing. */
function sendHome(w: World, blade: Blade): void {
  const { player } = w.state;
  blade.struck.length = 0;
  blade.delay = blade.lane = 0;
  startReturn(blade, player.x, player.z);
  setBladePhase(blade, 'recall');
}

/** Lets go of all it holds. Whoever tears it by hand has the blades fly at her. */
function letGo(w: World, web: Web, avenged: boolean): number {
  const spider = avenged ? findEnemy(w, web.ownerId) : undefined;
  let freed = 0;
  for (const id of web.held) {
    const blade = w.state.blades.find((other) => other.id === id);
    if (!blade || blade.phase !== 'snared') continue;
    freed++;
    const x = spider ? spider.x - blade.x : 0;
    const z = spider ? spider.z - blade.z : 0;
    const distance = length(x, z);
    if (!spider || !isAlive(spider) || distance < EPSILON || distance > RIDE.dart.range) {
      sendHome(w, blade);
      continue;
    }
    blade.struck.length = 0;
    setBladePhase(blade, 'dart');
    Object.assign(blade, { headX: x / distance, headZ: z / distance, flown: 0 });
  }
  web.held.length = 0;
  return freed;
}

function snare(w: World, web: Web, blade: Blade, share: number): void {
  const { x, y, z, px, py, pz } = blade;
  const size = Math.max(EPSILON, length(x - px, z - pz));
  const dirX = (x - px) / size;
  const dirZ = (z - pz) / size;
  moveTo(blade, px + (x - px) * share + dirX * PASSES, Math.max(0.35, py + (y - py) * share), pz + (z - pz) * share + dirZ * PASSES);
  blade.vx = blade.vy = blade.vz = 0;
  blade.markId = 0;
  setBladePhase(blade, 'snared');
  web.held.push(blade.id);
  emit(w, { type: 'snared', webId: web.id, bladeId: blade.id, x: blade.x, y: blade.y, z: blade.z, dirX, dirZ });
}

/** It hangs there and trembles, until the web is torn or it has worked itself loose. */
export function hangIn(w: World, blade: Blade): void {
  settleRoll(blade);
  if (blade.phaseTime < SPIDER.web.keeps) return;
  for (const { held } of w.state.webs) {
    const place = held.indexOf(blade.id);
    if (place >= 0) held.splice(place, 1);
  }
  sendHome(w, blade);
}

/** Whether this blade will stick in a web before it gets to somebody. Its reach is longer than a web is thick. */
export const isScreened = (w: World, blade: Blade, { x, z }: { x: number; z: number }): boolean =>
  blade.archetype !== 'slash' && blade.y <= HEIGHT && w.state.webs.some((web) => isHung(web) && web.held.length < SPIDER.web.holds && crossing(web, blade.px, blade.pz, x, z) !== null);

/** Every blade that flies: a sabre goes through, others stick, and one too many is more than it can bear. */
function catchBlades(w: World, web: Web): void {
  for (const blade of w.state.blades) {
    if (blade.phase !== 'flight' && blade.phase !== 'recall' && blade.phase !== 'dart') continue;
    const through = crossing(web, blade.px, blade.pz, blade.x, blade.z);
    if (!through || blade.py + (blade.y - blade.py) * through.share > HEIGHT) continue;
    // One that has just been set free is on its way to her.
    if (blade.phase === 'dart') tear(w, web, 'weight', through.at, through.blown);
    else if (blade.archetype === 'slash') tear(w, web, 'steel', through.at, through.blown);
    else if (web.held.length >= SPIDER.web.holds) tear(w, web, 'weight', through.at, through.blown);
    else {
      snare(w, web, blade, through.share);
      continue;
    }
    return;
  }
}

// --- Tearing ----------------------------------------------------------------------

/** `at`: metres from its middle. What he does himself is avenged by the blades that were in it. */
function tear(w: World, web: Web, by: WebCause, at = 0, blown: 1 | -1 = 1): void {
  Object.assign(web, { torn: 0, by, at: clamp(at, -HALF, HALF), blown });
  const freed = letGo(w, web, by === 'steel' || by === 'step' || by === 'body');
  const { heading, id: webId, x, z } = web;
  emit(w, { type: 'webTorn', webId, by, x, z, heading, at: web.at, blown, freed });
}

/** Which way a blow from this point goes through it. */
const wayFrom = ({ heading, x, z }: Web, fromX: number, fromZ: number): 1 | -1 => ((x - fromX) * Math.sin(heading) + (z - fromZ) * Math.cos(heading) >= 0 ? 1 : -1);

/** His katana cuts every web in its arc. */
export function cutWebs(w: World, facing: number, arc: Arc): void {
  const { player, webs } = w.state;
  for (const web of webs) {
    if (!isHung(web)) continue;
    const strand = STRANDS.find((share) => {
      const { x, z } = footOf(web, share * HALF);
      return within(arc, length(x - player.x, z - player.z), turnBetween(facing, Math.atan2(x - player.x, z - player.z)), GIRTH);
    });
    if (strand !== undefined) tear(w, web, 'steel', strand * HALF, wayFrom(web, player.x, player.z));
  }
}

/** One Flash goes through whatever hangs across its way. */
export function flashWebs(w: World): void {
  const { fromX, fromZ, toX, toZ } = w.state.player.issen;
  for (const web of w.state.webs) {
    const through = isHung(web) && crossing(web, fromX, fromZ, toX, toZ);
    if (through) tear(w, web, 'steel', through.at, through.blown);
  }
}

/** The closest strand he could cut from where he stands, unless it is behind him: what a slash is for that is meant for nobody. */
export function webInReach(w: World, reach: number, heading: number): { x: number; z: number } | null {
  const { player, webs } = w.state;
  let best: { x: number; z: number } | null = null;
  let nearest = reach;
  for (const web of webs) {
    if (!isHung(web)) continue;
    for (const share of STRANDS) {
      const foot = footOf(web, share * HALF);
      const distance = length(foot.x - player.x, foot.z - player.z);
      if (distance > nearest || Math.abs(turnBetween(heading, Math.atan2(foot.x - player.x, foot.z - player.z))) > BEHIND) continue;
      best = foot;
      nearest = distance;
    }
  }
  return best;
}

/** His other steel: crescents, the wheel, moons and ridges, and every heavy blow of his since event number `from`. */
function cutFromAfar(w: World, web: Web, from: number): boolean {
  for (const share of STRANDS) {
    const at = share * HALF;
    const foot = footOf(web, at);
    const heading = sweptBySteel(w, foot);
    let blown: 1 | -1 | 0 = heading === null ? 0 : Math.cos(heading - web.heading) >= 0 ? 1 : -1;
    for (let i = from; i < w.events.length && blown === 0; i++) {
      const event = w.events[i];
      const heavy = (event.type === 'groundImpact' && !event.hostile) || event.type === 'recallCleave' || event.type === 'myriadFall';
      if (heavy && length(foot.x - event.x, foot.z - event.z) <= event.radius) blown = wayFrom(web, event.x, event.z);
    }
    if (blown === 0) continue;
    tear(w, web, 'steel', at, blown);
    return true;
  }
  return false;
}

/** He dashes, rides or walks through it, and only at a walk does it cling to him. */
function walkThrough(w: World, web: Web): boolean {
  const { player } = w.state;
  const through = crossing(web, player.px, player.pz, player.x, player.z);
  if (!through) return false;
  tear(w, web, 'step', through.at, through.blown);
  if (player.action === 'dash' || player.action === 'ride' || player.action === 'issen' || isUnderWay(player)) return true;
  player.webbed = SPIDER.clings;
  emit(w, { type: 'webbed', x: player.x, z: player.z });
  return true;
}

/** Somebody he has sent flying ends up in it, and hangs there for a while. */
function wrap(w: World, web: Web): boolean {
  for (const enemy of w.state.enemies) {
    if (!enemy.surge || isAloft(enemy) || length(enemy.pushX, enemy.pushZ) < HURL.until) continue;
    const through = crossing(web, enemy.px, enemy.pz, enemy.x, enemy.z);
    if (!through) continue;
    enemy.pushX = enemy.pushZ = 0;
    enemy.surge = null;
    if (isAlive(enemy) && !isHeavy(enemy) && enemy.anim !== 'spawn') {
      interrupt(w, enemy, 'stagger', SPIDER.wraps);
      enemy.groundedLeft = Math.max(enemy.groundedLeft, HURL.rest);
    }
    tear(w, web, 'body', through.at, through.blown);
    return true;
  }
  return false;
}

// --- Every tick -------------------------------------------------------------------

/** Share of his pace that the silk leaves him. */
export const silkPace = (w: World) => (w.state.player.webbed > 0 ? SPIDER.pace : 1);

/** Lets time pass for them. A web outlives the one who spun it by nothing at all. */
export function ageWebs(w: World, foesMove: boolean): void {
  const { player, webs } = w.state;
  player.webbed = countDown(player.webbed);
  let kept = 0;
  for (const web of webs) {
    if (web.torn >= 0) web.torn += TICK;
    else {
      if (foesMove) web.age += TICK;
      const spider = findEnemy(w, web.ownerId);
      if (!spider || !isAlive(spider)) tear(w, web, 'widow');
      else if (web.age >= SPIDER.web.lasts) tear(w, web, 'age');
    }
    if (web.torn < SPIDER.web.sinks) webs[kept++] = web;
  }
  webs.length = kept;
}

/** One tick, after everything has moved, with all that has happened since event number `from`. */
export function updateWebs(w: World, from: number, foesMove: boolean): void {
  if (w.state.webs.length > 0) {
    for (const web of w.state.webs) {
      if (!isHung(web) || walkThrough(w, web) || wrap(w, web) || cutFromAfar(w, web, from)) continue;
      catchBlades(w, web);
    }
  }
  ageWebs(w, foesMove);
}
