import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { blows, drills, errands, forms as schoolForms, master, narrow } from '../../src/world/arts';
import { paths, reverse, roads } from '../../src/world/arts';
import { current, familyName, freshHero, recipes } from '../../src/world/build';
import { callings } from '../../src/world/callings';
import { unlock } from '../../src/world/journey';
import { dares, setupText, verses } from '../../src/world/merits';
import { doors, profile, realms } from '../../src/world/progression';
import { drills as trials } from '../../src/world/realmTrials';
import { duties } from '../../src/world/runs';
import { cues, forms, loan, tasks } from '../../src/world/teaching';
import { greeting, standing, voice, voiceOf } from '../../src/world/voice';
import { engravings, gearNames } from '../../src/world/workshop';

/** Every text inside, however deep. */
const texts = (x: unknown): string[] =>
  typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texts) : [];
const book = texts([
  drills, reverse, schoolForms, familyName, recipes, dares, verses, doors.map((d) => [d.name, d.hints]),
  trials, duties, cues, forms, loan, tasks, engravings, gearNames,
  blows, narrow, errands, roads, paths.map((a) => master(a).words),
  ['Kiếm phổ', 'Kiếm kỹ', 'Phi kiếm', 'Chém', 'Tự chém', 'Chém / Đỡ', 'Phóng kiếm ngay', 'Đỡ khi đường kiếm khép lại'],
  ['Hai họ kiếm mang theo', 'Kiếm II', 'Đưa họ bản mệnh vào cặp kiếm', 'Săn vân kiếm bên bờ tây', 'Phản Kiếm · Focus'],
  ['Huy hiệu · Kiếm vô trần · Nhát kết để lại nét mực riêng', 'Giữ riêng hai kiếm sĩ.'],
  ['Đeo món này rồi chọn Thử không trúng đòn tại hình nhân để nhận Kiếm vô trần và nét mực riêng.'],
]);
const sword = /kiếm|chém|phóng|nhát|lưỡi|nguyệt đao|kinh lôi|phá sơn|(?<!\p{L})họ(?!\p{L})/iu;

test('nobody else is told to swing a sword', () => {
  expect(book.length).toBeGreaterThan(150);
  for (const calling of ['fist', 'seal'] as const)
    expect(book.map((line) => voice(calling)(line)).filter((line) => sword.test(line))).toEqual([]);
  expect(voice('fist')('Đỡ chuẩn rồi phóng phi kiếm trong 4 giây.')).toBe('Đỡ chuẩn rồi tung Song Kình trong 4 giây.');
  expect(voice('fist')('Một họ kiếm · Kiếm I và Kiếm II')).toBe('Một hệ quyền · Kình I và Kình II');
  expect(voice('fist')('Kiếm thêm 20 tro ở Hồn Kiếm')).toBe('Kiếm thêm 20 tro ở Hồn Kiếm');
});
test('the lessons in a borrowed set speak to the pupil who takes them', () => {
  for (const file of ['scenes', 'depth', 'drill']) {
    const lines = [...readFileSync('server/world/' + file + '.ts', 'utf8').matchAll(/'([^'\n]*)'/g)]
      .map(([, line]) => line)
      .filter((line) => sword.test(line));
    expect(lines.length).toBeGreaterThan(0);
    for (const calling of ['fist', 'seal'] as const)
      expect(lines.map((line) => voice(calling)(line)).filter((line) => sword.test(line))).toEqual([]);
  }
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
  expect(greeting(false)('Tên kiếm sĩ')).toBe('Tên kiếm sĩ');
  unlock(h, ['realm', 'classes'], 0);
  expect(voiceOf(h)('Kiếm phổ')).toBe('Quyền phổ');
  expect(voiceOf(h)(setupText({ preset: current(h) }))).toMatch(/^(Phản|Lướt) Quyền · Quấn vải · /);
  expect(greeting(true)('Tên kiếm sĩ')).toBe('Tên nhân vật');
});
test('calls the swordsman by the name of his class today, also where a receipt still has the first one', () => {
  for (const calling of callings) {
    const v = voice(calling);
    expect(v('Đang là Kiếm Sĩ')).toBe('Đang là Kiếm Sĩ');
    expect(v('Đã đổi lớp · Kiếm tu')).toBe('Đã đổi lớp · Kiếm Sĩ');
    expect(v('Kiếm sĩ · hai kiếm sĩ')).toBe('Nhân vật · hai nhân vật');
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
