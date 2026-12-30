import { expect, it } from 'vitest';
import { craft, freshHero } from '../../src/world/build';
import { callingOf, changeWait, craftsmen } from '../../src/world/callings';
import { gateAdvice, gateContribution } from '../../src/world/gate';
import { features, journeyCommand, unlock } from '../../src/world/journey';
import { places } from '../../src/world/shore';
import { add, applied, total, work } from '../../src/world/workshop';
import { Zone } from '../../src/world/zone';
import { fighter } from './arena';
import { shown } from './spoken';

const month = 30 * 86400000;
const forge = { area: 'shore' as const, ...places.forge, areaPreview: true as const };
const shrine = { area: 'shore' as const, ...places.shrine, areaPreview: true as const };

function withCopy() {
  const h = freshHero('Chi', 'sword');
  h.xp = 1400;
  h.ash = 600;
  unlock(h, [...features], 0);
  for (const id of ['focus', 'link', 'sun']) craft(h, id);
  const bench = h.journey!.bench!;
  add(bench, 'blank', 4, true);
  work(h, forge, 'copy:sun:0', 0);
  work(h, forge, 'equip:r1:0', 0);
  work(h, forge, 'raise:r1:1', 0);
  h.mastery.slash = 78;
  journeyCommand(h, shrine, 'class:seal', 0);
  work(h, forge, 'equip:sun:0', 0);
  h.mastery.crush = 34;
  return { h, bench };
}

it('does not melt a spare still worn in a different calling, even after reloading without classes', () => {
  const { h, bench } = withCopy();
  expect(bench.refs[0].weapon?.id).toBe('sun');
  expect(h.shelves?.sword?.refs?.[0].weapon?.id).toBe('r1');
  const before = structuredClone(h);
  expect(() => journeyCommand(h, forge, 'shop:melt:r1:2@1', 1)).toThrow('Kiếm Sĩ');
  expect(h).toEqual(before);
  unlock(h, ['realm', 'gear'], 0);
  expect(callingOf(h)).toBe('sword');
  expect(applied(h).weapon).toBe(1);
  expect(() => journeyCommand(h, forge, 'shop:melt:r1:2@1', 1)).toThrow();
  unlock(h, [...features], 0);
  expect(callingOf(h)).toBe('seal');
  expect(h.mastery.crush).toBe(34);
  expect(() => journeyCommand(h, shrine, 'class:sword', month - 1)).toThrow('1 ngày');
  journeyCommand(h, shrine, 'class:sword', month);
  expect(h.mastery.slash).toBe(78);
  expect(applied(h).weapon).toBe(1);
  expect(h.ash).toBe(before.ash);
  expect(h.xp).toBe(before.xp);
  expect(h.owned).toEqual(before.owned);
  expect(changeWait(h, month)).toBe(30);
  work(h, forge, 'equip:sun:1', month);
  const old = total(bench, 'blank');
  work(h, forge, 'melt:r1:2', month);
  expect(total(bench, 'blank')).toBe(old + 1);
});

it('keeps the shared equipment rule and its standard message on an ordinary region', () => {
  const { h, bench } = withCopy();
  expect(() => journeyCommand(h, { ...places.forge, area: 'shore' }, 'shop:melt:r1:2@1', 1)).toThrow(
    'Lớp khác còn đeo món này',
  );
  expect(bench.items.some(i => i.id === 'r1')).toBe(true);
});

it.each([true, false])('opens all three from 479 to 480 without changing costs, preview %s', preview => {
  const h = freshHero('Liễu');
  h.ash = 62;
  h.xp = 479;
  unlock(h, ['realm', 'classes'], 0);
  for (const to of ['fist', 'seal', 'sword'] as const) {
    journeyCommand(h, shrine, 'class:' + to, 0);
    const p = new Zone('shore', to, preview).join('one', h);
    expect([p.max, p.poise, p.calling]).toEqual([craftsmen[to].health, craftsmen[to].poise, to]);
    expect(changeWait(h, 0)).toBe(0);
  }
  h.xp = 480;
  journeyCommand(h, shrine, 'class:seal', 2);
  expect(changeWait(h, 2)).toBe(30);
  expect([h.ash, h.xp]).toEqual([62, 480]);
});

it('calls for an equipped breaker only while the last gate seal is closed', () => {
  const z = new Zone('shore', 'advice', true);
  const gate = { ...z.gateInfo('player'), phase: 'fight' as const, layer: 3, open: false };
  expect(shown(gateAdvice(gate, false))).toBe('Chờ mở rồi đánh ba lần');
  for (const [id, name] of [['sword', 'Phá Sơn'], ['seal', 'Thạch Trận'], ['fist', 'Băng Kình']] as const)
    expect(shown(gateAdvice(gate, true), fighter(id))).toBe(name + ' mở khóa');
  expect(shown(gateAdvice({ ...gate, open: true }, false))).toBe('Đánh vào lõi');
  expect(shown(gateAdvice({ ...gate, layer: 1 }, false))).toContain('quét');
  expect(shown(gateAdvice({ ...gate, layer: 2 }, true))).toContain('Đỡ');
});

it('keeps individual credit distinct from the instruction for the current seal', () => {
  const z = new Zone('shore', 'credit', true);
  const gate = { ...z.gateInfo('player'), phase: 'fight' as const };
  expect(shown(gateContribution(gate))).toBe('Chưa góp công');
  expect(shown(gateContribution({ ...gate, credit: 1, recorded: true }))).toBe('Đã góp nhịp này');
  expect(shown(gateContribution({ ...gate, credit: 1, creditLeft: 35 }))).toBe('Chưa góp nhịp này');
  expect(shown(gateContribution({ ...gate, credit: 3, creditLeft: 8 }))).toBe('Giữ công · còn 8s');
  expect(shown(gateContribution({ ...gate, credit: 3, creditLeft: 0 }))).toBe('Đánh tiếp để giữ công');
});
