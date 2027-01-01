/**
 * What the four skills of the fist fighter do. Nothing flies for him. His hits gather a wind that pays for Địa Chấn, every hit with a
 * skill opens Liên Hoàn for a while, and souls make him stronger where others get a blade. All numbers are in fistTable.ts.
 */
import { inArc, kneelingLord, strike } from './blows';
import { isBonded } from './bonds';
import { callingOf } from './callings';
import type { Arc } from './callings/calling';
import { BOUND, GIFTS, isBoss, LAST, SWORN, TICK } from './config';
import { holdOut, shakePoise } from './enemies/boss';
import { isAlive, isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { dredge } from './enemies/mada';
import { Math } from './exact';
import { FIST, LAST_BLOW, STAGES } from './fistTable';
import type { Force } from './force';
import { countDown, EPSILON, length, turnBetween } from './math';
import { sweepPlace } from './sweep';
import { turnBolts } from './turning';
import type { BladeArchetype, ChainId, FistSkill, FistState, Opener, PlayerInput, PlayerState, Refusal, SimState } from './types';
import { healPlayer, setAction } from './vitals';
import { isSworn, strengthen } from './vows';
import { emit, findEnemy, type Enemy, type World } from './world';

/** The page asks some of this as well, and it has no more than the state. */
type Shown = { readonly state: Readonly<SimState> };

const ENDS: Readonly<Record<Opener, ChainId>> = { thunder: 'chain_thrust', ward_out: 'chain_push', quake: 'chain_whirl' };
/** What a run begins with. */
export const freshFist = (): FistState => ({ blows: 0, force: 0, thunderLeft: 0, wardLeft: 0, ward: null, out: 0, rolls: [], quakes: [], link: null, chainBuffer: 0, preyId: 0, dirX: 0, dirZ: 1, way: 0 });

// --- What he is doing -------------------------------------------------------------------

/** How many ticks ago it began. */
const frameOf = ({ actionTime }: Readonly<PlayerState>) => Math.round(actionTime / TICK);
const isChain = (action: string): action is ChainId => action in FIST.chain.ends;
/** The last blow of Liên Hoàn has met somebody. */
export const hasEnded = ({ skill, stage, count }: { skill: string; stage: number; count: number }) => isChain(skill) && stage === LAST_BLOW && count > 0;

/** A dash has to wait until the skill has done its work. */
export function isRooted(w: World): boolean {
  const { player } = w.state;
  const frame = frameOf(player);
  if (player.action === 'ward_out') return frame < FIST.out.frees;
  if (player.action === 'quake') return frame < FIST.quake.frees;
  return isChain(player.action) && frame < FIST.chain.frees;
}

/** With his hands free, or with a blow behind him that has landed. */
const isFree = ({ action, slashLanded }: World['state']['player']) => action === 'idle' || action === 'run' || (action === 'slash' && slashLanded);
const steers = ({ moveX, moveZ }: PlayerInput) => length(moveX, moveZ) > 0.1;
/** What the souls have made of his strength. */
export function inward(w: World): number {
  return Math.pow(1 + FIST.force.gains, w.state.fist?.force ?? 0);
}

/** Seconds from one Thốn Lôi to the next, and from one Hộ Thể to the next. */
const swift = (w: Shown) => (isSworn(w, 'frail') ? SWORN.frail.cooldown : 1);
export const thunderRests = (w: Shown) => FIST.thunder.rests * TICK * (1 - GIFTS.twinforce.haste * Math.max(0, w.state.blessings.twinforce - 1)) * swift(w);
export const wardRests = (w: Shown) => FIST.ward.rests * TICK * swift(w);
/** Frames for which a ward stands that has taken so many blows, from the press on. */
export const wardLasts = (notches: number) => FIST.ward.stands + Math.min(FIST.ward.longest, FIST.ward.keeps + FIST.ward.more * notches);

/** Tells the page how far a skill has come. */
function tell(w: World, skill: FistSkill, stage: number, reach: number, family: BladeArchetype, count = 0): void {
  const { x, z, slashFacing } = w.state.player;
  emit(w, { type: 'act', skill, stage, x, z, toX: x + Math.sin(slashFacing) * reach, toZ: z + Math.cos(slashFacing) * reach, facing: slashFacing, family, count });
}
const refuse = (w: World, slot: 'q' | 'e' | 'r' | 'f', reason: Refusal) => emit(w, { type: 'refused', slot, reason });

// --- Whom he means -----------------------------------------------------------------------

/** The nearest one within so many metres, but nobody he steers away from. The one he has picked comes first, and doors come last. */
function preyOf(w: World, input: PlayerInput, reach: number): Enemy | null {
  const { player, enemies, lockId } = w.state;
  const heading = Math.atan2(input.moveX, input.moveZ);
  let best: Enemy | null = null;
  let closest = Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy)) continue;
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const gap = length(dx, dz) - enemy.radius;
    if (gap > reach || (steers(input) && gap > EPSILON && Math.abs(turnBetween(heading, Math.atan2(dx, dz))) > FIST.cone)) continue;
    const score = gap + (isBarred(enemy) ? reach : 0) - (w.volley.manualLock && enemy.id === lockId ? FIST.picked : 0);
    if (score >= closest) continue;
    best = enemy;
    closest = score;
  }
  return best;
}
/** Turns him to whoever this is for, else the way he steers. */
function turnTo(w: World, input: PlayerInput, prey: { x: number; z: number } | null): void {
  const { player } = w.state;
  if (prey) player.slashFacing = Math.atan2(prey.x - player.x, prey.z - player.z);
  else player.slashFacing = steers(input) ? Math.atan2(input.moveX, input.moveZ) : player.facing;
}
// --- Blows ------------------------------------------------------------------------------

/** What hits are worth: so much for the first of them, and a share of it for each of the others. */
function gather(w: World, fist: FistState, each: number, count = 1): void {
  if (count === 0) return;
  const before = fist.blows;
  fist.blows = Math.min(FIST.full, before + each * (1 + FIST.gains.more * (count - 1)));
  if (fist.blows === FIST.full && before < FIST.full) emit(w, { type: 'blowsFull' });
}
/** A blow of the three has met so many. */
export function meet(w: World, count: number): void {
  const { fist, player } = w.state;
  if (fist) gather(w, fist, player.combo === 2 ? FIST.gains.last : FIST.gains.cut, count);
}
/** One of these skills has met somebody, so Liên Hoàn can follow it. */
function open(fist: FistState, by: Opener): void {
  fist.link = { by, left: FIST.chain.window };
}

/** The ground breaks under everybody around there. */
function breakGround(w: World, x: number, z: number, reach: number, blow: Force): number {
  dredge(w, x, z, reach);
  const count = strike(w, inArc(w, x, z, 0, { range: reach, halfAngle: Math.PI, halfWidth: 0 }), blow, x, z);
  emit(w, { type: 'groundImpact', x, z, radius: reach, hostile: false });
  return count;
}

// --- Every tick -------------------------------------------------------------------------

/** Asked before anything else on every tick: his clocks run on. */
export function tend({ state }: World): void {
  const { fist } = state;
  if (!fist) return;
  fist.thunderLeft = countDown(fist.thunderLeft);
  fist.wardLeft = countDown(fist.wardLeft);
  fist.chainBuffer = countDown(fist.chainBuffer);
  if (fist.link && --fist.link.left <= 0) fist.link = null;
  for (const roll of fist.rolls) roll.age++;
  for (const quake of fist.quakes) quake.age++;
  if (!fist.ward) return;
  fist.ward.age++;
  if (fist.ward.struck >= 0) fist.ward.struck++;
}

// --- Thốn Lôi ---------------------------------------------------------------------------

/** The key is down, or was a moment ago. Until he strikes he turns to whoever it is for. */
export function tryThunder(w: World, input: PlayerInput): void {
  const { player, fist, phase } = w.state;
  if (!fist) return;
  const { lasts, reach, strikes } = FIST.thunder;
  if (player.action === 'thunder' && frameOf(player) <= strikes) {
    const prey = findEnemy(w, fist.preyId);
    if (prey && isHittable(prey) && length(prey.x - player.x, prey.z - player.z) > 0.3) turnTo(w, input, prey);
  }
  if (player.thrustBuffer <= 0) return;
  if (input.thrust && fist.ward) refuse(w, 'q', 'held');
  if (fist.thunderLeft > 0 || player.heldBy !== 0 || phase !== 'playing' || !isFree(player)) return;
  const prey = preyOf(w, input, reach);
  player.thrustBuffer = 0;
  fist.thunderLeft = thunderRests(w);
  fist.preyId = prey?.id ?? 0;
  turnTo(w, input, prey);
  setAction(player, 'thunder', lasts * TICK);
  tell(w, 'thunder', STAGES.thunder.begins, reach, 'pierce');
}

/** What either of its blows is worth, and with Hồi Kình he has it again at once if somebody has fallen to it. */
function reap(w: World, fist: FistState, foes: readonly Enemy[], count: number): void {
  if (count === 0) return;
  gather(w, fist, FIST.gains.skill, count);
  open(fist, 'thunder');
  if (w.state.blessings.twinforce > 0 && foes.some(({ hp }) => hp <= 0)) fist.thunderLeft = 0;
}

/** One blow straight through everybody on the way. The thunder clings to the first of them, or waits where the blow ends. */
export function drive(w: World): void {
  const { player, fist } = w.state;
  const { blow, half, reach, strikes } = FIST.thunder;
  if (!fist || player.action !== 'thunder' || frameOf(player) !== strikes) return;
  const { x, z, slashFacing } = player;
  const arc = { range: reach, halfAngle: 0, halfWidth: half };
  const foes = inArc(w, x, z, slashFacing, arc);
  const gapTo = (enemy: Enemy) => length(enemy.x - x, enemy.z - z) - enemy.radius;
  const first = foes.reduce<Enemy | null>((best, enemy) => (best && gapTo(best) <= gapTo(enemy) ? best : enemy), null);
  const at = { x: first?.x ?? x + Math.sin(slashFacing) * reach, z: first?.z ?? z + Math.cos(slashFacing) * reach };
  const count = strike(w, foes, blow, x, z);
  reap(w, fist, foes, count);
  fist.rolls.push({ ...at, foe: first?.id ?? 0, age: 0 });
  sweepPlace(w, slashFacing, arc);
  emit(w, { type: 'act', skill: 'thunder', stage: STAGES.thunder.strikes, x, z, toX: at.x, toZ: at.z, facing: slashFacing, family: 'pierce', count });
}

/** Tells the page of the place where it comes down, or would have. */
const rumble = (w: World, { x, z }: { x: number; z: number }, stage: number, count = 0) => emit(w, { type: 'act', skill: 'thunder', stage, x, z, toX: x, toZ: z, facing: 0, family: 'crush', count });

/** It goes where that one goes, and a moment later it comes down on everybody around. */
function thunder(w: World, fist: FistState): void {
  if (fist.rolls.length === 0) return;
  const { after, echo, radius } = FIST.thunder;
  for (const roll of fist.rolls) {
    const foe = findEnemy(w, roll.foe);
    if (foe && isAlive(foe)) Object.assign(roll, { x: foe.x, z: foe.z });
    if (roll.age < echo) continue;
    dredge(w, roll.x, roll.z, radius);
    const foes = inArc(w, roll.x, roll.z, 0, { range: radius, halfAngle: Math.PI, halfWidth: 0 });
    const count = strike(w, foes, after, roll.x, roll.z);
    reap(w, fist, foes, count);
    rumble(w, roll, STAGES.thunder.answers, count);
    if (isBonded(w.state.blessings, 'upheaval')) heave(w, roll);
  }
  fist.rolls = fist.rolls.filter(({ age }) => age < echo);
}
/** Chấn Kình. It feeds nothing and answers nothing. */
function heave(w: World, { x, z }: { x: number; z: number }): void {
  const { power, reach } = BOUND.upheaval;
  const count = breakGround(w, x, z, reach, { ...FIST.quake.after, power });
  emit(w, { type: 'act', skill: 'quake', stage: STAGES.quake.answers, x, z, toX: x, toZ: z, facing: 0, family: 'crush', count });
}

// --- Hộ Thể -----------------------------------------------------------------------------

/** Both arms are up, and stop whatever comes from in front of him. */
export function isStanding({ state: { player, fist } }: World): boolean {
  return !!fist?.ward && player.action === 'ward' && fist.ward.age >= FIST.ward.stands;
}

export function tryWard(w: World, input: PlayerInput): void {
  const { player, fist, phase } = w.state;
  if (!fist) return;
  const { ward } = fist;
  if (ward) {
    // Too early, the press waits for the first moment in which he can let go.
    if (input.volley) ward.over = true;
    player.volleyBuffer = 0;
    if (ward.age === FIST.ward.stands) tell(w, 'ward', STAGES.ward.stands, 0, 'crush');
    if (ward.over && isStanding(w)) letGo(w, input, fist, ward.notches);
    return;
  }
  if (player.volleyBuffer <= 0 || fist.wardLeft > 0 || player.heldBy !== 0 || phase !== 'playing' || !isFree(player)) return;
  player.volleyBuffer = 0;
  fist.wardLeft = wardRests(w);
  fist.ward = { age: 0, notches: 0, struck: -1, over: false };
  turnTo(w, input, preyOf(w, input, FIST.ward.looks));
  player.facing = player.facing + turnBetween(player.facing, player.slashFacing);
  setAction(player, 'ward');
  tell(w, 'ward', STAGES.ward.begins, 0, 'crush');
}

function letGo(w: World, input: PlayerInput, fist: FistState, notches: number): void {
  const { player } = w.state;
  const { lasts, reach } = FIST.out;
  fist.ward = null;
  fist.out = notches;
  turnTo(w, input, preyOf(w, input, reach[FIST.ward.most]));
  setAction(player, 'ward_out', lasts * TICK);
  tell(w, 'ward_out', STAGES.ward_out.begins, reach[notches], 'crush');
}

/** It is gone, with all it has taken. */
function lose(w: World, fist: FistState): void {
  if (!fist.ward) return;
  fist.ward = null;
  if (w.state.player.action === 'ward') setAction(w.state.player, 'idle');
  tell(w, 'ward', STAGES.ward.gone, 0, 'crush');
}

/** All that it has taken goes out in front of him, and fire with it. */
export function burst(w: World): void {
  const { player, fist } = w.state;
  if (!fist || player.action !== 'ward_out' || frameOf(player) !== FIST.out.lands) return;
  const { blows, half, reach } = FIST.out;
  const arc = { range: reach[fist.out], halfAngle: half[fist.out], halfWidth: 0 };
  const facing = player.slashFacing;
  const count = strike(w, inArc(w, player.x, player.z, facing, arc), blows[fist.out], player.x, player.z);
  gather(w, fist, FIST.gains.skill, count);
  if (count > 0) open(fist, 'ward_out');
  turnBolts(w, facing, arc.range, arc.halfAngle);
  sweepPlace(w, facing, arc);
  tell(w, 'ward_out', STAGES.ward_out.opens, arc.range, 'crush', count);
}

/** One blow more is in his arms. */
export function bearBlow(w: World): void {
  const { player, fist } = w.state;
  if (!fist?.ward) return;
  const { most, cover, gains } = FIST.ward;
  const { ward } = fist;
  ward.notches = Math.min(most, ward.notches + 1);
  ward.struck = 0;
  ward.over ||= ward.notches === most;
  // One attack is one blow.
  player.invulnLeft = Math.max(player.invulnLeft, cover * TICK);
  gather(w, fist, gains);
  tell(w, 'ward', STAGES.ward.stands + ward.notches, 0, 'crush');
}

/** Something comes along this unit vector. Returns whether it meets his arms, and not his back. */
export function stopsBlow(w: World, dirX: number, dirZ: number): boolean {
  const { facing } = w.state.player;
  if (!isStanding(w) || -(Math.sin(facing) * dirX + Math.cos(facing) * dirZ) < -0.02) return false;
  bearBlow(w);
  return true;
}
/** Somebody's blow is about to land. A lord loses some of his balance over it. */
export function stopsFoe(w: World, enemy: Enemy): boolean {
  const { player } = w.state;
  if (player.invulnLeft > 0 || w.invulnerable) return false;
  const away = Math.max(EPSILON, length(player.x - enemy.x, player.z - enemy.z));
  const { attack } = enemy;
  if (!stopsBlow(w, (player.x - enemy.x) / away, (player.z - enemy.z) / away)) return false;
  if (isBoss(enemy) && attack) shakePoise(w, enemy, callingOf(w).posture.answered[attack] ?? 0);
  return true;
}

// --- Địa Chấn ---------------------------------------------------------------------------

export function tryQuake(w: World, input: PlayerInput): void {
  const { player, fist, phase } = w.state;
  if (!fist) return;
  if (input.wheel && fist.ward) refuse(w, 'r', 'held');
  else if (input.wheel && fist.blows < FIST.full && player.action !== 'quake') refuse(w, 'r', 'blows');
  // Hands that hold him do not keep him from it: it throws whoever they belong to out of the water.
  if (player.wheelBuffer <= 0 || fist.blows < FIST.full || phase !== 'playing' || !isFree(player)) return;
  player.wheelBuffer = 0;
  player.slashFacing = player.facing;
  setAction(player, 'quake', FIST.quake.lasts * TICK);
  tell(w, 'quake', STAGES.quake.begins, 0, 'crush');
}

export function strikeGround(w: World): void {
  const { player, fist, blessings } = w.state;
  const { lands, first, reach } = FIST.quake;
  if (!fist || player.action !== 'quake' || frameOf(player) !== lands) return;
  const { x, z } = player;
  fist.blows = 0;
  const count = breakGround(w, x, z, reach, first);
  if (count > 0) open(fist, 'quake');
  sweepPlace(w, player.slashFacing, { range: reach, halfAngle: Math.PI, halfWidth: 0 });
  fist.quakes.push({ x, z, age: 0, left: 1 + GIFTS.aftershock.more * blessings.aftershock });
  tell(w, 'quake', STAGES.quake.strikes, 0, 'crush', count);
}

/** It beats like a far drum, and then it answers, once or more often. */
function answer(w: World, fist: FistState): void {
  const { beats, answers, again, after } = FIST.quake;
  const { every, share } = GIFTS.aftershock;
  for (const quake of fist.quakes) {
    const { x, z, age } = quake;
    const said = (stage: number, count = 0) => emit(w, { type: 'act', skill: 'quake', stage, x, z, toX: x, toZ: z, facing: 0, family: 'crush', count });
    const beat = (beats as readonly number[]).indexOf(age);
    if (beat >= 0) said(STAGES.quake.first + beat);
    if (age < answers || (age - answers) % every !== 0) continue;
    quake.left--;
    const count = breakGround(w, x, z, again, age === answers ? after : { ...after, power: after.power * share });
    if (count > 0 && !fist.link) open(fist, 'quake');
    said(STAGES.quake.answers, count);
  }
  fist.quakes = fist.quakes.filter(({ left }) => left > 0);
}

// --- Liên Hoàn --------------------------------------------------------------------------

/** What it would end with now, or null if it cannot follow anything. */
export function endingOf(w: Shown): ChainId | null {
  const { fist } = w.state;
  if (fist?.link) return ENDS[fist.link.by];
  return kneelingLord(w) ? 'chain_thrust' : null;
}

export function tryChain(w: World, input: PlayerInput): void {
  const { player, fist, phase } = w.state;
  if (!fist) return;
  if (input.chain) fist.chainBuffer = 0.2;
  if (fist.chainBuffer <= 0) return;
  const ending = endingOf(w);
  if (input.chain && (fist.ward || !ending)) refuse(w, 'f', fist.ward ? 'held' : 'hit');
  if (!ending || player.heldBy !== 0 || phase !== 'playing' || !isFree(player)) return;
  const { arc } = FIST.chain.ends[ending];
  const lord = kneelingLord(w);
  fist.chainBuffer = 0;
  // Broken off or not, it takes another hit to open it again.
  fist.link = null;
  turnTo(w, input, lord ?? preyOf(w, input, arc.range));
  fist.way = 0;
  if (lord) {
    fist.preyId = lord.id;
    setOff(w, fist, lord);
    holdOut(lord);
  }
  setAction(player, ending, FIST.chain.lasts * TICK);
  tell(w, ending, STAGES.chain.begins, arc.range, FIST.chain.ends[ending].blow.family!);
}

/** Points him at somebody and leaves him the metres to go that are between them. */
function setOff({ state: { player } }: World, fist: FistState, prey: Enemy): void {
  fist.dirX = Math.sin(player.slashFacing);
  fist.dirZ = Math.cos(player.slashFacing);
  fist.way = Math.min(LAST.reach, Math.max(0, length(prey.x - player.x, prey.z - player.z) - prey.radius - FIST.chain.gap));
}

/** So many frames are left to him for the rest of the way. Whoever he goes to does not wait for him. */
function draw(w: World, fist: FistState, framesLeft: number): void {
  const { player } = w.state;
  const prey = findEnemy(w, fist.preyId);
  if (prey) {
    const dx = prey.x - player.x;
    const dz = prey.z - player.z;
    const away = length(dx, dz);
    if (away > EPSILON) {
      fist.dirX = dx / away;
      fist.dirZ = dz / away;
      player.slashFacing = Math.atan2(dx, dz);
    }
    fist.way = Math.min(fist.way, Math.max(0, away - prey.radius - FIST.chain.gap));
  }
  const step = fist.way / framesLeft;
  fist.way -= step;
  player.vx = (fist.dirX * step) / TICK;
  player.vz = (fist.dirZ * step) / TICK;
  player.pushX = player.pushZ = 0;
}

/** The way to a lord on his knees, who may be a good way off. */
export function closeIn(w: World): boolean {
  const { player, fist } = w.state;
  const left = FIST.chain.hits[0] - frameOf(player);
  if (!fist || !isChain(player.action) || left <= 0 || fist.way <= 0) return false;
  draw(w, fist, left);
  return true;
}
/** Where it ends he stands, and does not slide on. */
export function halt(w: World): void {
  const { player } = w.state;
  if (isChain(player.action) && frameOf(player) === FIST.chain.hits[0] - 1) player.vx = player.vz = 0;
}

export function follow(w: World): void {
  const { player, fist } = w.state;
  if (!fist || !isChain(player.action)) return;
  const { hits, low, ends } = FIST.chain;
  const stage = (hits as readonly number[]).indexOf(frameOf(player)) + 1;
  if (stage === 0) return;
  const { arc, blow }: { arc: Arc; blow: Force } = stage === LAST_BLOW ? ends[player.action] : low;
  const { x, z, slashFacing } = player;
  const count = strike(w, inArc(w, x, z, slashFacing, arc, !!blow.last), blow, x, z);
  gather(w, fist, FIST.gains.skill, count);
  turnBolts(w, slashFacing, arc.range, Math.max(arc.halfAngle, 0.5));
  sweepPlace(w, slashFacing, arc);
  tell(w, player.action, stage, arc.range, ends[player.action].blow.family!, count);
}

// --- What stops him ---------------------------------------------------------------------

/** Everybody else has moved, and what he has set in motion goes on. */
export function goOn(w: World): void {
  const { player, fist } = w.state;
  if (!fist) return;
  thunder(w, fist);
  answer(w, fist);
  if (fist.ward && (player.action !== 'ward' || fist.ward.age >= wardLasts(fist.ward.notches))) lose(w, fist);
}

/** What is worth sword intent to a swordsman without a blow of his own is worth some wind to him. */
export function standFast(w: World, from: number): void {
  const { fist } = w.state;
  if (!fist) return;
  for (let i = from; i < w.events.length; i++) if (w.events[i].type === 'armyBow') gather(w, fist, FIST.gains.bow, 1);
}

/** A blow has thrown him out of whatever he was doing. His arms come down, and of a wind that has not been struck into the ground yet half is left. */
export function breakOff(w: World): void {
  const { player, fist } = w.state;
  if (!fist) return;
  if (player.action === 'quake' && frameOf(player) < FIST.quake.lands) fist.blows /= 2;
  lose(w, fist);
}
/** Who strikes with his whole body does not feel all of what strikes him. */
export function bears({ state: { player } }: World): number {
  const { action } = player;
  return action === 'thunder' || action === 'quake' || action === 'ward_out' || isChain(action) ? FIST.bears : 1;
}
/** Neither thunder nor the ground answers for the dead. */
export function forsake(w: World): void {
  const { fist } = w.state;
  if (!fist) return;
  lose(w, fist);
  for (const { x, z } of fist.quakes) emit(w, { type: 'act', skill: 'quake', stage: STAGES.quake.gone, x, z, toX: x, toZ: z, facing: 0, family: 'crush', count: 0 });
  for (const roll of fist.rolls) rumble(w, roll, STAGES.thunder.gone);
  fist.quakes = [];
  fist.rolls = [];
  fist.link = null;
}

// --- Souls ------------------------------------------------------------------------------

/** Nội Lực: a full gauge of souls becomes his own strength. */
export function deepen(w: World): boolean {
  const { player, fist } = w.state;
  if (!fist) return true;
  const health = w.mainTower && w.state.workshop ? FIST.force.towerHealth : FIST.force.health;
  healPlayer(w, strengthen(w, health));
  emit(w, { type: 'force', force: ++fist.force, x: player.x, z: player.z });
  return true;
}
