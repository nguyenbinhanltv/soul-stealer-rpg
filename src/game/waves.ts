/** The course of a run: groups rising from the water, the bosses, and the road from zone to zone. */
import { releaseShot } from './combatPool';
import { callArmy } from './army';
import { beginOffer, updateOffer } from './blessings';
import { ARENA, BIOME_ORDER, GATE, INTERMISSION, isBossWave, MADA, OFFER, SPIDER, stepOf, TICK, WAVES_PER_ZONE, ZONE_PAUSE, zoneOf } from './config';
import { raise } from './enemies';
import { defeat, isAlive } from './enemies/common';
import { siteOf } from './enemies/gate';
import { Math } from './exact';
import { callFerry } from './ferry';
import { bowBefore, tendGrove } from './grove';
import { countDown, length, removeWhere, TAU } from './math';
import { beginOmen, dropStrikes } from './omens';
import { beginOrdeal } from './ordeal';
import { addPoints, temper } from './progression';
import type { Rng } from './rng';
import { lordOf, omenOf } from './signs';
import type { BiomeId, EliteTrait, EnemyKind } from './types';
import { healPlayer } from './vitals';
import { calmDown } from './wind';
import { emit, findEnemy, type PendingSpawn, type Recruit, type World } from './world';
import { castGroups, dress, openFloor, pondLord, pondVisit } from './workshops/route';
import { ROLES } from './workshops/types';
import { clearHazards } from './workshops/play';

interface WavePlan {
  husk: number;
  wisp: number;
  kasa: number;
  toad: number;
  spider: number;
  mada: number;
  brute: number;
  elites: number;
}

/** The first four waves. Every zone after the first adds GROWTH to each, up to a limit. */
const PLANS: readonly WavePlan[] = [
  { husk: 32, wisp: 0, kasa: 0, toad: 0, spider: 0, mada: 0, brute: 0, elites: 0 },
  { husk: 33, wisp: 6, kasa: 0, toad: 0, spider: 0, mada: 0, brute: 0, elites: 0 },
  { husk: 32, wisp: 6, kasa: 3, toad: 0, spider: 0, mada: 0, brute: 2, elites: 1 },
  { husk: 33, wisp: 7, kasa: 5, toad: 0, spider: 0, mada: 0, brute: 3, elites: 2 },
];
/** Toads, spiders and ghosts are not seen before the second zone. */
const GROWTH: WavePlan = { husk: 2, wisp: 1, kasa: 1, toad: 0.8, spider: 0.5, mada: 0.6, brute: 0.7, elites: 0.8 };
const MAX_GROWTH = 5;

/** Dealt out in turn, so that the elites of the first zone show one trait each. */
const TRAITS: readonly EliteTrait[] = ['volatile', 'aegis', 'shade'];

/** Never elites: a wisp is too light for it, and nobody would see it on a ghost under water. */
const PLAIN: ReadonlySet<EnemyKind> = new Set(['wisp', 'mada']);

const GROUP_SIZE = 5;
/** The first group of a wave is this much smaller than the average, and the last one that much bigger. */
const SWELL = 0.45;
/** The next group rises when this few are left, or when the last one has had this long. */
const FEW = 3;
const GROUP_PAUSE = 8;
const MAX_ON_FIELD = 20;
/** A group splits into packs of about this many, which close in from different sides. */
const PACK_SIZE = 3;
const PACK_ANGLE = 1.9;
/** They rise at least this far from the ronin, one body after another. */
const SAFE_DISTANCE = 6.5;
/** He may have walked there since the place was chosen. Closer than this to him nobody rises, but across the pond. */
const TOO_CLOSE = 5;
const RISE_STAGGER = 0.14;

const WAVE_POINTS = 25;
const ZONE_HEAL = 0.4;
/** A fallen boss gets this long to itself before the zone is announced as conquered, and its season goes soon after. */
const TRIUMPH_DELAY = 2.2;
const SEASON_DELAY = 3.1;

const at = (zone: number, plan: WavePlan, kind: keyof WavePlan) =>
  Math.round(plan[kind] + GROWTH[kind] * Math.min(MAX_GROWTH, zone - 1));

/**
 * Everyone who rises in a wave, group by group. Groups grow as the wave goes on;
 * husks fill all of them, while the others come with the later ones.
 */
export function composeWave(number: number, rng: Rng): Recruit[][] {
  const zone = zoneOf(number);
  const step = stepOf(number);
  const plan = PLANS[step - 1];
  const others: EnemyKind[] = [];
  for (let i = 0; i < at(zone, plan, 'brute'); i++) others.push('brute');
  for (let i = 0; i < at(zone, plan, 'kasa'); i++) others.push('kasa');
  for (let i = 0; i < at(zone, plan, 'toad'); i++) others.push('toad');
  // The others come a little later than the toads, so that he meets one thing at a time.
  if (number >= SPIDER.first && SPIDER.steps.some((one) => one === step)) for (let i = 0; i < at(zone, plan, 'spider'); i++) others.push('spider');
  if (number >= MADA.first) for (let i = 0; i < at(zone, plan, 'mada'); i++) others.push('mada');
  for (let i = 0; i < at(zone, plan, 'wisp'); i++) others.push('wisp');
  const total = at(zone, plan, 'husk') + others.length;
  const groups: Recruit[][] = sizesOf(total).map((size) => Array.from({ length: size }, () => ({ kind: 'husk', trait: null })));
  // Dealt out from the last group backwards, one to a group.
  others.forEach((kind, i) => {
    const group = groups[groups.length - 1 - (i % groups.length)];
    const husk = group.find((recruit) => recruit.kind === 'husk');
    if (husk) husk.kind = kind;
  });
  for (let i = 0; i < at(zone, plan, 'elites'); i++) {
    const group = groups[groups.length - 1 - (i % groups.length)];
    const plain = group.filter((recruit) => !recruit.trait && !PLAIN.has(recruit.kind));
    if (plain.length > 0) rng.pick(plain).trait = TRAITS[(zone - 1 + step + i) % TRAITS.length];
  }
  // It comes with the second group, once the first has had his attention.
  if (step === GATE.step) groups[1].push({ kind: 'gate', trait: null });
  return groups;
}

/** Splits a wave into groups that grow from first to last. */
function sizesOf(total: number): number[] {
  const count = Math.max(2, Math.round(total / GROUP_SIZE));
  const sizes: number[] = [];
  let sent = 0;
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const due = Math.round(total * (t - SWELL * t * (1 - t)));
    sizes.push(due - sent);
    sent = due;
  }
  return sizes;
}

export const nextBiome = (biome: BiomeId): BiomeId => BIOME_ORDER[(BIOME_ORDER.indexOf(biome) + 1) % BIOME_ORDER.length];

/** A season chosen by hand comes with the omen that is there already. */
export function changeSeason(w: World, biome: BiomeId, omen = w.state.omen?.id ?? null, { x, z }: { x: number; z: number } = w.state.player, passage = false): void {
  const { state } = w;
  const signs = omen !== (state.omen?.id ?? null);
  if (state.biome === biome && !signs) return;
  state.biome = biome;
  if (biome !== 'autumn') calmDown(w);
  emit(w, { type: 'biome', biome, omen, x, z, passage });
  if (signs) beginOmen(w, omen);
}

// --- Starting ---------------------------------------------------------------------

export function startWave(w: World): void {
  const { wave } = w.state;
  const { director } = w;
  const boss = isBossWave(wave.number);
  wave.phase = boss ? 'boss' : 'fighting';
  wave.timer = 0;
  director.queue.length = 0;
  director.groupTimer = 0;
  director.groups = boss ? [] : composeWave(wave.number, w.rng);
  const floor = prepareFloor(w, wave.number);
  if (floor?.site && !boss) {
    director.groups = castGroups(director.groups, floor.site, wave.number);
    // A demonstration shows one situation, without unrelated packs interrupting it.
    if (floor.options.demo) director.groups = [director.groups[0].filter((r) => r.workshopRole)];
  }
  emit(w, { type: 'waveStart', number: wave.number, boss });
  if (!w.state.workshop?.site) {
    // Only the side they arrive from alternates per lake visit. Damage, rewards and season use the real floor.
    const visit = w.mainTower ? pondVisit(wave.number) : zoneOf(wave.number);
    tendGrove(w);
    callFerry(w, visit);
    callArmy(w, visit);
  }
  if (boss) raiseBoss(w);
  wave.remaining = boss ? 1 : stillToDefeat(w);
}

/** Mount the next site during the intermission, before the first enemy appears. A direct jump
 * and a played transition use the very same route. No extra draws from the combat RNG. */
function prepareFloor(w: World, wave: number) {
  const { workshop, seed } = w.state;
  if (w.mainTower && wave <= WAVES_PER_ZONE) {
    delete w.state.workshop;
    return;
  }
  if (!workshop && !w.mainTower) return;
  const options = workshop?.options ?? { site: null, step: 1 };
  return (w.state.workshop = openFloor(options, seed, wave, workshop));
}

/** Whoever holds the zone rises across the pond from the ronin. The giant has a place of his own. */
function raiseBoss(w: World): void {
  const { x, z } = w.state.player;
  const { workshop, seed, wave } = w.state;
  const kind = workshop?.site ? 'warden' : (workshop ? pondLord : lordOf)(seed, wave.number);
  const distance = length(x, z);
  const lord = distance > 1.5 ? raise(w, kind, (-x / distance) * 6, (-z / distance) * 6) : raise(w, kind, 0, -7.5);
  if (workshop?.site) {
    const role = ROLES[workshop.site][2];
    dress(lord, role);
    workshop.role = role;
  }
  bowBefore(w, lord.x, lord.z);
}

// --- Fighting ------------------------------------------------------------------------

function countAlive(w: World): number {
  let count = 0;
  for (const enemy of w.state.enemies) if (isAlive(enemy)) count++;
  return count;
}

/** Whoever came through a gate goes when it goes, so only the gate itself counts. */
function stillToDefeat(w: World): number {
  let count = w.director.queue.length;
  for (const enemy of w.state.enemies) if (isAlive(enemy) && enemy.bornOf === 0) count++;
  for (const group of w.director.groups) count += group.length;
  return count;
}

function releaseGroup(w: World): void {
  const { director } = w;
  director.groupTimer = countDown(director.groupTimer);
  if (director.groups.length === 0) return;
  const present = countAlive(w) + director.queue.length;
  const [group] = director.groups;
  if (present > FEW && director.groupTimer > 0) return;
  if (present > 0 && present + group.length > MAX_ON_FIELD) return;
  director.groups.shift();
  director.groupTimer = GROUP_PAUSE;
  placeGroup(w, group);
}

/** Places the packs of a group around the ronin, away from him. A gate has places of its own. */
function placeGroup(w: World, recruits: readonly Recruit[]): void {
  const { rng } = w;
  const group = recruits.filter(({ kind }) => kind !== 'gate');
  if (group.length < recruits.length) {
    const { x, z } = siteOf(w);
    raise(w, 'gate', x, z);
  }
  const packs = Math.max(1, Math.round(group.length / PACK_SIZE));
  const start = rng.range(0, TAU);
  const turn = rng.sign() * PACK_ANGLE;
  const centres = Array.from({ length: packs }, (_, i) => findShore(w, start + i * turn));
  group.forEach((recruit, i) => {
    const { angle, radius } = centres[i % packs];
    const row = Math.floor(i / packs);
    // Side by side along the shore: middle, left, right, and so on.
    const beside = (row % 2 === 0 ? row / 2 : -(row + 1) / 2) * (1.5 / radius);
    const depth = radius + rng.range(-0.8, 0.8);
    w.director.queue.push({
      ...recruit,
      x: Math.sin(angle + beside) * depth,
      z: Math.cos(angle + beside) * depth,
      delay: i * RISE_STAGGER,
    });
  });
}

/** A place near the rim at about this angle, moved along until it is far enough from the ronin. */
function findShore(w: World, wanted: number): { angle: number; radius: number } {
  const { player } = w.state;
  const radius = w.rng.range(ARENA.spawnMin + 1.2, ARENA.spawnMax - 1);
  let angle = wanted;
  for (let i = 0; i < 8; i++) {
    if (length(Math.sin(angle) * radius - player.x, Math.cos(angle) * radius - player.z) >= SAFE_DISTANCE) break;
    angle += TAU / 8;
  }
  return { angle, radius };
}

const hasRisen = (spawn: PendingSpawn) => spawn.delay <= 0;

function riseQueued(w: World): void {
  const { queue } = w.director;
  if (queue.length === 0) return;
  const { player } = w.state;
  for (const spawn of queue) {
    spawn.delay -= TICK;
    if (!hasRisen(spawn)) continue;
    const side = length(spawn.x - player.x, spawn.z - player.z) < TOO_CLOSE ? -1 : 1;
    const enemy = raise(w, spawn.kind, spawn.x * side, spawn.z * side, spawn.trait);
    if (spawn.workshopRole) dress(enemy, spawn.workshopRole, spawn.workshopElite);
  }
  removeWhere(queue, hasRisen);
}

// --- Clearing ------------------------------------------------------------------------------

/** A breath before the next wave, and before some of them a gift. If he has risen to a new rank, heaven has a word with him first. */
function pause(w: World): void {
  const { wave } = w.state;
  wave.phase = 'intermission';
  wave.timer = INTERMISSION;
  w.director.gift = OFFER.before.some((step) => step === stepOf(wave.number));
  if (!beginOrdeal(w)) give(w);
}

function give(w: World): void {
  if (!w.director.gift) return;
  w.director.gift = false;
  beginOffer(w);
}

/** Every wave survived counts, and leaves him stronger. */
function survive(w: World): void {
  if (w.state.workshop) clearHazards(w.state.workshop);
  const { number } = w.state.wave;
  dropStrikes(w);
  emit(w, { type: 'waveClear', number });
  addPoints(w, WAVE_POINTS * number);
  temper(w);
}

function clearWave(w: World): void {
  survive(w);
  w.state.wave.number++;
  pause(w);
}

/** Whoever is left falls, and whatever is on its way to him comes to nothing. */
export function sweep(w: World): void {
  const { enemies, projectiles, shockwaves, billows } = w.state;
  for (const enemy of enemies) if (isAlive(enemy)) defeat(w, enemy);
  for (const { x, y, z, kind } of projectiles) emit(w, { type: 'projectileEnd', x, y, z, kind });
  for (const bolt of projectiles) releaseShot(w, bolt);
  projectiles.length = 0;
  for (const ring of shockwaves) ring.blow = null;
  for (const wall of billows) wall.spent = true;
}

/** The boss has fallen: whatever it brought along falls too. */
function conquerZone(w: World): void {
  const { wave, boss } = w.state;
  const warden = boss ? findEnemy(w, boss.enemyId) : null;
  const grave = { x: warden ? warden.x : 0, z: warden ? warden.z : 0 };
  emit(w, { type: 'bossDefeated', ...grave });
  survive(w);
  sweep(w);
  wave.phase = 'cleared';
  wave.remaining = 0;
  wave.timer = ZONE_PAUSE;
  Object.assign(w.director, { triumph: 'fallen', grave });
}

/** The zone is announced, then the season he held passes on from where he fell, and at last the next zone begins. */
function celebrate(w: World): void {
  const { director } = w;
  const { wave, biome, player } = w.state;
  wave.timer = countDown(wave.timer);
  const since = ZONE_PAUSE - wave.timer;
  if (director.triumph === 'fallen' && since >= TRIUMPH_DELAY) {
    director.triumph = 'announced';
    emit(w, { type: 'zoneClear', number: wave.number, nextBiome: nextBiome(biome) });
  } else if (director.triumph === 'announced' && since >= SEASON_DELAY) {
    director.triumph = 'passed';
    changeSeason(w, nextBiome(biome), omenOf(w.state.seed, wave.number + 1), director.grave, true);
  }
  if (wave.timer > 0) return;
  if (w.state.workshop?.options.site) {
    w.state.workshop.complete = true;
    return;
  }
  prepareFloor(w, wave.number + 1);
  healPlayer(w, player.maxHp * ZONE_HEAL);
  wave.number++;
  pause(w);
}

export function updateWaves(w: World): void {
  const { wave, boss, offer, ordeal } = w.state;
  switch (wave.phase) {
    case 'intermission':
      if (ordeal) break;
      give(w);
      if (offer) {
        updateOffer(w);
        break;
      }
      wave.timer = countDown(wave.timer);
      if (wave.timer === 0) startWave(w);
      break;
    case 'fighting':
      riseQueued(w);
      releaseGroup(w);
      wave.remaining = stillToDefeat(w);
      if (wave.remaining === 0) clearWave(w);
      break;
    case 'boss': {
      const warden = boss ? findEnemy(w, boss.enemyId) : null;
      if (!warden || !isAlive(warden)) conquerZone(w);
      break;
    }
    case 'cleared':
      celebrate(w);
      break;
  }
}
