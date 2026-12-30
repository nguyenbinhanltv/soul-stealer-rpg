/**
 * Vạn Cốt, ten thousand bones that nobody has buried, got up as one. He stands in
 * the pond up to his waist and never leaves that place: his hands and his jaws come
 * for the ronin instead. Each of them lies open to the sword once it has struck, and
 * the enemy is wherever that is. At all other times there is only his breast to go
 * for, high up, behind ribs that take the best part of every blow. In his second
 * phase he has the bones in the ground close round the ronin, three times.
 */
import { constrain } from '../arena';
import { ARENA, GIANT, OBSTACLES, PLAYER, TICK } from '../config';
import { Math } from '../exact';
import { covers, dropWarning, erase, fireBolt, inCircle, isDue, paint, sendShockwave } from '../hazards';
import { clamp, countDown, EPSILON, length, TAU, turnBetween, wholeTicks } from '../math';
import { turnsAside } from '../parry';
import { isRiding } from '../ride';
import { isUnderWay } from '../passing';
import type { GiantPart, TelegraphState } from '../types';
import { strikePlayer } from '../vitals';
import { emit, nextId, type Enemy, type World } from '../world';
import { crown, enterSecondPhase, pickAttack, regainPoise, type BossMind } from './boss';
import { animDone, finishAttack, hurtPlayer, release, setAnim, windUp } from './common';

type Choice = 'palm' | 'dig' | 'sweep' | 'clap' | 'gnaw' | 'spit';
const CHOICES: readonly Choice[] = ['palm', 'dig', 'sweep', 'clap', 'gnaw', 'spit'];

const { home: HOME, sweep: SWEEP, cage: CAGE, clap: CLAP, spit: MOUTH } = GIANT;

/** A hand comes down from above and lies where it fell. `track`: the share of the windup in which it still follows him. */
const PALM = { reach: 12.4, nearest: 3, radius: 2.6, windup: 1.2, again: 1, track: 0.52, harm: 1.05, open: 1.75, ring: { radius: 5.2, speed: 8, damage: 0.4 } };
/** It goes under and comes up claws first, anywhere in the pond. */
const DIG = { radius: 1.9, windup: 1.05, again: 0.88, track: 0.52, harm: 1, open: 1.45, margin: 1.1 };
/** From both sides at once. */
const CLASP = { reach: 10.6, nearest: 3.4, windup: 1.2, track: 0.6, harm: 1.25, open: 1.9 };
/** The jaws come down on whoever has come too close. */
const GNAW = { reach: 6.8, nearest: 3, radius: 2.1, windup: 0.9, track: 0.55, harm: 1.2, open: 1.45 };
/** Burning skulls, one after the other. They fly at `height`, whatever it looks like where they leave his mouth. */
const SPIT = { windup: 0.8, counts: [3, 5], height: 1, speed: 9.5, radius: 0.42, harm: 0.6, spread: 0.13, leads: 0.3, after: 0.5 };
const PRISON = { windup: 1.2, first: 0.15, tired: 1.7, rest: 17 };
/** Seconds that a blow takes to come to rest, and those of the roar. */
const LANDS = 0.25;
const ROAR_TIME = 1.6;
/** His second phase is this much quicker, and how many more of the same follow straight on. */
const HASTE = 1.18;
const ENCORES: Record<Choice, number> = { palm: 1, dig: 2, sweep: 1, clap: 0, gnaw: 0, spit: 0 };
/** Metres per second at which a hand is drawn back, high over everybody's head. */
const RETURNS = 26;
const LIFTED = 3;
/** Closer than this to his spine there is no room for anybody. */
export const SPINE = 1.3;
/** Where the enemy is during a sweep: that part of the arm which is closest to the ronin, but never so far in or out. */
const ALONG = [3, 1.2];
/** How thick the arm is, in metres to either side. */
const ARM = 0.45;

export interface GiantMind extends BossMind {
  who: 'giant';
  artRest: number;
  /** How many more of the same are to follow. */
  encores: number;
  /** Skulls or cages let loose so far. */
  shots: number;
  /** The side on which a sweep begins. */
  from: 1 | -1;
  /** What the cage around him threatens. */
  trap: TelegraphState | null;
  /** A moon sabre has cut into what lies there already. */
  pinned: boolean;
}

/** Whatever the place he was called to: he rises in his own. */
export function crownGiant(w: World, giant: Enemy): void {
  giant.mind = {
    who: 'giant',
    phase: 1,
    rest: 0.9,
    waited: CHOICES.map(() => 1),
    poise: 0,
    artRest: 0,
    encores: 0,
    shots: 0,
    from: 1,
    trap: null,
    pinned: false,
  };
  w.state.giant = { enemyId: giant.id, part: 'breast', side: w.rng.sign(), x: HOME.x, z: 0, along: 0, bearing: 0, pbearing: 0, cage: null };
  lay(w, giant, 'breast', HOME.x, HOME.z);
  giant.facing = 0;
  crown(w, giant, GIANT, GIANT.art);
}

const pace = (mind: GiantMind) => (mind.phase === 2 ? HASTE : 1);

/** Runs whatever he is doing. */
export function tickGiant(mind: GiantMind): void {
  regainPoise(mind);
  mind.artRest = countDown(mind.artRest);
}

/** From now on the enemy is this part of him, and lies here. */
function lay(w: World, giant: Enemy, part: GiantPart, x: number, z: number): void {
  const { giant: shown } = w.state;
  if (shown) shown.part = part;
  Object.assign(giant, { x, z, px: x, pz: z, y: 0, py: 0 }, GIANT.parts[part]);
}

/** His strength or his balance gives way, and his skull comes down on the rim of the stone. */
export function bow(w: World, giant: Enemy): void {
  const { aside, z } = GIANT.bows;
  const x = clamp(w.state.player.x * 0.4, -aside, aside);
  lay(w, giant, 'head', x, z);
  emit(w, { type: 'groundImpact', x, z, radius: 1.7, hostile: false });
}

/** Whether there is only his breast to go for: every hand is back. */
const isHome = (w: World, giant: Enemy) => w.state.giant?.part === 'breast' && giant.y === 0;

/** Whatever he is doing: where the enemy is, that nobody walks through his spine, and what becomes of a cage. */
export function standGiant(w: World, giant: Enemy): void {
  const { giant: shown } = w.state;
  if (!shown || shown.enemyId !== giant.id) return;
  giant.vx = giant.vz = giant.pushX = giant.pushZ = 0;
  if (giant.anim === 'stagger') {
    // A hand that is down stays there. Otherwise he falls forward.
    if (shown.part === 'breast' || giant.y > 0) bow(w, giant);
  } else if (giant.anim !== 'death' && giant.anim !== 'recover' && (giant.anim !== 'attack' || !STRIKES.has(giant.attack))) drawBack(w, giant);
  if (shown.part !== 'breast' || giant.y > 0) keepOff(w);
  tendCage(w, giant);
}

/** In these he lays something down, and the enemy with it. */
const STRIKES: ReadonlySet<Enemy['attack']> = new Set(['palm', 'dig', 'sweep', 'clap', 'gnaw']);

/** On the way home it is over everybody's head. */
function drawBack(w: World, giant: Enemy): void {
  if (isHome(w, giant)) return;
  const dx = HOME.x - giant.x;
  const dz = HOME.z - giant.z;
  const left = length(dx, dz);
  const step = RETURNS * TICK;
  if (left <= step) {
    lay(w, giant, 'breast', HOME.x, HOME.z);
    return;
  }
  giant.x += (dx / left) * step;
  giant.z += (dz / left) * step;
  giant.y = LIFTED;
}

/** The ronin slides round his spine, wherever the enemy is meanwhile. In a dash he is through before it matters. */
function keepOff(w: World): void {
  const { player } = w.state;
  const dx = player.x - HOME.x;
  const dz = player.z - HOME.z;
  const distance = length(dx, dz);
  const overlap = SPINE + PLAYER.radius - distance;
  if (overlap <= 0 || player.action === 'dash' || player.action === 'issen' || isUnderWay(player)) return;
  player.x += (distance > 0 ? dx / distance : 0) * overlap * 0.3;
  player.z += (distance > 0 ? dz / distance : 1) * overlap * 0.3;
  constrain(player, PLAYER.radius);
}

export function updateGiant(w: World, giant: Enemy, mind: GiantMind): void {
  if (mind.phase === 1 && giant.hp <= giant.maxHp / 2 && giant.anim !== 'attack') {
    dropWarning(w, giant);
    enterSecondPhase(w, mind);
    mind.artRest = 0;
    release(w, giant, 'roar', ROAR_TIME);
    return;
  }
  switch (giant.anim) {
    case 'windup':
      if (giant.animTime < giant.animDuration * tracks(giant)) aim(w, giant);
      if (animDone(giant)) strike(w, giant, mind);
      break;
    case 'attack':
      perform(w, giant, mind);
      break;
    case 'recover':
      if (animDone(giant)) rest(w, giant, mind);
      break;
    default:
      wait(w, giant, mind);
  }
}

function rest(w: World, giant: Enemy, mind: GiantMind): void {
  mind.rest = w.rng.range(0.6, 1.1) / (mind.phase === 2 ? 1.6 : 1);
  finishAttack(w, giant, 0);
}

function wait(w: World, giant: Enemy, mind: GiantMind): void {
  if (giant.anim !== 'idle') setAnim(giant, 'idle');
  mind.rest -= TICK;
  if (mind.rest > 0 || !isHome(w, giant)) return;
  const choice = choose(w, mind);
  mind.encores = choice !== 'art' && mind.phase === 2 ? ENCORES[choice] : 0;
  begin(w, giant, mind, choice, false);
}

// --- Choosing --------------------------------------------------------------------------

const weights = CHOICES.map(() => 0);

function choose(w: World, mind: GiantMind): Choice | 'art' {
  if (mind.phase === 2 && mind.artRest === 0) return 'art';
  const { x, z } = w.state.player;
  const away = length(x - HOME.x, z - HOME.z);
  const swept = length(x - HOME.x, z - SWEEP.z) < SWEEP.reach && Math.abs(Math.atan2(x - HOME.x, z - SWEEP.z)) < SWEEP.halfAngle;
  weights[0] = away < PALM.reach ? 1.2 : 0;
  weights[1] = away > 10.5 ? 1.5 : away > 5 ? 0.7 : 0.25;
  weights[2] = swept ? 1.1 : 0;
  weights[3] = away > CLASP.nearest && away < CLASP.reach ? 0.9 : 0;
  weights[4] = away < GNAW.reach ? 1.6 : 0;
  weights[5] = away > 8.5 ? 1 : 0.2;
  return CHOICES[pickAttack(w, weights, mind.waited)] ?? 'dig';
}

/** He uses the hand on whose side the ronin is. In front of him they take turns. */
function pickHand(w: World): void {
  const { giant: shown, player } = w.state;
  if (shown) shown.side = Math.abs(player.x - HOME.x) > 1.4 ? (player.x > HOME.x ? 1 : -1) : shown.side === 1 ? -1 : 1;
}

function begin(w: World, giant: Enemy, mind: GiantMind, choice: Choice | 'art', again: boolean): void {
  const { giant: shown } = w.state;
  if (!shown) return;
  giant.encore = again;
  mind.shots = 0;
  const seconds = (time: number) => wholeTicks(time / pace(mind));
  if (choice === 'sweep') {
    // Once across, and with the back of the same hand to where it came from.
    if (again) mind.from = mind.from === 1 ? -1 : 1;
    else shown.side = mind.from = w.rng.sign();
    shown.bearing = shown.pbearing = mind.from * SWEEP.halfAngle;
    const windup = seconds(again ? SWEEP.again : SWEEP.windup);
    windUp(w, giant, 'sweep', windup);
    giant.warning = paint(w, giant, 'sector', HOME.x, SWEEP.z, 0, SWEEP.reach, windup, SWEEP.halfAngle);
    return;
  }
  if (again) shown.side = shown.side === 1 ? -1 : 1;
  else pickHand(w);
  if (choice === 'art') {
    windUp(w, giant, 'art', seconds(PRISON.windup));
    mind.artRest = PRISON.rest;
    return;
  }
  if (choice === 'spit') {
    windUp(w, giant, 'spit', seconds(SPIT.windup));
    return;
  }
  const { windup, radius } = { palm: { windup: again ? PALM.again : PALM.windup, radius: PALM.radius }, dig: { windup: again ? DIG.again : DIG.windup, radius: DIG.radius }, clap: { windup: CLASP.windup, radius: CLAP.length }, gnaw: GNAW }[choice];
  const time = seconds(windup);
  windUp(w, giant, choice, time);
  giant.warning = paint(w, giant, choice === 'clap' ? 'line' : 'circle', shown.x, shown.z, 0, radius, time, Math.PI, choice === 'clap' ? CLAP.width : 0);
  aim(w, giant);
}

// --- Winding up --------------------------------------------------------------------------

const TRACKS: Partial<Record<Choice, number>> = { palm: PALM.track, dig: DIG.track, clap: CLASP.track, gnaw: GNAW.track };
const tracks = ({ attack }: Enemy) => TRACKS[attack as Choice] ?? 0;

/** Goes for the spot where the ronin stands, as near to it as it can get. */
function aim(w: World, giant: Enemy): void {
  const { giant: shown, player } = w.state;
  const { attack, warning } = giant;
  if (!shown || !warning) return;
  const dx = player.x - HOME.x;
  const dz = player.z - HOME.z;
  const distance = length(dx, dz);
  const dirX = distance > 0.01 ? dx / distance : 0;
  const dirZ = distance > 0.01 ? dz / distance : 1;
  let away = distance;
  if (attack === 'palm') away = clamp(distance, PALM.nearest, PALM.reach);
  else if (attack === 'clap') away = clamp(distance, CLASP.nearest, CLASP.reach);
  else if (attack === 'gnaw') away = clamp(distance, GNAW.nearest, GNAW.reach);
  let x = HOME.x + dirX * away;
  let z = HOME.z + dirZ * away;
  // Nothing comes out of the shore.
  const out = length(x, z) / (ARENA.radius - DIG.margin);
  if (out > 1) {
    x /= out;
    z /= out;
  }
  shown.x = x;
  shown.z = z;
  if (attack === 'clap') {
    // Straight across his way, so that there is one way out: to or fro.
    shown.along = Math.atan2(dirX, dirZ) + Math.PI / 2;
    warning.facing = shown.along;
    warning.x = x - Math.sin(shown.along) * (CLAP.length / 2);
    warning.z = z - Math.cos(shown.along) * (CLAP.length / 2);
    return;
  }
  warning.x = x;
  warning.z = z;
}

// --- Attacking -----------------------------------------------------------------------------

/** What he has raised comes down. */
function strike(w: World, giant: Enemy, mind: GiantMind): void {
  const { giant: shown } = w.state;
  if (!shown) return;
  const { attack, warning } = giant;
  const caught = warning !== null && covers(w, warning);
  const { x, z } = shown;
  switch (attack) {
    case 'palm':
      dropWarning(w, giant);
      lay(w, giant, 'hand', x, z);
      release(w, giant, 'palm', LANDS);
      emit(w, { type: 'groundImpact', x, z, radius: PALM.radius, hostile: true });
      if (caught) hurtPlayer(w, giant, PALM.harm);
      sendShockwave(w, x, z, PALM.ring.radius, PALM.ring.speed, { by: giant.kind, damage: giant.damage * PALM.ring.damage });
      break;
    case 'dig':
      dropWarning(w, giant);
      lay(w, giant, 'hand', x, z);
      release(w, giant, 'dig', LANDS);
      emit(w, { type: 'splash', x, z, up: true, size: 1.7 });
      if (caught) hurtPlayer(w, giant, DIG.harm);
      break;
    case 'clap':
      dropWarning(w, giant);
      lay(w, giant, 'palms', x, z);
      release(w, giant, 'clap', LANDS);
      emit(w, { type: 'groundImpact', x, z, radius: 1.9, hostile: true });
      if (caught) hurtPlayer(w, giant, CLASP.harm);
      break;
    case 'gnaw':
      dropWarning(w, giant);
      lay(w, giant, 'head', x, z);
      release(w, giant, 'gnaw', LANDS);
      emit(w, { type: 'groundImpact', x, z, radius: 1.6, hostile: true });
      if (caught) hurtPlayer(w, giant, GNAW.harm);
      break;
    case 'sweep': {
      // The fan stays painted until the arm has been through all of it.
      const { x: armX, z: armZ } = armBeside(w, shown.bearing);
      lay(w, giant, 'hand', armX, armZ);
      release(w, giant, 'sweep', wholeTicks(SWEEP.time));
      break;
    }
    case 'spit':
      release(w, giant, 'spit', (SPIT.counts[mind.phase - 1] - 1) * MOUTH.every + MOUTH.after);
      break;
    default:
      release(w, giant, 'art', PRISON.first + (CAGE.count - 1) * CAGE.every + CAGE.closes + 0.15);
  }
}

function perform(w: World, giant: Enemy, mind: GiantMind): void {
  switch (giant.attack) {
    case 'palm':
      if (animDone(giant)) follow(w, giant, mind, PALM.open);
      break;
    case 'dig':
      if (animDone(giant)) follow(w, giant, mind, DIG.open);
      break;
    case 'clap':
      if (animDone(giant)) follow(w, giant, mind, CLASP.open);
      break;
    case 'gnaw':
      if (animDone(giant)) follow(w, giant, mind, GNAW.open);
      break;
    case 'sweep':
      swing(w, giant, mind);
      break;
    case 'spit':
      spit(w, giant, mind);
      if (animDone(giant)) setAnim(giant, 'recover', SPIT.after);
      break;
    case 'art':
      if (mind.shots < CAGE.count && giant.animTime + TICK / 2 >= PRISON.first + mind.shots * CAGE.every) raiseCage(w, giant, mind);
      if (!animDone(giant)) break;
      // He has given all he had, and lies there with his chin on the stone.
      bow(w, giant);
      lieOpen(giant, mind, PRISON.tired);
      break;
    default:
      if (animDone(giant)) rest(w, giant, mind);
  }
}

/** In a rage one blow brings the next. Only the last of them stays open. */
function follow(w: World, giant: Enemy, mind: GiantMind, open: number): void {
  // It may have cost him his balance.
  if (giant.anim !== 'attack') return;
  if (mind.encores > 0) {
    mind.encores--;
    begin(w, giant, mind, giant.attack as Choice, true);
  } else lieOpen(giant, mind, open);
}

/** Whatever he has laid down stays there for so long. */
function lieOpen(giant: Enemy, mind: GiantMind, seconds: number): void {
  mind.pinned = false;
  setAnim(giant, 'recover', seconds);
}

/** That part of the arm which is next to him. */
function armBeside(w: World, bearing: number): { x: number; z: number } {
  const { player } = w.state;
  const away = clamp(length(player.x - HOME.x, player.z - SWEEP.z), ALONG[0], SWEEP.reach - ALONG[1]);
  return { x: HOME.x + Math.sin(bearing) * away, z: SWEEP.z + Math.cos(bearing) * away };
}

/** The heading of the arm at a share of the way, 0 to 1. It is quickest at the end. */
const bearingAt = (mind: GiantMind, t: number) => mind.from * SWEEP.halfAngle * (1 - 2 * Math.pow(t, SWEEP.gathers));

/** Seconds until the arm is upon him, once it has set off; Infinity if it has passed. */
export function sweepsBy(w: World, giant: Enemy): number {
  const { mind } = giant;
  if (mind?.who !== 'giant') return Infinity;
  const { player } = w.state;
  const share = 0.5 - (Math.atan2(player.x - HOME.x, player.z - SWEEP.z) * mind.from) / (2 * SWEEP.halfAngle);
  const at = Math.pow(clamp(share, 0, 1), 1 / SWEEP.gathers) * SWEEP.time;
  const gone = giant.anim === 'attack' ? giant.animTime : 0;
  return at < gone - TICK ? Infinity : Math.max(0, at - gone);
}

/** Like the hand of a clock. It strikes whoever it passes, unless he goes through it, over it, or stops it with his sword. */
function swing(w: World, giant: Enemy, mind: GiantMind): void {
  const { giant: shown, player } = w.state;
  const { warning } = giant;
  if (!shown) return;
  shown.bearing = bearingAt(mind, Math.min(1, giant.animTime / giant.animDuration));
  const { x, z } = armBeside(w, shown.bearing);
  giant.x = x;
  giant.z = z;
  const dx = player.x - HOME.x;
  const dz = player.z - SWEEP.z;
  const ahead = turnBetween(shown.bearing, Math.atan2(dx, dz)) * -mind.from;
  if (!giant.struck && warning && covers(w, warning) && ahead <= ARM / Math.max(1, length(dx, dz))) {
    giant.struck = true;
    if (!isRiding(player)) {
      if (player.dodgeLeft === 0 && turnsAside(w, giant)) {
        halt(w, giant, mind);
        return;
      }
      const way = -mind.from;
      strikePlayer(w, giant.kind, giant.damage * SWEEP.harm, Math.cos(shown.bearing) * way, -Math.sin(shown.bearing) * way);
    }
  }
  if (!animDone(giant)) return;
  dropWarning(w, giant);
  if (mind.encores === 0) lay(w, giant, 'hand', HOME.x + Math.sin(shown.bearing) * SWEEP.rests, SWEEP.z + Math.cos(shown.bearing) * SWEEP.rests);
  follow(w, giant, mind, SWEEP.open);
}

/** His arm has met something that does not give way, and lies where it was stopped. */
function halt(w: World, giant: Enemy, mind: GiantMind): void {
  if (giant.anim !== 'attack') return;
  dropWarning(w, giant);
  lieOpen(giant, mind, SWEEP.open + SWEEP.stopped);
}

/** One skull after the other, to where he is about to be, a little to either side by turns. */
function spit(w: World, giant: Enemy, mind: GiantMind): void {
  if (mind.shots >= SPIT.counts[mind.phase - 1] || giant.animTime + TICK / 2 < mind.shots * MOUTH.every) return;
  const { player } = w.state;
  const dx = player.x + player.vx * SPIT.leads - HOME.x;
  const dz = player.z + player.vz * SPIT.leads - MOUTH.z;
  const off = mind.shots === 0 ? 0 : (mind.shots % 2 === 1 ? 1 : -1) * SPIT.spread;
  fireBolt(w, giant, 'skull', HOME.x, SPIT.height, MOUTH.z, Math.atan2(dx, dz) + off, SPIT.speed, SPIT.radius, giant.damage * SPIT.harm);
  emit(w, { type: 'shoot', x: HOME.x, y: SPIT.height, z: MOUTH.z, kind: 'skull' });
  mind.shots++;
}

// --- Bạch Cốt Lao -----------------------------------------------------------------------------

/** Room to be left beside whatever stands on the way out. */
const PASSES = 0.35;

/** Whether the way out from (x, z) leads somewhere, and not against the shore, a lantern or his own bones. */
function leadsOut(x: number, z: number, heading: number): boolean {
  const reach = CAGE.radius + 1;
  const dirX = Math.sin(heading);
  const dirZ = Math.cos(heading);
  if (length(x + dirX * reach, z + dirZ * reach) > ARENA.radius - PLAYER.radius - 0.4) return false;
  const isClear = (at: { x: number; z: number }, radius: number) => {
    const along = Math.min(reach, (at.x - x) * dirX + (at.z - z) * dirZ);
    // Whatever is behind him already is in nobody's way.
    return along <= 0 || length(x + dirX * along - at.x, z + dirZ * along - at.z) > radius + PLAYER.radius + PASSES;
  };
  return isClear(HOME, SPINE) && OBSTACLES.every((stone) => isClear(stone, stone.radius));
}

/** Ribs come out of the ground all round him, but for one gap. */
function raiseCage(w: World, giant: Enemy, mind: GiantMind): void {
  const { giant: shown, player } = w.state;
  mind.shots++;
  if (!shown) return;
  const { x, z } = player;
  const { radius, closes } = CAGE;
  let gap = w.rng.range(0, TAU);
  // Tried all round, a golden angle at a time. If all else fails it is on the side of the middle.
  for (let i = 0; !leadsOut(x, z, gap); i++) {
    gap += 2.39996;
    if (i < 24) continue;
    gap = Math.atan2(-x, -z);
    break;
  }
  mind.trap = paint(w, giant, 'circle', x, z, 0, radius, closes);
  shown.cage = { id: nextId(w), x, z, radius, gap, time: 0, closes };
  emit(w, { type: 'cageRise', x, z, radius, gap, closes });
}

/** Whether somebody at this heading from the middle of a cage stands in front of its gap. */
export const isAtGap = ({ gap }: { gap: number }, heading: number) => Math.abs(turnBetween(gap, heading)) < CAGE.gap;

function tendCage(w: World, giant: Enemy): void {
  const { giant: shown, player } = w.state;
  const { mind } = giant;
  if (!shown?.cage || mind?.who !== 'giant') return;
  const { cage } = shown;
  const { trap } = mind;
  if (!trap || giant.anim !== 'attack' || giant.attack !== 'art') {
    // Without him they are only bones.
    if (trap) erase(w, trap);
    mind.trap = shown.cage = null;
    emit(w, { type: 'cageFall', x: cage.x, z: cage.z, radius: cage.radius });
    return;
  }
  cage.time = trap.time;
  if (isDue(trap)) {
    const caught = inCircle(w, cage.x, cage.z, cage.radius);
    erase(w, trap);
    mind.trap = shown.cage = null;
    emit(w, { type: 'cageShut', x: cage.x, z: cage.z, radius: cage.radius, caught });
    if (caught) strikePlayer(w, giant.kind, giant.damage * CAGE.harm, cage.x - player.x, cage.z - player.z);
    return;
  }
  if (cage.time > CAGE.rises - EPSILON) confine(w, cage);
}

/** Nobody walks through a row of ribs. Whoever dashes, or comes on the back of a blade, slips between them. */
function confine(w: World, cage: { x: number; z: number; radius: number; gap: number }): void {
  const { player } = w.state;
  if (player.action === 'dash' || player.action === 'issen' || isUnderWay(player) || isRiding(player)) return;
  const dx = player.x - cage.x;
  const dz = player.z - cage.z;
  const away = length(dx, dz);
  const room = PLAYER.radius + CAGE.thick;
  if (Math.abs(away - cage.radius) >= room || isAtGap(cage, Math.atan2(dx, dz))) return;
  // From the side he is on he slides along them.
  const side = away < cage.radius ? 1 : -1;
  const nx = (dx / away) * side;
  const nz = (dz / away) * side;
  const stays = cage.radius * side - room;
  player.x = cage.x + nx * stays;
  player.z = cage.z + nz * stays;
  const into = player.vx * nx + player.vz * nz;
  if (into > 0) {
    player.vx -= nx * into;
    player.vz -= nz * into;
  }
  constrain(player, PLAYER.radius);
}

/** A moon sabre goes through what holds the bones of a hand together, so that it cannot be drawn back at once. Returns whether there was anything to cut. */
export function pin(w: World, giant: Enemy): boolean {
  const { mind } = giant;
  if (mind?.who !== 'giant' || mind.pinned || giant.anim !== 'recover' || w.state.giant?.part === 'breast') return false;
  mind.pinned = true;
  giant.animDuration += GIANT.pinned;
  return true;
}

/** How much of a blow gets through to him. */
export const throughRibs = (w: World, enemy: Enemy) => (enemy.kind === 'giant' && w.state.giant?.part === 'breast' ? GIANT.through : 1);
