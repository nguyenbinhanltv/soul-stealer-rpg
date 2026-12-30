import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { familyName, freshHero, type Hero } from '../../src/world/build';
import { features, unlock, journeyCommand, applyField, wantsField, type FieldEvent } from '../../src/world/journey';
import { agenda, work } from '../../src/world/agenda';
import { quest } from '../../src/world/route';
import { HZ, type Frame } from '../../src/world/protocol';
import {
  carveAt,
  carved,
  chapterOf,
  journal,
  ending,
  newStory,
  nextCarving,
  reading,
  repeats,
  storyGoal,
  storyPin,
  storyLoot,
  storyVersion,
  type PointOfInterest,
} from '../../src/world/story';
import { marks, places, distance, move, origin, lakePlaces } from '../../src/world/shore';
import { routeTo, startWalk, steer, type Terrain } from '../../src/world/navigation';
import { WorldStory } from '../../src/ui/WorldStory';
import { WorldAdventure, type Page } from '../../src/ui/WorldAdventure';
import { nodesAt } from '../../src/world/workshop';
import { initial } from '../../server/world/store';
import { Region, type RegionEvent } from '../../server/world/region';
import { say, textOf, type Saying } from '../../src/world/say';
import { readOut, shown, spoken } from './spoken';
/** A line of the pages by its name. */
const line = (code: string) => shown({ code } as Saying);
const jobs = Array.from({ length: repeats });
const hero = () => {
  const h = freshHero('Như');
  unlock(h, [...features], 0);
  return h;
};
const speak = (h: Hero, t: PointOfInterest, arg: string) =>
  journeyCommand(h, { ...marks(t.area)[t.id], area: t.area }, 'story:' + arg, 0);
it('keeps personal choices in all twelve combinations and never pays for replay', () => {
  const outcomes = new Set<string>();
  for (const a of [0, 1])
    for (const oath of ['boat', 'bell', 'later'])
      for (const b of [0, 1]) {
        const h = hero(),
          s = h.journey!.story;
        const run = (i: number, arg: string) => speak(h, journal[i].stop, arg);
        expect(() => run(0, 'choose:0:1')).toThrow();
        expect(() => run(0, 'pin:side0')).toThrow();
        h.quests.push('shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace');
        h.rootKnown = true;
        h.owned.push('link');
        run(0, 'pin:story');
        for (let i = 0; i < 6; i++) {
          const act = 'choose:' + i + ':' + (i === 0 ? a : i === 5 ? b : 0);
          expect(() => run((i + 2) % 6, act)).toThrow();
          if (i === 3) {
            expect(() => run(3, act)).toThrow();
            run(3, 'oath:' + oath);
            expect(() => run(3, 'oath:later')).toThrow();
          }
          expect(storyPin(h)).toBe(journal[i].stop);
          run(i, act);
          expect(() => run(i, act)).toThrow();
          // The bridge keeper has chosen what to teach. Showing it takes two blows, read in either way.
          if (i === 1) for (const kind of ['guard', 'dodge'] as const) applyField(h, { id: 'a', source: kind, kind });
          const turn = () => speak(h, journal[i].side, 'side:' + i);
          turn();
          expect(turn).toThrow();
        }
        expect(s.pinned).toBe('');
        expect(s.marks).toBe(6);
        expect(s.lamp).toBe(1 + a * 2 + b);
        outcomes.add(spoken(ending(s))!);
        expect(h.xp).toBe(0);
      }
  expect(outcomes.size).toBe(12);
});
it('keeps the order of chapters, side jobs and repeat jobs that saves point into', () => {
  // Choices, side jobs and records are stored by their place here. A change of this list needs a new version and a
  // step that rewrites older saves, never only a new expectation.
  expect(storyVersion).toBe(1);
  expect(newStory().v).toBe(storyVersion);
  expect(journal.map((p, i) => [
    line(`plan.chapter${i}`),
    line(`chronicle.visitor${i}`),
    shown(p.side.said),
    line(`chronicle.choice${i}x0`),
    line(`chronicle.choice${i}x1`),
  ])).toEqual([
    ['I · Bấc đèn không tắt', 'Bà Tầm', 'Nhặt mẩu than cũ', 'Để đèn cho bến', 'Trao thợ Lâm'],
    ['II · Người gác cầu', 'Thợ Lâm', 'Nhặt vỏ kiếm gỗ', 'Vững chân đỡ đòn', 'Nương thế lướt qua'],
    ['III · Bờ gọi đò', 'Cô Vân', 'Tìm sợi dây bị đứt', 'Chiếc lục lạc', 'Mảnh vải đỏ'],
    ['IV · Chuông dưới băng', 'Người giữ miếu', 'Hỏi tin người lái đò', 'Về cùng bến', 'Ở trên miếu'],
    ['V · Lời thề của đá', 'Người tạc tượng', 'Tìm vết nứt bên rừng', 'Giữ khuôn đúc', 'Giữ búa đá'],
    ['VI · Đèn trở về', 'Bà Tầm', 'Sửa đèn còn thiếu ở lò', 'Cứu thuyền', 'Giữ chuông'],
  ]);
  expect(jobs.map((_, i) => shown(work(i)))).toEqual(['Trúc cháy', 'Bình tâm', 'Qua mùa', 'Thử kiếm']);
  // A save from before the number exists follows version 1 and is read as it is.
  const old = hero();
  delete old.journey!.story.v;
  old.journey!.story.choices = [1, 0];
  unlock(old, [...features], 0);
  expect(old.journey!.story).toMatchObject({ choices: [1, 0] });
  expect(old.journey!.story.v).toBeUndefined();
});
it('ends the second chapter with two blows read well, without holding up the road', () => {
  const start = () => {
    const h = hero();
    h.quests.push('shrine', 'bridge', 'bamboo');
    h.rootKnown = true;
    h.owned.push('link');
    h.journey!.story.choices = [0];
    // The jobs and the memories of the dock already have their guards, so only the chapter asks for one.
    Object.assign(h.journey!.story, { guards: 5, places: ['camp0', 'camp1'] });
    h.journey!.heritage!.bamboo.guard = true;
    speak(h, journal[1].stop, 'pin:story');
    speak(h, journal[1].stop, 'choose:1:0');
    return h;
  };
  const place = 'camp0',
    deed = (kind: FieldEvent['kind'], n: number): FieldEvent => ({ id: 'a', source: kind + n, kind, place });
  const pairs = [['guard', 'guard'], ['dodge', 'dodge'], ['temper', 'dodge']] as const;
  for (const [first, second] of pairs) {
    const h = start(),
      s = h.journey!.story;
    expect(chapterOf(s)).toBe(1);
    expect(storyPin(h)).toMatchObject({ area: 'shore', id: 'camp0' });
    expect(shown(storyPin(h)?.said)).toBe('Đỡ chuẩn hoặc né đúng · 0/2');
    const page = () =>
      renderToStaticMarkup(
        createElement(WorldStory, {
          hero: h,
          frame: { area: 'shore' } as Frame,
          self: { x: 40, z: 40 },
          send: () => {},
          track: () => {},
          open: () => {},
        } as unknown as Parameters<typeof WorldStory>[0]),
      );
    expect(page()).toContain('II · Người gác cầu</h3><p>Đỡ chuẩn hoặc né đúng · 0/2 · Bãi trúc 1</p>');
    expect(page()).toContain('Ghim Bãi trúc 1');
    expect(readOut(agenda(h, 0)).find((step) => step.kind === 'story')).toMatchObject({
      title: 'II · Người gác cầu',
      detail: 'Đỡ chuẩn hoặc né đúng · 0/2',
      pin: 'camp0',
    });
    // Something else done in a fight is no reading.
    expect(wantsField(h, deed('reply', 0))).toBe(false);
    expect(spoken(applyField(h, deed(first, 1)))).toBe('Người gác cầu · 1/2');
    expect(shown(storyPin(h)?.said)).toBe('Đỡ chuẩn hoặc né đúng · 1/2');
    expect(reading(s)).toBe(true);
    // The next stops can be done meanwhile. Only the talk that ends the third chapter waits.
    h.quests.push('gate', 'ferry');
    expect(() => speak(h, journal[2].stop, 'choose:2:0')).toThrow('Còn việc chưa hoàn thành');
    expect(spoken(applyField(h, deed(second, 2)))).toBe('Người gác cầu · Đã đọc được hai đòn');
    expect(chapterOf(s)).toBe(2);
    expect(storyPin(h)).toBe(journal[2].stop);
    expect(wantsField(h, deed(first, 3))).toBe(false);
    speak(h, journal[2].stop, 'choose:2:0');
    expect(s.choices).toEqual([0, 0, 0]);
    expect(h.xp + h.ash).toBe(0);
  }
  // Whoever finished the chapter before it asked for this has finished it.
  const old = start();
  delete old.journey!.story.read;
  expect(reading(old.journey!.story)).toBe(false);
  expect(storyGoal(old)?.id).toBe('gate');
});
it('accepts real work once per turn and never spends story flags when disabled', () => {
  const h = hero(),
    s = h.journey!.story;
  const run = (cmd: string) => speak(h, journal[0].stop, cmd);
  run('pin:story');
  expect(storyPin(h)?.id).toBe('shrine');
  h.quests.push('shrine');
  expect(storyPin(h)?.id).toBe('camp5');
  for (let i = 0; i < 2; i++) applyField(h, { id: 'a', kind: 'cut', source: String(i) });
  for (let i = 0; i < 3; i++) storyLoot(h, { kind: 'mob', source: String(i), camp: 5 });
  run('choose:0:0');
  run('work:0:0');
  expect(() => run('work:0:0')).toThrow();
  expect(s.marks).toBe(1);
  expect(s.records[0]).toBe(1);
  unlock(h, ['realm'], 0);
  expect(() => run('pin:off')).toThrow();
  unlock(h, [...features], 0);
  expect(s.pinned).toBe('story');
});
it('opens a carving exactly at its count, once, and pays nothing for it', () => {
  const h = hero(),
    s = h.journey!.story;
  Object.assign(h, { xp: 500, ash: 70, seals: 2 });
  const ready = [
    () => Object.assign(s, { trees: 2, reeds: 3 }),
    () => Object.assign(s, { guards: 5, places: ['camp0', 'camp1'] }),
    () => Object.assign(s, { crossings: 1 }),
    () => Object.assign(s, { hunting: 30 }),
  ];
  const stops = [0, 1, 3, 1].map((i) => journal[i].stop);
  for (const [i, prepare] of ready.entries())
    for (const [n, at] of carveAt.entries()) {
      const name = line(`story.carving${i}x${n}`),
        tale = line(`story.carving${i}x${n}Tale`);
      for (const from of [at - 2, at - 1, at]) {
        if (from < 0) continue;
        s.records[i] = from;
        const had = carved(s, i);
        prepare();
        const said = textOf(speak(h, stops[i], 'work:' + i + ':' + from));
        const opens = carveAt.includes(from + 1);
        expect(said.includes(name + ' · ' + tale), said).toBe(from === at - 1);
        expect(carved(s, i) - had).toBe(opens ? 1 : 0);
        // The same request again opens nothing, even with the work done a second time.
        prepare();
        expect(() => speak(h, stops[i], 'work:' + i + ':' + from)).toThrow();
        expect(s.records[i]).toBe(from + 1);
      }
    }
  expect(h).toMatchObject({ xp: 500, ash: 70, seals: 2 });
});
it('gives an old save the carvings its counts already earned', () => {
  const s = { ...hero().journey!.story, records: [0, 12, 3, 40] as [number, number, number, number] };
  expect(jobs.map((_, i) => carved(s, i))).toEqual([0, 4, 2, 11]);
  expect(jobs.map((_, i) => nextCarving(s, i))).toEqual([
    { n: 0, left: 1 },
    { n: 4, left: 2 },
    { n: 2, left: 3 },
    { n: 11, left: 5 },
  ]);
  // The first ten counts this shipped with. Whoever had a line then still has it, the closing one included.
  for (const [n, at] of [1, 3, 6, 10, 15, 21, 28, 36, 45].entries()) expect(carveAt[n]).toBeLessThanOrEqual(at);
  expect(carveAt.at(-1)).toBe(55);
  expect(Math.max(...carveAt.map((at, n) => at - (carveAt[n - 1] ?? 0)))).toBe(5);
  s.records = [55, 99, 54, 0];
  expect(jobs.map((_, i) => nextCarving(s, i)?.left)).toEqual([undefined, undefined, 1, 1]);
  const names = jobs.flatMap((_, i) => carveAt.map((_, n) => line(`story.carving${i}x${n}`)));
  expect(new Set(names).size).toBe(repeats * carveAt.length);
  expect(Math.max(...names.map((n) => n.length))).toBeLessThanOrEqual(12);
});
it('reaches every shore pin and crosses both seasonal passes with actual collision rules', () => {
  for (const terrain of [
    { area: 'shore', winter: false, iceOpen: false },
    { area: 'lake', winter: false, iceOpen: false },
    { area: 'lake', winter: true, iceOpen: true },
  ] as Terrain[]) {
    for (const [id, p] of Object.entries(marks(terrain.area))) {
      const closed = id === (terrain.winter ? 'crossing' : 'ice');
      const pos = { ...origin };
      const walk = startWalk(pos, id, terrain, 0)!;
      expect(walk, id).toBeTruthy();
      for (let tick = 0; tick < 2000; tick++) {
        const d = steer(pos, walk, terrain, tick);
        if ('code' in d) break;
        move(pos, d.x, d.z, 0.15, terrain.area, terrain.winter, terrain.iceOpen);
      }
      // The pass that is closed this season is reached at its bank, near enough for its bamboo.
      if (closed) expect(nodesAt({ ...pos, area: terrain.area }), id).toBe(nodesAt({ ...p, area: terrain.area }));
      else expect(distance(pos, p), id).toBeLessThan(0.5);
    }
  }
  const t: Terrain = { area: 'lake', winter: true, iceOpen: true };
  const walk = startWalk(origin, 'shrine', t, 0)!;
  t.iceOpen = false;
  expect(steer(origin, walk, t, 3)).toEqual(say('tidings.wayShut'));
  expect(routeTo(lakePlaces.shrine, 'dock', t)).toEqual([]);
  expect(routeTo(origin, '__proto__', t)).toEqual([]);
});
it('steers on server ticks, cancels on manual input, a stale client, combat, or disconnect', () => {
  const region = new Region({ area: 'shore', limit: 2, saved: null }, () => {});
  const h = hero();
  region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place: initial(), epoch: '1', connected: true }] });
  const p = region.zone.people.get('a')!;
  const walk = () =>
    region.handle({
      op: 'action',
      id: 'a',
      request: { op: 'action', epoch: '1', arg: 'walk:forge', id: 'walk', seq: 1, version: 0 },
    });
  walk();
  region.step();
  expect(distance(p, origin)).toBeGreaterThan(0);
  expect(distance(p, places.forge)).toBeGreaterThan(5);
  region.handle({ op: 'input', id: 'a', seq: 2, data: { x: 1, z: 0, keys: 0 } });
  expect(p.walk).toBeUndefined();
  walk();
  for (let i = 0; i < 80; i++) region.step();
  expect(p.walk).toBeUndefined();
  walk();
  p.combat = region.zone.t + 10;
  region.step();
  expect(p.walk).toBeUndefined();
  p.combat = 0;
  walk();
  expect(p.walk).toBeTruthy();
  region.handle({ op: 'presence', id: 'a', epoch: '1', connected: false });
  expect(p.walk).toBeUndefined();
});
/** A real region and what the database would do with its commands. */
function shoreOf(h: Hero, area: 'shore' | 'lake' = 'shore') {
  const events: RegionEvent[] = [];
  const region = new Region({ area, limit: 2, saved: null }, (e) => events.push(e));
  const place = { ...initial(), area };
  region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place, epoch: '1', connected: true }] });
  const z = region.zone,
    p = z.people.get('a')!;
  z.mobs.clear();
  let seq = 0;
  const act = (arg: string) => {
    events.length = 0;
    const request = { op: 'action' as const, epoch: '1', arg, id: arg + ++seq, seq, version: 0 };
    region.handle({ op: 'action', id: 'a', request });
    const refused = events.find((e) => e.op === 'notice' && e.refused);
    if (refused?.op === 'notice') return refused.message;
    const command = events.find((e) => e.op === 'command');
    if (command?.op !== 'command') return '';
    try {
      return journeyCommand(p.hero, command.site!, arg.slice(5), 0);
    } catch (e) {
      return (e as Error).message;
    }
  };
  const at = (point: { x: number; z: number }) => Object.assign(p, { x: point.x, z: point.z });
  const stand = (seconds: number) => {
    for (let i = 0; i < seconds * HZ; i++) {
      p.lastInput = z.t;
      region.step();
    }
  };
  return { region, z, p, act, at, stand };
}
it('keeps a job through a death, a fight, a lost pin and the other season, and books it once', () => {
  const h = hero(),
    s = h.journey!.story;
  h.quests.push('shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake');
  s.choices = [0, 0, 0];
  const shore = shoreOf(h);
  expect(spoken(shore.act('path:story:pin:work0'))).toBe('Đã ghim việc');
  const cut = (n: number) => applyField(h, { id: 'a', source: 'cut' + n, kind: 'cut' });
  cut(1);
  for (let i = 0; i < 3; i++) storyLoot(h, { kind: 'mob', source: String(i), camp: 5 });
  const half = 'Trúc cháy · 1/2 cây · 3/3 đốt';
  expect(shown(storyPin(h)?.said)).toBe(half);
  // Fallen: nothing can be handed in or pinned, and nothing that was done is lost.
  Object.assign(shore.p, { hp: 0, dead: shore.z.t + 8 * HZ });
  expect(shore.act('path:story:work:0:0')).toBe('Hãy hồi sinh trước');
  expect(shore.act('revive')).toBe('Chưa thể hồi sinh');
  shore.stand(8.1);
  expect(shore.act('revive')).toBe('');
  expect(shore.p.dead).toBe(0);
  expect(shown(storyPin(h)?.said)).toBe(half);
  cut(2);
  shore.at(marks('shore').dock);
  // In a fight it waits, and is refused without a trace.
  shore.p.combat = shore.z.t + HZ;
  expect(shore.act('path:story:work:0:0')).toBe('Hãy thoát giao tranh trước');
  expect(s.records[0]).toBe(0);
  shore.p.combat = 0;
  // Only the pin goes away, not the work behind it.
  expect(spoken(shore.act('path:story:pin:off'))).toBe('Đã bỏ ghim');
  expect(storyPin(h)).toBeUndefined();
  expect(s).toMatchObject({ trees: 2, reeds: 3 });
  expect(spoken(shore.act('path:story:pin:work0'))).toBe('Đã ghim việc');
  // The other shore, in either season, keeps the same counts and takes no receipt for this job.
  for (const winter of [true, false]) {
    const far = shoreOf(h, 'lake');
    far.z.winter = winter;
    far.at(marks('lake').dock);
    expect(far.act('path:story:work:0:0')).toBe('Chưa đủ công hoặc chưa gặp người giao');
    expect(s).toMatchObject({ trees: 2, reeds: 3, pinned: 'work0', records: [0, 0, 0, 0] });
  }
  const home = shoreOf(h);
  home.at(marks('shore').dock);
  expect(spoken(home.act('path:story:work:0:0'))).toContain('Khắc trúc · Lần 1');
  // The answer may be lost and the same request sent again.
  expect(home.act('path:story:work:0:0')).toBe('Chưa đủ công hoặc chưa gặp người giao');
  expect(s).toMatchObject({ trees: 0, reeds: 0, marks: 1, records: [1, 0, 0, 0] });
});
it('looks for another way twice when somebody cannot move, then says that the way is blocked', () => {
  const t: Terrain = { area: 'shore', winter: false, iceOpen: false };
  const start = { ...origin },
    walk = startWalk(start, 'forge', t, 0)!;
  const searches: number[] = [];
  let path = walk.path,
    said: string | undefined,
    tick = 0;
  for (; tick < 20 * HZ && !said; tick++) {
    const d = steer(start, walk, t, tick);
    if ('code' in d) said = spoken(d);
    else if (walk.path !== path) {
      path = walk.path;
      searches.push(tick);
    }
  }
  expect(searches).toEqual([3 * HZ, 6 * HZ]);
  expect(said).toBe('Đường bị chắn · Hãy chọn lối khác');
  expect(tick - 1).toBe(9 * HZ);
  // Getting on again starts a new count of seconds, so a short stop on the way costs nothing.
  const moving = { ...origin },
    other = startWalk(moving, 'forge', t, 0)!;
  for (let i = 0; i < 12 * HZ; i++) {
    if (i % (2 * HZ) === 0) moving.x += 0.6;
    expect(steer(moving, other, t, i)).not.toHaveProperty('code');
  }
  expect(other.attempts).toBe(0);
});
it('leads to a waiting door unless the player has pinned a family or a job', () => {
  const h = hero(),
    { book } = h.journey!;
  Object.assign(h, { xp: 13000, rootKnown: true });
  h.quests.push('shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden');
  const f = { area: 'shore', camps: [], gate: { phase: 'rest' }, combat: false } as unknown as Frame,
    ask = () => {
      const [to, said] = quest(h, f, { x: 40, z: 40 }, 0);
      return [to, shown(said)];
    };
  expect(ask()).toEqual(['dummy', 'Tập Mượn lực ở bến']);
  const pin = (cmd: string) => journeyCommand(h, { ...places.shrine, area: 'shore' }, cmd, 0);
  const family = familyName.pierce + ' · còn 48 thông thạo tới 48';
  pin('merit:focus:pierce');
  expect(ask()[1]).toBe(family);
  // A pinned job is the word of the player as well, and comes before both.
  pin('story:pin:story');
  expect(ask()).toEqual(['dock', 'Đưa bấc cho bà Tầm']);
  pin('story:pin:off');
  expect(ask()[1]).toBe(family);
  pin('merit:focus:off');
  expect(ask()).toEqual(['dummy', 'Tập Mượn lực ở bến']);
  book.trials.bamboo.steps = ['lesson'];
  expect(ask()).toEqual(['shrine', 'Về bia · Phá cảnh']);
});
it('says that a page rests when its feature goes off while it is open', () => {
  const h = freshHero('An');
  h.xp = 20315;
  h.quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
  unlock(h, [...features], h.xp);
  const draw = (page: Page, area = 'shore', camps = [0]) =>
    renderToStaticMarkup(
      createElement(WorldAdventure, {
        page,
        hero: h,
        frame: { area, camps, gate: { phase: 'rest' } } as unknown as Frame,
        self: { ...origin, id: 'a', name: 'An' } as never,
        send: () => {},
        track: () => {},
        open: () => {},
      }),
    );
  const pages: Page[] = ['plan', 'merits', 'realm', 'stable'];
  for (const page of pages) expect(draw(page), page).not.toContain('đang tạm nghỉ');
  // Hunting has a way to go from everywhere, also when every camp rests.
  unlock(h, ['realm'], h.xp);
  expect(draw('plan')).toContain('Ghim bãi gần');
  expect(draw('plan', 'shore', [])).toContain('Ghim bãi gần');
  expect(draw('plan', 'lake', [])).not.toContain('Ghim bãi gần');
  const count = (html: string) => html.split('Ghim ').length;
  expect(count(draw('plan', 'lake', []))).toBe(count(draw('plan')));
  unlock(
    h,
    features.filter((f) => f !== 'pets'),
    h.xp,
  );
  expect(pages.map((p) => draw(p).includes('đang tạm nghỉ'))).toEqual([false, false, false, true]);
  unlock(h, [], h.xp);
  for (const page of pages) expect(draw(page), page).toContain('đang tạm nghỉ');
});
