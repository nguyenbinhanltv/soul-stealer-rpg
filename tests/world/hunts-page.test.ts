import { createElement as h, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, expect, it } from 'vitest';
import { load, speakers } from '../../src/i18n';
import { HuntMap, huntTask, WorldHunts } from '../../src/ui/WorldHunts';
import { Companions, Compass } from '../../src/ui/WorldHub';
import { freshHero } from '../../src/world/build';
import { numbers, planOf, type Grade, type HuntView } from '../../src/world/hunts';
import { features, unlock } from '../../src/world/journey';
import type { Frame, Member, Pose } from '../../src/world/protocol';

beforeAll(async () => void (await Promise.all([load('vi'), load('en')])));
const nothing = () => {};
const plain = (markup: string) => markup.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
function page(
  xp: number,
  run?: Partial<HuntView>,
  last?: { grade: Grade; number: number; cleared: number },
  lobby?: Partial<NonNullable<Frame['lobby']>>,
) {
  const hero = freshHero('An');
  unlock(hero, [...features], 0);
  hero.xp = xp;
  if (last) hero.journey!.hunts!.last = { id: 'before', ...last };
  const props = {
    ...{ hero, send: nothing, track: nothing, open: nothing, busy: false },
    self: { id: 'me', name: 'An', x: 0, z: 78 },
    frame: { tick: 600, area: 'shore', camps: [], combat: false, dead: 0, run, lobby },
  };
  const markup = renderToStaticMarkup(h(WorldHunts, props as unknown as ComponentProps<typeof WorldHunts>));
  return plain(markup);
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
it('puts what the vote waits for above what there is to read', () => {
  const lobby = { kind: 'hunt', grade: 2, names: ['An', 'Bình', 'Chi', 'Dũng'], ready: [false, true, false, false] } as const,
    said = page(33000, undefined, undefined, { ...lobby, names: [...lobby.names], ready: [...lobby.ready], left: 20, mine: 0, search: false });
  const [names, ready, quit, rule] = ['Dũng', '|Sẵn sàng|', 'Rời hàng chờ', 'lửa trên đất'].map((word) => said.lastIndexOf(word));
  expect(names).toBeGreaterThan(0);
  expect([ready > names, quit > ready, rule > quit]).toEqual([true, true, true]);
});
it('asks before the first stage without a word about pay that is not there', () => {
  // The question itself opens with a press, so only the words are held here against each other.
  expect(speakers.vi('hunts.leaveNone')).not.toMatch(/\d/);
  expect(speakers.en('hunts.leaveNone')).toBe('No stage is cleared yet, so nothing is paid.');
});
it('names in each line of the highest grade all that it speaks of, in English too', () => {
  expect(speakers.en('hunts.rule2')).toMatch(/Perilous.*leader.*Enemies that fall/);
  expect(speakers.en('hunts.marks', { n: 1, blank: 8, plate: 32 })).toContain('gives 1 hunt mark.');
  expect(speakers.en('hunts.marksLeft', { have: 0, blank: 8, plate: 32 })).toContain('Hunt marks so far: 0');
});
const me = { id: 'me', name: 'An', kind: 'ronin', x: 0, z: -40, hp: 90, max: 100, face: 0 } as Pose,
  mate = { ...me, id: 'b', name: 'Bình', x: 6, hp: 20 },
  /** What the party tells: the body at the dock, as it was when they went in. */
  told = (over: Partial<Member> = {}): Member => ({ ...{ id: 'b', name: 'Bình', area: 'shore', x: 0, z: 78, hp: 100, max: 100, goal: '', online: true }, ...over }),
  team = (...members: Member[]) => ({ op: 'team' as const, members: [told({ id: 'me', name: 'An' }), ...members] });
const within = (area: 'shore' | 'lake', areaPreview = false) =>
  ({ ...{ tick: 600, area, camps: [], combat: true, dead: 0, areaPreview }, run: view({ grade: 1, goal: { x: 20, z: -52 } }) }) as unknown as Frame;
it('tells how a companion in the same hunt is, on the lake as on the shore', () => {
  const row = (frame: Frame, actors: Pose[], who = told()) =>
    renderToStaticMarkup(h(Companions, { ...{ frame, self: me, actors, team: team(who), open: nothing } }));
  for (const area of ['shore', 'lake'] as const) {
    expect(plain(row(within(area), [me, mate]))).toContain('20/100');
    expect(row(within(area), [me, mate])).toContain('data-low="true"');
    expect(plain(row(within(area), [me, { ...mate, hp: 0 }]))).toContain('Đã gục');
    expect(plain(row(within(area, true), [me, mate]))).toContain('! 20%');
    // Whoever stayed outside is not there, whatever ground the hunt goes over.
    expect(plain(row(within(area), [me]))).toContain('Bến Đèn');
    expect(plain(row(within(area, true), [me]))).toContain('Bến · 100%');
  }
  expect(plain(row(within('lake'), [me, mate], told({ online: false })))).toContain('Nối lại…');
});
it('points the compass at no call from outside the hunt', () => {
  const ping = { x: 0, z: 78, area: 'shore' as const, text: 'Bình · Đến đây', from: 'b' },
    draw = (frame: Frame) =>
      renderToStaticMarkup(h(Compass, { ...{ frame, self: me, actors: [me], team: team(told()), ping, dest: null } }));
  expect(draw(within('shore'))).not.toContain('r="3.1"');
  expect(draw({ ...within('shore'), run: undefined })).toContain('r="3.1"');
});
it('shows on the map of a hunt where it goes next and who is there, and none of the state of the region', () => {
  const frame = within('shore'),
    map = renderToStaticMarkup(
      h(HuntMap, { ...{ frame, self: me, actors: [me, mate], team: team(told()), t: speakers.vi, run: frame.run as HuntView } }),
    );
  expect(plain(map)).toContain('Tới bãi kế tiếp|Cách 23 m');
  expect(map).toContain('transform="translate(20 -52)"');
  expect(map).toContain('translate(6 -40)');
  expect(map).not.toMatch(/Đang hồi|Quỷ Môn ·|data-mark="camp|translate\(0 78\)" stroke="rgb\(var\(--companion/);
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
  expect(task({ phase: 'fight' }, false)[1]).toBe('Down · You stand up when your party clears the stage');
});
