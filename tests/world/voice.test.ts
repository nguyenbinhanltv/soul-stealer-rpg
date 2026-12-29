import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import sharedEnglish from '../../src/i18n/en';
import englishOpenWorld from '../../src/i18n/en/openWorld';
import sharedVietnamese from '../../src/i18n/vi';
import vietnameseOpenWorld from '../../src/i18n/vi/openWorld';
import lessons from '../../src/i18n/vi/lessons';
import { blows, drills, errands, forms as schoolForms, master, narrow } from '../../src/world/arts';
import { paths, reverse, roads } from '../../src/world/arts';
import { current, familyName, freshHero, recipes } from '../../src/world/build';
import { callings } from '../../src/world/callings';
import { unlock } from '../../src/world/journey';
import { dares, setupText, verses } from '../../src/world/merits';
import { doors, profile, realms } from '../../src/world/progression';
import { drills as trials } from '../../src/world/realmTrials';
import { duties } from '../../src/world/runs';
import { cues, forms, tasks } from '../../src/world/teaching';
import { ownLines } from '../../src/world/say';
import { standing, voice, voiceOf } from '../../src/world/voice';
import { engravings, gearNames } from '../../src/world/workshop';

const english = { ...sharedEnglish, ...englishOpenWorld };
const vietnamese = { ...sharedVietnamese, ...vietnameseOpenWorld };
/** Every text inside, however deep. */
const texts = (x: unknown): string[] =>
  typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texts) : [];
/** What the pages hand to the voice as it stands there. */
const onPages = globSync('src/{ui,render,world}/**/*.{ts,tsx}').flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/\b(?:v|voiceOf\(\w+\)|voice\([^()]+\))\(\s*'([^']+)'/g)].map((m) => m[1]),
);
const book = texts([
  drills, reverse, schoolForms, familyName, recipes, dares, verses, doors.map((d) => [d.name, d.hints]),
  trials, duties, cues, forms, tasks, engravings, gearNames, onPages,
  blows, narrow, errands, roads, paths.map((a) => master(a).words),
  ['Kiếm phổ', 'Kiếm kỹ', 'Phi kiếm', 'Chém', 'Phóng kiếm ngay', 'Đỡ khi đường kiếm khép lại'],
  ['Hai họ kiếm mang theo', 'Kiếm II', 'Đưa họ bản mệnh vào cặp kiếm', 'Săn vân kiếm bên bờ tây', 'Phản Kiếm · Focus'],
  ['Huy hiệu · Kiếm vô trần · Nhát kết để lại nét mực riêng'],
  ['Đeo món này rồi chọn Thử không trúng đòn tại hình nhân để nhận Kiếm vô trần và nét mực riêng.'],
]);
const sword = /kiếm|chém|phóng|nhát|lưỡi|nguyệt đao|kinh lôi|phá sơn|(?<!\p{L})họ(?!\p{L})/iu;

test('nobody else is told to swing a sword', () => {
  expect(book.length).toBeGreaterThan(150);
  for (const calling of ['fist', 'seal'] as const)
    expect(book.map((line) => voice(calling)(line)).filter((line) => sword.test(line))).toEqual([]);
  expect(onPages.length).toBeGreaterThan(30);
  expect(voice('fist')('Lướt đúng nhịp rồi phóng kiếm')).toBe('Lướt đúng nhịp rồi tung Song Kình');
  // A line of the book can hold points itself, or stand between two of a longer one.
  expect(voice('fist')('Đủ nguyên liệu · Biến thể nhát ba · quét hoặc đâm')).toBe('Đủ nguyên liệu · Biến thể cú ba · quét hoặc đâm');
});
test('a receipt from before the codes keeps the words of the class that reads it', () => {
  const kept: [string, string, string][] = [
    ['Đang dùng bộ kiếm 2', 'Đang dùng bộ quyền 2', 'Đang dùng bộ trận 2'],
    ['Nhật kiếm +1 · Thô', 'Nhật quyền +1 · Thô', 'Nhật bút +1 · Thô'],
    ['Đã mở Nhật kiếm · −60 tro', 'Đã mở Nhật quyền · −60 tro', 'Đã mở Nhật bút · −60 tro'],
    ['Đã trang bị Vũ kiếm', 'Đã trang bị Vũ quyền', 'Đã trang bị Vũ bút'],
    [
      'Không trúng đòn · Nhật kiếm, Vũ kiếm nhận huy hiệu Kiếm vô trần',
      'Không trúng đòn · Nhật quyền, Vũ quyền nhận huy hiệu Quyền vô trần',
      'Không trúng đòn · Nhật bút, Vũ bút nhận huy hiệu Bút vô trần',
    ],
  ];
  for (const [line, fist, seal] of kept)
    expect([voice('sword')(line), voice('fist')(line), voice('seal')(line)]).toEqual([line, fist, seal]);
  // What is not a thing that the class has a name for is somebody's own.
  expect(voice('fist')('Đã trang bị Nhật kiếm của An')).toBe('Đã trang bị Nhật kiếm của An');
});
test('what a class says in its own words never speaks of the sword, in either language', () => {
  const steel = /\b(swords?|blades?|slash(es)?|cuts?|throws?|thrown)\b/i;
  const wrong: string[] = [];
  let lines = 0;
  for (const [book, held] of [[vietnamese, sword], [english, steel]] as const)
    for (const [area, phrases] of Object.entries(book as unknown as Record<string, Record<string, unknown>>))
      for (const [key, phrase] of Object.entries(phrases)) {
        const [, plain, calling] = /^(.+)_(sword|fist|seal)$/.exec(key) ?? [];
        if (!plain) continue;
        lines++;
        if (!(plain in phrases)) wrong.push(area + '.' + key + ' has no line it stands for');
        if (calling !== 'sword') wrong.push(...texts(phrase).filter((line) => held.test(line)));
      }
  expect(wrong).toEqual([]);
  expect(lines).toBeGreaterThan(800);
});
test('one line has one wording for a class, wherever it stands, and is not put into other words twice', () => {
  const said = new Map<string, string>();
  for (const [area, phrases] of Object.entries(vietnamese as unknown as Record<string, Record<string, unknown>>))
    for (const [key, own] of Object.entries(phrases)) {
      const [, plain, calling] = /^(.+)_(sword|fist|seal)$/.exec(key) ?? [];
      if (!plain || typeof own !== 'string') continue;
      const line = calling + ' ' + phrases[plain];
      expect(said.get(line) ?? own, area + '.' + key).toBe(own);
      said.set(line, own);
    }
  for (const own of ownLines().values())
    for (const calling of callings) if (own[calling]) expect(voice(calling)(own[calling])).toBe(own[calling]);
});
test('no word inside a line is exchanged, so a name stays the name', () => {
  for (const line of [
    'Kiếm thêm 20 tro ở Hồn Kiếm',
    'Phi kiếm Đen gia nhập',
    'Chém Gió mời Nhật kiếm',
    'Bang Kiếm phổ · Họ kiếm Trần · Lên 3 lượt chém',
  ])
    for (const calling of callings) expect(voice(calling)(line)).toBe(line);
});
test('the lessons in a borrowed set speak to the pupil who takes them', () => {
  const said: Record<string, string> = lessons,
    ofSword = Object.keys(said).filter((key) => !/_(sword|fist|seal)$/.test(key) && sword.test(said[key]));
  expect(ofSword.length).toBeGreaterThan(30);
  for (const calling of ['fist', 'seal'] as const)
    expect(ofSword.filter((key) => sword.test(said[key + '_' + calling] ?? said[key]))).toEqual([]);
  expect(voice('fist')('Kẻ ra đòn đang ở gần nhất, kiếm không chia · Lùi về phía kẻ kia rồi phóng')).toBe(
    'Kẻ ra đòn đang ở gần nhất, đòn không chia · Lùi về phía kẻ kia rồi tung đòn',
  );
  expect(voice('seal')('Đã giữ một lượt · Chờ kiếm hồi rồi phóng lượt nữa')).toBe(
    'Đã giữ một lượt · Chờ trận hồi rồi bày trận lượt nữa',
  );
  expect(voice('fist')('Hết lượt thử · Kiếm và bùa trở lại như cũ')).toBe('Hết lượt thử · Quyền và bùa trở lại như cũ');
});
test('Luyện khí climbs under its own names, and Võ đạo keeps the ten it has', () => {
  const names = realms.map(([name]) => name);
  expect(names.map((n) => voice('fist')(n))).toEqual(names);
  for (const calling of ['sword', 'seal'] as const) {
    const own = names.map((n) => voice(calling)(n));
    expect(new Set([...own, ...names]).size).toBe(20);
    // What has been said once is not said again.
    expect(own.map((n) => voice(calling)(n)).filter((n, i) => n !== own[i])).toEqual([]);
  }
  expect(voice('sword')('Đỡ chuẩn rồi phóng phi kiếm')).toBe('Đỡ chuẩn rồi phóng phi kiếm');
});
test('without the choice every line stays as it was written', () => {
  const h = freshHero('An', 'fist');
  unlock(h, ['realm'], 0);
  for (const line of book) expect(voiceOf(h)(line)).toBe(line);
  expect(standing(h)).toBeUndefined();
  unlock(h, ['realm', 'classes'], 0);
  expect(voiceOf(h)('Kiếm phổ')).toBe('Quyền phổ');
  expect(setupText(h, { preset: current(h) })).toMatch(/^(Phản|Lướt) Quyền · Quấn vải · (Liên|Điểm|Băng) Kình và /);
});
test('calls the swordsman by the name of his class today, also where a receipt still has the first one', () => {
  for (const calling of callings) {
    const v = voice(calling);
    expect(v('Đang là Kiếm Sĩ')).toBe('Đang là Kiếm Sĩ');
    expect(v('Đã đổi lớp · Kiếm tu')).toBe('Đã đổi lớp · Kiếm Sĩ');
  }
});
test('two ways of climbing compare by the number of the step', () => {
  const told = callings.map((c) => {
    const h = freshHero('An', c);
    unlock(h, ['realm', 'classes'], 0);
    h.xp = 6000;
    return [voiceOf(h)(profile(h)!.name), standing(h)];
  });
  expect(told).toEqual([
    ['Khai Khiếu', 'Kiếm Sĩ · Cảnh III'],
    ['Thông Mạch', 'Võ phu · Cảnh III'],
    ['Khai Khiếu', 'Trận sư · Cảnh III'],
  ]);
});
