import { createElement as h } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, it } from 'vitest';
import { WorldArts } from '../../src/ui/WorldArts';
import { localActions } from '../../src/ui/WorldPanels';
import { blows, drills, master, ownPaths, paths, switches, type Art } from '../../src/world/arts';
import { families, freshHero, type Hero } from '../../src/world/build';
import { callings, type Calling } from '../../src/world/callings';
import { features, unlock, type Feature } from '../../src/world/journey';
import type { Frame, Pose } from '../../src/world/protocol';
import { say } from '../../src/world/say';
import { places } from '../../src/world/shore';
import { shown } from './spoken';

const nothing = () => {};
/** While no calling can be taken, one hero may learn all three arts. */
const open: Feature[] = features.filter((f) => f !== 'classes');
function pupil(change: (h: Hero) => void = nothing, flags = open, calling: Calling = 'sword') {
  const hero = freshHero('Bạch', calling);
  hero.xp = 48000;
  hero.rootKnown = true;
  unlock(hero, flags, hero.xp);
  if (hero.journey?.arts) hero.journey.arts.kits[0].art = 'body';
  change(hero);
  return hero;
}
const learn = (hero: Hero, ...arts: Art[]) => {
  for (const a of arts) hero.journey!.arts!.lessons[a] = drills[a].length;
};
type Look = { at?: { x: number; z: number }; busy?: boolean; combat?: boolean };
/** The page as text: its paragraphs and buttons. It opens on the art of the set in use. */
function page(hero: Hero, { at = places.dummy, busy = false, combat = false }: Look = {}) {
  const markup = html(
    h(WorldArts, {
      ...{ hero, busy, send: nothing, track: nothing, open: nothing },
      frame: { area: 'shore', combat } as Frame,
      self: { ...at, id: 'a' } as unknown as Pose,
    }),
  );
  const plain = (s: string) => s.replace(/<[^>]+>/g, '').trim();
  const all = (tag: string) => [...markup.matchAll(new RegExp(`<${tag}([^>]*)>(.*?)</${tag}>`, 'gs'))];
  const buttons = all('button').map(([, attributes, text]) => ({
    name: plain(text),
    locked: /\sdisabled/.test(attributes),
  }));
  return {
    text: plain(markup.replace(/<\/(p|h3|button|summary)>/g, '\n')),
    unmet: all('p').flatMap(([, attributes, text]) => (attributes.includes('world-unmet') ? [plain(text)] : [])),
    names: buttons.map((b) => b.name),
    locked: buttons.filter((b) => b.locked).map((b) => b.name),
  };
}
const wearing = (art: Art, change: (h: Hero) => void = nothing) =>
  pupil((h) => {
    h.journey!.arts!.kits[0].art = art;
    change(h);
  });

it('offers every lesson with a borrowed set first, and the questions as the slower way', () => {
  for (const a of paths) {
    expect(blows[a]).toHaveLength(drills[a].length);
    for (const [step, drill] of drills[a].entries()) {
      const { text, names } = page(wearing(a, (h) => (h.journey!.arts!.lessons[a] = step)));
      expect(text).toContain('Bài ' + (step + 1) + ' · ' + shown(say(master(a).name)));
      expect(text).toContain(shown(say(blows[a][step])));
      expect(names).toContain('Mượn bộ và tập');
      expect(names).toEqual(expect.arrayContaining([drill[1], drill[2]].map((x) => shown(say(x)))));
      expect(text).toContain('Bài tập từng bước có cùng hiệu lực học.');
      expect(text.includes('Tập lại bài đã học')).toBe(step > 0);
    }
  }
});
it('teaches the ward at the forge in the words of thợ Lâm, and the others only at the dummy', () => {
  const at = places.forge;
  for (const step of [0, 1, 2, 3]) {
    const { text, names } = page(wearing('ward', (h) => (h.journey!.arts!.lessons.ward = step)), { at });
    expect(text).toContain('Thợ Lâm · ' + shown(say(master('ward').words![step])));
    expect(names.includes('Mượn bộ và tập')).toBe(step < 3);
    expect(names).toContain('Đi cùng Trấn Lộ');
  }
  const body = page(wearing('body'), { at });
  expect(body.names).not.toContain('Mượn bộ và tập');
  expect(body.names.filter((n) => n === 'Ghim hình nhân')).toHaveLength(1);
  const far = page(wearing('ward'), { at: { x: 0, z: 60 } });
  expect(far.names.filter((n) => n.startsWith('Ghim lò'))).toHaveLength(1);
  expect(page(wearing('body'), { combat: true }).unmet).toContain('Đang giao tranh');
});
it('shows the way to thợ Lâm at the forge until the ward is learnt, and opens there on it', () => {
  const look = (hero: Hero, at = places.forge) =>
    localActions({ hero, frame: { area: 'shore' } as Frame, self: { ...at, id: 'a' } as unknown as Pose })
      .filter(([id]) => id === 'arts')
      .map(([id, said]) => [id, shown(said)]);
  expect(look(pupil())).toEqual([['arts', 'Học Trấn Lộ']]);
  expect(look(pupil(), places.dummy)).toEqual([['arts', 'Luyện sở trường']]);
  expect(look(pupil((h) => learn(h, 'ward')))).toEqual([]);
  expect(look(pupil(nothing, ['realm', 'body_art']))).toEqual([]);
  expect(look(pupil(nothing, ['realm']))).toEqual([]);
  expect(look(pupil((h) => (h.journey!.book.passed = 0)))).toEqual([]);
  const none = pupil((h) => (h.journey!.arts!.kits[0].art = 'none'));
  expect(page(none, { at: places.forge }).text).toContain('Trận pháp · 0/3');
  expect(page(none).text).toContain('Võ học · 0/3');
});
it('says a line of verse only for a family at 960 whose last lesson is done', () => {
  const lines = { slash: 'Trăng in bóng nước', pierce: 'Sấm động đầu non', crush: 'Núi vỡ đường thông' };
  for (const f of families)
    for (const [mastery, quest, shown] of [
      [960, true, true],
      [959, true, false],
      [960, false, false],
    ] as const) {
      const hero = wearing('breath', (h) => {
        h.mastery[f] = mastery;
        if (quest) h.quests.push('master-' + f);
      });
      const { text } = page(hero);
      for (const g of families) expect(text.includes(lines[g])).toBe(shown && g === f);
    }
});
it('says that an art rests, keeps what was learnt in sight and offers nothing to learn for it', () => {
  for (const off of paths) {
    const flags = ['realm', ...paths.filter((a) => a !== off).map((a) => switches[a])] as (typeof features)[number][];
    const hero = pupil((h) => {
      learn(h, ...paths);
      h.journey!.arts!.kits[0].art = off;
    }, flags);
    const { text, unmet, names } = page(hero, { at: places.forge });
    expect(unmet).toEqual(['Môn này đang tạm nghỉ. Bài đã học và lựa chọn vẫn được giữ.']);
    expect(text).toContain(drills[off].length + '/' + drills[off].length);
    expect(text).toContain('Tạm ngưng');
    expect(names).toEqual(['Tá Lực', 'Truy Ảnh', 'Trấn Lộ', 'Để trống']);
    const on = paths.find((a) => a !== off)!;
    hero.journey!.arts!.kits[0].art = on;
    expect(page(hero).text).not.toContain('tạm nghỉ');
  }
});
it('teaches each calling its own art only, and in its own words', () => {
  const sword = /kiếm|chém|phóng|nhát|lưỡi|nguyệt đao|kinh lôi|phá sơn|(?<!\p{L})họ(?!\p{L})/iu;
  const art = { fist: 'body', sword: 'breath', seal: 'ward' } as const,
    names = { body: 'Tá Lực', breath: 'Truy Ảnh', ward: 'Trấn Lộ' };
  for (const c of callings)
    for (const step of [0, 1, 2])
      // Another art may still lie in the set, from before the change of calling.
      for (const kept of ['none', ...paths] as const) {
        const hero = pupil(
          (h) => {
            h.journey!.arts!.kits[0].art = kept;
            h.journey!.arts!.lessons[art[c]] = step;
          },
          [...features],
          c,
        );
        expect(ownPaths(hero)).toEqual([art[c]]);
        for (const at of [places.dummy, places.forge]) {
          const { text, names: buttons } = page(hero, { at });
          expect(text).toContain(shown(say(blows[art[c]][step]), hero));
          for (const a of paths) expect(buttons.includes('Mang ' + names[a] + ' đi thử')).toBe(false);
          expect(buttons.filter((n) => Object.values(names).includes(n))).toEqual([names[art[c]]]);
          if (c !== 'sword') expect(text).not.toMatch(sword);
        }
        const near = localActions({
          hero,
          frame: { area: 'shore' } as Frame,
          self: { ...places.forge, id: 'a' } as unknown as Pose,
        });
        expect(near.some(([id]) => id === 'arts')).toBe(c === 'seal');
      }
});
it('marks what is not met yet', () => {
  expect(page(pupil((h) => (h.journey!.book.passed = 0))).unmet).toEqual([
    'Phá cảnh Mượn lực tại bia đá để bước vào Nội Kình.',
  ]);
  expect(page(wearing('body')).unmet).toEqual([
    'Chưa có Đột phá II, đòn ba giữ tầm gốc.',
    'Tập xong tại hình nhân',
  ]);
  const breath = wearing('breath', (h) => {
    learn(h, 'breath');
    h.presets[0].pair = ['slash', 'pierce'];
    h.mastery.crush = 240;
    h.quests.push('test-crush');
  });
  expect(page(breath).unmet).toEqual([
    'Cần 240 thông thạo và bài cơ bản của họ này',
    'Cần 240 thông thạo và bài cơ bản của họ này',
    'Cần đưa vào cặp kiếm',
    'Kết duyên với một họ kiếm',
  ]);
  const ward = wearing('ward', (h) => learn(h, 'ward'));
  expect(page(ward).unmet).toEqual(['Cần một họ trong cặp đạt 240 thông thạo']);
  ward.mastery.slash = ward.mastery.pierce = ward.mastery.crush = 240;
  expect(page(ward).unmet).toEqual([]);
});
it('locks what is saved while an earlier command is on its way, and nothing else', () => {
  const hero = wearing('breath', (h) => {
    learn(h, 'breath');
    const [first, second] = h.presets[0].pair;
    h.mastery[first] = h.mastery[second] = 240;
    h.quests.push('test-' + first, 'test-' + second);
    Object.assign(h.journey!.arts!, { bonds: [first], mercy: true });
    h.journey!.arts!.kits[0].bond = first;
  });
  for (const at of [places.dummy, places.forge]) {
    const free = page(hero, { at }),
      locked = page(hero, { at, busy: true });
    expect(free.locked).toEqual([]);
    expect(locked.names).toEqual(free.names);
    // Looking around, pinning a place and a lesson that writes nothing at its start stay open.
    const open = locked.names.filter((n) => !locked.locked.includes(n));
    expect(open.filter((n) => !/^(Tá Lực|Truy Ảnh|Trấn Lộ|Ghim .*|Đi (cùng|không) .*)$/.test(n))).toEqual(
      at === places.dummy ? ['Mượn bộ và lên cầu', ...blows.breath.map((b) => shown(say(b))), 'Tập theo cách ông nhờ'] : [],
    );
    expect(locked.locked.length).toBeGreaterThan(1);
  }
  const lesson = page(wearing('body'), { busy: true });
  expect(lesson.locked).toEqual([...[drills.body[0][1], drills.body[0][2]].map((x) => shown(say(x))), 'Đỡ giúp', 'Mở lối']);
});
it('keeps the walks with the lantern side by side', () => {
  const hero = wearing('ward', (h) => {
    h.journey!.arts!.lanterns = {
      none: { ticks: 900, hits: 2, home: false },
      ward: { ticks: 600, hits: 0, home: true },
    };
  });
  const { text, names } = page(hero);
  expect(text).toContain('Trấn Lộ · Đèn tới nơi · 10.0 giây · Trúng 0 lần');
  expect(text).toContain('Để trống · Đèn tắt giữa đường · 15.0 giây · Trúng 2 lần');
  expect(names).toEqual(expect.arrayContaining(['Đi cùng Trấn Lộ', 'Đi không sở trường']));
  // A save from before the lantern has no note at all.
  delete hero.journey!.arts!.lanterns;
  expect(page(hero).text).not.toContain('Đèn tới nơi');
});
