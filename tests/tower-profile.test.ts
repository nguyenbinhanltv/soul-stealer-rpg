import { describe, expect, it } from 'vitest';
import { BONDS, FORMATIONS } from '../src/game/config';
import { starter, validBuild, type Build } from '../src/game/schoolBuild';
import { blankProfile, catchUp, fitting, grow, isBlank, join, KEPT, listsOf, over, placed, readProfile, readSent, ROOM, sameProfile, type NamedBuild } from '../src/tower/profile';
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
      expect(holds(both, theirs)).toEqual([]);
      expect(holds(both, mine)).toEqual([]);
    }
  });
  it('takes the better of what two devices have trained with one build, and begins again when it was saved anew', () => {
    const at = (attempts: number, best: number, parries: number) => readProfile({ builds: [{ name: 'A', blade: 'crush', formation: 'peacock', attempts, best, parries }] });
    const [seen, desk, phone, anew] = [at(5, 10, 3), at(25, 80, 30), at(6, 10, 4), at(0, 0, 0)];
    expect(catchUp(desk, known(seen), phone).builds).toEqual(desk.builds);
    expect(catchUp(phone, known(seen), desk).builds).toEqual(desk.builds);
    expect(catchUp(at(9, 9, 40), known(seen), desk).builds).toEqual(at(25, 80, 40).builds);
    expect(catchUp(desk, known(seen), anew).builds).toEqual(anew.builds);
    // And the one who has not touched it says nothing about it.
    expect(catchUp(anew, known(seen), seen).builds).toEqual(anew.builds);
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
  const cloister: Build = { skills: ['anchor', 'focus'], augment: 'plain', weapon: 'reed', charm: 'cord' };
  const taught = (...builds: Build[]) => readProfile({ school: { xp: 0, bestWave: 0, presets: builds.map((it, slot) => ({ slot, build: it })) } });
  it('leaves the places of a device alone, also where two of them hold the same', () => {
    const own = [cloister, starter(), cloister];
    const { presets } = taught(...own).school;
    expect(presets).toHaveLength(1);
    expect(placed(presets, own, { had: listsOf(taught(...own)), copies: true })).toEqual(own);
    // Skills that were learned in another order make no other build.
    const turned = { ...cloister, skills: [...cloister.skills].reverse() };
    expect(placed(presets, [starter(), turned], { copies: true })).toEqual([starter(), turned, starter()]);
  });
  it('puts a new build of the school into a free place, and takes one away that was deleted elsewhere', () => {
    const wind: Build = { skills: ['pursuit'], augment: 'lunge', weapon: 'sun', charm: 'pearl' };
    const had = listsOf(taught(cloister));
    expect(placed(taught(cloister, wind).school.presets, [cloister], { had, copies: true })).toEqual([cloister, wind, starter()]);
    expect(placed(taught(wind).school.presets, [cloister], { had, copies: true })).toEqual([wind, starter(), starter()]);
    // One that the account has never had stays.
    expect(placed(taught(wind).school.presets, [cloister], { had: listsOf(taught()), copies: true })).toEqual([cloister, wind, starter()]);
  });
  const named = (name: string, more: object = {}) => ({ ...build, name, ...more }) as NamedBuild;
  const lots = (n: number, name = 'b') => readProfile({ builds: Array.from({ length: n }, (_, i) => named(name + String(i).padStart(3, '0'))) });
  it('never lets a page put more builds into an account than it has room for', () => {
    let account = blankProfile(),
      most = 0;
    const dies = dice(3);
    for (let i = 0; i < 1000; i++) {
      const sent = join(dies.chance(0.7) ? account : blankProfile(), { ...someProfile(dies), builds: lots(1 + dies.below(20), 'n' + i + '-').builds });
      const next = fitting(dies.chance(0.5) ? sent : join(account, sent), account);
      expect(next.builds.length).toBeLessThanOrEqual(KEPT.builds);
      expect(next.school.presets.length).toBeLessThanOrEqual(KEPT.presets);
      // What only grows goes in all the same.
      expect(holds(next, { ...sent, builds: [], school: { ...sent.school, presets: [] } })).toEqual([]);
      account = next;
      most = Math.max(most, next.builds.length);
    }
    expect(most).toBe(KEPT.builds);
  });
  it('gives the builds that are there already the first right to their places', () => {
    const [full, more] = [lots(KEPT.builds, 'z'), lots(3, 'a')];
    expect(fitting(join(full, more), full).builds).toEqual(full.builds);
    // Two accounts that have become one have more of them. Nothing is taken from them, and nothing comes to them.
    const two = join(full, lots(20, 'y'));
    expect(fitting(two, two)).toEqual(two);
    expect(fitting(join(two, more), two).builds).toEqual(two.builds);
    const fewer = { ...two, builds: two.builds.slice(0, KEPT.builds - 1) };
    expect(fitting(join(fewer, more), two).builds).toHaveLength(KEPT.builds);
  });
  it('takes the name of a blade, a formation or a bond, and no list with the name in it', () => {
    const good = { ...build, name: 'x', blade: 'slash', bond: Object.keys(BONDS)[0] };
    expect(readProfile({ builds: [good] }).builds).toHaveLength(1);
    for (const field of ['blade', 'formation', 'bond', 'name', 'called', 'attempts'] as const) {
      const value = field === 'called' ? 'x' : good[field];
      for (const wrong of [[value], [[value]], { 0: value }, { toString: () => value }]) {
        expect(readProfile({ builds: [{ ...good, [field]: wrong }] }).builds, field).toEqual([]);
        expect(readSent({ builds: [{ ...good, [field]: wrong }], school: { presets: [] } })?.builds, field).toEqual([]);
      }
    }
    for (const field of ['augment', 'weapon', 'charm', 'skills'] as const) {
      const wrong = { ...cloister, [field]: [cloister[field]] };
      expect(readProfile({ school: { presets: [{ slot: 0, build: wrong }] } }).school.presets, field).toEqual([]);
    }
  });
  it('believes no page that says a run was proven, nor lists that no device could fill', () => {
    const run = { wave: 99, points: 1, time: 1, season: 1, at: 1 };
    const whole = { ...lots(2), proven: run };
    expect(readProfile(whole).proven).toEqual(run);
    expect(readSent(whole)).toEqual(lots(2));
    const record = { wave: 3, points: 1, time: 1 };
    expect(readSent({ ...whole, callings: { fist: { record, proven: run }, seal: { proven: run } } })).toEqual({ ...lots(2), callings: { fist: { record, proven: null } } });
    for (const bad of [null, [], {}, { builds: [] }, { school: { presets: [] } }, { ...whole, builds: {} }]) expect(readSent(bad)).toBeNull();
    const long = Array.from({ length: 400 }, (_, i) => i);
    for (const bad of [{ days: long }, { medals: long }, { days: 'x' }, { builds: long }, { school: { presets: long } }]) expect(readSent({ ...whole, ...bad })).toBeNull();
  });
  it('reads whatever it is given down to what the Tower knows', () => {
    for (const junk of [undefined, null, 7, 'x', [], { record: 5, foes: [], builds: {}, school: null, manual: 'a', days: [{}] }]) {
      expect(isBlank(readProfile(junk))).toBe(true);
    }
    const profile = readProfile({
      record: { wave: 3, points: -1, time: 4 },
      callings: { fist: { record: { wave: 0, points: 1, time: 4 } }, seal: { record: { wave: 3, points: 1, time: 4 }, proven: 7 }, sword: { record: { wave: 9, points: 1, time: 4 } }, archer: 5 },
      foes: JSON.parse('{"husk":3,"wisp":-1,"kasa":1.5,"nobody":4,"__proto__":{"mada":5}}'),
      blades: { slash: 99 },
      duels: { husk: { time: 0, unscathed: true }, wisp: { time: 4, unscathed: 'yes' } },
      school: { xp: 1e12, bestWave: 4, presets: [{ slot: 9, build: starter() }] },
      builds: [{ ...build, name: '   ' }, { ...build, name: 'x', formation: 'toString' }, { ...build, name: 'y'.repeat(29) }],
      manual: [100, 2],
      days: [3, 3, 1, 'a', -4],
    });
    expect(profile.record).toBeNull();
    expect(profile.callings).toEqual({ seal: { record: { wave: 3, points: 1, time: 4 }, proven: null } });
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
  const values: Record<string, unknown[]> = { language: ['vi', 'en'], keys: [{ dash: 'KeyG' }, {}], binds: [{ q: 'KeyN', 'world.map': 'KeyU' }, {}], shake: ['off', 'full'], looks: [true, false], largeText: [true, false] };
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
    expect(readChoices({ shake: { at: 1, value: 'loud' }, looks: { at: 'now', value: true }, keys: { at: 1, value: 'KeyG' }, binds: { at: 1, value: ['KeyG'] } })).toEqual({});
    // Two commands on one key would leave one of them without.
    expect(readChoices({ binds: { at: 1, value: { q: 'KeyN', e: 'KeyN' } } })).toEqual({});
    expect(readChoices({ binds: { at: 1, value: { r: 'KeyN', nonsense: 'KeyU', q: 'KeyP' } } })).toEqual({ binds: { at: 1, value: { r: 'KeyN' } } });
    expect(readChoices('x')).toEqual({});
    // Nobody knows when it was made, and that stays so however far the clocks are apart.
    expect(readChoices({ language: { at: 0, value: 'en' } }, 1_400_000, -3_600_000)).toEqual({ language: { at: 0, value: 'en' } });
  });
});
