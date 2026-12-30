/** Profiles of the Tower made up by the dice, and what it means that one holds all of another. */
import { BONDS, ENEMIES, FORMATIONS } from '../src/game/config';
import { starter, type Build } from '../src/game/schoolBuild';
import { farther, OTHERS, readProfile, type Climb, type NamedBuild, type Reach, type TowerProfile } from '../src/tower/profile';

/** Always the same numbers, so that a failure can be looked at again. */
export function dice(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (n: number) => Math.floor(next() * n);
  return { below, chance: (share: number) => next() < share, one: <T>(all: readonly T[]) => all[below(all.length)] };
}
export type Dice = ReturnType<typeof dice>;
export const FOES = Object.keys(ENEMIES);

export function someReach({ below }: Dice): Reach {
  // Few of them, so that ties come up.
  return { wave: 1 + below(4), points: below(3) * 100, time: 60 + below(3) };
}
export function someBuild(d: Dice): Build {
  const builds: Build[] = [
    starter(),
    { skills: ['focus', 'anchor'], augment: 'plain', weapon: 'reed', charm: 'cord' },
    { skills: ['anchor', 'focus'], augment: 'plain', weapon: 'reed', charm: 'cord' },
    { skills: ['pursuit'], augment: 'lunge', weapon: 'sun', charm: 'pearl' },
    { skills: ['pursuit', 'flow'], augment: 'cyclone', weapon: 'reed', charm: 'pearl' },
    { skills: ['pursuit', 'flow', 'anchor'], augment: 'plain', weapon: 'mist', charm: 'coal' },
  ];
  return d.one(builds);
}
export const NAMES = ['Đỏ', 'Đỏ (2)', 'Gió bấc', 'Một cái tên dài đúng 28 chữ', 'Một cái tên dài đúng 28 chỗ'];
export function someNamed(d: Dice): NamedBuild {
  return {
    name: d.one(NAMES),
    blade: d.one(['standard', 'crush'] as const),
    formation: d.one(Object.keys(FORMATIONS)) as NamedBuild['formation'],
    ...(d.chance(0.3) && { bond: Object.keys(BONDS)[0] as NamedBuild['bond'] }),
    attempts: d.below(9),
    best: d.below(99),
    parries: d.below(5),
  };
}
export function someProfile(d: Dice): TowerProfile {
  const some = <T>(most: number, make: () => T) => Array.from({ length: d.below(most + 1) }, make);
  const foes = Object.fromEntries(some(6, () => [d.one(FOES), d.below(50)]));
  const climb = (): Climb => ({ record: d.chance(0.8) ? someReach(d) : null, proven: d.chance(0.5) ? { ...someReach(d), season: d.below(2), at: d.below(3) } : null });
  return readProfile({
    ...climb(),
    callings: Object.fromEntries(OTHERS.filter(() => d.chance(0.5)).map((id) => [id, climb()])),
    rushes: d.chance(0.5) ? { classic: { time: 100 + d.below(50), flawless: d.chance(0.5) } } : {},
    foes,
    blades: { slash: d.below(6), pierce: d.below(6), crush: d.below(6) },
    duels: Object.fromEntries(some(4, () => [d.one(FOES), { time: 10 + d.below(20), unscathed: d.chance(0.5) }])),
    school: { xp: d.below(120), bestWave: d.below(9), presets: some(3, () => ({ slot: d.below(3), build: someBuild(d) })) },
    builds: some(5, () => someNamed(d)),
    manual: [d.below(14), d.below(10), d.below(20), d.below(3)],
    days: some(6, () => 20_000 + d.below(8)),
    medals: some(3, () => 2900 + d.below(4)),
  });
}

/** Whether all that is in `less` is in `all` as well, or something better. Written apart from the rules it checks. */
export function holds(all: TowerProfile, less: TowerProfile): string[] {
  const missing: string[] = [];
  const need = (ok: unknown, what: string) => ok || missing.push(what);
  for (const of of [null, ...OTHERS])
    for (const key of ['record', 'proven'] as const) {
      const [had, has] = [less, all].map((profile) => (of ? profile.callings[of] : profile)?.[key]);
      need(!had || (has && !farther(had, has)), `${key} ${of ?? 'sword'}`);
    }
  for (const [mode, { time, flawless }] of Object.entries(less.rushes)) {
    const kept = all.rushes[mode as 'classic'];
    need(kept && kept.time <= time && (kept.flawless || !flawless), 'rush ' + mode);
  }
  for (const [kind, n] of Object.entries(less.foes)) need((all.foes[kind as 'husk'] ?? -1) >= n, 'foe ' + kind);
  for (const [family, tier] of Object.entries(less.blades)) need(all.blades[family as 'slash'] >= tier, 'blade ' + family);
  for (const [kind, { time, unscathed }] of Object.entries(less.duels)) {
    const kept = all.duels[kind as 'husk'];
    need(kept && kept.time <= time && (kept.unscathed || !unscathed), 'duel ' + kind);
  }
  need(all.school.xp >= less.school.xp && all.school.bestWave >= less.school.bestWave, 'school');
  for (const { build } of less.school.presets) need(all.school.presets.some((p) => JSON.stringify(p.build) === JSON.stringify(build)), 'preset');
  for (const it of less.builds) {
    const kept = all.builds.find((b) => (b.called ?? b.name) === (it.called ?? it.name) && b.blade === it.blade && b.formation === it.formation && b.bond === it.bond);
    need(kept && kept.attempts >= it.attempts && kept.best >= it.best && kept.parries >= it.parries, 'build ' + it.name);
  }
  less.manual.forEach((n, i) => need(all.manual[i] >= n, 'path ' + i));
  for (const key of ['days', 'medals'] as const) for (const n of less[key]) need(all[key].includes(n), key + ' ' + n);
  return missing;
}
