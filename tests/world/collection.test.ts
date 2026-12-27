import { expect, it } from 'vitest';
import { collect, craft, emptyBag, freshHero, grant, pouchSize } from '../../src/world/build';

it('keeps a full bag and overflow apart, converting duplicates without creating ash', () => {
  const hero = freshHero('Hà');
  const bag = (hero.bag = emptyBag());
  for (let i = 0; i <= pouchSize; i++) {
    const item = { source: 'hunt/' + i, pattern: i };
    collect(bag, item);
    collect(bag, item);
  }
  expect(bag.pouch).toHaveLength(24);
  expect(bag.waiting).toEqual([{ source: 'hunt/24', pattern: 24 }]);
  expect(bag.petals).toBe(0);
  expect(() => craft(hero, 'take-24')).toThrow();
  expect(() => craft(hero, 'wear-24')).toThrow();
  craft(hero, 'wear-1');
  craft(hero, 'store-1');
  craft(hero, 'take-24');
  expect(hero.style).toBe('');
  expect(bag.pouch[23]).toEqual({ source: 'hunt/24', pattern: 24 });
  expect(() => craft(hero, 'take-24')).toThrow();
  for (let i = 0; i < 5; i++) collect(bag, { source: 'boss/' + i, pattern: 1 });
  expect(bag.petals).toBe(5);
  expect(() => craft(hero, 'print-1')).toThrow();
  craft(hero, 'print-27');
  expect(bag.waiting.at(-1)?.pattern).toBe(27);
  expect(bag.petals).toBe(0);
  expect(hero.ash).toBe(0);
});
it('reserves impressions for successful hunts and supports characters created before bags', () => {
  const h = freshHero('Ly');
  delete h.bag;
  grant(h, { source: 'late', kind: 'late' });
  expect(h.bag).toBeUndefined();
  grant(h, { source: 'gate/a', kind: 'gate' }, () => 0.5);
  expect(h.bag).toMatchObject({ pouch: [{ source: 'gate/a', pattern: 15 }] });
  expect(h.ash).toBe(16);
});
