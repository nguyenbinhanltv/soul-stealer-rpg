/** The buttons of the four skills in the open world: one for each slot that he has, with its own name and sign. */
import { createElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { handOf } from '../../src/engine/hands';
import { secondOf } from '../../src/engine/commands';
import { DEFAULTS, flags } from '../../src/flags';
import { load, speakers } from '../../src/i18n';
import { looks } from '../../src/ui/crafts';
import { nameOf } from '../../src/ui/habits';
import { Commands, face } from '../../src/ui/WorldHub';
import { craftOf, skillsShown } from '../../src/ui/worldHud';
import { Training } from '../../src/ui/WorldTraining';
import { TouchButton } from '../../src/ui/touch/TouchControls';
import { freshHero } from '../../src/world/build';
import type { Calling } from '../../src/world/callings';
import type { Seen } from '../../src/world/crafts/craft';
import { chain, skills, ward } from '../../src/world/crafts/fist';
import { grand, reach } from '../../src/world/crafts/seal';
import { array } from '../../src/world/callings';
import { secondsOf } from '../../src/world/frames';
import type { Frame, Pose } from '../../src/world/protocol';
import { homeOf, skillsOf, slotsOf } from '../../src/world/skills';
import { stage } from './stage';

const callings: Calling[] = ['sword', 'fist', 'seal'];
const self = { id: 'me', kind: 'ronin', x: 0, z: 0, hp: 9, calling: 'sword' } as Pose;
const foe = { id: 'm1', kind: 'husk', x: 0, z: 3, hp: 9 } as Pose;
const frame = (craft?: Seen, rests: Frame['rests'] = {}) => ({ tick: 9, cast: 0, rests, craft }) as Frame;

beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
beforeEach(() => void Object.assign(flags, { keys: true }));
afterEach(() => {
  Object.assign(flags, DEFAULTS);
  vi.unstubAllGlobals();
});

describe('every skill of every calling', () => {
  for (const calling of callings)
    it('has a name, a short name and a sign: ' + calling, () => {
      const all = skillsOf(calling, {});
      for (const { id } of all) expect(looks[calling].skills[id], id).toBeDefined();
      const signs = all.map(({ id }) => looks[calling].skills[id]!.icon);
      expect(new Set(signs).size).toBe(signs.length);
      // One that says nothing would leave a black line over the buttons.
      const known = ['rest', 'far', 'circle'];
      for (const { id, move } of all) if (move.needs && !known.includes(move.needs)) expect(looks[calling].skills[id] && (looks[calling].reasons[move.needs] ?? move.needs === 'intent'), id).toBeTruthy();
      if (all.length > 1) for (const slot of slotsOf(calling, {})) expect(looks[calling].slots[slot], slot).toBeDefined();
    });
});

describe('the buttons of a swordsman', () => {
  const shown = (f: Frame, touch = false, near: Pose[] = [foe]) => skillsShown(f, self, touch, near);
  const ids = (f: Frame, touch = false, near?: Pose[]) => shown(f, touch, near).map(({ id }) => id);

  it('are one for each slot, in the order of the keys', () => {
    expect(shown(frame({ heat: 100, intent: 0 })).map(({ slot, id }) => slot + ' ' + id)).toEqual(['q thrust', 'e cast', 'r wheel', 'f issen']);
    const { icon, label } = face('thrust', 'sword', {}, speakers.vi);
    expect([icon, label]).toEqual(['pierce', 'Xuyên Vân']);
    expect(face('myriad', 'sword', {}, speakers.en).label).toBe('Vạn Kiếm Quy Tông (ten thousand swords)');
    expect(face('myriad', 'sword', {}, speakers.en, 'short').label).toBe('Vạn Kiếm');
  });

  it('are the old one as long as he has nothing else, or his page has the old keys', () => {
    const old = [{ slot: 'e', id: 'cast' }];
    expect(shown(frame())).toMatchObject(old);
    expect(face('cast', 'sword', undefined, speakers.vi)).toEqual({ icon: 'volley', label: 'Phi kiếm' });
    Object.assign(flags, { keys: false });
    const all = frame({ heat: 100, intent: 100 });
    expect(craftOf(all)).toBeUndefined();
    expect(shown(all)).toMatchObject(old);
    expect(shown(all)[0]).toMatchObject({ lit: false, ready: 1, lacks: undefined });
  });

  it('wait for heat, and turn into the great one when his intent is full', () => {
    const r = (craft: Seen) => shown(frame(craft))[2];
    expect(r({ heat: 0, intent: 0 })).toMatchObject({ id: 'wheel', lacks: 'heat', ready: 0, lit: false });
    expect(r({ heat: 100, intent: 0 })).toMatchObject({ id: 'wheel', lacks: undefined, ready: 1, lit: false });
    expect(r({ heat: 3, intent: 0, wheel: 40 })).toMatchObject({ id: 'wheel', lacks: undefined, lit: true });
    expect(r({ heat: 0, intent: 100 })).toMatchObject({ id: 'myriad', ready: 1, lit: true });
    // Its two blades turn round him.
    expect(shown(frame({ heat: 60, intent: 0, wheel: 40 }))[1]).toMatchObject({ id: 'cast', lacks: 'blades', ready: 0 });
  });

  it('light up for Nhất Thiểm only while somebody within reach is open, and thumbs have it only then', () => {
    const open: Seen = { heat: 0, intent: 0, open: [['m1', 30]] };
    expect(shown(frame(open))[3]).toMatchObject({ id: 'issen', lit: true, ready: 1 });
    expect(shown(frame({ heat: 0, intent: 0 }))[3]).toMatchObject({ lacks: 'opening', lit: false, ready: 0 });
    expect(shown(frame(open), false, [{ ...foe, z: 30 }])[3]).toMatchObject({ lacks: 'opening', lit: false });
    expect(ids(frame(open), true)).toContain('issen');
    expect(ids(frame({ heat: 0, intent: 0 }), true)).toEqual(['thrust', 'cast', 'wheel']);
  });

  it('count down each for itself', () => {
    const [q, e] = shown(frame({ heat: 0, intent: 0 }, { q: 90 }));
    expect(q).toMatchObject({ rest: 90, lit: false });
    expect(q!.ready).toBeGreaterThan(0);
    expect(q!.ready).toBeLessThan(1);
    expect(e).toMatchObject({ rest: 0, ready: 1 });
  });
});

describe('the buttons of a fist fighter', () => {
  const him = { ...self, calling: 'fist' } as Pose,
    shown = (craft: Seen, rests: Frame['rests'] = {}, touch = false) => skillsShown(frame(craft, rests), him, touch, [foe]),
    link = (by: 'rush' | 'ward_out' | 'quake', left = 200) => [by, left, 'slash'] as const;

  it('are one for each slot, in the order of the keys', () => {
    expect(shown({ blows: 0 }).map(({ slot, id }) => slot + ' ' + id)).toEqual(['q rush', 'e ward', 'r quake', 'f chain_thrust']);
    expect(face('ward', 'fist', {}, speakers.vi)).toEqual({ icon: 'ward', label: 'Hộ Thể' });
    expect(face('quake', 'fist', {}, speakers.en).label).toBe('Địa Chấn (earthquake)');
  });

  it('turn E into letting go while a ward stands, whatever that ward itself still rests for', () => {
    const e = (craft: Seen, rests?: Frame['rests']) => shown(craft, rests)[1];
    expect(e({ blows: 0 }, { e: 300 })).toMatchObject({ id: 'ward', rest: 300, ready: 0.5, lit: false });
    expect(e({ blows: 0, ward: [60, 1] }, { e: 540 })).toMatchObject({ id: 'ward_out', rest: 0, ready: 1, lacks: undefined, lit: true });
    // Everything else waits until his arms are free, and thumbs do not have the last one then.
    const all = shown({ blows: 100, ward: [60, 1], link: link('rush') });
    expect(all.map(({ lacks, lit }) => lacks + ' ' + lit)).toEqual(['held false', 'undefined true', 'held false', 'held false']);
    expect(shown({ blows: 100, ward: [60, 1], link: link('rush') }, {}, true).map(({ slot }) => slot)).toEqual(['q', 'e', 'r']);
  });

  it('light up for the ground once enough blows have landed', () => {
    const r = (blows: number) => shown({ blows })[2];
    expect(r(99)).toMatchObject({ lacks: 'blows', ready: 0, lit: false });
    expect(r(100)).toMatchObject({ lacks: undefined, ready: 1, lit: true });
  });

  it('show on F how the next chain ends, and only its name while nothing has landed', () => {
    const f = (craft: Seen, touch = false) => {
      const last = shown(craft, {}, touch).find(({ slot }) => slot === 'f');
      return last && [last.id, last.lit, face(last.id, 'fist', craft, speakers.vi, 'short', last.lacks && last.slot)];
    };
    expect(f({ blows: 0 })).toEqual(['chain_thrust', false, { icon: 'chain', label: 'Liên Hoàn' }]);
    expect(f({ blows: 0 }, true)).toBeUndefined();
    expect(f({ blows: 0, link: link('rush') }, true)).toEqual(['chain_thrust', true, { icon: 'drive', label: 'Xuyên Tâm' }]);
    expect(f({ blows: 0, link: link('ward_out') })).toEqual(['chain_push', true, { icon: 'push', label: 'Đẩy Sơn' }]);
    expect(f({ blows: 0, link: link('quake') })).toEqual(['chain_whirl', true, { icon: 'spin', label: 'Toàn Phong' }]);
  });

  it('have rings that run out with a ward and with the time for a chain, and one that blows fill', async () => {
    const rings = async (craft: Seen) => {
      const { gauges } = looks.fist,
        page = await stage(() => createElement('div', null, ...(['e', 'r', 'f'] as const).map((slot) => createElement('p', { key: slot }, createElement(gauges![slot]!, { craft })))));
      return page.each('P').map((p) => (p.children[0]?.children ?? []).filter(({ attributes: a }) => a.class !== 'gauge__bed').map(({ attributes: a }) => parseFloat(a['stroke-dasharray']!)));
    };
    expect(await rings({ blows: 40 })).toEqual([[], [0.4], []]);
    const [[early, none]] = await rings({ blows: 0, ward: [8, 0] }) as number[][],
      [[late, one]] = await rings({ blows: 0, ward: [98, 1] }) as number[][],
      [, , [half]] = await rings({ blows: 0, link: link('rush', 120) }) as number[][];
    expect([early, none, half]).toEqual([1, 0, 0.5]);
    // A blow that it stopped has made it longer.
    expect(late).toBeCloseTo(1 - 90 / (skills.ward.lasts + ward.more));
    expect(one).toBeCloseTo(1 / ward.most);
  });
});

describe('the buttons of a master of seals', () => {
  const her = { ...self, calling: 'seal' } as Pose,
    circle = (left = 5, x = 0, z = 6) => ({ id: 3, radius: 3, left, of: ['crush' as const], x, z }),
    shown = (craft: Seen, { rests = {}, touch = false, ...more }: Partial<Frame> & { touch?: boolean } = {}) =>
      skillsShown({ ...frame(craft, rests), area: 'shore', winter: false, iceOpen: false, ...more } as Frame, her, touch, [foe]),
    lacking = (craft: Seen, more?: Partial<Frame>) => shown(craft, more).map(({ lacks }) => lacks);

  it('are one for each slot, in the order of the keys', () => {
    expect(shown({ charge: 0 }).map(({ slot, id }) => slot + ' ' + id)).toEqual(['q shift', 'e inscribe', 'r grand', 'f unseal']);
    expect(face('grand', 'seal', {}, speakers.vi)).toEqual({ icon: 'widen', label: 'Đại Trận' });
    expect(face('unseal', 'seal', {}, speakers.en).label).toBe('Khai Trận (circle burst)');
  });

  it('wait for a circle that she can get to, and Đại Trận for its beats too', () => {
    expect(lacking({ charge: 100 })).toEqual(['circle', undefined, 'circle', 'circle']);
    expect(lacking({ charge: 99, circles: [circle()] })).toEqual([undefined, undefined, 'beats', undefined]);
    expect(lacking({ charge: 100, circles: [circle()] })).toEqual([undefined, undefined, undefined, undefined]);
    expect(lacking({ charge: 100, circles: [circle(5, 0, reach + 1)] })).toEqual(['away', undefined, 'away', 'away']);
    // A circle on the far bank of the lake, where only the bridge leads across. The other two need no way to it.
    const across = skillsShown({ ...frame({ charge: 100, circles: [circle(5, 0, -20)] }), area: 'lake', winter: false, iceOpen: false } as Frame, { ...her, x: 0, z: -9 }, false, []);
    expect(across.map(({ lacks }) => lacks)).toEqual(['shut', undefined, undefined, undefined]);
  });

  it('light up for Đại Trận alone, and thumbs have Khai Trận for as long as there is something to burst', () => {
    expect(shown({ charge: 100, circles: [circle()] }).map(({ lit }) => lit)).toEqual([false, false, true, false]);
    expect(shown({ charge: 100, circles: [circle()] }, { touch: true }).map(({ slot }) => slot)).toEqual(['q', 'e', 'r', 'f']);
    expect(shown({ charge: 100 }, { touch: true }).map(({ slot }) => slot)).toEqual(['q', 'e', 'r']);
    // Q rests for itself, whether there is a circle or not.
    expect(shown({ charge: 0, circles: [circle()] }, { rests: { q: 180 } })[0]).toMatchObject({ rest: 180, ready: 0.5, lacks: undefined });
  });

  it('have a ring that beats fill, and one that empties with the fullest circle', async () => {
    const rings = async (craft: Seen) => {
      const page = await stage(() => createElement('div', null, ...(['r', 'f'] as const).map((slot) => createElement('p', { key: slot }, createElement(looks.seal.gauges![slot]!, { craft })))));
      return page.each('P').map((p) => (p.children[0]?.children ?? []).filter(({ attributes: a }) => a.class === 'gauge__outer').map(({ attributes: a }) => parseFloat(a['stroke-dasharray']!)));
    };
    expect(await rings({ charge: 40 })).toEqual([[0.4], []]);
    expect(await rings({ charge: 100, circles: [circle(2), circle(6)] })).toEqual([[1], [0.75]]);
  });

  it('say why each of them did nothing, in both languages', () => {
    const { reasons } = looks.seal;
    for (const why of ['circle', 'beats', 'away', 'shut'] as const) for (const say of [speakers.vi, speakers.en]) expect(say(reasons[why]!).length, why).toBeGreaterThan(3);
    expect(speakers.vi(reasons.away!)).toBe('Trận quá xa');
  });
});

describe('a button that cannot be used', () => {
  const draw = async (craft?: Seen, rests?: Frame['rests']) => {
    const f = { ...frame(craft, rests), area: 'shore' } as Frame;
    const { body, each } = await stage(() => createElement(Commands, { hero: freshHero('An'), frame: f, self, touch: false, trying: false, mute: false, actors: [foe], act() {} } as never));
    expect(body.textContent).toContain('Xuyên Vân');
    return each('SPAN')
      .map(({ attributes: a }) => (a.class !== 'hub-hex' ? '' : a['data-ready'] === 'true' ? 'ready' : a['data-lacks'] ? 'lacks' : 'rests'))
      .filter(Boolean)
      .slice(-4);
  };
  it('shines while it rests, and not while something else is missing', async () => {
    expect(await draw({ heat: 0, intent: 0 }, { q: 90 })).toEqual(['rests', 'ready', 'lacks', 'lacks']);
    expect(await draw({ heat: 60, intent: 0, wheel: 40, open: [['m1', 30]] })).toEqual(['ready', 'lacks', 'ready', 'ready']);
  });
  it('says so under a thumb too', async () => {
    const thumb = async (more: object) => (await stage(() => createElement(TouchButton, { icon: 'whirl', className: '', children: '', onPress() {}, ...more } as never))).each('BUTTON')[0]!.attributes;
    expect(await thumb({ ready: 0, lacks: true })).toHaveProperty('data-lacks');
    expect(await thumb({ ready: 0.4 })).not.toHaveProperty('data-lacks');
  });
});

describe('the page of techniques', () => {
  /** What stands in the list, and what is told of one of them. */
  const page = async (craft?: Seen, calling: Calling = 'sword', tab?: string, where: Partial<Frame> = {}) => {
    const { each, find, text } = await stage(() =>
      createElement(Training, { hero: freshHero('An', calling), frame: { ...frame(craft), area: 'shore', ...where }, self: { ...self, calling }, page: 'skills', tab, open() {}, track() {} } as never),
    );
    return { names: each('B').map(text), list: text(find('hub-skills')), chosen: text(each('SECTION')[0]) };
  };
  it('lists every skill that he has, with what it takes', async () => {
    const { names, list } = await page({ heat: 0, intent: 0 });
    expect(names).toEqual(['Chém', 'Đỡ đòn', 'Xuyên Vân', 'Phi kiếm', 'Kiếm Luân', 'Vạn Kiếm', 'Nhất Thiểm', 'Lướt']);
    for (const says of ['5,5 giây', '3,5 giây', 'Đủ Nhiệt', 'Đầy Kiếm Ý', 'Địch sơ hở']) expect(list).toContain(says);
  });
  it('tells where heat, intent and an opening come from', async () => {
    const told = async (tab: string) => (await page({ heat: 0, intent: 0 }, 'sword', tab)).chosen;
    expect(await told('wheel')).toMatch(/Đòn trúng làm tăng Nhiệt.*bấm lần nữa để phóng/);
    expect(await told('myriad')).toMatch(/^Vạn Kiếm Quy Tông.*làm tăng Kiếm Ý/);
    expect(await told('issen')).toMatch(/đỡ đúng lúc làm địch sơ hở/);
    expect(await told('cast')).toMatch(/Phóng kiếm vào địch trong tầm\. Nguyệt Đao · Phá Sơn/);
  });
  it('lists those of a fist fighter, the three ends of Liên Hoàn each for itself', async () => {
    const { names, list } = await page({ blows: 0 }, 'fist');
    expect(names).toEqual(['Chém', 'Đỡ đòn', 'Song Kình', 'Hộ Thể', 'Phát Kình', 'Địa Chấn', 'Xuyên Tâm', 'Đẩy Sơn', 'Toàn Phong', 'Lướt']);
    for (const says of ['3,5 giây', '10 giây', 'Khi đang Hộ Thể', 'Đủ đòn trúng', 'Sau Song Kình', 'Sau Phát Kình', 'Sau Địa Chấn']) expect(list).toContain(says);
    const told = async (tab: string) => (await page({ blows: 0 }, 'fist', tab)).chosen;
    expect(await told('ward')).toMatch(/^Hộ Thể.*Chặn mọi đòn từ phía trước, trừ đòn không đỡ được như của Quỷ Môn/);
    expect(await told('ward_out')).toMatch(/^Phát Kình.*Bấm lần nữa/);
    expect(await told('quake')).toMatch(/^Địa Chấn.*ngã địch nhỏ xung quanh.*nổ lần nữa, rộng hơn/);
    // As long as the rules give him.
    for (const id of ['chain_thrust', 'chain_push', 'chain_whirl']) expect(await told(id), id).toContain(`Trong ${secondsOf(chain.window)} giây`);
    expect(speakers.en('world.saysChainPush')).toContain(`For ${secondsOf(chain.window)} seconds`);
    expect((await page(undefined, 'fist')).names).toHaveLength(4);
  });
  it('says that a guard leads out of Liên Hoàn only where it does', async () => {
    const duel = { terms: 'duel', blade: 'blades' } as unknown as Frame['duel'];
    for (const id of ['chain_thrust', 'chain_push', 'chain_whirl']) {
      const told = async (where?: Partial<Frame>) => (await page({ blows: 0 }, 'fist', id, where)).chosen;
      expect(await told(), id).toContain('Sau quyền thứ hai có thể đỡ ngay');
      for (const where of [{ duel }, { duel, arena: true }, { arena: true }] as const) expect(await told(where), id).not.toMatch(/đỡ/);
    }
  });
  it('lists those of a master of seals', async () => {
    const { names, list } = await page({ charge: 0 }, 'seal');
    expect(names).toEqual(['Chém', 'Đỡ đòn', 'Di Trận', 'Bày Trận', 'Đại Trận', 'Khai Trận', 'Lướt']);
    for (const says of ['6 giây', '7 giây', 'Đủ đòn trúng', 'Có trận ở gần']) expect(list).toContain(says);
    const told = async (tab: string) => (await page({ charge: 0 }, 'seal', tab)).chosen;
    // As far and as wide as the rules have it.
    expect(await told('shift')).toMatch(new RegExp(`^Di Trận.*không quá ${reach} m`));
    expect(await told('grand')).toMatch(new RegExp(`^Đại Trận.*từ ${array.radius} m ra ${grand.radius} m`));
    expect(await told('unseal')).toMatch(/^Khai Trận.*càng sớm, nổ càng mạnh/);
    expect(speakers.en('world.saysShift')).toContain(`up to ${reach} m`);
    expect(speakers.en('world.saysGrand')).toContain(`from ${array.radius} m to ${grand.radius} m`);
  });
  it('is the old one without them, or with the old keys', async () => {
    const old = ['Chém', 'Đỡ đòn', 'Phi kiếm', 'Lướt'];
    expect(await page()).toMatchObject({ names: old, chosen: expect.stringMatching(/Phóng kiếm vào địch trong tầm\. Nguyệt Đao · Phá Sơn/) });
    Object.assign(flags, { keys: false });
    expect((await page({ heat: 0, intent: 0 })).names).toEqual(old);
  });
  it('says of every skill of every calling what it takes', async () => {
    for (const calling of callings)
      for (const { id, move } of skillsOf(calling, {})) expect(!!looks[calling].skills[id]!.takes, id).toBe(!move.cooldown);
    expect((await page(undefined, 'fist')).chosen).toContain('Lao vào mục tiêu, đánh liên tiếp hai quyền.');
    expect((await page(undefined, 'seal')).chosen).toContain('Vẽ trận phía trước để đón địch. Có thể đặt trước khi địch đến.');
  });
});

describe('the hand of a player', () => {
  it('has all slots with all skills, and stays the same object as long as nothing changes', () => {
    expect(handOf('sword').slots).toEqual(['e']);
    expect(handOf('sword', { heat: 1 }).slots).toEqual(['q', 'e', 'r', 'f']);
    expect(handOf('sword', { heat: 1 })).toBe(handOf('sword', { heat: 2 }));
    expect(handOf('sword')).toBe(handOf('sword', undefined));
  });

  it('knows where the skill stands that everybody starts with, whatever else he has', () => {
    for (const calling of callings) for (const craft of [undefined, {}]) expect(secondOf(handOf(calling, craft))).toBe(homeOf(calling));
  });

  it('calls each slot by the names of what stands there', () => {
    const names = (['q', 'e', 'r', 'f'] as const).map((slot) => speakers.vi(nameOf(slot, handOf('sword', {})) as 'keys.thrust'));
    expect(names).toEqual(['Huyền Nguyệt', 'Phi kiếm', 'Kiếm Luân · Vạn Kiếm Quy Tông', 'Nhất Thiểm']);
    expect((['q', 'e', 'r', 'f'] as const).map((slot) => speakers.vi(nameOf(slot, handOf('fist', {})) as 'keys.thrust'))).toEqual(['Thốn Lôi', 'Hộ Thể', 'Địa Chấn', 'Liên Hoàn']);
    expect((['q', 'e', 'r', 'f'] as const).map((slot) => speakers.vi(nameOf(slot, handOf('seal', {})) as 'keys.thrust'))).toEqual(['Điểm Tinh', 'Bày Trận', 'Đại Trận', 'Khai Trận']);
    expect(speakers.vi(nameOf('e', handOf('sword')) as 'keys.thrust')).toBe('Phi kiếm');
  });
});
