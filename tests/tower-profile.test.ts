import { describe, expect, it } from 'vitest';
import { BONDS, ENEMIES, FORMATIONS } from '../src/game/config';
import { starter, validBuild, type Build } from '../src/game/schoolBuild';
import { blankProfile, farther, grow, isBlank, join, KEPT, over, placed, readProfile, ROOM, sameProfile, type NamedBuild, type Reach, type TowerProfile } from '../src/tower/profile';
import { ashFor, DAILY_ASH } from '../src/tower/rewards';
import { choicesOf, newest, readChoices, SHARED, withChoices, type Choices } from '../src/tower/settings';

/** Always the same numbers, so that a failure can be looked at again. */
function dice(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (n: number) => Math.floor(next() * n);
  return { below, chance: (share: number) => next() < share, one: <T>(all: readonly T[]) => all[below(all.length)] };
}
type Dice = ReturnType<typeof dice>;
const FOES = Object.keys(ENEMIES);

function someReach({ below }: Dice): Reach {
  // Few of them, so that ties come up.
  return { wave: 1 + below(4), points: below(3) * 100, time: 60 + below(3) };
}
function someBuild(d: Dice): Build {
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
const NAMES = ['Đỏ', 'Đỏ (2)', 'Gió bấc', 'Một cái tên dài đúng 28 chữ', 'Một cái tên dài đúng 28 chỗ'];
function someNamed(d: Dice): NamedBuild {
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
function someProfile(d: Dice): TowerProfile {
  const some = <T>(most: number, make: () => T) => Array.from({ length: d.below(most + 1) }, make);
  const foes = Object.fromEntries(some(6, () => [d.one(FOES), d.below(50)]));
  return readProfile({
    record: d.chance(0.8) ? someReach(d) : null,
    proven: d.chance(0.5) ? { ...someReach(d), season: d.below(2), at: d.below(3) } : null,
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
function holds(all: TowerProfile, less: TowerProfile): string[] {
  const missing: string[] = [];
  const need = (ok: unknown, what: string) => ok || missing.push(what);
  for (const key of ['record', 'proven'] as const) need(!less[key] || (all[key] && !farther(less[key], all[key])), key);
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

describe('joining what two devices have of the Tower', () => {
  const d = dice(7);
  const sets = Array.from({ length: 800 }, () => [someProfile(d), someProfile(d), someProfile(d)] as const);
  it('never takes anything away', () => {
    for (const [a, b] of sets) {
      const both = join(a, b);
      expect(holds(both, a)).toEqual([]);
      expect(holds(both, b)).toEqual([]);
      expect(holds(grow(a, b), { ...b, builds: [], school: { ...b.school, presets: [] } })).toEqual([]);
    }
  });
  it('does not mind the order, whoever comes first and however many there are', () => {
    for (const [a, b, c] of sets) {
      expect(join(b, a)).toEqual(join(a, b));
      expect(join(join(a, b), c)).toEqual(join(a, join(b, c)));
    }
  });
  it('changes nothing the second time', () => {
    for (const [a, b] of sets) {
      const both = join(a, b);
      expect(join(a, a)).toEqual(a);
      expect(join(both, b)).toEqual(both);
      expect(join(both, a)).toEqual(both);
      // The table gives the names of an object back in another order.
      expect(sameProfile(readProfile(JSON.parse(JSON.stringify(both))), both)).toBe(true);
    }
  });
  it('gives every build a name of its own, and none that is too long for the list', () => {
    for (const [a, b, c] of sets) {
      const { builds } = join(join(a, b), c);
      expect(new Set(builds.map(({ name }) => name)).size).toBe(builds.length);
      for (const { name } of builds) expect(name.length).toBeLessThanOrEqual(28);
    }
  });
});

describe('the profile of the Tower', () => {
  const build = { blade: 'standard', formation: Object.keys(FORMATIONS)[0], attempts: 1, best: 5, parries: 0 } as const;
  it('numbers builds that share a name, and knows them again under it', () => {
    const phone = readProfile({ builds: [{ ...build, name: 'Đỏ' }] });
    const desk = readProfile({ builds: [{ ...build, blade: 'crush', name: 'Đỏ' }] });
    const both = join(phone, desk);
    expect(both.builds.map(({ name, called }) => [name, called])).toEqual([['Đỏ', undefined], ['Đỏ (2)', 'Đỏ']]);
    // The phone still has the old name for it, and does not bring it in a third time.
    expect(join(both, phone).builds).toEqual(both.builds);
    expect(join(both, desk).builds).toEqual(both.builds);
  });
  it('gives no number that somebody has chosen as a name already', () => {
    const names = join(
      readProfile({ builds: [{ ...build, name: 'Đỏ' }, { ...build, name: 'Đỏ (2)' }] }),
      readProfile({ builds: [{ ...build, blade: 'crush', name: 'Đỏ' }] }),
    ).builds.map(({ name }) => name);
    expect(names.sort()).toEqual(['Đỏ', 'Đỏ (2)', 'Đỏ (3)']);
  });
  it('keeps more builds than a device has room for, and says how many', () => {
    const many = (blade: string) => readProfile({ builds: Array.from({ length: ROOM.builds }, (_, i) => ({ ...build, blade, name: blade + i })) });
    const both = join(many('crush'), many('pierce'));
    expect(both.builds.length).toBe(24);
    expect(over(both)).toEqual({ builds: 12, presets: 0 });
    expect(over(many('crush'))).toEqual({ builds: 0, presets: 0 });
    expect(KEPT.builds).toBeGreaterThan(ROOM.builds);
  });
  it('puts the builds of the school back where they were, and the others where there is room', () => {
    const wind: Build = { skills: ['pursuit'], augment: 'lunge', weapon: 'sun', charm: 'pearl' },
      stone: Build = { skills: ['anchor', 'focus'], augment: 'plain', weapon: 'reed', charm: 'cord' };
    const one = readProfile({ school: { xp: 0, bestWave: 0, presets: [{ slot: 1, build: wind }] } }),
      other = readProfile({ school: { xp: 0, bestWave: 0, presets: [{ slot: 1, build: stone }, { slot: 2, build: starter() }] } });
    const both = join(one, other);
    // One that nobody has touched is none.
    expect(both.school.presets.length).toBe(2);
    const places = placed(both.school.presets);
    expect(places.length).toBe(3);
    expect(places.filter((it) => JSON.stringify(it) === JSON.stringify(starter())).length).toBe(1);
    expect(places.every((it) => validBuild(it, 0))).toBe(true);
    expect(placed([])).toEqual([starter(), starter(), starter()]);
  });
  it('reads whatever it is given down to what the Tower knows', () => {
    for (const junk of [undefined, null, 7, 'x', [], { record: 5, foes: [], builds: {}, school: null, manual: 'a', days: [{}] }]) {
      expect(isBlank(readProfile(junk))).toBe(true);
    }
    const profile = readProfile({
      record: { wave: 3, points: -1, time: 4 },
      foes: JSON.parse('{"husk":3,"wisp":-1,"kasa":1.5,"nobody":4,"__proto__":{"mada":5}}'),
      blades: { slash: 99 },
      duels: { husk: { time: 0, unscathed: true }, wisp: { time: 4, unscathed: 'yes' } },
      school: { xp: 1e12, bestWave: 4, presets: [{ slot: 9, build: starter() }] },
      builds: [{ ...build, name: '   ' }, { ...build, name: 'x', formation: 'toString' }, { ...build, name: 'y'.repeat(29) }],
      manual: [100, 2],
      days: [3, 3, 1, 'a', -4],
    });
    expect(profile.record).toBeNull();
    expect(profile.foes).toEqual({ husk: 3 });
    expect(profile.blades).toEqual({ slash: 5, pierce: 1, crush: 0 });
    expect(profile.duels).toEqual({ wisp: { time: 4, unscathed: false } });
    expect(profile.school).toEqual({ xp: 0, bestWave: 4, presets: [] });
    expect(profile.builds).toEqual([]);
    expect(profile.manual).toEqual([12, 2, 0, 0]);
    expect(profile.days).toEqual([1, 3]);
    expect(isBlank(blankProfile())).toBe(true);
  });
  it('pays by the floor, and never more than a day may bring', () => {
    expect([1, 2, 12, 500].map((wave) => ashFor({ wave, points: 0, time: 1 }))).toEqual([0, 3, 33, DAILY_ASH]);
  });
});

describe('the settings of an account', () => {
  const d = dice(11);
  const values: Record<string, unknown[]> = { language: ['vi', 'en'], keys: [{ dash: 'KeyG' }, {}], shake: ['off', 'full'], looks: [true, false], largeText: [true, false] };
  const some = (): Choices =>
    readChoices(
      Object.fromEntries(
        Object.keys(values)
          .filter(() => d.chance(0.7))
          .map((field) => [field, { at: d.below(4), ...(d.chance(0.8) && { value: d.one(values[field]) }) }]),
      ),
    );
  it('are the newest of each, in whatever order they come together', () => {
    for (let i = 0; i < 1000; i++) {
      const [a, b, c] = [some(), some(), some()];
      const both = newest(a, b);
      expect(newest(b, a)).toEqual(both);
      expect(newest(both, b)).toEqual(both);
      expect(newest(newest(a, b), c)).toEqual(newest(a, newest(b, c)));
      for (const field of SHARED) expect(both[field]?.at ?? -1).toBe(Math.max(a[field]?.at ?? -1, b[field]?.at ?? -1));
    }
  });
  it('leave the picture and the volume to the device', () => {
    const chosen = { quality: 'low', music: 25, sound: 'soft', rumble: false, language: 'vi', shake: 'off' } as const;
    const told = choicesOf(chosen, { shake: 50 });
    // Nobody wrote down when the language was set, so anything the account has is newer.
    expect(told).toEqual({ language: { at: 0, value: 'vi' }, shake: { at: 50, value: 'off' } });
    const account = readChoices({ language: { at: 9, value: 'en' }, shake: { at: 9, value: 'full' }, quality: { at: 99, value: 'high' }, music: { at: 99, value: 0 } });
    expect(withChoices(chosen, newest(told, account))).toEqual({ ...chosen, language: 'en' });
  });
  it('can be given back to the device', () => {
    const back = choicesOf({ music: 25 }, { shake: 80 });
    expect(back).toEqual({ shake: { at: 80 } });
    expect(withChoices({ music: 25, shake: 'off' }, newest({ shake: { at: 50, value: 'off' } }, back))).toEqual({ music: 25 });
  });
  it('are not won by a clock that runs fast, nor by nonsense', () => {
    // The phone believes it is an hour later than it is.
    expect(readChoices({ shake: { at: 5_000_000, value: 'off' } }, 1_400_000, 3_600_000)).toEqual({ shake: { at: 1_400_000, value: 'off' } });
    expect(readChoices({ shake: { at: 9_000_000, value: 'off' } }, 1_400_000)).toEqual({ shake: { at: 1_400_000, value: 'off' } });
    expect(readChoices({ shake: { at: 1, value: 'loud' }, looks: { at: 'now', value: true }, keys: { at: 1, value: 'KeyG' } })).toEqual({});
    expect(readChoices('x')).toEqual({});
  });
});
