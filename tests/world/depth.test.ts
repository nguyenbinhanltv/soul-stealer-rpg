import { expect, it } from 'vitest';
import {
  applyShown,
  artLoot,
  awaited,
  drills,
  equippedArt,
  ferryman,
  paths,
  walkArt,
  walked,
  wantsShown,
  type Art,
  type Shown,
} from '../../src/world/arts';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { HZ, key, neutral } from '../../src/world/protocol';
import { distance, offset, places, pt, toward, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { depthFor } from '../../server/world/depth';
import { Region, type RegionEvent } from '../../server/world/region';
import { sceneFor, type Scene } from '../../server/world/scenes';
import { initial } from '../../server/world/store';
import type { Mob } from '../../src/world/zone';
import { isolated } from './isolated';
import { spoken } from './spoken';
import { textOf } from '../../src/world/say';

/** Before there was a choice everybody learnt all three arts. How each calling learns its own is in scene-callings. */
const flags = features.filter((f) => f !== 'classes');
type Keys = { x?: number; z?: number; keys?: number };
type How = (s: Scene) => Keys | undefined | void;
const meadow = pt(-30, -10),
  bridge = pt(places.bridge.x, places.bridge.z);
const pupil = { id: 'u', name: 'Bạch', latency: 0, auto: false };
function master(change: (h: Hero) => void = () => {}, xp = 108000) {
  const h = freshHero('Bạch');
  Object.assign(h, { xp, rootKnown: true, mastery: { slash: 240, pierce: 240, crush: 240 } });
  unlock(h, flags, xp);
  h.journey!.book.passed = 3;
  Object.assign(h.journey!.arts!, { lessons: { body: 3, breath: 5, ward: 3 } });
  h.journey!.story.choices = [0, 0, 0];
  change(h);
  return h;
}
const enter = (choice: string, h = master(), start = 600) => {
  const entry = sceneFor(choice) ?? depthFor(choice, h);
  expect(entry!.why?.(h)).toBeUndefined();
  return entry!.open(pupil, start);
};
const foes = (s: Scene) => [...s.z.mobs.values()].filter((m) => m.hp > 0);
const brute = (s: Scene) => foes(s).find((m) => m.kind === 'brute')!;
const blow = (s: Scene): Mob | undefined =>
  foes(s)
    .filter((m) => m.warn > s.z.t && threatened(m, s.p, m.target === s.p.id))
    .sort((a, b) => a.warn - b.warn)[0];
const due = (s: Scene) => (blow(s)?.warn ?? Infinity) - s.z.t - 1;
const go = (s: Scene, to: Point, stop = 0.3): Keys => {
  const angle = toward(s.p, to);
  return distance(s.p, to) > stop ? { x: Math.sin(angle), z: Math.cos(angle) } : {};
};
function play(s: Scene, how: How, seconds = 60) {
  const told: string[] = [];
  let solved: boolean | undefined;
  for (let i = 0; i < seconds * HZ && solved === undefined && !s.late; i++) {
    s.p.input = { ...neutral(), ...how(s) };
    s.p.lastInput = s.z.t;
    solved = s.advance();
    told.push(...s.told.splice(0).map(textOf));
    s.z.events.length = 0;
  }
  return { solved, told };
}
const still = () => ({});
const guard: How = (s) => (due(s) === 3 ? { keys: key.slash } : undefined);
const dodge = (s: Scene, angle?: number): Keys | undefined => {
  const m = blow(s);
  if (due(s) !== 2 || !m) return;
  const way = angle ?? toward(s.p, m);
  return { x: Math.sin(way), z: Math.cos(way), keys: key.dash };
};
const three: How = (s) => {
  const { p, z } = s;
  if (p.artState.turn < z.t) return guard(s);
  return p.until > z.t + 1 ? undefined : { keys: key.slash };
};
const act = (s: Scene, name: string) => {
  const [cmd] = s.view().scene!.acts.find(([, label]) => label.includes(name)) ?? [];
  if (cmd) s.act(cmd.slice('study:do:'.length));
};
const mark = (s: Scene, label: string) => s.view().scene!.marks.find((m) => m.label === label);

/** Behind the one who stands still, so that both are in front when the blow comes. */
const south = offset(bridge, 0, 3.6);
const reversed: Record<Art, How> = {
  body: (s) => (s.p.z < south.z - 0.4 && !brute(s).warn ? go(s, south) : three(s)),
  breath: (s) => {
    // Through the one who strikes, and back to the other one before the swords fly.
    if (s.p.artState.chase <= s.z.t) return dodge(s) ?? {};
    return s.p.z < bridge.z + 2 ? go(s, offset(bridge, 0, 2.6)) : { keys: key.cast };
  },
  ward: (s) => {
    const end = mark(s, 'Đầu bắc') ? 'Đầu bắc' : 'Đầu nam';
    act(s, end);
    return s.p.artState.ward ? { ...go(s, offset(bridge, end === 'Đầu bắc' ? Math.PI : 0, 5)), keys: key.cast } : {};
  },
};
it.each(paths)('earns the variant of %s with the same move under the reversed rule on the bridge', (art) => {
  // Where the two at the end of the bridge stand changes from one visit to the next.
  for (const start of [600, 601]) {
    const s = enter('reverse:' + art, master(), start);
    expect(equippedArt(s.p.hero)).toMatchObject({ art, alternate: true });
    expect(s.view().scene!.lane!.half).toBeLessThan(2);
    const { solved, told } = play(s, reversed[art]);
    expect(told).toEqual([]);
    expect(solved).toBe(true);
    expect(s.z.settlements).toEqual([]);
    const h = master(),
      shown = s.shown(true)!;
    expect(shown).toMatchObject({ id: 'u', art, reverse: true });
    expect(wantsShown(h, shown)).toBe(true);
    expect(spoken(applyShown(h, shown))).toContain('Đã mở biến thể');
    expect(h.journey!.arts!.alternate).toEqual([art]);
    // It is a choice at the forge from here on, and nothing is worn by itself.
    expect(h.journey!.arts!.kits.every((k) => k.art === 'none' && !k.alternate)).toBe(true);
    expect(wantsShown(h, shown)).toBe(false);
  }
});
it('says at which end of the bridge the two stand, whom nobody sees from there, and again after they moved', () => {
  for (const start of [600, 601]) {
    const s = enter('reverse:ward', master(), start),
      hints: string[] = [];
    for (let i = 0; i < 2; i++) {
      const { hint, marks } = s.view().scene!,
        [{ label }] = marks;
      expect(hint).toBe('Hai kẻ giữ ' + label.toLowerCase() + ' · Đặt dấu về đầu ấy rồi mới tiến lên');
      hints.push(hint);
      // Without a mark it is a miss, and they change to the other end.
      const on = { z: label === 'Đầu bắc' ? -1 : 1, keys: key.cast };
      play(s, (s) => (s.view().scene!.hint === hint ? on : {}), 6);
    }
    expect(new Set(hints).size).toBe(2);
  }
});
const wrongOnBridge: [Art, string, How][] = [
  ['body', 'Nhát ba chỉ trúng một kẻ · Lùi qua kẻ đứng yên rồi mới đỡ', three],
  ['body', 'Quá bốn giây · Đỡ lại rồi chém liền ba nhát', guard],
  ['body', 'Bước khỏi lối hẹp · Chỉ tiến lùi trong hai vạch', () => ({ x: 1 })],
  ['body', 'Trúng đòn · Chém ngay khi vòng vừa khép', still],
  ['breath', 'Chưa né đã phóng · Né đúng trước rồi phóng', () => ({ keys: key.cast })],
  [
    'breath',
    'Kẻ ra đòn đang ở gần nhất, kiếm không chia · Lùi về phía kẻ kia rồi phóng',
    (s) => (s.p.artState.chase > s.z.t ? { keys: key.cast } : dodge(s)),
  ],
  ['breath', 'Quá bốn giây · Né lại rồi phóng ngay', (s) => dodge(s)],
  ['breath', 'Đỡ được, nhưng bài này cần lướt', guard],
  ['ward', 'Chưa có dấu · Đặt dấu trước rồi phóng', (s) => ({ z: mark(s, 'Đầu bắc') ? -1 : 1, keys: key.cast })],
  [
    'ward',
    'Dấu ở đầu kia, đứng đây không còn hiệu lực · Chọn lại đầu cầu',
    (s) => {
      act(s, mark(s, 'Đầu bắc') ? 'Đầu nam' : 'Đầu bắc');
      return { z: mark(s, 'Đầu bắc') ? -1 : 1 };
    },
  ],
];
it.each(wrongOnBridge)('says what the reversed rule asks for and lets one go on · %s · %s', (art, line, how) => {
  const s = enter('reverse:' + art);
  let heard = false;
  const first = play(s, (s) => ((heard ||= s.view().scene!.hint === line) ? undefined : how(s)), 25);
  expect(first.told).toContain(line);
  expect(first.solved).toBeUndefined();
  expect(line.length).toBeLessThan(75);
  expect(s.shown(false)).toBeUndefined();
  expect(play(s, reversed[art]).solved).toBe(true);
});
it('opens the bridge from Thông Huyền on, for an art that has been learnt', () => {
  const why = (h: Hero, art = 'body') => depthFor('reverse:' + art, h)!.why!(h);
  expect(spoken(why(master(undefined, 47999)))).toBe('Cần Thông Huyền');
  expect(why(master(undefined, 48000))).toBeUndefined();
  expect(spoken(why(master((h) => (h.journey!.arts!.lessons.body = 2))))).toBe('Tập xong tại hình nhân');
  expect(spoken(why(master((h) => unlock(h, ['realm', 'sword_bond'], 0))))).toBe('Môn này đang tạm nghỉ');
  // Whoever has the variant already may play it again, and keeps it.
  const h = master((h) => (h.journey!.arts!.alternate = ['body']));
  expect(why(h)).toBeUndefined();
  expect(wantsShown(h, { id: 'u', attempt: 'x', art: 'body', reverse: true })).toBe(false);
});

const beside = offset(meadow, Math.PI / 2, 1.5);
const aid: How = (s) => guard(s) ?? go(s, beside);
const lead: How = (s) => {
  const m = foes(s).find((m) => m.kind === 'husk');
  return m ? { ...go(s, m, 1.6), keys: key.slash } : {};
};
it('lets one take the blow meant for the ferryman, or open his way before it falls', () => {
  for (const [how, ferry] of [
    [aid, 'aid'],
    [lead, 'lead'],
  ] as const) {
    const s = enter('ferry'),
      man = s.z.people.get('ferryman')!;
    let aimed = false;
    const { solved, told } = play(s, (s) => {
      aimed ||= brute(s).warn > 0 && brute(s).target === man.id;
      return how(s);
    });
    expect(told).toEqual([]);
    expect(solved).toBe(true);
    expect(man.hp).toBe(man.max);
    expect(aimed).toBe(ferry === 'aid');
    if (ferry === 'lead') expect(man.z).toBeGreaterThan(meadow.z + 6);
    expect(s.shown(true)).toMatchObject({ art: 'none', step: undefined, ferry });
  }
});
const missed: [string, How, ('aid' | 'lead')?][] = [
  ['Người lái đò trúng đòn · Đứng cạnh ông mà đỡ, hoặc mở lối sớm hơn', still],
  ['Tránh được một mình, ông thì không · Đứng lại mà đỡ thay ông', (s) => dodge(s) ?? go(s, beside)],
  ['Đỡ được rồi, nhưng lần này ông muốn đi · Hạ kẻ chắn lối trước', aid, 'lead'],
  ['Người lái đò trúng đòn · Đứng trong đòn cùng ông rồi đỡ', still, 'aid'],
];
it.each(missed)('tells what became of the ferryman and begins again · %s', (line, how, only) => {
  const h = master((h) => {
    if (only) h.journey!.arts!.mercy = only === 'lead';
  });
  expect(awaited(h.journey!.arts!)).toBe(only);
  const s = enter('ferry', h);
  let heard = false;
  const first = play(s, (s) => ((heard ||= s.view().scene!.hint === line) ? undefined : how(s)), 15);
  expect(first.told).toContain(line);
  expect(first.solved).toBeUndefined();
  expect(line.length).toBeLessThan(75);
  // The round after it can be won, by the way he asks for if he asks for one.
  expect(play(s, only === 'lead' ? lead : aid).solved).toBe(true);
  expect(s.shown(true)!.ferry).toBe(only ?? 'aid');
});
it('brings him back after the next hunt with the other way, and overwrites neither the answer nor the oath', () => {
  for (const first of ['aid', 'lead'] as const) {
    const other = first === 'aid' ? 'lead' : 'aid';
    const h = master((h) => (h.journey!.story.oath = 'bell')),
      b = h.journey!.arts!;
    const shown = (ferry: 'aid' | 'lead', n = 0): Shown => ({ id: 'u', attempt: ferry + n, art: 'none', ferry });
    expect(spoken(applyShown(h, shown(first)))).toBe('Người lái đò · ' + spoken(ferryman(b)));
    expect(b).toMatchObject({ mercy: first === 'aid', parted: true });
    expect(awaited(b)).toBeUndefined();
    expect(wantsShown(h, shown(other))).toBe(false);
    const gone = ferryman(b);
    // A lesson at the dummy or a hunt that plays itself is no trip.
    artLoot(h, { kind: 'lesson', source: 'x', family: 'slash' });
    expect(b.parted).toBe(true);
    artLoot(h, { kind: 'mob', source: 'x', family: 'slash' });
    expect(awaited(b)).toBe(other);
    expect(ferryman(b)).not.toEqual(gone);
    expect(enter('ferry', h).view().scene!.hint).toContain('Lần này ông');
    expect(wantsShown(h, shown(first, 1))).toBe(false);
    expect(wantsShown(h, shown(other))).toBe(true);
    applyShown(h, shown(other));
    expect(b).toMatchObject({ mercy: first === 'aid', both: true });
    expect(wantsShown(h, shown(other, 1))).toBe(false);
    // From here on both ways are open in the scene again, for nothing but practice.
    expect(enter('ferry', h).view().scene!.hint).toContain('Đòn nhắm vào người lái đò');
    expect(h.journey!.story.oath).toBe('bell');
    expect(JSON.stringify(h)).not.toContain('undefined');
  }
});
it('answers him in words as well, and refuses a page of the last release politely while he is away', () => {
  const h = master(),
    b = h.journey!.arts!,
    say = (s: string) => walkArt(h, { ...places.dummy, area: 'shore' }, s);
  expect(spoken(say('lead'))).toBe('Người lái đò · Ta giữ đò, con mở lối đi.');
  expect(b).toMatchObject({ mercy: false, parted: true });
  expect(spoken(say('lead'))).toBe('Người lái đò · Ta giữ đò, con mở lối đi.');
  expect(() => say('aid')).toThrow('Săn một chuyến rồi quay lại');
  artLoot(h, { kind: 'mob', source: 'x', family: 'slash' });
  expect(spoken(say('lead'))).toContain('Lần này ta không chạy nữa');
  expect(b.both).toBeUndefined();
  say('aid');
  expect(b).toMatchObject({ mercy: false, both: true });
  say('lead');
  expect(b).toMatchObject({ mercy: false, both: true });
  // Somebody who answered in the last release has him back at once.
  const old = master((h) => (h.journey!.arts!.mercy = true));
  expect(awaited(old.journey!.arts!)).toBe('lead');
  expect(spoken(depthFor('ferry', h)!.why!(master(undefined, 20315)))).toBe('Cần Minh Tâm');
});

const lessons = paths.flatMap((art) => drills[art].map((_, step) => [art, step] as const));
it.each(lessons)('sets up exactly the stance that was saved · %s %i', (art, step) => {
  const h = master((h) => (h.journey!.arts!.situations[art] = step)),
    plain = sceneFor('art:' + art + ':' + step)!.open(pupil, 600),
    again = enter('saved:' + art, h);
  const look = (s: Scene) => {
    const { title, hint, pair, marks, acts } = s.view().scene!;
    const at = [...s.z.mobs.values(), ...s.z.people.values()].map((m) => [m.x, m.z, m.hp, m.name]);
    return { title, hint, pair, marks, acts, at, own: s.p.hero.journey!.arts!.kits[0] };
  };
  expect(look(again)).toEqual(look(plain));
  expect([again.art, again.step]).toEqual([art, step]);
  // Every lesson of the art is known by then, so nothing is written down.
  expect(wantsShown(h, again.shown(true)!)).toBe(art === 'ward' && step === 1);
});
it('sets nothing up before Ngự Khí or without a saved stance', () => {
  const saved = (xp: number) => master((h) => (h.journey!.arts!.situations.body = 1), xp);
  expect(() => depthFor('saved:body', master())).toThrow('Chọn một thế để lưu trước');
  const why = (h: Hero) => depthFor('saved:body', h)!.why!(h);
  expect(spoken(why(saved(20315)))).toBe('Cần Ngự Khí');
  expect(why(saved(108000))).toBeUndefined();
});

it('takes the ferryman along from the end of the third chapter on', () => {
  for (const [choices, open] of [
    [[0, 0], false],
    [[0, 0, 1], true],
  ] as const) {
    const h = master((h) => (h.journey!.story.choices = [...choices]));
    for (const [art, step] of lessons)
      expect(!depthFor('with:art:' + art + ':' + step, h)!.why!(h)).toBe(open);
  }
  const h = master((h) => Object.assign(h.journey!.arts!.lessons, { body: 1 }));
  expect(spoken(depthFor('with:art:body:2', h)!.why!(h))).toBe('Học bài trước đã');
  const s = enter('with:lantern:none');
  expect(s.z.people.get('lantern')!.name).toBe('Người lái đò');
});

const road: How = (s) => {
  const [m] = foes(s).sort((a, b) => distance(a, s.p) - distance(b, s.p)),
    lane = s.view().scene!.lane;
  if (!m) return go(s, mark(s, 'Bờ bên kia')!, 0.5);
  const to = go(s, m, 1.8);
  if (lane) to.z = 0;
  if (due(s) === 3) return { ...to, keys: key.slash };
  return { ...to, keys: blow(s) ? key.cast : key.cast | key.slash };
};
it('walks the old road alone and on a narrow strip, and counts any lantern that came home as the third way', () => {
  const h = master(),
    b = h.journey!.arts!;
  for (const way of [0, 2]) {
    const s = enter('way:' + way, h);
    expect(equippedArt(s.p.hero)).toBeUndefined();
    const { solved, told } = play(s, road, 90);
    expect(told).toEqual([]);
    expect(solved).toBe(true);
    const shown = s.shown(true)!;
    expect(shown).toMatchObject({ art: 'none', way });
    expect(spoken(applyShown(h, shown))).toMatch(/^Đường trúc · /);
    expect(wantsShown(h, shown)).toBe(false);
    expect(walked(b, 1)).toBe(false);
  }
  b.lanterns = { body: { ticks: 1, hits: 0, home: false } };
  expect(walked(b, 1)).toBe(false);
  b.lanterns.ward = { ticks: 1, hits: 0, home: true };
  expect([0, 1, 2].map((i) => walked(b, i))).toEqual([true, true, true]);
  expect(spoken(depthFor('way:0', h)!.why!(master(undefined, 107999)))).toBe('Cần Quy Chân');
});
it('ends the road with a fall, puts nobody across while somebody still blocks it, and keeps to the strip', () => {
  const s = enter('way:0');
  Object.assign(s.p, { hp: 1 });
  const fall = play(s, (s) => go(s, foes(s)[0], 1), 90);
  expect(fall).toEqual({ solved: false, told: ['Gục giữa đường · Đỡ hoặc lướt rồi hãy đánh'] });
  expect([s.p.dead, s.p.hp]).toEqual([0, 1]);
  expect(s.shown(false)).toBeUndefined();
  const past = enter('way:0');
  for (const m of foes(past)) m.until = Infinity;
  const over = play(past, (s) => go(s, mark(s, 'Bờ bên kia')!, 0.5), 5);
  expect(over).toEqual({ solved: undefined, told: ['Còn kẻ chắn lối · Hạ hết rồi hãy qua'] });
  const strip = enter('way:2'),
    { x, z } = strip.p;
  play(strip, () => ({ x: -1 }), 0.5);
  expect(strip.p.x).toBeLessThan(x - 2);
  expect(play(strip, () => ({ z: 1 }), 0.5).told).toEqual(['Bước khỏi lối hẹp · Chỉ tiến lùi trong hai vạch']);
  expect(Math.abs(strip.p.z - z)).toBeLessThan(1.8);
  expect(strip.p.x).toBeCloseTo(x, 5);
});
it('knows no other scene', () => {
  const h = master();
  for (const odd of [
    ...['way:1', 'way:3', 'way:', 'ferry:', 'ferry:aid', 'reverse:none', 'saved:', 'with:', 'with:ferry'],
    ...['with:with:art:body:0', 'with:art:body:9', 'with:reverse:body', 'reverse:__proto__'],
  ]) {
    let entry;
    try {
      entry = depthFor(odd, h);
    } catch {
      continue;
    }
    expect(entry, odd).toBeUndefined();
  }
});

/** The scene as the region runs it, from the command of the page to what is sent to be saved. */
function region(hero: Hero) {
  const events: RegionEvent[] = [];
  const r = new Region({ area: 'shore', limit: 4, saved: null }, (e) => events.push(e));
  const place = { ...initial(), x: places.dummy.x, z: places.dummy.z };
  r.handle({ op: 'join', seats: [{ id: 'u', hero, receipt: '', place, epoch: 'u', connected: true }] });
  const act = (arg: string) => {
    r.handle({ op: 'action', id: 'u', request: { op: 'action', id: 'x', arg, version: 0, seq: 1, epoch: 'u' } });
    return events.splice(0).flatMap((e) => (e.op === 'notice' ? [e.message] : []));
  };
  const scene = () => r.dojo.active('u') as Scene;
  const until = (how: How) => {
    for (let seq = 1; seq < 90 * HZ && scene(); seq++) {
      r.handle({ op: 'input', id: 'u', seq, data: { ...neutral(), ...how(scene()) } });
      r.step();
    }
    const all = events.splice(0);
    return {
      notes: all.flatMap((e) => (e.op === 'notice' ? [e.message] : [])),
      shown: all.flatMap((e) => (e.op === 'persist' ? e.events.flatMap((s) => (s.shown ? [s.shown] : [])) : [])),
    };
  };
  return { r, act, scene, until };
}
it('runs in the region beside the parked hero, and writes down only what is new', () => {
  const hero = master((h) => {
      h.mastery = { slash: 960, pierce: 960, crush: 960 };
      h.journey!.arts!.situations.body = 0;
    }),
    before = structuredClone(hero),
    w = region(hero);
  const round = (cmd: string, how: How) => {
    expect(w.act(cmd)).toEqual([]);
    expect(w.r.zone.people.has('u')).toBe(false);
    expect(w.scene().p.hero.mastery.slash).toBe(240);
    const end = w.until(how);
    expect(w.r.zone.people.get('u')!.hero).toEqual(before);
    return end;
  };
  expect(round('study:reverse:body', reversed.body).shown).toMatchObject([{ id: 'u', art: 'body', reverse: true }]);
  expect(round('study:ferry', aid).shown).toMatchObject([{ id: 'u', art: 'none', ferry: 'aid' }]);
  expect(round('study:way:0', road).shown).toMatchObject([{ id: 'u', art: 'none', way: 0 }]);
  // A stance that was saved is known already: a word of praise and no write.
  const again = round('study:saved:body', guard);
  expect(again.shown).toEqual([]);
  expect(again.notes).toHaveLength(1);
  for (const odd of ['study:way:7', 'study:reverse:none', 'study:with:x', 'study:saved:' + 'a'.repeat(400)])
    expect(w.act(odd), odd).toHaveLength(1);
  expect(w.scene()).toBeUndefined();
});
it('offers none of it to a hero without the arts', () => {
  const w = region(master((h) => delete h.journey));
  for (const cmd of ['study:reverse:body', 'study:ferry', 'study:way:0', 'study:saved:body', 'study:with:art:body:0'])
    expect(w.act(cmd), cmd).toHaveLength(1);
  expect(w.scene()).toBeUndefined();
});
it.skipIf(!process.env.WORLD_TEST_DB)('writes a use, a variant, his answer and a road once, also when told again', () =>
  isolated(async (store, reopen, admin) => {
    const token = await store().create('Bạch', '', 'seal'),
      { id } = await store().lookup(token);
    await store().command(id, 's', 'seed', 0, (hero) => {
      const { name, version } = hero;
      Object.assign(hero, master(), { name, version });
      hero.journey!.arts!.trial = { art: 'ward', set: 0 };
      return 'fixture';
    });
    const before = (await store().lookup(token)).hero;
    const event = (attempt: string, art: Art | 'none', what: Partial<Shown>) => ({
      grants: {},
      shown: { id, attempt, art, ...what },
    });
    for (let i = 0; i < 2; i++) {
      await store().persist(
        [
          event('use', 'ward', { used: true }),
          event('turn', 'ward', { reverse: true }),
          // The art of somebody else.
          event('none', 'body', { reverse: true }),
          event('help', 'none', { ferry: 'lead' }),
          event('road', 'none', { way: 2 }),
          // Told by another attempt, and nothing new to write down.
          event('more', 'none', { way: 2 }),
          event('soon', 'none', { ferry: 'aid' }),
        ],
        1,
        [],
      );
      await reopen();
    }
    const { hero } = await store().lookup(token);
    expect(hero.journey!.arts).toMatchObject({
      ...{ used: ['ward'], alternate: ['ward'], mercy: false, parted: true, ways: [2] },
      trial: { art: 'ward', set: 0 },
    });
    expect(hero.journey!.arts!.both).toBeUndefined();
    const { xp, ash, owned, mastery, seals } = before;
    expect(hero).toMatchObject({ xp, ash, owned, mastery, seals });
    const { rows } = await admin.query("select source from world_receipt where source like 'practice/%' order by 1");
    expect(rows).toEqual(['help', 'road', 'turn', 'use'].map((s) => ({ source: 'practice/' + s })));
  }),
);
