import { stepOf, zoneOf } from '../config';
import { Math } from '../exact';
import { Rng } from '../rng';
import { lordOf } from '../signs';
import type { LordKind } from '../types';
import type { Enemy, Recruit } from '../world';
import { ROLES, SITES, type Role, type Site, type Workshop, type WorkshopOptions } from './types';

/** Route generation never consumes combat randomness. Five pond lords still rotate in their own order. */
export function siteAt(seed: number, wave: number): Site | null {
  const index = zoneOf(wave) - 1;
  if ((index % 9) % 2 === 0) return null;
  const rng = new Rng(seed ^ Math.imul(Math.floor(index / 9) + 1, 0x76eaa507));
  const sites = [...SITES];
  for (let i = sites.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [sites[i], sites[j]] = [sites[j], sites[i]];
  }
  return sites[Math.floor((index % 9) / 2)];
}

/** Number the lake visits without the workshops. The last and first zones of consecutive cycles are both lake. */
export function pondVisit(wave: number): number {
  const index = zoneOf(wave) - 1;
  return Math.floor(index / 9) * 5 + Math.floor((index % 9) / 2) + 1;
}

export function pondLord(seed: number, wave: number): LordKind {
  return lordOf(seed, pondVisit(wave) * 5);
}

export const paperX = [-4, 4] as const;
export const kilnMouths = [
  { x: 0, z: -14 },
  { x: -10, z: -10 },
  { x: 10, z: -10 },
] as const;
export const wheels = [
  { x: -5, z: 1 },
  { x: 5, z: 1 },
  { x: 0, z: -5 },
] as const;
export const channelWidth = 1.8;
export const padRadius = 1.35;

export function openFloor(options: WorkshopOptions, seed: number, wave: number, last?: Workshop): Workshop {
  const site = options.site ?? siteAt(seed, wave);
  return {
    options,
    site,
    clock: 0,
    serial: 0,
    nextCast: 0,
    complete: false,
    casts: [],
    dots: [],
    water: [-1000, -1000],
    pads: 0,
    branch: 0,
    blocked: 0,
    shards: [],
    tables: wheels.map((p) => ({ ...p, phase: 'wet', reset: 0, group: 0 })),
    streak: 0,
    stamps: last?.stamps ?? [],
    borrow: 'empty',
    feedbackUntil: 0,
    successes: 0,
    cue: last?.cue ?? 0,
  };
}

// Base bodies supply hit reactions, soul handling, finishers and counters. New minds own every attack.
const strong: readonly Role[] = ['beetle', 'buffalo', 'strongman'];
const eliteIndex: Record<Site, number> = { paper: 1, kiln: 1, puppet: 0, drum: 0 };
export function castGroups(groups: Recruit[][], site: Site, wave: number): Recruit[][] {
  const step = stepOf(wave);
  const roles = ROLES[site];
  return groups.map((batch, i) => {
    const slot = step === 1 ? 0 : step === 2 ? 1 : i % 2;
    const elite = step === 4 && (i === 0 || i === groups.length - 1);
    const role = roles[elite ? eliteIndex[site] : slot];
    const pack: Recruit[] = [{ kind: strong.includes(role) ? 'brute' : 'husk', trait: null, workshopRole: role, workshopElite: elite }];
    // Keep the lesson legible. The other half of each pair supports it after the first two floors.
    if (step >= 3 || (step === 2 && (site === 'kiln' || site === 'puppet'))) {
      const partner = roles[role === roles[0] ? 1 : 0];
      pack.push({ kind: strong.includes(partner) ? 'brute' : 'husk', trait: null, workshopRole: partner });
    }
    const limit = Math.min(batch.length, step < 3 ? 5 : 6);
    for (const r of batch) {
      if (pack.length >= limit) break;
      if (r.kind === 'gate') continue;
      pack.push({ kind: r.kind === 'wisp' && step >= 3 ? 'wisp' : 'husk', trait: null });
    }
    return pack;
  });
}

export function dress(enemy: Enemy, role: Role, elite = false): void {
  enemy.workshopRole = role;
  enemy.workshopElite = elite;
  enemy.workshopTurn = 0;
  enemy.workshopCast = 0;
  if (enemy.mind) return;
  const multiplier = strong.includes(role) ? 0.68 : role === 'marten' ? 1.65 : 2.15;
  enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * multiplier * (elite ? 1.55 : 1));
  enemy.speed *= role === 'marten' ? 1.35 : role === 'jester' ? 1.1 : 0.9;
  enemy.souls = (strong.includes(role) ? 4 : 2) + (elite ? 2 : 0);
  enemy.points = (strong.includes(role) ? 35 : 20) + (elite ? 20 : 0);
  enemy.cooldown = 0.2;
}
