import { expect, it } from 'vitest';
import { features, journeyCommand, unlock, type Feature } from '../../src/world/journey';
import { callingOf, callings, changeCalling, changeWait, craftsmen, wear } from '../../src/world/callings';
import { craft, freshHero, resolveHero, type Hero } from '../../src/world/build';
import { finished } from '../../src/world/deeds';
import { places } from '../../src/world/shore';
import { shelvedBy, usedBy } from '../../src/world/workshop';
import { equip } from '../../src/world/zone';
import { player } from '../../src/world/hits';
import { shown, spoken } from './spoken';

// What a realm is worth is measured in stature.test.ts. Here only the calling changes a number.
const day = 24 * 60 * 60 * 1000,
  all = features.filter((f) => f !== 'stature'),
  without = all.filter((f) => f !== 'classes');
function veteran(flags: Feature[] = all, xp = 20315) {
  const h = freshHero('Bạch');
  Object.assign(h, { xp, ash: 9000, rootKnown: true });
  unlock(h, flags, xp);
  return h;
}
const sets = (h: Hero) =>
  structuredClone({
    presets: h.presets,
    active: h.active,
    mastery: h.mastery,
    refs: h.journey!.bench!.refs,
    kits: h.journey!.arts!.kits,
  });

it('leaves everybody a swordsman with the numbers of before', () => {
  for (const flags of [[], without, all] as Feature[][]) {
    const h = veteran(flags);
    expect(callingOf(h)).toBe('sword');
    expect(resolveHero(h)).toMatchObject({ max: 120, poise: 30 });
    expect(h).not.toHaveProperty('calling');
    expect(h).not.toHaveProperty('worn');
    expect(h).not.toHaveProperty('shelves');
  }
});

it('opens the callings only at the stele, and none that it does not know', () => {
  const h = veteran(),
    before = structuredClone(h),
    stele = { ...places.shrine, area: 'shore' as const };
  for (const to of ['sword', 'monk', 'toString', '__proto__', '', 'fist '])
    expect(() => journeyCommand(h, stele, 'class:' + to, 0)).toThrow();
  expect(() => journeyCommand(h, { ...places.gate, area: 'shore' }, 'class:fist', 0)).toThrow('Đến bia đá');
  expect(h).toEqual(before);
  expect(spoken(journeyCommand(h, stele, 'class:fist', 0))).toBe('Đã đổi lớp · Võ phu');
  expect(spoken(journeyCommand(veteran(), stele, 'class:seal', 0))).toBe('Đã đổi lớp · Trận sư');
  h.turned = undefined;
  expect(spoken(journeyCommand(h, stele, 'class:sword', 0))).toBe('Đã đổi lớp · Kiếm Sĩ');
});

it('keeps the sets and the skill of each calling apart and gives them back whole', () => {
  const h = veteran();
  h.mastery = { slash: 300, pierce: 12, crush: 260 };
  craft(h, 'sun');
  craft(h, 'spread');
  craft(h, 'preset-1');
  craft(h, 'pair-pierce-slash');
  h.journey!.arts!.kits[1] = { art: 'ward', alternate: false };
  const sword = sets(h),
    shared = structuredClone({ xp: h.xp, ash: h.ash, owned: h.owned, items: h.journey!.bench!.items });

  changeCalling(h, 'fist', 0, callings);
  expect(h.mastery).toEqual({ slash: 0, pierce: 0, crush: 0 });
  expect(h.active).toBe(1);
  expect(h.presets[0]).toMatchObject({ weapon: 'sun', spread: false });
  expect(h.journey!.bench!.refs[0].weapon?.id).toBe('sun');
  expect(h.journey!.arts!.kits.map((k) => k.art)).toEqual(['none', 'none', 'none']);
  expect({ xp: h.xp, ash: h.ash, owned: h.owned, items: h.journey!.bench!.items }).toEqual(shared);
  h.mastery.crush = 48;
  craft(h, 'pair-crush-pierce');
  const fist = sets(h);

  changeCalling(h, 'sword', 0, callings);
  expect(sets(h)).toEqual(sword);
  changeCalling(h, 'fist', 40 * day, callings);
  expect(sets(h)).toEqual(fist);
});

it('melts no piece that another calling wears, however long ago it was put on', () => {
  const h = veteran(),
    b = h.journey!.bench!,
    at = { ...places.forge, area: 'shore' as const };
  h.owned.push('link', 'sun', 'mist');
  Object.assign(b.supply, { blank: { free: 9, bound: 0 } });
  craft(h, 'sun');
  const shop = (op: string, id: string) =>
    journeyCommand(h, at, 'shop:' + op + ':' + id + ':' + b.items.find((i) => i.id === id)!.revision, 0);
  const turn = (to: string) => {
    delete h.turned;
    changeCalling(h, to, 0);
  };
  shop('copy', 'sun');
  shop('copy', 'sun');
  shop('equip', 'r1');
  shop('raise', 'r1');
  turn('fist');
  shop('equip', 'mist');
  expect([usedBy(b, 'r1'), shelvedBy(h, 'r1')]).toEqual([[], ['sword']]);
  expect(() => shop('melt', 'r1')).toThrow('Lớp khác còn đeo món này');
  expect([shelvedBy(h, 'r2'), spoken(shop('melt', 'r2'))]).toEqual([[], 'Tháo Nhật kiếm · +1 phôi khóa']);
  turn('seal');
  expect(() => shop('melt', 'r1')).toThrow('Lớp khác còn đeo món này');
  turn('sword');
  expect(b.refs[0].weapon).toEqual({ id: 'r1', line: 0 });
  // Put away by the only one who had it on, it can go.
  shop('equip', 'sun');
  expect([shelvedBy(h, 'r1'), spoken(shop('melt', 'r1'))]).toEqual([[], 'Tháo Nhật kiếm · +1 phôi khóa']);
});

it('gives each calling its own health and poise, on top of the same gear', () => {
  const h = veteran();
  h.owned.push('link', 'anchor', 'pearl');
  h.presets[0].charm = 'pearl';
  const sword = resolveHero(h);
  changeCalling(h, 'fist', 0, callings);
  const fist = resolveHero(h);
  expect(fist.max - sword.max).toBe(craftsmen.fist.health - craftsmen.sword.health);
  expect(fist.poise - sword.poise).toBe(craftsmen.fist.poise - craftsmen.sword.poise);
  expect(fist.power).toBe(sword.power);
});

it('tells at the end of a trip what was learnt on it, not what another calling knew before', () => {
  const h = freshHero('An');
  unlock(h, [...features], 0);
  h.mastery.slash = 240;
  const fist = structuredClone(h);
  changeCalling(fist, 'fist', 1);
  expect(finished(h, fist)).toEqual([]);
  const back = structuredClone(fist);
  changeCalling(back, 'sword', 2);
  expect(back.mastery.slash).toBe(240);
  expect(finished(fist, back)).toEqual([]);
  fist.mastery.pierce = 240;
  expect(finished(h, fist).map((said) => shown(said))).toEqual(['Điểm Kình 240 điểm']);
  // Learnt first and changed after that, in the words of the calling it was learnt in.
  const later = structuredClone(fist);
  changeCalling(later, 'seal', 3);
  expect(finished(h, later).map((said) => shown(said))).toEqual(['Điểm Kình 240 điểm']);
  const sword = structuredClone(h);
  sword.mastery.pierce = 48;
  for (const to of ['fist', 'seal'] as const) {
    const changed = structuredClone(sword);
    changeCalling(changed, to, 1);
    expect(finished(h, changed).map((said) => shown(said)), to).toEqual(['Kinh Lôi 48 điểm']);
  }
});
it('rations changes from 480 on, but not the first one of an older fighter', () => {
  const young = freshHero('Non', 'sword');
  young.xp = 479;
  unlock(young, all, 0);
  for (let i = 0; i < 6; i++) changeCalling(young, i % 2 ? 'sword' : 'fist', i, callings);
  expect(young.turned).toBeUndefined();
  young.xp = 480;
  changeCalling(young, 'fist', 0, callings);
  expect(changeWait(young, 0)).toBe(30);
  expect(changeWait(young, 30 * day - 1)).toBe(1);
  expect(() => changeCalling(young, 'sword', 30 * day - 1, callings)).toThrow('sau 1 ngày');
  changeCalling(young, 'sword', 30 * day, callings);

  const old = veteran();
  changeCalling(old, 'seal', 0, callings);
  expect(old.turned).toBeUndefined();
  changeCalling(old, 'sword', 1, callings);
  expect(() => changeCalling(old, 'fist', 2, callings)).toThrow('sau 30 ngày');
});

it('fights as a swordsman while the switch is off and remembers the choice', () => {
  const h = veteran();
  h.mastery.slash = 77;
  changeCalling(h, 'fist', 0, callings);
  h.mastery.slash = 5;
  const kept = sets(h);
  unlock(h, without, 0);
  expect(callingOf(h)).toBe('sword');
  expect(h.mastery.slash).toBe(77);
  expect(resolveHero(h).max).toBe(120);
  h.mastery.slash++;
  unlock(h, all, 0);
  expect(callingOf(h)).toBe('fist');
  expect(sets(h)).toEqual(kept);
  expect(h.shelves!.sword!.mastery.slash).toBe(78);
  const again = structuredClone(h);
  wear(h);
  unlock(h, all, 0);
  expect(h).toEqual(again);
});

it('ends what a specialty had prepared when the fighter changes', () => {
  const h = veteran(),
    p = player('a', h),
    next = structuredClone(h);
  p.artState.turn = 99;
  p.hp = p.max;
  equip(p, structuredClone(h));
  expect(p.artState.turn).toBe(99);
  changeCalling(next, 'seal', 0, callings);
  equip(p, next);
  expect(p.artState.turn).toBe(-1);
  expect(p.hp).toBe(105);
  expect(p.poise).toBe(24);
});
