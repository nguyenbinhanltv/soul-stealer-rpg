import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { unlock, features } from '../../src/world/journey';
import { player, type Fighter } from '../../src/world/hits';
import { key, neutral, HZ } from '../../src/world/protocol';
import { Practice, Dojo, solves } from '../../server/world/dojo';
import { canTeach, lessonFor, school, solveLesson, validBeat, validLesson, type Beat } from '../../src/world/teaching';
import { offset, places, toward } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import { Hall, newHall } from '../../server/world/hall';
import { isolated } from './isolated';
function person(name: string, xp = 0) {
  const h = freshHero(name);
  h.xp = xp;
  h.linked = true;
  unlock(h, [...features], xp);
  return h;
}
const plain: Required<Beat> = { guard: 3, dash: 2, far: 18, side: 0, cast: 0, cuts: [0, 0, 0] };
function solve(r: Practice, { guard, dash, side, cast, cuts } = plain) {
  const { z, actor: p, dummy: m } = r;
  let dodged = 0;
  while (z.t < r.end) {
    const view = r.view(),
      lead = m.warn - z.t - 1,
      turn = toward(p, m) + (side * Math.PI) / 4;
    p.input = neutral();
    if (view.step === 1) {
      if (!view.response) {
        if (lead === dash) p.input = { x: Math.sin(turn), z: Math.cos(turn), keys: key.dash };
      } else if (z.t + 1 - dodged >= cast && p.cast <= z.t) p.input.keys = key.cast;
    } else if (view.response) p.input.keys = p.until + cuts[view.progress] <= z.t + 1 ? key.slash : 0;
    else p.input.keys = lead === guard ? key.slash : 0;
    p.lastInput = z.t;
    const done = r.step();
    if (!view.response && r.view().response) dodged = z.t;
    if (done) return true;
  }
  return false;
}
/** A hall and a shore with one dummy, where people send each other lessons and practise them. */
function yard(...names: [string, number][]) {
  const people = new Map(names.map(([name, xp]) => [name, { id: name, hero: person(name, xp) }]));
  const z = new Zone('shore', 'yard'),
    data = newHall(),
    notes: string[] = [];
  const clock = { now: Date.now() };
  const seats = new Map(
    [...people].map(([id, { hero }]) => {
      const p = z.join(id, hero, places.dummy);
      p.session = true;
      return [id, { p, parked: undefined as Fighter | undefined, interest: new Interest() }];
    }),
  );
  const dojo = new Dojo(z, seats, (_, note) => notes.push(note));
  const ids = [...people.keys()];
  const act = (id: string, cmd: string) =>
    new Hall(
      data,
      people,
      { id, key: randomUUID(), cmd: 'teach:' + cmd, version: 0, dock: ids, near: ids },
      clock.now,
    ).perform();
  const hero = (id: string) => people.get(id)!.hero;
  /** Solve a lesson with this timing and take the receipt as the database would. */
  const learn = (id: string, choice: string, beat = plain) => {
    dojo.start(id, choice);
    const r = dojo.active(id)!;
    if (choice === '1') Object.assign(r.p, offset(places.dummy, 1, beat.far / 10));
    expect(solve(r, beat)).toBe(true);
    // The solver has stepped the drill to its end. The dojo only has to see it once more to write the receipt.
    r.step = () => true;
    dojo.step();
    const m = z.settlements.pop()!.practice!;
    solveLesson(hero(id), m);
    return m;
  };
  return { z, data, notes, clock, seats, dojo, act, hero, learn };
}
it.each([0, 1, 2, 3])('finishes loan practice %i with normal controls and no permanent change to gear', (k) => {
  const h = person('Tầm', 120000),
    p = player('a', h),
    before = structuredClone(h);
  const r = new Practice(lessonFor(h, String(k)), p, 14000);
  expect(r.p.hero.xp).toBe(0);
  expect(solve(r), JSON.stringify([r.view(), r.p.x, r.p.z, r.z.events.slice(-6)])).toBe(true);
  expect(h).toEqual(before);
  expect(r.z.settlements).toHaveLength(0);
  expect(r.p.hero.mastery).toEqual(freshHero('Tầm').mastery);
});
it.each([0, 1, 2, 3].flatMap((form) => [0, 1].map((tip) => [form, tip])))(
  'shows lesson %i with hint %i by the same rules, again and again, and leaves nothing behind',
  (form, tip) => {
    const h = person('Tầm', 120000),
      z = new Zone('shore', 'demo'),
      p = z.join('a', h, places.dummy),
      seat: { p: Fighter; parked?: Fighter; interest: Interest } = { p, interest: new Interest() },
      notes: string[] = [];
    p.session = true;
    const before = structuredClone(h);
    const dojo = new Dojo(z, new Map([['a', seat]]), (_, note) => notes.push(note));
    dojo.start('a', 'show:' + form + ':' + tip);
    const r = dojo.active('a')!;
    const seen: string[] = [],
      steps = new Set<number>();
    let shown = 0,
      paused = false;
    while (dojo.active('a')) {
      const now = r['again'] > 0;
      if (now && !paused) shown++;
      paused = now;
      steps.add(r.view().step);
      // Whatever the pupil presses does not reach the lesson, except walking about.
      Object.assign(r.p, { input: { x: Math.sin(r.z.t / 10), z: Math.cos(r.z.t / 10), keys: 7 }, lastInput: r.z.t });
      dojo.step();
      for (const e of r.z.effectsFor(r.p)) if (!e.remote) seen.push(e.type);
      dojo.clearEvents();
      z.t++;
    }
    expect(shown).toBeGreaterThanOrEqual(3);
    expect([...steps]).toEqual(form === 3 ? [0, 1, 2] : [form]);
    expect(seen).toEqual([]);
    expect(r.actor.hp).toBe(r.actor.max);
    expect(z.settlements).toHaveLength(0);
    expect(h).toEqual(before);
    expect(seat.p).toBe(p);
    expect(notes).toEqual(['Thầy Giang đã diễn xong · Tới lượt bạn']);
  },
);
it('hands the sword over in the middle of a demonstration, for the same lesson', () => {
  const h = person('Tầm'),
    z = new Zone('shore', 'demo'),
    p = z.join('a', h, places.dummy),
    seat: { p: Fighter; parked?: Fighter; interest: Interest } = { p, interest: new Interest() };
  p.session = true;
  const dojo = new Dojo(z, new Map([['a', seat]]), () => {});
  expect(() => dojo.take('a')).toThrow('Chưa có bài mẫu');
  expect(() => dojo.start('a', 'show:4:0')).toThrow('Chọn bài luyện');
  expect(() => dojo.start('a', 'show:letter')).toThrow('Chưa nhận bài');
  h.journey!.school!.received = {
    peer: { id: 'b', name: 'Bình' },
    lesson: { v: 1, form: 2, tip: 1, loan: 'base', key: 'k' },
    accepted: true,
  };
  dojo.start('a', 'show:letter');
  expect(dojo.active('a')!.view()).toMatchObject({ demo: true, form: 2 });
  for (let i = 0; i < 100; i++) dojo.step();
  dojo.take('a');
  const r = dojo.active('a')!;
  expect(r.view()).toMatchObject({ form: 2, left: 60 });
  expect(r.view().demo).toBeUndefined();
  expect(r.lesson).toMatchObject({ key: 'k', tip: 1 });
  expect(() => dojo.take('a')).toThrow();
  expect(solve(r)).toBe(true);
  dojo.stop('a');
  dojo.start('a', 'show:letter');
  delete h.journey!.school!.received;
  dojo.step();
  expect(dojo.active('a')).toBeUndefined();
  expect(seat.p).toBe(p);
});
it('lets a pupil opt in and share a time once. Blocking revokes both copies and stops the active drill', () => {
  const h = person('Tầm', 80000),
    learner = person('An');
  const people = new Map([
      ['a', { id: 'a', hero: h }],
      ['b', { id: 'b', hero: learner }],
    ]),
    data = newHall();
  const act = (id: string, cmd: string) =>
    new Hall(
      data,
      people,
      { id, key: randomUUID(), cmd, version: 0, dock: ['a', 'b'], near: ['a', 'b'] },
      Date.now(),
    ).perform();
  expect(() => act('a', 'teach:invite:b:0:1')).toThrow();
  solveLesson(h, { id: 'a', attempt: 'x', lesson: lessonFor(h, '0'), ticks: 320 });
  expect(() => act('a', 'teach:invite:a:0:0')).toThrow();
  act('a', 'teach:invite:b:0:1');
  expect(() => lessonFor(learner, 'letter')).toThrow();
  act('b', 'teach:accept:a');
  const l = lessonFor(learner, 'letter');
  solveLesson(learner, { id: 'b', attempt: 'y', lesson: l, ticks: 340 });
  expect(school(h)?.sent?.solved).toBeUndefined();
  act('b', 'teach:reply:a');
  expect(() => act('b', 'teach:reply:a')).toThrow();
  expect(school(h)?.sent?.solved).toBe(340);
  expect(h.seals).toBe(0);
  const z = new Zone('shore', 'first'),
    p = z.join('b', learner, places.dummy),
    seats = new Map([['b', { p, interest: new Interest() }]]);
  const dojo = new Dojo(z, seats, () => {});
  dojo.start('b', 'letter');
  expect(z.people.size).toBe(0);
  act('b', 'safe:block:a');
  dojo.step();
  expect(z.people.get('b')).toBe(p);
  expect(validLesson(learner, l)).toBe(false);
  expect(school(learner)?.best[0]).toBe(340);
  expect(school(h)?.sent).toBeUndefined();
  expect(() => act('a', 'teach:invite:b:0:1')).toThrow();
  unlock(learner, ['realm'], 0);
  expect(() => lessonFor(learner, '0')).toThrow();
});
const styles: Record<string, Required<Beat>> = {
  slow: { guard: 0, dash: 0, far: 18, side: 5, cast: 150, cuts: [20, 14, 11] },
  fast: { guard: 7, dash: 3, far: 26, side: 1, cast: 0, cuts: [0, 0, 0] },
};
it.each([0, 1, 2, 3].flatMap((form) => Object.keys(styles).map((name) => [form, name] as const)))(
  'measures the own timing of form %i when it is solved %s, and shows the same again under that name',
  (form, name) => {
    const { dojo, seats, z, notes, act, hero, learn } = yard(['a', 120000], ['b', 0]),
      style = styles[name];
    const { beat } = learn('a', String(form), style);
    expect(beat).toEqual({
      ...(form === 1 ? {} : { guard: style.guard }),
      ...(form === 1 ? { far: style.far } : form === 3 ? { far: 18 } : {}),
      ...(form === 1 || form === 3 ? { dash: style.dash, side: style.side } : {}),
      // The volley leaves when the dash is over, not on the tick of the key.
      ...(form === 1 || form === 3 ? { cast: Math.max(style.cast, 12 - style.dash) } : {}),
      ...(form > 1 ? { cuts: style.cuts } : {}),
    });
    act('a', 'invite:b:' + form + ':0');
    act('b', 'accept:a');
    dojo.start('b', 'show:letter');
    const r = dojo.active('b')!;
    expect(r.actor.name).toBe('a');
    expect(r.view()).toMatchObject({ demo: true, by: 'a' });
    const blows: number[] = [];
    let shown = 0,
      rest = false;
    while (dojo.active('b')) {
      dojo.step();
      for (const e of r.z.events) if (e.type === 'parry') blows.push(e.amount ?? 2);
      if (r.shown && !rest) shown++;
      rest = r.shown;
      dojo.clearEvents();
      z.t++;
    }
    // It never misses a beat of its own: every blow is guarded or dodged in time.
    expect(shown).toBeGreaterThanOrEqual(3);
    expect(blows).not.toContain(0);
    expect(r.actor.hp).toBe(r.actor.max);
    expect(notes).toEqual(['a đã diễn xong · Tới lượt bạn']);
    expect(seats.get('b')!.parked).toBeUndefined();
    expect(hero('b').journey!.school!.best).toEqual([null, null, null, null]);
  },
);
it('shows thầy Giang when a timing is out of range or no longer solves, and keeps letters without one', () => {
  const { dojo, act, hero, learn, notes } = yard(['a', 80000], ['b', 0]);
  learn('a', '1');
  act('a', 'invite:b:1:1');
  act('b', 'accept:a');
  const letter = hero('b').journey!.school!.received!;
  const actor = (beat?: Beat) => {
    letter.lesson.beat = beat;
    dojo.start('b', 'show:letter');
    const { actor, by } = dojo.active('b')!;
    expect(by ?? 'Thầy Giang').toBe(actor.name);
    dojo.stop('b');
    return actor.name;
  };
  expect(actor(plain)).toBe('a');
  expect(notes).toEqual([]);
  expect(actor({ dash: 9, far: 18, side: 4, cast: 0 })).toBe('Thầy Giang');
  expect(notes.pop()).toBe('Nhịp của a không còn hợp · Thầy Giang diễn thay');
  for (const wrong of [{ dash: -1 }, { dash: 1.5 }, { far: 31 }, { side: 8 }, { cast: 201 }, { cast: undefined }])
    expect(actor({ ...plain, ...wrong })).toBe('Thầy Giang');
  notes.length = 0;
  expect(actor(undefined)).toBe('Thầy Giang');
  expect(notes).toEqual([]);
  expect(validBeat(0, { guard: 10 })).toBe(false);
  expect(validBeat(2, { guard: 1, cuts: [0, 0] })).toBe(false);
  expect(solves({ ...letter.lesson, form: 2 }, { guard: 1, cuts: [0, 25, 25] })).toBe(false);
  // A pupil still has the lesson, whatever happened to the timing.
  learn('b', 'letter');
  expect(letter.solved).toBeGreaterThan(0);
});
it('gives an old record its timing with the next attempt, and never one that nobody could repeat', () => {
  const { hero, learn, act } = yard(['a', 80000], ['b', 0]),
    s = hero('a').journey!.school!;
  s.best[0] = 60;
  act('a', 'invite:b:0:0');
  expect(s.sent!.lesson.beat).toBeUndefined();
  act('a', 'remove:b');
  learn('a', '0', { ...plain, guard: 5 });
  expect(s.best[0]).toBe(60);
  expect(s.beats![0]).toEqual({ guard: 5 });
  learn('a', '0', { ...plain, guard: 1 });
  expect(s.beats![0]).toEqual({ guard: 5 });
  solveLesson(hero('a'), { id: 'a', attempt: 'x', lesson: lessonFor(hero('a'), '0'), ticks: 50, beat: { guard: 77 } });
  expect(s).toMatchObject({ best: [50, null, null, null], beats: [{ guard: 5 }, null, null, null] });
});
it('sends the timing of the pupil back only with the reply, and the teacher can watch and try it', () => {
  const { dojo, hero, learn, act } = yard(['a', 120000], ['b', 0]);
  learn('a', '3');
  act('a', 'invite:b:3:0');
  act('b', 'accept:a');
  learn('b', 'letter', { ...styles.slow, guard: 2 });
  const sent = () => hero('a').journey!.school!.sent!;
  expect(sent().beat).toBeUndefined();
  expect(() => dojo.start('a', 'show:reply')).toThrow('Chưa có lời đáp');
  act('b', 'reply:a');
  expect(sent()).toMatchObject({ shared: true, beat: { guard: 2, side: 5, cuts: [20, 14, 11] } });
  dojo.start('a', 'show:reply');
  expect(dojo.active('a')!.actor.name).toBe('b');
  dojo.take('a');
  expect(solve(dojo.active('a')!)).toBe(true);
  dojo.stop('a');
  dojo.start('a', 'show:reply');
  // The pupil takes the answer back while the teacher is watching.
  act('b', 'remove:a');
  dojo.step();
  expect(dojo.active('a')).toBeUndefined();
  expect(hero('b').journey!.school!.best[3]).toBeGreaterThan(0);
});
it('lets a pupil answer after the teacher closed invitations, but not across a block or a restriction', () => {
  const { hero, learn, act, clock } = yard(['a', 80000], ['b', 0], ['c', 0]);
  const teacher = hero('a').journey!.friends!,
    pupil = hero('b').journey!.friends!;
  learn('a', '0');
  act('a', 'invite:b:0:0');
  teacher.quiet = true;
  pupil.quiet = true;
  expect(() => act('a', 'invite:c:0:0')).toThrow('Cả hai cần có mặt');
  for (const step of ['accept:a', 'reply:a']) {
    if (step === 'reply:a') learn('b', 'letter');
    for (const s of [teacher, pupil]) {
      s.restricted = clock.now + 1000;
      expect(() => act('b', step)).toThrow();
      s.restricted = undefined;
    }
    pupil.blocks.push({ id: 'a', name: 'a' });
    expect(() => act('b', step)).toThrow('Không thể truyền bài');
    pupil.blocks.pop();
    act('b', step);
  }
  expect(hero('a').journey!.school!.replies).toEqual([0]);
  act('a', 'remove:b');
  // Closed is still closed for a new letter, whoever sends it.
  expect(() => act('a', 'invite:b:0:0')).toThrow('Không thể truyền bài');
  pupil.quiet = false;
  act('a', 'invite:b:0:0');
});
it('lets nobody teach just below Tông Sư, nor Tam thức just below Quy Chân, however well they solved it', () => {
  const { hero, learn, act } = yard(['a', 71999], ['b', 0]);
  const teacher = hero('a');
  /** The realm that these tu vi would give, with every door behind them. */
  const reach = (xp: number) => {
    teacher.xp = xp;
    teacher.journey!.book.passed = 3;
  };
  for (const form of [0, 1, 2, 3]) learn('a', String(form));
  const open = () =>
    [0, 1, 2, 3].filter((form) => {
      try {
        act('a', 'invite:b:' + form + ':0');
      } catch (e) {
        expect((e as Error).message).toBe('Cần tự giải bài trước khi truyền');
        expect(hero('b').journey!.school!.received).toBeUndefined();
        return false;
      }
      act('a', 'remove:b');
      return true;
    });
  for (const [xp, forms] of [
    [71999, []],
    [72000, [0, 1, 2]],
    [107999, [0, 1, 2]],
  ] as const) {
    reach(xp);
    expect(open()).toEqual(forms);
  }
  // Enough tu vi, but the last door is still shut.
  reach(108000);
  teacher.journey!.book.passed = 2;
  expect(canTeach(teacher, 3)).toBe(false);
  reach(108000);
  expect(canTeach(teacher, 3)).toBe(true);
  teacher.journey!.school!.best[3] = null;
  expect(canTeach(teacher, 3)).toBe(false);
});
it('takes no more than six letters a minute from one teacher', () => {
  const { learn, act, clock } = yard(['a', 80000], ['b', 0]);
  learn('a', '0');
  for (let i = 0; i < 6; i++) {
    act('a', 'invite:b:0:0');
    act('a', 'remove:b');
  }
  expect(() => act('a', 'invite:b:0:0')).toThrow('sáu lời mời');
  clock.now += 60001;
  act('a', 'invite:b:0:0');
});
it.each(['a', 'b'])('lets %s withdraw a lesson, which ends the drill and keeps what was solved', (who) => {
  const { dojo, seats, hero, learn, act } = yard(['a', 80000], ['b', 0]);
  learn('a', '0');
  act('a', 'invite:b:0:0');
  act('b', 'accept:a');
  learn('b', 'letter');
  const best = hero('b').journey!.school!.best[0];
  const p = seats.get('b')!.p;
  dojo.start('b', 'letter');
  dojo.step();
  expect(dojo.active('b')).toBeDefined();
  act(who, 'remove:' + (who === 'a' ? 'b' : 'a'));
  dojo.step();
  expect(dojo.active('b')).toBeUndefined();
  expect(seats.get('b')!.p).toBe(p);
  expect(hero('a').journey!.school!.sent).toBeUndefined();
  expect(hero('b').journey!.school).toMatchObject({ best: [best, null, null, null], inscriptions: [0] });
  expect(hero('b').journey!.school!.received).toBeUndefined();
  expect(() => act(who, 'remove:' + (who === 'a' ? 'b' : 'a'))).toThrow('Không còn chia sẻ');
});
it('refuses a letter of another version, set or form, which can still be handed back', () => {
  for (const change of [{ v: 2 }, { loan: 'moon' }, { form: 4 }, { form: 0.5 }]) {
    const { dojo, hero, learn, act } = yard(['a', 80000], ['b', 0]);
    learn('a', '0');
    act('a', 'invite:b:0:0');
    act('b', 'accept:a');
    const l = hero('b').journey!.school!.received!;
    expect(validLesson(hero('b'), l.lesson)).toBe(true);
    Object.assign(l.lesson, change);
    expect(validLesson(hero('b'), l.lesson)).toBe(false);
    for (const choice of ['letter', 'show:letter']) expect(() => dojo.start('b', choice)).toThrow('Chưa nhận bài');
    act('b', 'remove:a');
    expect(hero('b').journey!.school!.received).toBeUndefined();
  }
});
it('keeps the record, the drawings and the letter while teaching is switched off', () => {
  const { dojo, hero, learn, act } = yard(['a', 80000], ['b', 0], ['c', 0]);
  learn('a', '0');
  act('a', 'invite:b:0:0');
  act('b', 'accept:a');
  dojo.start('b', 'letter');
  const before = ['a', 'b'].map((id) => structuredClone(hero(id).journey!.school));
  for (const id of ['a', 'b']) unlock(hero(id), ['realm'], 0);
  dojo.step();
  expect(dojo.active('b')).toBeUndefined();
  expect(() => dojo.start('b', '0')).toThrow('Tạm dừng truyền dạy');
  expect(() => act('a', 'invite:c:0:0')).toThrow('Không thể truyền bài');
  for (const id of ['a', 'b']) unlock(hero(id), [...features], 0);
  expect(['a', 'b'].map((id) => hero(id).journey!.school)).toEqual(before);
  dojo.start('b', 'letter');
  expect(solve(dojo.active('b')!)).toBe(true);
});
it('starts a lesson without the ward and the open window of the walk before it', () => {
  const { dojo, seats } = yard(['a', 20000]),
    p = seats.get('a')!.p;
  Object.assign(p.artState, { ward: { x: 7, z: 74, post: 'dummy', until: 9999 }, turn: 200, chase: 200, target: 'm1' });
  dojo.start('a', '0');
  dojo.stop('a');
  expect(seats.get('a')!.p).toBe(p);
  expect(p.artState).toMatchObject({ ward: undefined, turn: -1, chase: -1, target: '' });
});
it.skipIf(!process.env.WORLD_TEST_DB)('persists the same result once even if a practice worker retries', () =>
  isolated(async (current, reopen, admin) => {
    const token = await current().create('Sơn'),
      { id, hero } = await current().lookup(token);
    const lesson = lessonFor(hero, '3'),
      attempt = randomUUID();
    const stamp = { grants: {}, practice: { id, lesson, attempt, ticks: 15 * HZ, beat: plain } };
    await current().settle(stamp, 2000);
    await reopen();
    await current().settle(stamp, 2100);
    const v = (await current().lookup(token)).hero;
    expect(v.journey?.school?.best[3]).toBe(900);
    expect(v.journey?.school?.beats).toEqual([null, null, null, plain]);
    expect(v.seals).toBe(0);
    expect((await admin.query("select * from world_receipt where source like 'practice/%'")).rows).toHaveLength(1);
  }),
);
