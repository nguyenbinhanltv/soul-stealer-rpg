/** The growing collection of blades: the soul gauge, new arrivals, merging and evolving. */
import { createBlade, rememberPose } from './blade';
import { callingOf } from './callings';
import { GIFTS, MAX_BLADES, MAX_TIER, SOUL, SWORN } from './config';
import { whet } from './crescent';
import { Math } from './exact';
import { countDown, lerp } from './math';
import { addFervor, stir } from './progression';
import { isAwake } from './relics';
import { mercy } from './signs';
import type { BladeArchetype, BladeTier } from './types';
import { healPlayer } from './vitals';
import { burden, isSworn } from './vows';
import { emit, type Blade, type World } from './world';

/** The full gauge is shown for a beat before the blade appears. */
const MANIFEST_DELAY = 0.3;
/** Two blades glide together for this long before they become one. */
const MERGE_TIME = 0.4;
/** A new or merged blade is shown in the fan for this long before it may merge. */
const SHOW_TIME = 0.6;
const FLARE_TIME = 1;
const SHEATH_HEIGHT = 0.95;
/** With nothing left to improve, a full gauge heals this share of maximum health. */
const REJOICE_HEAL = 0.3;

const ARCHETYPES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];

// --- Souls ------------------------------------------------------------------------

export function devour(w: World, x: number, y: number, z: number, souls: number): void {
  emit(w, { type: 'devour', x, y, z, value: souls });
  w.state.soul.devoured += souls;
  stir(w, souls);
  const { blessings } = w.state;
  healPlayer(w, souls * (SOUL.healPerSoul + GIFTS.lotus.heal * blessings.lotus) * burden(w, 'soulless', 'heal') * mercy(w));
  if (callingOf(w).blades) whet(w, souls);
  feed(w, souls * (isSworn(w, 'hunted') ? SWORN.hunted.souls : 1));
}

function feed(w: World, souls: number): void {
  const { soul } = w.state;
  const { arsenal } = w;
  const room = soul.need - soul.gauge;
  soul.gauge += Math.min(room, souls);
  arsenal.surplus += Math.max(0, souls - room);
  if (soul.gauge < soul.need || arsenal.manifestLeft >= 0) return;
  arsenal.manifestLeft = MANIFEST_DELAY;
  emit(w, { type: 'gaugeFull' });
}

/** Turns a full gauge into a blade, or a better one. Returns false while it has to wait for a merge to make room. */
export function spendGauge(w: World): boolean {
  const { blades } = w.state;
  if (blades.length < MAX_BLADES) {
    const { archetype, tier } = chooseBlade(w);
    addBlade(w, archetype, tier);
    return true;
  }
  if (blades.some((blade) => twinOf(w, blade) !== null)) return false;
  if (!evolveWeakest(w)) rejoice(w);
  return true;
}

function resetGauge(w: World): void {
  const { soul } = w.state;
  const { arsenal } = w;
  arsenal.gained++;
  arsenal.manifestLeft = -1;
  soul.gauge = 0;
  soul.need = SOUL.baseNeed + SOUL.needGrowth * arsenal.gained;
  const { surplus } = arsenal;
  arsenal.surplus = 0;
  if (surplus > 0) feed(w, surplus);
}

export function updateArsenal(w: World): void {
  const { arsenal } = w;
  if (arsenal.manifestLeft > 0) arsenal.manifestLeft = countDown(arsenal.manifestLeft);
  if (arsenal.manifestLeft === 0 && callingOf(w).souls.spend(w)) resetGauge(w);
  for (const blade of w.state.blades) if (blade.phase === 'orbit') blade.settleLeft = countDown(blade.settleLeft);
  updateMerge(w);
}

// --- New blades -----------------------------------------------------------------------

/** Highest tier a new blade may arrive with. */
const arrivalTier = (gained: number) => Math.min(MAX_TIER - 1, 1 + Math.floor(gained / 5));

/**
 * Picks what manifests next. The first two arrivals teach the rule: a third
 * shape for the fan, then a twin that merges. After that twins stay likely.
 */
function chooseBlade(w: World): { archetype: BladeArchetype; tier: BladeTier } {
  const { rng } = w;
  const { blades } = w.state;
  const { gained } = w.arsenal;
  const limit = arrivalTier(gained);
  const missing = ARCHETYPES.filter((archetype) => !blades.some((blade) => blade.archetype === archetype));
  if (gained === 0 && missing.length > 0) return { archetype: rng.pick(missing), tier: 1 };

  const single = blades.filter((blade) => blade.tier <= limit);
  const eager = gained === 1 ? 1 : lerp(0.35, 0.8, blades.length / MAX_BLADES);
  if (single.length > 0 && rng.chance(eager)) {
    const { archetype, tier } = rng.pick(single);
    return { archetype, tier };
  }
  const tier = Math.max(1, limit - rng.int(2)) as BladeTier;
  return { archetype: rng.pick(missing.length > 0 ? missing : ARCHETYPES), tier };
}

export function addBlade(w: World, archetype: BladeArchetype, tier: BladeTier): Blade {
  const { player, blades } = w.state;
  const blade = createBlade(w, archetype, tier, blades.length);
  // Drawn from the sheath, where the souls went in; the fan pulls it into place.
  blade.x = player.x + Math.cos(player.facing) * 0.2;
  blade.y = SHEATH_HEIGHT;
  blade.z = player.z - Math.sin(player.facing) * 0.2;
  blade.vy = 3;
  blade.settleLeft = SHOW_TIME;
  rememberPose(blade);
  blades.push(blade);
  emit(w, { type: 'bladeGained', bladeId: blade.id, archetype, tier });
  rouse(w, blade);
  return blade;
}

/** Makes room in a full fan. */
export function dropWeakest(w: World): void {
  finishMerge(w);
  const { blades } = w.state;
  const weakest = blades.reduce((a, b) => (b.tier < a.tier ? b : a));
  blades.splice(blades.indexOf(weakest), 1);
  renumber(blades);
}

// --- Merging and evolving ----------------------------------------------------------------

function renumber(blades: readonly Blade[]): void {
  for (let i = 0; i < blades.length; i++) blades[i].slot = i;
}

const isRested = (blade: Blade) => blade.phase === 'orbit' && blade.settleLeft === 0;

/** Another blade of the same shape and tier that this one can merge with. */
function twinOf(w: World, blade: Blade, rested = false): Blade | null {
  if (blade.tier >= MAX_TIER) return null;
  for (const other of w.state.blades) {
    if (other === blade || other.archetype !== blade.archetype || other.tier !== blade.tier) continue;
    if (!rested || isRested(other)) return other;
  }
  return null;
}

function updateMerge(w: World): void {
  const { arsenal } = w;
  if (arsenal.mergeLeft > 0) {
    arsenal.mergeLeft = countDown(arsenal.mergeLeft);
    if (arsenal.mergeLeft === 0) finishMerge(w);
    return;
  }
  for (const blade of w.state.blades) {
    if (!isRested(blade)) continue;
    const twin = twinOf(w, blade, true);
    if (!twin) continue;
    blade.partnerId = twin.id;
    twin.partnerId = blade.id;
    arsenal.mergeLeft = MERGE_TIME;
    return;
  }
}

/** Completes the merge in progress, if there is one. */
export function finishMerge(w: World): void {
  const { blades, stats } = w.state;
  w.arsenal.mergeLeft = 0;
  const kept = blades.find((blade) => blade.partnerId !== 0);
  if (!kept) return;
  const consumedId = kept.partnerId;
  blades.splice(
    blades.findIndex((blade) => blade.id === consumedId),
    1,
  );
  renumber(blades);
  kept.partnerId = 0;
  stats.merges++;
  raiseTier(w, kept, consumedId);
}

function raiseTier(w: World, blade: Blade, consumedId: number): void {
  blade.tier = (blade.tier + 1) as BladeTier;
  blade.evolveLeft = FLARE_TIME;
  blade.settleLeft = SHOW_TIME;
  emit(w, { type: 'bladeMerged', bladeId: blade.id, consumedId, archetype: blade.archetype, tier: blade.tier });
  rouse(w, blade);
}

/** Tells of a blade that has come to the last tier. */
function rouse(w: World, blade: Blade): void {
  if (!isAwake(blade)) return;
  const first = !w.state.blades.some((other) => other !== blade && other.archetype === blade.archetype && isAwake(other));
  emit(w, { type: 'awaken', bladeId: blade.id, family: blade.archetype, first });
}

/** Raises the weakest blade by a tier, preferring one that then has a twin. It names itself as the blade consumed. */
function evolveWeakest(w: World): boolean {
  const { blades } = w.state;
  const lowest = Math.min(...blades.map((blade) => blade.tier));
  if (lowest >= MAX_TIER) return false;
  const weakest = blades.filter((blade) => blade.tier === lowest);
  const paired = weakest.find((blade) => blades.some((other) => other.archetype === blade.archetype && other.tier === lowest + 1));
  const chosen = paired ?? weakest[0];
  raiseTier(w, chosen, chosen.id);
  return true;
}

function rejoice(w: World): void {
  addFervor(w, 1);
  healPlayer(w, w.state.player.maxHp * REJOICE_HEAL);
}
