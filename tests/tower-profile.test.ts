import { describe, expect, it } from 'vitest';
import { FORMATIONS } from '../src/game/config';
import { starter, validBuild, type Build } from '../src/game/schoolBuild';
import { blankProfile, catchUp, grow, isBlank, join, KEPT, listsOf, over, placed, readProfile, ROOM, sameProfile } from '../src/tower/profile';
import { ashFor, DAILY_ASH } from '../src/tower/rewards';
import { choicesOf, newest, readChoices, SHARED, withChoices, type Choices } from '../src/tower/settings';
import { dice, someProfile, holds } from './towers';

describe('what a device tells an account that it knows', () => {
  const d = dice(21);
  const known = (profile: ReturnType<typeof someProfile>) => ({ seen: profile, had: listsOf(profile) });
  const sets = Array.from({ length: 800 }, () => [someProfile(d), someProfile(d), someProfile(d)] as const);
  it('is nothing if nothing was done there, whatever the account holds by now', () => {
    for (const [theirs, seen] of sets) expect(catchUp(theirs, known(seen), seen)).toEqual(theirs);
  });
  it('is all of it if nobody else was there', () => {
    for (const [seen, more] of sets) {
      const mine = join(seen, more);
      expect(catchUp(seen, known(seen), mine)).toEqual(mine);
      // And told twice it is still the same.
      expect(catchUp(mine, known(seen), mine)).toEqual(mine);
    }
  });
  it('takes nothing away that somebody else has reached or saved meanwhile', () => {
    for (const [seen, other, more] of sets) {
      const [theirs, mine] = [join(seen, other), join(seen, more)];
      const both = catchUp(theirs, known(seen), mine);
      // Both may have gone on training one and the same build. Then the last of them says how far it is.
      const alike = (a: typeof seen) => ({ ...a, builds: a.builds.map((it) => ({ ...it, attempts: 0, best: 0, parries: 0 })) });
      expect(holds(both, alike(theirs))).toEqual([]);
      expect(holds(both, mine)).toEqual([]);
    }
  });
  it('takes away what was deleted there, and nothing else', () => {
    for (const [seen, other] of sets) {
      const theirs = join(seen, other);
      const none = { ...seen, builds: [], school: { ...seen.school, presets: [] } };
      const left = catchUp(theirs, known(seen), none);
      expect(left.builds).toHaveLength(theirs.builds.length - seen.builds.length);
      expect(left.school.presets).toHaveLength(theirs.school.presets.length - seen.school.presets.length);
      expect({ ...left, builds: [], school: { ...left.school, presets: [] } }).toEqual({ ...theirs, builds: [], school: { ...theirs.school, presets: [] } });
    }
  });
});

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
    // Nobody knows when it was made, and that stays so however far the clocks are apart.
    expect(readChoices({ language: { at: 0, value: 'en' } }, 1_400_000, -3_600_000)).toEqual({ language: { at: 0, value: 'en' } });
  });
});
