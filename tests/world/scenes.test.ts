import { expect, it } from 'vitest';
import { drills, equippedArt, lessonText, paths, wantsShown, applyShown, type Art } from '../../src/world/arts';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { HZ, key, neutral } from '../../src/world/protocol';
import { camps, distance, offset, places, pt, toward, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { depthFor } from '../../server/world/depth';
import { Lantern, sceneFor, type Scene } from '../../server/world/scenes';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import type { Mob } from '../../src/world/zone';
import { isolated } from './isolated';
import { spoken } from './spoken';
import { textOf } from '../../src/world/say';

/** Before there was a choice everybody learnt all three arts. How each calling learns its own is in scene-callings. */
const plain = features.filter((f) => f !== 'classes');
type Keys = { x?: number; z?: number; keys?: number };
const meadow = pt(-30, -10);
const pupil = { id: 'u', name: 'Bạch', latency: 0, auto: false };
const open = (choice: string) => sceneFor(choice)!.open(pupil, 600);
const foes = (s: Scene) => [...s.z.mobs.values()].filter((m) => m.hp > 0);
const blow = (s: Scene): Mob | undefined =>
  foes(s)
    .filter((m) => m.warn > s.z.t && threatened(m, s.p, m.target === s.p.id))
    .sort((a, b) => a.warn - b.warn)[0];
/** Ticks until the next blow lands on the pupil, counted from the press. */
const due = (s: Scene) => (blow(s)?.warn ?? Infinity) - s.z.t - 1;
const go = (s: Scene, to: Point, stop = 0.3): Keys => {
  const angle = toward(s.p, to);
  return distance(s.p, to) > stop ? { x: Math.sin(angle), z: Math.cos(angle) } : {};
};
/** Plays until the scene is over or the seconds are up. */
function play(s: Scene, how: (s: Scene) => Keys | undefined | void, seconds = 40) {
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
const offers = (s: Scene): string | undefined => s.view().scene!.acts[0]?.[1];
const guard = (s: Scene): Keys | undefined => (due(s) === 3 ? { keys: key.slash } : undefined);
/** Through the one who strikes, so that the blow still meets him. */
const dodge = (s: Scene): Keys | undefined => {
  const m = blow(s);
  if (due(s) !== 2 || !m) return;
  const angle = toward(s.p, m);
  return { x: Math.sin(angle), z: Math.cos(angle), keys: key.dash };
};
/** Guards, then three cuts by hand, the last with this direction. */
const answer = (third: Keys) => (s: Scene): Keys | undefined => {
  const { p, z } = s;
  if (p.artState.turn < z.t) return guard(s);
  if (p.until > z.t + 1) return;
  return p.combo === 2 && z.t < p.comboUntil ? { ...third, keys: key.slash } : { keys: key.slash };
};
const launch = (s: Scene): Keys | undefined => (s.p.artState.chase > s.z.t ? { keys: key.cast } : dodge(s));
const ways: Record<Art, ((s: Scene) => Keys | undefined | void)[]> = {
  body: [
    (s) => guard(s) ?? go(s, meadow),
    answer({ x: -1 }),
    (s) => {
      // Around the brute to the side away from the post, and out as soon as it has settled on a direction.
      const m = foes(s)[0],
        side = toward(m, s.p),
        turn = Math.atan2(Math.sin(Math.PI / 2 - side), Math.cos(Math.PI / 2 - side));
      if (m.warn) return { x: 1 };
      return go(s, Math.abs(turn) > 0.5 ? offset(m, side + Math.sign(turn) * 0.5, 4.2) : offset(m, Math.PI / 2, 2.4));
    },
  ],
  breath: [
    dodge,
    launch,
    (s) => {
      if (offers(s) === 'Gom kiếm') s.act('spread');
      return { keys: key.cast };
    },
    (s) => {
      if (offers(s) === 'Chia kiếm') s.act('spread');
      return { keys: key.cast };
    },
    (s) => {
      if (offers(s)?.startsWith('Đeo')) s.act('pair');
      return launch(s);
    },
  ],
  ward: [
    (s) => {
      if (offers(s)) s.act('ward');
      return guard(s);
    },
    () => ({}),
    (s) => guard(s) ?? { ...go(s, camps[6], 2), keys: key.cast },
  ],
};
const lessons = paths.flatMap((art) => drills[art].map((_, step) => [art, step] as const));
const blows = lessons.filter(([art, step]) => art !== 'ward' || step !== 1);

// At 0.92 m one blade lands on launch. At 0.4 m both do. The task depends only on who was targeted.
it.each([7, 0.92, 0.4])('scores the complete volley at %s metres, including same-tick hits', (range) => {
  for (const split of [false, true]) {
    for (const lesson of [2, 3]) {
      const s = open('art:breath:' + lesson);
      const m = foes(s)[0];
      Object.assign(s.p, offset(m, toward(m, s.p), range));
      if (offers(s) === (split ? 'Chia kiếm' : 'Gom kiếm')) s.act('spread');
      let fired = false;
      const { solved, told } = play(s, () => {
        if (fired) return;
        fired = true;
        return { keys: key.cast };
      }, 3);
      const correct = split === (lesson === 3);
      expect(solved === true, 'split=' + split + ', lesson=' + lesson).toBe(correct);
      if (correct) expect(told).toEqual([]);
      else expect(told.join(' ')).toContain(split ? 'Gom kiếm' : 'Chia kiếm');
    }
  }
});

it.each(blows)('is done with real blows · %s %i', (art, step) => {
  const s = open('art:' + art + ':' + step);
  expect(equippedArt(s.p.hero)?.art).toBe(art === 'breath' && step === 4 ? undefined : art);
  const { solved, told } = play(s, ways[art][step]);
  expect(told).toEqual([]);
  expect(solved).toBe(true);
  expect(s.shown(true)).toEqual({ id: 'u', attempt: s.z.epoch, art, step, walk: undefined });
  // It cannot leave anything behind that is worth something outside.
  expect(s.z.settlements).toEqual([]);
});

/** He is the one the blows are meant for, and the task stays the same. */
it.each(blows)('is done beside the ferryman as well · %s %i', (art, step) => {
  const hero = pupilHero((h) => (h.journey!.story.choices = [0, 0, 0])),
    entry = depthFor('with:art:' + art + ':' + step, hero)!;
  hero.journey!.arts!.lessons[art] = step;
  expect(entry.why!(hero)).toBeUndefined();
  const s = entry.open(pupil, 600),
    friend = s.z.people.get('ferryman')!;
  expect(s.view().scene!.bearer).toBe('ferryman');
  let meant = 0;
  const { solved, told } = play(s, (s) => {
    for (const m of foes(s)) if (m.warn > s.z.t && m.target === friend.id) meant++;
    return ways[art][step](s);
  });
  expect(told).toEqual([]);
  expect(solved).toBe(true);
  expect(friend.hp).toBe(friend.max);
  // Nobody strikes at the two crossings, and the slam that is led away has to follow the pupil.
  const struck = !(art === 'breath' && (step === 2 || step === 3)) && !(art === 'body' && step === 2);
  expect(meant > 0).toBe(struck);
  expect(s.shown(true)).toMatchObject({ art, step });
  expect(textOf(s.parting!)).toContain('Người lái đò · ');
});

const still = () => ({});
const press = (lead: number, keys: number) => (s: Scene) => (due(s) === lead ? { keys } : undefined);
const brute = (s: Scene) => foes(s)[0];
/** What somebody does who has not understood the lesson, and what he is told. */
const wrong: [Art, number, string, (s: Scene) => Keys | undefined | void][] = [
  ['body', 0, 'Trúng đòn · Chém ngay khi vòng vừa khép', still],
  ['body', 0, 'Đỡ hơi sớm · Chờ vòng khép sát rồi chém', press(12, key.slash)],
  ['body', 0, 'Bài này không lướt · Đứng lại mà đỡ', dodge],
  ['body', 0, 'Đã rời chỗ · Về trong vòng rồi đỡ', (s) => guard(s) ?? go(s, offset(meadow, 1.5, 3))],
  ['body', 1, 'Nhát ba lệch thân tre · Đẩy cần sang trái rồi chém', answer({ z: -1 })],
  ['body', 1, 'Quá bốn giây · Đỡ lại rồi chém liền ba nhát', guard],
  ['body', 2, 'Trúng đòn · Rời dải đỏ ngay khi nó chốt hướng', (s) => go(s, brute(s), 2)],
  [
    'body',
    2,
    'Bài này không đỡ · Bước khỏi dải đỏ',
    (s) => guard(s) ?? (s.p.x < -30 && s.p.z < -7 ? { z: 1 } : go(s, pt(-29, -7.6))),
  ],
  [
    'body',
    2,
    'Nện trúng cọc · Vòng sang phía bên kia rồi dụ lại',
    (s) => (brute(s).warn ? { x: -1 } : go(s, brute(s), 2)),
  ],
  ['breath', 0, 'Đỡ được, nhưng bài này cần lướt', guard],
  ['breath', 0, 'Trúng đòn · Lướt ngay khi vòng vừa khép', still],
  [
    'breath',
    0,
    'Đã ra khỏi đòn · Lướt xuyên qua nó lúc vòng khép',
    (s) => (due(s) === 9 ? { z: 1, keys: key.dash } : {}),
  ],
  ['breath', 1, 'Kiếm bay về kẻ gần nhất · Né đúng trước rồi phóng', () => ({ keys: key.cast })],
  ['breath', 1, 'Quá bốn giây · Né lại rồi phóng ngay', dodge],
  ['breath', 2, 'Kiếm bị chia lẻ · Gom kiếm, đứng gần kẻ chắn lối hơn', () => ({ keys: key.cast })],
  ['breath', 3, 'Còn một lối bỏ trống · Chia kiếm rồi phóng lại', () => ({ keys: key.cast })],
  ['breath', 3, 'Lần này giữ xa · Dùng Phi kiếm', (s) => ({ ...go(s, brute(s), 1.8), keys: key.slash })],
  ['breath', 4, 'Truy Ảnh tạm ngưng · Đeo lại Nguyệt Đao', launch],
  ['ward', 0, 'Đã giao tranh, không đặt được dấu nữa · Đặt từ lúc đường còn yên', (s) => go(s, brute(s), 1)],
  [
    'ward',
    2,
    'Xa cọc quá 6 m, kiếm dồn về một kẻ · Lùi lại gần cọc',
    (s) => ({ ...go(s, { x: 42, z: 20 }), keys: key.cast }),
  ],
];
it.each(wrong)('says what to change and lets one go on · %s %i · %s', (art, step, line, how) => {
  const s = open('art:' + art + ':' + step);
  let heard = false;
  const first = play(s, (s) => (heard ||= s.view().scene!.hint === line) ? undefined : how(s), 20);
  expect(first.told).toContain(line);
  expect(first.solved).toBeUndefined();
  expect(s.shown(false)).toBeUndefined();
  expect(s.p.dead).toBe(0);
  expect(line.length).toBeLessThan(70);
  // The same scene goes on, with nothing lost and nothing to wait for.
  expect(play(s, ways[art][step]).solved).toBe(true);
});
/** Somebody of middling skill, who stays with whoever is closest to the lantern. */
const escort = (s: Scene): Keys => {
  const { bearer } = s as Lantern,
    [m] = foes(s).sort((a, b) => distance(a, bearer) - distance(b, bearer));
  if (offers(s) === 'Đặt Trấn Lộ') s.act('ward');
  if (!m) return {};
  const walk = go(s, m, 1.8);
  if (due(s) === 4) return { ...walk, keys: key.slash };
  return { ...walk, keys: blow(s) ? key.cast : key.cast | key.slash };
};
it.each(['body', 'breath', 'ward', 'none'] as const)('brings the lantern home with the set of %s', (art) => {
  const s = open('lantern:' + art) as Lantern;
  expect(equippedArt(s.p.hero)?.art ?? 'none').toBe(art);
  expect(foes(s).map((m) => m.kind)).toEqual(['brute', 'husk', 'husk']);
  const { solved, told } = play(s, escort, 90);
  expect(told).toEqual([]);
  expect(solved).toBe(true);
  expect(s.walk).toMatchObject({ home: true });
  expect(s.walk.ticks).toBeLessThan(20 * HZ);
  // Everybody may play it as often as he likes, and for the ward it is the second lesson as well.
  expect(s.shown(true)).toMatchObject({ art, step: art === 'ward' ? 1 : undefined, walk: s.walk });
  expect(s.z.settlements).toEqual([]);
});
it('lets the bearer wait behind whoever stands in his way, and go on once the road is free', () => {
  const s = open('lantern:none') as Lantern,
    { bearer } = s,
    [m, ...others] = foes(s);
  for (const f of others) f.hp = 0;
  Object.assign(m, offset(bearer, toward(bearer, m), 4), { until: Infinity });
  expect(s.view().scene).toMatchObject({ bearer: bearer.id, marks: [{ label: 'Bờ bên kia', done: false }] });
  const { x } = bearer;
  play(s, still, 2);
  expect(bearer.x).toBeCloseTo(x, 5);
  m.hp = 0;
  play(s, still, 2);
  expect(bearer.x).toBeLessThan(x - 3);
});
it('puts the lantern out when nobody opens the road, and never shows a real death', () => {
  const s = open('lantern:none') as Lantern;
  const { solved, told } = play(s, still, 90);
  expect(solved).toBe(false);
  expect(told).toEqual(['Đèn tắt · Đón đòn thay người đưa đèn']);
  expect(s.shown(false)).toMatchObject({ art: 'none', step: undefined, walk: { home: false } });
  const weak = open('lantern:ward') as Lantern;
  weak.p.hp = 1;
  weak.bearer.immune = Infinity;
  const end = play(weak, (s) => go(s, foes(s)[0], 1), 90);
  expect(end.told).toEqual(['Bạn gục trước · Đỡ hoặc lướt, đèn sẽ đợi']);
  expect([weak.p.dead, weak.p.hp]).toEqual([0, 1]);
  expect(weak.shown(false)).toMatchObject({ step: undefined, walk: { hits: 1, home: false } });
});

function pupilHero(change: (h: Hero) => void = () => {}, flags = [...plain]) {
  const h = freshHero('Bạch');
  h.xp = 20315;
  h.rootKnown = true;
  unlock(h, flags, h.xp);
  change(h);
  return h;
}
function region(hero: Hero, at: Point = places.dummy, areaPreview?: true) {
  const events: RegionEvent[] = [];
  const r = new Region({ area: 'shore', limit: 4, saved: null, areaPreview }, (e) => events.push(e));
  r.handle({
    op: 'join',
    seats: [{ id: 'a', hero, receipt: '', place: { ...initial(), x: at.x, z: at.z }, epoch: 'a', connected: true }],
  });
  const act = (arg: string) =>
    r.handle({ op: 'action', id: 'a', request: { op: 'action', id: 'x', arg, version: 0, seq: 1, epoch: 'a' } });
  const take = () => {
    const all = events.splice(0);
    return {
      notes: all.flatMap((e) => (e.op === 'notice' ? [e.message] : [])),
      shown: all.flatMap((e) => (e.op === 'persist' ? e.events.flatMap((s) => (s.shown ? [s.shown] : [])) : [])),
    };
  };
  const scene = () => r.dojo.active('a') as Scene;
  /** Plays inside the region until the borrowed set has been given back. */
  const until = (how: (s: Scene) => Keys | undefined | void) => {
    for (let seq = 1; seq < 40 * HZ && scene(); seq++) {
      const s = scene();
      r.handle({ op: 'input', id: 'a', seq, data: { ...neutral(), ...how(s) } });
      r.step();
    }
  };
  return { r, act, take, scene, until };
}
it.each([true, undefined] as const)('keeps the owning region trial in a borrowed scene (%s)', (areaPreview) => {
  const w = region(pupilHero(), places.dummy, areaPreview);
  w.act('study:art:body:0');
  expect(w.scene().z.areaPreview).toBe(!!areaPreview);
  expect(w.scene().p.hero).not.toHaveProperty('areaPreview');
});

it('parks the swordsman, lends a set and saves the lesson once, without touching anything he owns', () => {
  const hero = pupilHero((h) => {
      h.mastery = { slash: 960, pierce: 960, crush: 960 };
    }),
    before = structuredClone(hero),
    w = region(hero),
    own = w.r.zone.people.get('a')!;
  own.hp = 77;
  w.act('study:art:body:1');
  expect(w.take().notes).toEqual(['Học bài trước đã']);
  w.act('study:art:body:0');
  const { id } = w.scene().z.mobs.values().next().value!;
  expect(w.scene().p.hero).not.toBe(hero);
  expect(w.scene().p.hero.mastery.slash).toBe(240);
  expect(w.r.zone.people.has('a')).toBe(false);
  expect(w.scene().z.mobs.get(id)!.kind).toBe('brute');
  // Nothing else of the world can be asked for meanwhile.
  w.act('path:art:set:none:0');
  w.act('study:art:body:0');
  expect(w.take().notes).toEqual(['Đang tập với bộ mượn', 'Đang tập với bộ mượn']);
  w.until(ways.body[0]);
  const { shown } = w.take();
  expect(shown).toMatchObject([{ id: 'a', art: 'body', step: 0 }]);
  expect(w.r.zone.people.get('a')).toBe(own);
  expect([own.x, own.z, own.hp]).toEqual([places.dummy.x, places.dummy.z, 77]);
  expect(hero).toEqual(before);
  // A receipt that is written twice, or late, counts once.
  expect(spoken(applyShown(hero, shown[0]))).toBe('Tá Lực · 1/3');
  expect(wantsShown(hero, shown[0])).toBe(false);
  expect(spoken(applyShown(hero, shown[0]))).toBe('');
  expect(hero.journey!.arts!.lessons).toEqual({ body: 1, breath: 0, ward: 0 });
  // Learnt already, it can be played again and writes nothing.
  w.act('study:art:body:0');
  w.until(ways.body[0]);
  expect(w.take()).toMatchObject({ shown: [], notes: ['Làm được rồi · Bài này đã học'] });
});
it('teaches the ward at the forge of thợ Lâm as well as at the dummy, and the others only at the dummy', () => {
  const w = region(pupilHero(), places.forge);
  w.act('study:art:body:0');
  expect(w.take().notes[0]).toContain('Đến hình nhân');
  w.act('study:art:ward:0');
  expect(w.scene().view().scene!.acts).toEqual([['study:do:ward', 'Đặt Trấn Lộ']]);
  w.act('study:do:spread');
  expect(w.take().notes).toEqual(['Chưa làm được lúc này']);
  w.act('study:do:ward');
  expect(w.scene().p.artState.ward).toBeDefined();
  w.until(guard);
  expect(w.take().shown).toMatchObject([{ art: 'ward', step: 0 }]);
  w.act('study:do:ward');
  expect(w.take().notes).toEqual(['Chưa mượn bộ']);
  const far = region(pupilHero(), pt(0, 60));
  far.act('study:art:ward:0');
  expect(far.scene()).toBeUndefined();
});
it('closes a scene when its art is switched off, on leaving and on walking away', () => {
  const w = region(pupilHero());
  const off = structuredClone(w.r.zone.people.get('a')!.hero);
  w.act('study:lantern:breath');
  expect(w.scene()).toBeInstanceOf(Lantern);
  off.version++;
  unlock(off, ['realm', 'body_art'], 0);
  w.r.handle({ op: 'update', id: 'a', hero: off });
  w.r.step();
  expect(w.scene()).toBeUndefined();
  w.act('study:lantern:breath');
  expect(w.take().notes.at(-1)).toBe('Môn này đang tạm nghỉ');
  w.act('study:lantern:none');
  expect(w.scene()).toBeInstanceOf(Lantern);
  w.act('study:stop');
  expect(w.scene()).toBeUndefined();
  w.act('study:lantern:body');
  w.until(() => ({ z: 1 }));
  expect(w.take()).toMatchObject({ shown: [], notes: expect.arrayContaining(['Đã trả bộ mượn · Có thể tập lại']) });
});
it('opens the scenes from Nội Kình on and refuses anything that is not one', () => {
  for (const flags of [['realm'], []] as const) {
    const w = region(pupilHero(undefined, [...flags]));
    w.act('study:art:body:0');
    expect(w.scene()).toBeUndefined();
  }
  const young = region(pupilHero((h) => (h.journey!.book.passed = 0)));
  young.act('study:lantern:none');
  expect(young.take().notes).toEqual(['Cần Nội Kình']);
  const w = region(pupilHero());
  const odd = ['art:body:3', 'art:body:9', 'art:body:0:1', 'art:none:0', 'lantern:', 'lantern:all', 'art:__proto__:0'];
  for (const s of odd) w.act('study:' + s);
  expect(w.scene()).toBeUndefined();
  expect(w.take().notes).toHaveLength(7);
});
it('keeps the best walk of each art: home before the time, and the last one as long as none got there', () => {
  const h = pupilHero(),
    b = h.journey!.arts!;
  const walk = (ticks: number, home: boolean, art: Art | 'none' = 'none') => {
    const step = art === 'ward' && home ? 1 : undefined,
      s = { id: 'a', attempt: 'x' + ticks, art, step, walk: { ticks, hits: 1, home } };
    return wantsShown(h, s) ? applyShown(h, s) : undefined;
  };
  expect(spoken(walk(600, false))).toBe('Đèn tắt giữa đường · 10.0 giây · Trúng 1 lần');
  expect(walk(300, false)).toBeTruthy();
  expect(b.lanterns).toEqual({ none: { ticks: 300, hits: 1, home: false } });
  expect(spoken(walk(900, true))).toBe('Đèn tới nơi · 15.0 giây · Trúng 1 lần');
  expect(walk(1000, true)).toBeUndefined();
  expect(walk(100, false)).toBeUndefined();
  expect(walk(800, true)).toBeTruthy();
  expect(b.lanterns!.none).toEqual({ ticks: 800, hits: 1, home: true });
  // For the ward it is the second lesson, once the first one is known.
  walk(700, true, 'ward');
  expect(b.lessons.ward).toBe(0);
  b.lessons.ward = 1;
  expect(spoken(walk(750, true, 'ward'))).toBe(spoken(lessonText(b, 'ward')) + ' · Đèn tới nơi · 12.5 giây · Trúng 1 lần');
  expect(b.lessons.ward).toBe(2);
  expect(b.lanterns!.ward!.ticks).toBe(700);
  expect(JSON.stringify(h)).not.toContain('undefined');
});
it.skipIf(!process.env.WORLD_TEST_DB)('writes a lesson and the best walk once, also when told again', () =>
  isolated(async (store, reopen, admin) => {
    const token = await store().create('Bạch', '', 'seal'),
      { id } = await store().lookup(token);
    await store().command(id, 's', 'seed', 0, (hero) => {
      const { name, version } = hero;
      Object.assign(hero, pupilHero(), { name, version });
      hero.journey!.arts!.lessons.ward = 1;
      return 'fixture';
    });
    const before = (await store().lookup(token)).hero;
    const event = (ticks: number, home: boolean) => ({
      grants: {},
      shown: {
        ...{ id, attempt: 'walk' + ticks, art: 'ward' as const, step: home ? 1 : undefined },
        walk: { ticks, hits: 0, home },
      },
    });
    for (let i = 0; i < 2; i++) {
      await store().persist([event(900, true), event(950, true), event(500, false)], 1, []);
      await reopen();
    }
    const { hero } = await store().lookup(token);
    expect(hero.journey!.arts!.lessons.ward).toBe(2);
    expect(hero.journey!.arts!.lanterns).toEqual({ ward: { ticks: 900, hits: 0, home: true } });
    // One write, and nothing beside the note.
    expect(hero.version).toBe(before.version + 1);
    const { xp, ash, owned, mastery } = before;
    expect(hero).toMatchObject({ xp, ash, owned, mastery });
    const { rows } = await admin.query("select source from world_receipt where source like 'practice/%'");
    expect(rows).toEqual([{ source: 'practice/walk900' }]);
  }),
);
