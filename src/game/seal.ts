/**
 * What the four skills of the master of seals do. Nothing flies for her. She has one circle at a time, which strikes whoever stands in
 * it by its own beats: they pay for Đại Trận, and Khai Trận spends all of them at once. Souls make her stronger where others get a
 * blade. All numbers are in sealTable.ts.
 */
import { freeSpot } from './arena';
import { inArc, kneelingLord, strike } from './blows';
import { isBonded } from './bonds';
import { blowOf } from './callings';
import { BOUND, GIFTS, isBoss, PLAYER, SWORN, TICK, UNDOING } from './config';
import { holdOut } from './enemies/boss';
import { isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { captorOf, dredge, tearFree } from './enemies/mada';
import { Math } from './exact';
import type { Force } from './force';
import { isInTheWay } from './issen';
import { countDown, length } from './math';
import { SEAL, STAGES } from './sealTable';
import type { CircleState, PlayerInput, PlayerState, Refusal, SealSkill, SealState, SimState } from './types';
import { healPlayer, setAction } from './vitals';
import { isSworn, strengthen } from './vows';
import { emit, findEnemy, nextId, type Enemy, type World } from './world';

/** The page asks some of this as well, and it has no more than the state. */
type Shown = { readonly state: Readonly<SimState> };
type Point = { readonly x: number; readonly z: number };
type Slots = 'r' | 'f';

/** What a run begins with. */
export const freshSeal = (): SealState => ({ charge: 0, force: 0, drawLeft: 0, starLeft: 0, circle: null, drawing: null, family: 'slash', dab: null, star: null, lordId: 0, unsealBuffer: 0 });

// --- What she is doing ------------------------------------------------------------------

/** How many ticks ago it began. */
const frameOf = ({ actionTime }: Readonly<PlayerState>) => Math.round(actionTime / TICK);
/** Khai Trận has met somebody. */
export const hasBurst = ({ skill, stage, count }: { skill: string; stage: number; count: number }) => skill === 'unseal' && stage === STAGES.unseal.bursts && count > 0;

/** A dash has to wait until the skill has done its work. A circle or a star that is not there yet she may leave. */
export function isRooted({ state: { player } }: World): boolean {
  const { action } = player;
  return (action === 'grand' || action === 'unseal') && frameOf(player) < SEAL[action].frees;
}

/** With her hands free, or with a stroke behind her that has landed. */
const isFree = ({ action, slashLanded }: World['state']['player']) => action === 'idle' || action === 'run' || (action === 'slash' && slashLanded);
const steers = ({ moveX, moveZ }: PlayerInput) => length(moveX, moveZ) > 0.1;
/** What the souls have made of her strength. */
export function inward(w: World): number {
  return Math.pow(1 + SEAL.force.gains, w.state.seal?.force ?? 0);
}

/** Seconds from one Bày Trận to the next, and from one Điểm Tinh to the next. */
const swift = (w: Shown) => (isSworn(w, 'frail') ? SWORN.frail.cooldown : 1);
export const drawRests = (w: Shown) => SEAL.circle.rests * TICK * swift(w);
export const starRests = (w: Shown) => SEAL.star.rests * TICK * swift(w);

/** How many beats are still to come, and one for as long as it lies there. */
export const strokesOf = ({ beat }: Readonly<CircleState>) => Math.max(1, SEAL.circle.beats - beat);
const seen = (circle: CircleState) => ({ id: circle.id, radius: circle.radius, left: strokesOf(circle) });

/** Tells the page how far a skill has come, and where the circle lies that it is about. */
function tell(w: World, skill: SealSkill, stage: number, at: Point, family: CircleState['family'], count = 0, circle?: CircleState, from: Point = w.state.player): void {
  emit(w, { type: 'act', skill, stage, x: from.x, z: from.z, toX: at.x, toZ: at.z, facing: w.state.player.slashFacing, family, count, circle: circle && seen(circle) });
}
const refuse = (w: World, slot: Slots, reason: Refusal) => emit(w, { type: 'refused', slot, reason });
function face(w: World, at: Point): void {
  const { player } = w.state;
  // Not if she stands in the middle of it.
  if (length(at.x - player.x, at.z - player.z) > 0.5) player.slashFacing = Math.atan2(at.x - player.x, at.z - player.z);
}

/** Within her own circle: only the gift asks. */
function isInside({ state: { player, seal } }: World): boolean {
  const circle = seal?.circle;
  return !!circle && length(circle.x - player.x, circle.z - player.z) <= circle.radius;
}
/** Trận Nhãn: how much faster she writes, and how much of a blow she feels. */
export function haste(w: World): number {
  return isInside(w) ? 1 + GIFTS.eye.haste * w.state.blessings.eye : 1;
}
export function bears(w: World): number {
  return isInside(w) ? 1 - GIFTS.eye.armour * w.state.blessings.eye : 1;
}

// --- Every tick -------------------------------------------------------------------------

/** Asked before anything else on every tick: her clocks run on. */
export function tend({ state: { seal } }: World): void {
  if (!seal) return;
  seal.drawLeft = countDown(seal.drawLeft);
  seal.starLeft = countDown(seal.starLeft);
  seal.unsealBuffer = countDown(seal.unsealBuffer);
  if (seal.star) seal.star.age++;
  const { circle } = seal;
  if (!circle) return;
  circle.age++;
  if (circle.grown >= 0) circle.grown++;
}

/** What the beats are worth: so much for the first one they meet, and a share of it for each of the others. */
function gather(w: World, seal: SealState, each: number, count = 1): void {
  if (count === 0) return;
  const before = seal.charge;
  seal.charge = Math.min(SEAL.full, before + each * (1 + SEAL.gains.more * (count - 1)));
  if (seal.charge === SEAL.full && before < SEAL.full) emit(w, { type: 'blowsFull' });
}

/** A stroke of the brush has landed, on the first one in its way or at the end of its reach. */
export function landStroke(w: World, count: number, first?: Point): void {
  const { combo, form, slashFacing, x, z } = w.state.player;
  const reach = first ? Math.max(0.5, length(first.x - x, first.z - z)) : blowOf(w).range;
  emit(w, { type: 'stroke', combo, form, x, z, toX: x + Math.sin(slashFacing) * reach, toZ: z + Math.cos(slashFacing) * reach, count });
}

// --- Bày Trận ---------------------------------------------------------------------------

/** The one she has picked, or else the nearest. Doors come last. */
function markOf(w: World, looks: number, counts: (enemy: Enemy) => boolean = () => true): Enemy | null {
  const { player, enemies, lockId } = w.state;
  let best: Enemy | null = null;
  let closest = Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy) || !counts(enemy)) continue;
    const gap = length(enemy.x - player.x, enemy.z - player.z) - enemy.radius;
    if (gap > looks) continue;
    const score = gap + (isBarred(enemy) ? looks : 0) - (w.volley.manualLock && enemy.id === lockId ? 2 * looks : 0);
    if (score >= closest) continue;
    best = enemy;
    closest = score;
  }
  return best;
}

/** Where a circle has to lie to catch this one: in front of her if he comes for her, else where he stands. */
function placeFor({ state: { player } }: World, mark: Enemy | null): Point {
  const { ahead, before } = SEAL.circle;
  const away = mark ? length(mark.x - player.x, mark.z - player.z) : ahead;
  const reach = !mark ? ahead : mark.anim === 'move' && mark.kind !== 'wisp' && away > before ? before : away;
  const heading = mark ? Math.atan2(mark.x - player.x, mark.z - player.z) : player.slashFacing;
  return freeSpot(player.x + Math.sin(heading) * reach, player.z + Math.cos(heading) * reach, PLAYER.radius);
}

export function tryInscribe(w: World, input: PlayerInput): void {
  const { player, seal, phase } = w.state;
  if (!seal || player.volleyBuffer <= 0 || seal.drawLeft > 0 || player.heldBy !== 0 || phase !== 'playing' || !isFree(player)) return;
  const mark = markOf(w, SEAL.circle.looks);
  player.volleyBuffer = 0;
  player.slashFacing = steers(input) ? Math.atan2(input.moveX, input.moveZ) : player.facing;
  const at = placeFor(w, mark);
  // The ink takes the way that undoes whoever it is for.
  const family = (mark && UNDOING[mark.kind].by) ?? seal.family;
  if (mark) face(w, at);
  seal.drawLeft = drawRests(w);
  seal.drawing = { x: at.x, z: at.z, family };
  setAction(player, 'inscribe', SEAL.circle.lasts * TICK);
  tell(w, 'inscribe', STAGES.inscribe.begins, at, family);
}

/** The circle closes, and that is its first beat. The one before is no more. */
export function close(w: World): void {
  const { player, seal } = w.state;
  if (!seal?.drawing || player.action !== 'inscribe' || frameOf(player) !== SEAL.circle.closes) return;
  const { x, z, family } = seal.drawing;
  lift(w, seal);
  seal.drawing = null;
  seal.family = family;
  seal.circle = { id: nextId(w), x, z, radius: SEAL.circle.radius, family, beat: 0, next: 0, age: 0, grown: -1 };
  if (family === 'crush') emit(w, { type: 'groundImpact', x, z, radius: SEAL.circle.radius, hostile: false });
}

/** It goes off the ground. */
function lift(w: World, seal: SealState): void {
  const { circle } = seal;
  if (!circle) return;
  seal.circle = null;
  tell(w, 'inscribe', STAGES.inscribe.gone, circle, circle.family, 0, circle);
}

/** Those in it, lords first and then from the middle out. */
function inside(w: World, { x, z }: Point, radius: number, most = Infinity, last = false): Enemy[] {
  const foes = inArc(w, x, z, 0, { range: radius, halfAngle: Math.PI, halfWidth: 0 }, last);
  if (foes.length <= most) return foes;
  const off = (enemy: Enemy) => (isBoss(enemy) ? -1 : length(enemy.x - x, enemy.z - z));
  return foes.sort((a, b) => off(a) - off(b) || a.id - b.id).slice(0, most);
}

/** The star that her circle is joined with. */
const starOf = ({ state: { seal } }: World, { x, z }: Point) => (seal?.star && length(seal.star.x - x, seal.star.z - z) <= SEAL.star.joins ? seal.star : null);
/** Whoever stands on the line from a circle to that star, besides those who stand in it. */
function onLine(w: World, at: Point, inside: readonly Enemy[]): Enemy[] {
  const star = starOf(w, at);
  if (!star) return [];
  tell(w, 'star', STAGES.star.beats, star, star.family, 0, undefined, at);
  return w.state.enemies.filter((enemy) => isHittable(enemy) && !inside.includes(enemy) && isInTheWay(enemy, at.x, at.z, star.x, star.z, SEAL.star.half));
}

/** A gate that is shut only gives way to every fourth beat. */
function hitAll(w: World, foes: readonly Enemy[], blow: Force, at: Point, cracks = true): number {
  const shut = cracks ? [] : foes.filter(({ kind }) => kind === 'gate');
  if (shut.length === 0) return strike(w, foes, blow, at.x, at.z);
  return strike(w, foes.filter((enemy) => !shut.includes(enemy)), blow, at.x, at.z) + strike(w, shut, { ...blow, family: undefined }, at.x, at.z);
}

function beat(w: World, seal: SealState, circle: CircleState): void {
  const { first, each, every, most, cracks } = SEAL.circle;
  const { family, grown } = circle;
  const blow = circle.beat === 0 ? first : each;
  const wide = grown >= 0;
  const pull = GIFTS.gather.pull * w.state.blessings.gather;
  // Those on the line to her star come after those in the circle.
  const all = inside(w, circle, circle.radius);
  const foes = [...(all.length > most ? inside(w, circle, circle.radius, most) : all), ...onLine(w, circle, all)].slice(0, most);
  const count = hitAll(w, foes, { ...blow, power: blow.power * (wide ? SEAL.grand.beats : 1), push: -pull, family }, circle, circle.beat % cracks === 0);
  circle.beat++;
  circle.next = every;
  // What it has charged does not charge it again.
  if (!wide) gather(w, seal, SEAL.gains.beat, count);
  tell(w, 'inscribe', circle.beat === 1 ? STAGES.inscribe.closes : STAGES.inscribe.beats, circle, family, count, circle);
}

/** She has begun something that needs the circle, and it has not come to that yet. */
function isMeant({ state: { player } }: World): boolean {
  const { action } = player;
  const frame = frameOf(player);
  return (action === 'grand' && frame < SEAL.grand.strikes) || (action === 'unseal' && frame < SEAL.unseal.bursts);
}

/** Everybody else has moved, and what she has set in motion goes on. */
export function goOn(w: World): void {
  const { player, seal } = w.state;
  if (!seal) return;
  if (seal.drawing && player.action !== 'inscribe') leaveOff(w, seal, seal.drawing);
  if (seal.dab && player.action !== 'star') leaveDab(w, seal);
  if (seal.star && seal.star.age >= SEAL.star.stays) dim(w, seal);
  if (player.action !== 'unseal') seal.lordId = 0;
  const { circle } = seal;
  if (!circle) return;
  if (circle.next > 0) circle.next--;
  if (circle.next > 0) return;
  if (circle.beat < SEAL.circle.beats) beat(w, seal, circle);
  // One without any beats left only waits for the skill that needs it.
  else if (!isMeant(w)) lift(w, seal);
}

/** A circle that she has not closed is none, and cost her only half. */
function leaveOff(w: World, seal: SealState, { x, z, family }: NonNullable<SealState['drawing']>): void {
  seal.drawing = null;
  seal.drawLeft = Math.min(seal.drawLeft, drawRests(w) / 2);
  tell(w, 'inscribe', STAGES.inscribe.gone, { x, z }, family);
}

// --- Điểm Tinh --------------------------------------------------------------------------

/** Where it falls: where he stands by then whom it is for, or at her feet if he has come that close or has her by the legs. */
function aim(w: World, dab: NonNullable<SealState['dab']>, mark: Enemy): void {
  const { player } = w.state;
  const away = length(mark.x - player.x, mark.z - player.z);
  const { x, z } = player.heldBy !== 0 || away - mark.radius <= SEAL.star.radius ? player : mark;
  Object.assign(dab, { x, z });
  face(w, mark);
}

export function tryStar(w: World, input: PlayerInput): void {
  const { player, seal, phase } = w.state;
  if (!seal) return;
  const { ahead, far, lasts } = SEAL.star;
  if (seal.dab) {
    const mark = findEnemy(w, seal.dab.foe);
    if (mark && isHittable(mark) && length(mark.x - player.x, mark.z - player.z) - mark.radius <= far + 1) aim(w, seal.dab, mark);
  }
  // Hands that hold her do not keep her from it: it falls at her feet, and they let go.
  if (player.thrustBuffer <= 0 || seal.starLeft > 0 || phase !== 'playing' || !isFree(player)) return;
  const { circle } = seal;
  // Somebody outside her circle comes first, for the line to him runs through the others.
  const mark = captorOf(w) ?? markOf(w, far, (enemy) => !circle || length(enemy.x - circle.x, enemy.z - circle.z) > circle.radius) ?? markOf(w, far);
  player.thrustBuffer = 0;
  player.slashFacing = steers(input) ? Math.atan2(input.moveX, input.moveZ) : player.facing;
  const family = (mark && UNDOING[mark.kind].by) ?? seal.family;
  const at = freeSpot(player.x + Math.sin(player.slashFacing) * ahead, player.z + Math.cos(player.slashFacing) * ahead, PLAYER.radius);
  seal.dab = { x: at.x, z: at.z, family, foe: mark?.id ?? 0 };
  if (mark) aim(w, seal.dab, mark);
  seal.starLeft = starRests(w);
  setAction(player, 'star', lasts * TICK);
  tell(w, 'star', STAGES.star.begins, seal.dab, family);
}

/** It falls, and lies there. The one before is no more. */
export function fall(w: World): void {
  const { player, seal } = w.state;
  if (!seal?.dab || player.action !== 'star' || frameOf(player) !== SEAL.star.falls) return;
  const { x, z, family } = seal.dab;
  const { blow, drives, radius } = SEAL.star;
  const close = length(x - player.x, z - player.z) < 0.5;
  seal.dab = null;
  dim(w, seal);
  if (close) tearFree(w);
  dredge(w, x, z, radius);
  const at = { x, z };
  const count = hitAll(w, inside(w, at, radius), { ...blow, ...(close && drives), family }, at, false);
  seal.star = { x, z, family, age: 0 };
  tell(w, 'star', STAGES.star.falls, at, family, count);
  if (seal.circle && starOf(w, seal.circle)) cross(w, seal.circle, at);
}
/** Song Trận: as they are joined the circle strikes once more, where it lies and around the star. It costs no beat and charges nothing. */
function cross(w: World, circle: CircleState, star: Point): void {
  if (!isBonded(w.state.blessings, 'crossing')) return;
  const { first, most, radius } = SEAL.circle;
  const { family } = circle;
  const blow = { ...first, power: BOUND.crossing.power, family };
  const here = inside(w, circle, circle.radius, most);
  const count = hitAll(w, here, blow, circle) + hitAll(w, inside(w, star, radius, most).filter((enemy) => !here.includes(enemy)), blow, star);
  tell(w, 'star', STAGES.star.beats, star, family, count, undefined, circle);
}

/** A star that has not fallen is none, and cost her only half. */
function leaveDab(w: World, seal: SealState): void {
  seal.dab = null;
  seal.starLeft = Math.min(seal.starLeft, starRests(w) / 2);
}
/** It goes out. */
function dim(w: World, seal: SealState): void {
  const { star } = seal;
  if (!star) return;
  seal.star = null;
  tell(w, 'star', STAGES.star.fades, star, star.family, 0, undefined, star);
}

/** Why neither of the two that need a circle comes now. */
export function lackOf(w: Shown, skill: 'grand' | 'unseal'): Refusal | null {
  const { player, seal } = w.state;
  if (!seal) return null;
  if (skill === 'unseal' && kneelingLord(w)) return null;
  const { circle } = seal;
  if (!circle) return 'circle';
  if (skill === 'grand' && seal.charge < SEAL.full) return 'beats';
  return length(circle.x - player.x, circle.z - player.z) > SEAL.reach ? 'away' : null;
}

// --- Đại Trận ---------------------------------------------------------------------------

export function tryGrand(w: World, input: PlayerInput): void {
  const { player, seal, phase } = w.state;
  if (!seal || player.wheelBuffer <= 0) return;
  const lack = lackOf(w, 'grand');
  if (lack) {
    if (input.wheel && player.action !== 'grand') refuse(w, 'r', lack);
    return;
  }
  // Hands that hold her do not keep her from it: it throws whoever they belong to out of the water.
  if (phase !== 'playing' || !isFree(player)) return;
  const circle = seal.circle!;
  player.wheelBuffer = 0;
  face(w, circle);
  setAction(player, 'grand', SEAL.grand.lasts * TICK);
  tell(w, 'grand', STAGES.grand.begins, circle, circle.family, 0, circle);
}

/** The ground under everybody in there breaks. */
function shake(w: World, { x, z }: Point, radius: number, blow: Force, cracks = true): number {
  dredge(w, x, z, radius);
  const all = inside(w, { x, z }, radius, Infinity, !!blow.last);
  const count = hitAll(w, [...all, ...onLine(w, { x, z }, all)], blow, { x, z }, cracks);
  emit(w, { type: 'groundImpact', x, z, radius, hostile: false });
  return count;
}

/** Everybody in the wide circle is struck once, and from then on it beats harder. */
export function widen(w: World): void {
  const { player, seal } = w.state;
  const { drums, strikes, radius, least, blow } = SEAL.grand;
  if (!seal?.circle || player.action !== 'grand') return;
  const { circle } = seal;
  const frame = frameOf(player);
  const drum = (drums as readonly number[]).indexOf(frame);
  if (drum >= 0) tell(w, 'grand', STAGES.grand.first + drum, circle, circle.family, 0, circle);
  if (frame !== strikes) return;
  seal.charge = 0;
  circle.radius = radius;
  circle.grown = 0;
  if (circle.beat === SEAL.circle.beats && circle.next === 0) circle.next = SEAL.circle.every;
  circle.beat = Math.min(circle.beat, SEAL.circle.beats - least);
  const count = shake(w, circle, radius, { ...blow, family: circle.family });
  tell(w, 'grand', STAGES.grand.strikes, circle, circle.family, count, circle);
}

// --- Khai Trận --------------------------------------------------------------------------

export function tryUnseal(w: World, input: PlayerInput): void {
  const { player, seal, phase } = w.state;
  if (!seal) return;
  if (input.chain) seal.unsealBuffer = 0.2;
  if (seal.unsealBuffer <= 0) return;
  const lack = lackOf(w, 'unseal');
  if (lack) {
    if (input.chain && player.action !== 'unseal') refuse(w, 'f', lack);
    return;
  }
  if (phase !== 'playing' || !isFree(player)) return;
  const lord = kneelingLord(w);
  const { circle } = seal;
  const at = lord ?? circle!;
  seal.unsealBuffer = 0;
  seal.lordId = lord?.id ?? 0;
  if (lord) holdOut(lord);
  face(w, at);
  setAction(player, 'unseal', SEAL.unseal.lasts * TICK);
  tell(w, 'unseal', STAGES.unseal.begins, at, circle?.family ?? seal.family, 0, lord ? undefined : circle!);
}

/** What the beats that are left would have done. A whole circle of them opens under a lord on his knees. */
export function unseal(w: World): void {
  const { player, seal } = w.state;
  if (!seal || player.action !== 'unseal') return;
  const { bursts, gathers } = SEAL.unseal;
  const frame = frameOf(player);
  if (frame !== bursts && frame !== gathers) return;
  const lord = findEnemy(w, seal.lordId);
  const { circle } = seal;
  if (!lord && !circle) return;
  const at = lord ?? circle!;
  const family = lord ? (UNDOING[lord.kind].by ?? seal.family) : circle!.family;
  if (frame === gathers) tell(w, 'unseal', STAGES.unseal.gathers, at, family, 0, lord ? undefined : circle!);
  else burst(w, seal, { x: at.x, z: at.z }, family, lord ? null : circle);
}

function burst(w: World, seal: SealState, at: Point, family: CircleState['family'], circle: CircleState | null): void {
  const { beats, cracks, each, radius } = SEAL.circle;
  const { blow, poise, power, strokes } = SEAL.unseal;
  const left = circle ? strokesOf(circle) : strokes;
  const worth = left * each.power * power * (circle && circle.grown >= 0 ? SEAL.grand.beats : 1);
  // It cracks a gate that is shut if one of those beats would have.
  let breaks = false;
  for (let nth = beats - left; nth < beats; nth++) breaks ||= nth % cracks === 0;
  const count = shake(w, at, circle?.radius ?? radius, { ...blow, power: worth, poise: blow.poise + poise * left, family, ...(!circle && { last: true as const }) }, breaks);
  if (circle) seal.circle = null;
  tell(w, 'unseal', STAGES.unseal.bursts, at, family, count, circle ?? undefined);
}

// --- What stops her ---------------------------------------------------------------------

/** What is worth sword intent to a swordsman without a blow of his own is worth some beats to her. */
export function standFast(w: World, from: number): void {
  const { seal } = w.state;
  if (!seal) return;
  for (let i = from; i < w.events.length; i++) if (w.events[i].type === 'armyBow') gather(w, seal, SEAL.gains.bow);
}

/** A blow has thrown her out of whatever she was doing. The circle stays as it is, and of a charge that has not been spent yet half is left. */
export function breakOff(w: World): void {
  const { player, seal } = w.state;
  if (!seal) return;
  if (player.action === 'grand' && frameOf(player) < SEAL.grand.strikes) seal.charge /= 2;
  if (seal.drawing) leaveOff(w, seal, seal.drawing);
}
/** No circle burns for the dead. */
export function forsake(w: World): void {
  const { seal } = w.state;
  if (!seal) return;
  lift(w, seal);
  dim(w, seal);
  seal.drawing = seal.dab = null;
  seal.charge = 0;
}

// --- Souls ------------------------------------------------------------------------------

/** Pháp Lực: a full gauge of souls becomes her own strength. */
export function deepen(w: World): boolean {
  const { player, seal } = w.state;
  if (!seal) return true;
  const health = w.mainTower && w.state.workshop ? SEAL.force.towerHealth : SEAL.force.health;
  healPlayer(w, strengthen(w, health));
  emit(w, { type: 'force', force: ++seal.force, x: player.x, z: player.z });
  return true;
}
