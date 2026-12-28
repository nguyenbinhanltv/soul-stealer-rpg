import { expect, it } from 'vitest';
import { freshHero, type Hero } from '../../src/world/build';
import { merits, trialState } from '../../src/world/merits';
import { features, unlock } from '../../src/world/journey';
import { finished } from '../../src/world/deeds';
import { afield, agenda, practiceAt, rideable, sitting } from '../../src/world/agenda';
import { quest } from '../../src/world/route';
import { marks, places } from '../../src/world/shore';
import { deposits } from '../../src/world/workshop';
import { hardMedal } from '../../src/world/runs';
import { grade, onRoad, waypoint } from '../../src/world/animals';
import type { Frame } from '../../src/world/protocol';
/** Without callings every specialty is open to every fighter. */
const shared = features.filter((f) => f !== 'classes');

function hero(xp: number, passed: number, change: (h: Hero) => void = () => {}) {
  const h = freshHero('An');
  h.xp = xp;
  h.rootKnown = xp >= 40;
  change(h);
  unlock(h, shared, 0);
  h.journey!.book.passed = passed;
  return h;
}
const all = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
const veteran = (h: Hero) => {
  h.quests = [...all];
  h.owned = ['link', 'sun', 'coal', 'anchor', 'form', 'ink'];
  h.presets[0].weapon = 'sun';
  h.presets[0].charm = 'coal';
};
it('always has a reason to go on, from the first minute to a year after Quy Chân', () => {
  for (let xp = 0; xp <= 219000; xp += xp < 3000 ? 7 : 911)
    for (let passed = 0; passed <= [12000, 33000, 108000].filter((n) => n <= xp).length; passed++) {
      const h = hero(xp, passed, xp > 12000 ? veteran : undefined);
      for (const minutes of [10, 20, 40, 60]) {
        const steps = sitting(h, minutes, 1);
        expect(steps.length, xp + '/' + passed + '/' + minutes).toBeGreaterThan(0);
        expect(steps.reduce((n, s) => n + s.minutes, 0)).toBeLessThanOrEqual(minutes);
        expect(new Set(steps.map((s) => s.kind)).size).toBe(steps.length);
        for (const s of steps) if (s.pin) expect(marks(s.area ?? 'shore')[s.pin], s.pin).toBeDefined();
      }
    }
});
it('puts a finished door first and names the missing lesson otherwise', () => {
  const h = hero(12315, 0, veteran);
  expect(agenda(h, 1)[0]).toMatchObject({ title: 'Qua ải Mượn lực', pin: 'dummy' });
  h.journey!.book.trials.bamboo.steps = ['lesson'];
  expect(sitting(h, 10, 1)[0]).toMatchObject({ title: 'Phá cảnh', pin: 'shrine' });
});
it('gives a longer sitting at least as many layers as a short one', () => {
  const h = hero(20315, 1, veteran);
  const kinds = (m: number) => sitting(h, m, 1).length;
  expect(kinds(20)).toBeGreaterThanOrEqual(kinds(10));
  expect(kinds(60)).toBeGreaterThanOrEqual(kinds(20));
  expect(sitting(h, 40, 1).map((s) => s.kind)).toContain('story');
});
it('replaces the endless seal hunt on the HUD with a goal of the swordsman', () => {
  const f = { area: 'shore', camps: [0], gate: { phase: 'rest' }, combat: false } as unknown as Frame;
  const h = hero(20315, 1, veteran);
  const [id, text] = quest(h, f, places.dock);
  expect(marks('shore')[id]).toBeDefined();
  expect(text).not.toMatch(/vân kiếm/);
  // Without the expansion the released hint stays as it was.
  unlock(h, [], 0);
  h.mastery = { slash: 0, pierce: 0, crush: 0 };
  expect(quest(h, f, places.dock)).toEqual(['boss', 'Săn vân kiếm bên bờ tây']);
});
it('lets ten minutes a day reach the last chapter and never starves a layer', () => {
  const h = hero(58000, 2, veteran);
  h.quests.push('kiln');
  h.journey!.story.choices = [0, 0, 0, 0, 0];
  h.journey!.merits!.goals.push({ path: 'dock', from: 0 });
  const seen = new Set<string>();
  for (let day = 0; day < 20; day++)
    for (const s of sitting(h, 10, day * 86400000 + 1)) {
      seen.add(s.kind);
      if (s.kind === 'story') expect(s).toMatchObject({ page: 'runs', minutes: 5, pin: 'dock' });
    }
  for (const kind of ['story', 'goal', 'forge', 'art', 'job', 'work']) expect([...seen], kind).toContain(kind);
  // The same evening keeps the same plan.
  expect(sitting(h, 20, 86400000 * 5 + 1)).toEqual(sitting(h, 20, 86400000 * 6 - 1));
});
it('names the piece being saved for on the hunt, and leaves the place to work that needs a visit', () => {
  const h = hero(58000, 2, veteran);
  h.journey!.story.choices = [0, 0, 0, 0, 0, 0];
  h.journey!.merits!.goals.push({ path: 'dock', from: 0 });
  h.ash = 0;
  for (let day = 0; day < 20; day++) {
    const steps = sitting(h, 10, day * 86400000 + 1);
    expect(steps.some((s) => s.kind === 'forge')).toBe(false);
    const hunt = steps.find((s) => s.kind === 'hunt');
    if (hunt) expect(hunt).toMatchObject({ page: 'workshop', detail: expect.stringMatching(/Gom cho Nhật kiếm \+1$/) });
    else expect(steps.length).toBeGreaterThan(1);
  }
});
it('turns to the second pair and the dock once the first pair is finished', () => {
  const h = hero(120000, 3, veteran);
  h.ash = 9000;
  for (const it of h.journey!.bench!.items) it.level = 9;
  const titles = agenda(h, 1).map((s) => s.title);
  expect(titles).toContain('Rèn Vũ kiếm');
  expect(titles).toContain('Thả đèn trên nước');
});
it('sends nobody to the forge for a second pair before the ash is there', () => {
  const f = { area: 'shore', camps: [0], gate: { phase: 'rest' }, combat: false } as unknown as Frame;
  const h = hero(120000, 3, veteran);
  h.journey!.story.choices = [0, 0, 0, 0, 0, 0];
  h.journey!.story.side = [0, 1, 2, 3, 4, 5];
  for (const it of h.journey!.bench!.items) it.level = 9;
  const step = () => agenda(h, 1).find((s) => s.title === 'Rèn Vũ kiếm')!;
  h.ash = 20;
  expect(step().pin).toBeUndefined();
  expect(step().minutes).toBeGreaterThan(2);
  expect(quest(h, f, places.dock)[0]).not.toBe('forge');
  h.ash = 60;
  expect(step()).toMatchObject({ pin: 'forge', minutes: 2 });
});
it('sends a craft to the forge as soon as the chest holds what it needs', () => {
  const h = hero(20315, 1, veteran),
    b = h.journey!.bench!;
  const step = () => agenda(h, 1).find((s) => s.kind === 'job')!;
  const node = () => deposits.find((d) => d.area === 'shore' && d.id === step().pin)?.job;
  Object.assign(b, { grades: [1, 1, 0], skill: [20, 20, 0], supply: {} });
  // A smith learns only by striking blanks, so a deposit is worth a walk only for the part that is missing.
  expect(node()).toBe(1);
  b.supply.ore = { free: 0, bound: 2 };
  expect(node()).toBe(0);
  b.supply.reed = { free: 0, bound: 1 };
  expect(step().pin).toBe('forge');
  // Enough work, but the piece that proves it has not been made yet.
  Object.assign(b, { grades: [1, 1, 1], skill: [80, 0, 0], pin: 0, supply: { reed: { free: 0, bound: 2 } } });
  expect(step().detail).toBe('Cần một Dây cương');
  expect(node()).toBe(0);
  b.supply.reed!.bound = 3;
  expect(step().pin).toBe('forge');
  // Parts made on the way count too: a frame wants four reeds and reins, which are three more.
  Object.assign(b, { grades: [2, 1, 1], skill: [200, 0, 0], supply: { reed: { free: 0, bound: 6 } } });
  expect(node()).toBe(0);
  b.supply.reed!.bound = 7;
  expect(step().pin).toBe('forge');
});
it('offers the job nearest to its next carving when nothing is pinned', () => {
  const h = hero(20315, 1, veteran),
    s = h.journey!.story;
  const step = () => agenda(h, 1).find((s) => s.kind === 'work');
  expect(step()).toBeUndefined();
  s.choices = [0];
  s.records = [2, 4, 7, 20];
  expect(step()).toMatchObject({ title: 'Trúc cháy · Khắc 2/14', pin: 'camp5', minutes: 5, page: 'story' });
  s.records = [3, 4, 7, 21];
  expect(step()!.title).toBe('Thử kiếm · Khắc 7/14');
  s.hunting = 30;
  expect(step()).toMatchObject({ detail: 'Gặp thợ Lâm', pin: 'forge', minutes: 2 });
  // The winter shrine waits until its bell has been rung once.
  s.records = [55, 55, 0, 55];
  expect(step()).toMatchObject({ title: 'Qua mùa · Khắc 1/14', area: 'lake' });
  h.quests = h.quests.filter((q) => q !== 'lake');
  expect(step()).toBeUndefined();
  // A pinned job stays the only one on the road.
  s.records = [0, 0, 0, 0];
  s.hunting = 0;
  s.pinned = 'work3';
  expect(agenda(h, 1).filter((s) => s.kind === 'work')).toMatchObject([{ title: 'Việc đang ghim', pin: 'camp0' }]);
});
it('offers a dare from its threshold on until each has been won once', () => {
  const dare = (xp: number, change: (h: Hero) => void = () => {}) => {
    const h = hero(xp, 1, veteran);
    change(h);
    return agenda(h, 1).find((s) => s.kind === 'dare');
  };
  expect(dare(25499)).toBeUndefined();
  expect(dare(25500)).toMatchObject({ title: 'Chọn thử thách', minutes: 1, page: 'merits' });
  expect(dare(25500, (h) => (h.journey!.merits!.won = [4, 0, 1]))!.detail).toContain('2/3');
  expect(dare(25500, (h) => (h.journey!.merits!.won = [1, 1, 1]))).toBeUndefined();
  expect(dare(25500, (h) => (h.journey!.merits!.dare = { kind: 2, count: 1 }))!.title).toBe('Ba lần giữ cổng');
});
it('names each later lesson of the arts until it is done', () => {
  const h = hero(33500, 2, veteran),
    b = h.journey!.arts!;
  const art = () => agenda(h, 1).find((s) => s.kind === 'art');
  const learnt = () => (b.lessons = { body: 3, breath: 5, ward: 3 });
  expect(art()!.title).toBe('Học Võ học');
  learnt();
  const tried = (art: 'none' | 'body', camp: number) => ({ ticks: 9, hits: 0, lamp: true, art, camp });
  expect(art()).toMatchObject({ title: 'So hai lần thử', pin: 'camp5' });
  b.studies['2/none'] = tried('none', 2);
  expect(art()!.pin).toBe('forge');
  b.kits[0].art = 'body';
  expect(art()!.pin).toBe('camp2');
  b.studies['1/body'] = tried('body', 1);
  expect(art()!.title).toBe('So hai lần thử');
  b.studies['2/body'] = tried('body', 2);
  expect(art()).toMatchObject({ title: 'Lưu thế luyện Võ học', pin: 'dummy' });
  b.situations.body = 0;
  expect(art()!.title).toBe('Lưu thế luyện Luyện khí');
  Object.assign(b.situations, { breath: 0, ward: 0 });
  expect(art()).toMatchObject({ title: 'Trả lời người lái đò', pin: 'dummy' });
  b.mercy = false;
  expect(art()).toBeUndefined();
  // A family that is ready to be pledged is led from the forge to the hunt and back.
  h.mastery.slash = 240;
  h.quests.push('test-slash');
  h.presets[0].pair = ['slash', 'crush'];
  expect(art()).toMatchObject({ title: 'Kết duyên Nguyệt Đao', pin: 'forge' });
  b.vow = 'slash';
  expect(art()!.pin).toBeUndefined();
  b.met = true;
  expect(art()).toMatchObject({ detail: 'Về lò để nhận bản mệnh', pin: 'forge' });
  b.bonds.push('slash');
  expect(art()).toBeUndefined();
  // Below each rank the lesson is not mentioned.
  const young = hero(17000, 1, veteran);
  Object.assign(young.journey!.arts!.lessons, { body: 3, breath: 5, ward: 3 });
  expect(agenda(young, 1).find((s) => s.kind === 'art')).toBeUndefined();
});
it('leads every companion to its last grade, a mount only to places a road passes', () => {
  const h = hero(33500, 2, veteran),
    b = h.journey!.stable!;
  h.journey!.story.choices = [0, 0, 0, 0, 0, 0];
  const step = (day: number) => agenda(h, day * 86400000 + 1).find((s) => s.kind === 'pet');
  b.owned = ['fox', 'horse', 'bird', 'deer'];
  Object.assign(b, { pet: 'fox', mount: 'horse' });
  expect(step(0)).toMatchObject({ title: 'Ngựa đường trúc · Bậc 1', pin: 'dock', far: 15 });
  expect(step(1)!.title).toBe('Cáo trúc · Bậc 1');
  for (const [area, id] of rideable) {
    if (grade(b, 'horse') === 3) break;
    expect(step(0)).toMatchObject({ area, pin: id });
    const spot = marks(area)[id];
    // Somewhere within reach of the landmark there has to be a road, or the visit could never count.
    const near = Array.from({ length: 24 }, (_, i) => ({
      x: spot.x + 4 * Math.sin((i * Math.PI) / 12),
      z: spot.z + 4 * Math.cos((i * Math.PI) / 12),
    }));
    expect(
      near.some((p) => waypoint(p, area) === id && onRoad(p, area, true)),
      id,
    ).toBe(true);
    b.visits.horse.push(area + '/' + id);
  }
  expect(grade(b, 'horse')).toBe(3);
  b.trips.fox = 60;
  expect(step(0)).toMatchObject({ detail: expect.stringMatching(/^Đổi thú tại bến/), pin: 'dock', minutes: 2 });
  b.trips.bird = 60;
  b.visits.deer = [...b.visits.horse];
  expect(step(0)).toBeUndefined();
});
it('opens the hard guardians after both halls and stops at their medals', () => {
  const h = hero(33500, 2, veteran);
  h.journey!.story.choices = [0, 0, 0, 0, 0, 0];
  const run = () => agenda(h, 1).find((s) => s.kind === 'run');
  h.quests.push('kiln');
  expect(run()!.title).toBe('Điện Vọng Chuông');
  h.quests.push('palace');
  expect(run()).toMatchObject({ title: 'Lò chìm · Hiểm', far: 10 });
  h.journey!.runs!.medals.push(hardMedal('kiln'));
  expect(run()!.title).toBe('Điện Vọng Chuông · Hiểm');
  h.journey!.runs!.medals.push(hardMedal('palace'));
  expect(run()).toBeUndefined();
});
it('puts the work nearest to its next mark first every other day', () => {
  const h = hero(33500, 2, veteran);
  h.journey!.story.choices = [0, 0, 0, 0, 0, 0];
  h.journey!.story.side = [0, 1, 2, 3, 4, 5];
  h.journey!.story.records = [9, 14, 14, 14];
  h.journey!.school!.best = [900, 900, 900, 900];
  // The page of this stretch is written, so no other short job stands in front.
  const road = trialState(h)!;
  merits(h)!.trials = [{ preset: h.presets[0], mark: road.step, verse: 0, at: 1 }];
  for (let day = 1; day < 20; day += 2)
    expect(sitting(h, 10, day * 86400000 + 1).map((s) => s.title)).toContain('Trúc cháy · Khắc 4/14');
});
it('offers the marks of Quy Chân and the goals before them', () => {
  const h = hero(111500, 3, veteran);
  const titles = agenda(h, 1).map((s) => s.title);
  expect(titles).toContain('Ghi trang ở dấu 1');
  expect(titles).toContain('Chọn mục tiêu 1/6');
  expect(titles.at(-1)).toBe('Dấu 2');
});
it('gives every step a place, a page or the nearest camp', () => {
  const plain: string[] = [];
  for (const change of [undefined, veteran])
    for (let xp = 0; xp <= 219000; xp += xp < 3000 ? 37 : 1511)
      for (let passed = 0; passed <= [12000, 33000, 108000].filter((n) => n <= xp).length; passed++)
        for (const s of agenda(hero(xp, passed, change), 1))
          if (!s.pin && !s.page && !afield.includes(s.kind)) plain.push(xp + ' ' + s.title);
  expect(plain).toEqual([]);
});
it('names the least practised blade once both worn ones had their first lesson', () => {
  const h = hero(20315, 1, veteran);
  const step = () => agenda(h, 1).find((s) => s.kind === 'family');
  h.mastery = { slash: 300, pierce: 0, crush: 90 };
  h.presets[0].pair = ['slash', 'crush'];
  h.quests.push('test-slash');
  expect(step()).toBeUndefined();
  h.quests.push('test-crush');
  expect(step()).toMatchObject({ title: 'Tập Kinh Lôi', pin: 'forge', far: 12 });
  h.presets[0].pair = ['pierce', 'slash'];
  h.quests.push('test-pierce');
  h.mastery.pierce = 47;
  expect(step()!.pin).toBeUndefined();
  expect(step()!.detail).toMatch(/^47\/48/);
  // The blade that is due for its lesson is named even after the usual pair came back.
  h.mastery.pierce = 48;
  h.quests = h.quests.filter((q) => q !== 'test-pierce');
  h.presets[0].pair = ['slash', 'crush'];
  expect(agenda(h, 1).find((s) => s.kind === 'mastery')).toMatchObject({
    title: 'Thử Kinh Lôi',
    detail: 'Đưa thanh này vào bộ rồi tới hình nhân',
  });
  // Nothing is left to name once every blade has its last mark, and a lesson pinned by the player comes first.
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  expect(step()).toBeUndefined();
});
it('spreads the forms of the door ahead over the road to it, one to a visit', () => {
  expect([0, 1, 2].map((n) => practiceAt(2, n))).toEqual([51750, 70500, 89250]);
  const h = hero(51749, 2, veteran),
    { steps } = h.journey!.book.trials.return;
  const step = () => agenda(h, 1).find((s) => s.kind === 'practice');
  expect(step()).toBeUndefined();
  h.xp = 51750;
  expect(step()).toMatchObject({ title: 'Tập trước Trả kiếm · Thế 1/3', pin: 'dummy', page: 'realm' });
  steps.push('lesson');
  expect(step()).toBeUndefined();
  h.xp = 89250;
  expect(step()!.title).toContain('Thế 2/3');
  steps.push('field', 'lesson');
  expect(step()).toBeUndefined();
});
it('reads a long road in pieces of 300 tu vi and gives nothing for them', () => {
  const hunt = (xp: number, passed: number) => agenda(hero(xp, passed, veteran), 1).at(-1)!;
  expect(hunt(97150, 2).detail).toBe('Đoạn 4/40 · Còn 10.850 tu vi · Săn hoặc giữ cổng');
  expect(hunt(100, 0).detail).toBe('Còn 80 tu vi · Săn hoặc giữ cổng');
  expect(hunt(108001, 3).detail).toMatch(/^Đoạn 1\/10 · /);
});

it('names what a trip has finished, each thing once and only what lasts', () => {
  const before = hero(33500, 1, veteran);
  Object.assign(before.journey!.arts!.lessons, { body: 4 });
  before.journey!.story.choices = [0, 1];
  before.mastery.slash = 47;
  const now = structuredClone(before);
  expect(finished(before, now)).toEqual([]);
  now.xp += 900;
  now.ash += 40;
  now.version += 9;
  expect(finished(before, now)).toEqual([]);
  now.mastery.slash = 240;
  const { book, story, merits: marks } = now.journey!;
  book.trials.rhythm.steps = ['lesson', 'field'];
  book.trials.rhythm.at = 1;
  book.passed = 2;
  story.choices.push(0);
  story.records[0] = 1;
  marks!.won[0] = 1;
  const item = now.journey!.bench!.items[0];
  item.level += 2;
  // Enough work alone is no grade yet. The sample still has to be handed in.
  now.journey!.bench!.skill[0] = 20;
  now.journey!.bench!.grades[1] = 1;
  const done = finished(before, now);
  expect(new Set(done).size).toBe(done.length);
  for (const name of ['Nguyệt Đao 240 điểm', 'Phá cảnh Giữ nhịp', 'III · Bờ gọi đò', 'Khắc trúc · nét 1', 'Một họ kiếm'])
    expect(done, name).toContain(name);
  expect(done.filter((d) => d.includes('bậc'))).toEqual(['Thợ mỏ bậc 2']);
  expect(done).toContain('Giữ nhịp · thế 2 ngoài thực chiến');
  expect(done).not.toContain('Giữ nhịp · thế 1 ngoài thực chiến');
  expect(done.some((d) => d.endsWith('+' + item.level))).toBe(true);
  expect(finished(now, now)).toEqual([]);
  // A swordsman of the released game has no journey yet.
  expect(finished(freshHero('An'), freshHero('An'))).toEqual([]);
});
it('gives the same direction on both sides of the water', () => {
  const side = (area: string, h: Hero, camps = [0]) =>
    quest(h, { area, camps, gate: { phase: 'rest' }, combat: false, iceOpen: true } as unknown as Frame, places.dock);
  const h = hero(20315, 1, veteran);
  const seen = new Set<boolean>();
  for (let choices = 0; choices <= 6; choices++) {
    h.journey!.story.choices = Array.from({ length: choices }, () => 0) as never;
    const [pin, text] = side('shore', h),
      [there, words] = side('lake', h);
    expect(words, String(choices)).not.toContain('Thạch Vệ');
    const across = text.startsWith('Qua hồ · ');
    seen.add(across);
    if (across) expect([pin, 'Qua hồ · ' + words]).toEqual(['ferry', text]);
    else expect([there, words]).toEqual(['ferry', 'Về bến · ' + text]);
    expect(marks('lake')[there]).toBeDefined();
  }
  expect(seen.size).toBe(2);
  h.quests = h.quests.filter((q) => q !== 'warden');
  expect(side('lake', h)).toEqual(['ferry', 'Về bến gọi Thạch Vệ']);
});
