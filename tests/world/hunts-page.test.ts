import { createElement as h, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, expect, it } from 'vitest';
import { load, speakers } from '../../src/i18n';
import { huntTask, WorldHunts } from '../../src/ui/WorldHunts';
import { freshHero } from '../../src/world/build';
import { numbers, planOf, type Grade, type HuntView } from '../../src/world/hunts';
import { features, unlock } from '../../src/world/journey';

beforeAll(async () => void (await Promise.all([load('vi'), load('en')])));
const nothing = () => {};
function page(xp: number, run?: Partial<HuntView>, last?: { grade: Grade; number: number; cleared: number }) {
  const hero = freshHero('An');
  unlock(hero, [...features], 0);
  hero.xp = xp;
  if (last) hero.journey!.hunts!.last = { id: 'before', ...last };
  const props = {
    ...{ hero, send: nothing, track: nothing, open: nothing, busy: false },
    self: { id: 'me', name: 'An', x: 0, z: 78 },
    frame: { tick: 600, area: 'shore', camps: [], combat: false, dead: 0, run },
  };
  const markup = renderToStaticMarkup(h(WorldHunts, props as unknown as ComponentProps<typeof WorldHunts>));
  return markup.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
}
const view = (over: Partial<HuntView>): HuntView => ({
  ...{ kind: 'hunt', grade: 0, number: 0, step: 0, phase: 'walk', left: 7, seconds: 600, alive: 1 },
  ...{ goal: { x: 0, z: 0 }, marks: [], ground: undefined },
  ...over,
});
/** The first hunt of a grade with this turn or this lord. */
const numbered = (grade: Grade, what: 'turn' | 'lord', is: string) => {
  for (let n = 0; n < numbers; n++) if (planOf(n, grade)[what] === is) return n;
  throw Error(is);
};

it('puts the way in above what a hunt is, and says how the last one went', () => {
  const said = page(0);
  expect(said).toContain('|Vào một mình|');
  expect(said.indexOf('Vào một mình')).toBeLessThan(said.indexOf('tối đa 12 phút'));
  expect(said).not.toContain('Chuyến trước');
  expect(page(0, undefined, { grade: 0, number: 3, cleared: 2 })).toContain('Chuyến trước: Thường · qua 2/5 chặng');
});
it('keeps the surprise and the lord to itself until somebody stands before them', () => {
  const number = numbered(1, 'turn', 'seals'),
    before = page(12000, view({ grade: 1, number, step: 2 })),
    there = page(12000, view({ grade: 1, number, step: 2, phase: 'fight' }));
  expect(before).toContain('Ải số ' + number + ' · Hiểm');
  expect(before).toContain('Biến cố giữa đường');
  expect(there).not.toContain('Biến cố giữa đường');
  expect(there).toContain('Thủ lĩnh');
});
it('says in both languages what there is to do at every step', () => {
  const task = (over: Partial<HuntView>, up = true) => (['vi', 'en'] as const).map((l) => huntTask(speakers[l], view(over), up));
  const walks = [0, 1, 2, 3, 4].map((step) => task({ step }));
  expect(walks.map(([vi]) => vi)).toEqual([
    ...['Tới bãi kế tiếp', 'Tới bãi kế tiếp', 'Tới bãi thứ ba', 'Tới bãi thứ ba', 'Tới chỗ thủ lĩnh'],
  ]);
  expect(walks[2][1]).toBe('On to the third camp');
  expect(task({ phase: 'fight' })).toEqual(['Còn 7 quái', '7 enemies left']);
  const turn = (is: string, left: number) => task({ step: 2, phase: 'fight', left, number: numbered(0, 'turn', is) });
  expect(turn('lamp', 9)).toEqual(['Đứng cạnh đèn · Còn 9 giây', 'Stand by the lamp · 9 s']);
  expect(turn('seals', 2)).toEqual(['Đứng lên ấn theo số · Còn 2 ấn', 'Step on the seals in order · 2 left']);
  expect(turn('ambush', 1)).toEqual(['Bị phục kích · Còn 1 quái', 'Ambush · 1 enemy left']);
  expect(task({ step: 4, phase: 'fight', number: numbered(0, 'lord', 'twins') })[0]).toBe('Hạ Đôi quỷ canh');
  expect(task({ phase: 'fight' }, false)[1]).toBe('Down · Your party can still clear the stage');
});
