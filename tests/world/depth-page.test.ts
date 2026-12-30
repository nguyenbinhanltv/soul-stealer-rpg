import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { AdventureProps } from '../../src/ui/WorldAdventure';
import { WorldArts } from '../../src/ui/WorldArts';
import { Joining } from '../../src/ui/WorldTeaching';
import { ferryman, narrow, roads, type Art } from '../../src/world/arts';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import type { Frame, Pose } from '../../src/world/protocol';
import { say, type PlainCode } from '../../src/world/say';
import { places, type Point } from '../../src/world/shore';
import { shown, spoken } from './spoken';

const line = (code: PlainCode) => shown(say(code));

const nothing = () => {};
function master(change: (h: Hero) => void = nothing, xp = 108000) {
  const hero = freshHero('Bạch');
  Object.assign(hero, { xp, rootKnown: true, mastery: { slash: 240, pierce: 240, crush: 240 } });
  // While no calling can be taken, one hero may learn all three arts.
  unlock(hero, features.filter((f) => f !== 'classes'), xp);
  hero.journey!.book.passed = 3;
  Object.assign(hero.journey!.arts!, { lessons: { body: 3, breath: 5, ward: 3 } });
  change(hero);
  return hero;
}
const arts = (hero: Hero) => hero.journey!.arts!;
/** The page as a player reads it, with what is written as not met and what cannot be pressed. */
function page(what: ComponentType<AdventureProps>, hero: Hero, at: Point = places.dummy, busy = false) {
  const markup = html(
    h(what, {
      ...{ hero, busy, send: nothing, track: nothing, open: nothing },
      frame: { area: 'shore', combat: false } as Frame,
      self: { ...at, id: 'a' } as unknown as Pose,
    } as AdventureProps),
  );
  const plain = (s: string) => s.replace(/<[^>]+>/g, '').trim();
  const all = (tag: string) => [...markup.matchAll(new RegExp(`<${tag}([^>]*)>(.*?)</${tag}>`, 'gs'))];
  const buttons = all('button').map(([, attributes, text]) => ({
    name: plain(text),
    locked: /\sdisabled/.test(attributes),
    attributes,
  }));
  return {
    text: plain(markup.replace(/<\/(p|h3|button|summary)>/g, '\n')),
    unmet: all('p').flatMap(([, a, text]) => (a.includes('world-unmet') ? [plain(text)] : [])),
    names: buttons.map((b) => b.name),
    locked: buttons.filter((b) => b.locked).map((b) => b.name),
    pressed: buttons.filter((b) => b.attributes.includes('aria-pressed="true"')).map((b) => b.name),
  };
}
const forge = places.forge;

it('asks for a trip before the first art is saved, and says at each step what comes next', () => {
  const hero = master(),
    b = arts(hero);
  b.kits[1].art = 'breath';
  // The page opens on the ward at the forge for whoever wears nothing.
  let p = page(WorldArts, hero, forge);
  expect(p.text).toContain('Lần đầu, mang Trấn Lộ đi thử một chuyến');
  expect(p.names).toContain('Mang Trấn Lộ đi thử');
  expect(p.names).not.toContain('Dùng Trấn Lộ');
  b.trial = { art: 'ward', set: 0 };
  p = page(WorldArts, hero, forge);
  expect(p.text).toContain('Bộ 1 · Trấn Lộ · Đang thử');
  expect(p.unmet).toEqual([expect.stringContaining('Đặt dấu ở một cọc ngoài bãi')]);
  expect(p.names).toContain('Để trống');
  expect(p.names.filter((n) => /^(Mang|Lưu|Dùng) Trấn Lộ/.test(n))).toEqual([]);
  b.used = ['ward'];
  p = page(WorldArts, hero, forge);
  expect(p.unmet).toEqual([]);
  expect(p.text).toContain('Đã dùng Trấn Lộ ngoài đường. Về lò rèn để lưu vào bộ.');
  expect(p.names).toContain('Lưu Trấn Lộ');
  expect(p.pressed).toEqual(['Trấn Lộ']);
  expect(page(WorldArts, hero, forge, true).locked).toEqual(expect.arrayContaining(['Lưu Trấn Lộ', 'Để trống']));
  delete b.trial;
  b.kits[0].art = 'ward';
  p = page(WorldArts, hero, forge);
  expect(p.names).toContain('Dùng Trấn Lộ');
  expect(p.pressed).toEqual(['Trấn Lộ', 'Dùng Trấn Lộ']);
});
it('offers the bridge for the variant first and the question below it, then keeps the bridge to play again', () => {
  for (const a of ['body', 'breath', 'ward'] as Art[]) {
    const hero = master((h) => (arts(h).kits[0].art = a)),
      p = page(WorldArts, hero);
    expect(p.text).toContain('Thông Huyền · Biến thể\n' + line(narrow[a]));
    expect(p.names).toContain('Mượn bộ và lên cầu');
    expect(p.text).toContain('Bài tập từng bước cũng mở biến thể.');
    arts(hero).alternate = [a];
    const known = page(WorldArts, hero);
    expect(known.names).toContain(line(narrow[a]));
    expect(known.names).not.toContain('Mượn bộ và lên cầu');
    // Below the realm nothing of it is named.
    arts(hero).alternate = [];
    hero.xp = 39000;
    expect(page(WorldArts, hero).text).not.toContain(line(narrow[a]));
  }
});
it('sets a saved stance up again, with the question beside it', () => {
  const hero = master((h) => (arts(h).kits[0].art = 'body'));
  expect(page(WorldArts, hero).names).not.toContain('Dựng lại');
  arts(hero).situations.body = 1;
  expect(page(WorldArts, hero).names).toEqual(expect.arrayContaining(['Dựng lại', 'Ôn từng bước']));
});
it('lets the ferryman speak, go away and come back for the other way only', () => {
  const hero = master(),
    b = arts(hero);
  const look = (change: object) => {
    Object.assign(b, change);
    const p = page(WorldArts, hero);
    expect(p.text).toContain(spoken(ferryman(b)));
    return p.names.filter((n) => / ông|^Đỡ giúp$|^Mở lối$/.test(n));
  };
  expect(look({})).toEqual(['Tập cùng ông', 'Đỡ giúp', 'Mở lối']);
  expect(look({ mercy: true, parted: true })).toEqual(['Tập cùng ông']);
  expect(page(WorldArts, hero).text).toContain('Ông đang trên sông.');
  delete b.parted;
  expect(look({})).toEqual(['Tập theo cách ông nhờ', 'Mở lối']);
  expect(look({ mercy: false })).toEqual(['Tập theo cách ông nhờ', 'Đỡ giúp']);
  expect(look({ both: true })).toEqual(['Tập cùng ông']);
});
it('takes him along in the lessons from the third chapter on', () => {
  const hero = master();
  hero.journey!.story.choices = [0, 0];
  expect(page(WorldArts, hero).names).not.toContain('Tập cùng người lái đò');
  hero.journey!.story.choices = [0, 0, 0];
  expect(page(WorldArts, hero).names).toContain('Tập cùng người lái đò');
});
it('tells in the comparison whether the lantern came home with the art and without it', () => {
  const hero = master((h) => (arts(h).kits[0].art = 'body')),
    b = arts(hero);
  expect(page(WorldArts, hero).text.match(/Chưa đưa đèn lần nào/g)).toHaveLength(2);
  b.lanterns = { none: { ticks: 900, hits: 5, home: false }, body: { ticks: 600, hits: 1, home: true } };
  b.studies['5/body'] = { camp: 5, art: 'body', ticks: 600, hits: 1, kills: 4 };
  const { text } = page(WorldArts, hero);
  const [, rows] = text.split('So hai lần thử');
  expect(rows).toContain('Tá Lực · Đèn tới nơi · 10.0 giây · Trúng 1 lần');
  expect(rows).toContain('Để trống · Đèn tắt giữa đường · 15.0 giây · Trúng 5 lần');
  expect(rows).toContain('Bãi trúc 6\nTá Lực · 10.0 giây · Trúng 1 lần\nĐể trống · Chưa dọn trọn bãi');
  // Each walk is named once.
  expect(text.match(/Đèn tới nơi/g)).toHaveLength(1);
});
it('shows the old road until it is walked, then the own order with its version and the answer of the pupil', () => {
  const hero = master(),
    s = hero.journey!.school!;
  const look = (here = true) =>
    page((() => h(Joining, { hero, here, send: nothing })) as ComponentType<AdventureProps>, hero);
  let p = look();
  expect(p.unmet).toEqual(['Đi lại đường trúc trong ba hoàn cảnh trước.']);
  for (const [name, text] of roads) expect(p.text).toContain(line(name) + ' · ' + line(text));
  expect(p.names).toEqual(['Lên đường', 'Lên đường', 'Lên đường']);
  arts(hero).ways = [0];
  arts(hero).lanterns = { ward: { ticks: 1, hits: 0, home: true } };
  expect(look().names).toEqual(['Lên đường']);
  expect(look(false).names).toEqual([]);
  arts(hero).ways = [0, 2];
  p = look();
  expect(p.unmet).toEqual([]);
  expect(p.text).toContain('Khép lại bằng Ba nhịp.');
  expect(p.text).toContain('Chưa có bản nào theo thứ tự này.');
  // The form that opens the order cannot come second as well.
  expect(p.names).toEqual([
    ...['Đón kiếm', 'Qua bóng', 'Ba nhịp', 'Qua bóng', 'Ba nhịp'],
    ...['Mượn kiếm và ghép', 'Xem thầy Giang diễn thứ tự này'],
  ]);
  const beat = { guard: 1, dash: 1, far: 18, side: 0, cast: 11, cuts: [0, 0, 0] };
  s.own = { '012': { ticks: 750, beat, answer: { peer: { id: 'b', name: 'An' }, ticks: 600, beat } } };
  p = look();
  expect(p.text).toContain('Bản của bạn · 12.5 giây');
  expect(p.text).toContain('An đáp lại · 10.0 giây');
  expect(p.names.slice(5)).toEqual(['Mượn kiếm và ghép', 'Xem lại bản của bạn', 'Xem An diễn']);
});
