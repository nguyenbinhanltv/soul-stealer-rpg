import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' }),
  players = [];
try {
  const enter = async (name, width, height, teacher = false) => {
    const guest = await f.server.create(name, { x: 7, z: 75 });
    await f.db.connection.query(
      "UPDATE world_character SET hero=jsonb_set(jsonb_set(hero||$1::jsonb,'{journey,book,passed}',$2),'{linked}','true') WHERE id=$3",
      [{ xp: teacher ? 80000 : 0 }, teacher ? '2' : '0', guest.id],
    );
    const p = await f.play(guest, { width, height, touch: true });
    p.page.setDefaultTimeout(5500);
    p.btn = (name) => p.page.getByRole('button', { name, exact: true });
    p.tap = (name) => p.btn(name).tap();
    p.press = (name) => p.page.getByRole('button', { name }).tap();
    p.enter = async () => {
      await p.tap('Đồng hành');
      await p.tap((await p.btn('Có bài mới').isVisible()) ? 'Có bài mới' : 'Truyền dạy');
    };
    players.push(p);
    return p;
  };
  const solve = async (p) => {
    await p.tap('Mượn kiếm và tập');
    await until(() => p.frame.practice, 'start');
    await wait(310);
    await p.shot('teaching-drill-' + p.page.viewportSize().width);
    for (let i = 0; i < 5 && !p.hero.journey.school.best[0]; i++) {
      await until(
        () =>
          !!p.hero.journey.school.best[0] ||
          [...p.slots.values()].some((m) => m.kind === 'dummy' && m.warn - p.frame.tick > 4 && m.warn - p.frame.tick <= 8),
        'windup',
        4500,
        7,
      );
      if (p.hero.journey.school.best[0]) break;
      await p.page.keyboard.press('j');
      await wait(420);
    }
    await until(() => !p.frame.practice && p.hero.journey.school.best[0], 'parry');
  };
  const a = await enter('Thủy', 844, 390, true),
    b = await enter('Mộc', 568, 320);
  await a.enter();
  // Watch the teacher go through all three forms first, then stop watching and take the sword.
  await a.tap('Tam thức');
  await a.tap('Xem thầy Giang diễn');
  await until(() => a.frame.practice?.demo, 'demonstration');
  const teacher = () => [...a.slots.values()].find((m) => m.name === 'Thầy Giang');
  // A form gives way to the next one only when the server saw it done. Back at the first, all three were.
  const order = [0];
  await until(
    () => {
      const { step } = a.frame.practice;
      if (step !== order.at(-1)) order.push(step);
      return order.length > 3;
    },
    'The teacher has to show all three forms',
    40000,
    15,
  );
  assert.deepEqual(order, [0, 1, 2, 0]);
  assert.equal(teacher().hp, teacher().max);
  assert.equal(a.hero.journey.school.best[3], null);
  await a.press(/Thôi xem/);
  await until(() => !a.frame.practice, 'end of the demonstration');
  await a.enter();
  await a.tap('Xem thầy Giang diễn');
  await until(() => a.frame.practice?.demo && a.frame.practice.form === 0, 'one form');
  await wait(400);
  await a.shot('teaching-demo');
  await a.press(/Tự thử/);
  await until(() => a.frame.practice && !a.frame.practice.demo, 'own turn');
  await a.press(/Trả kiếm/);
  await until(() => !a.frame.practice, 'sword returned');
  // The server takes three actions a second, and nobody taps through these panels faster than that.
  await wait(1000);
  await a.enter();
  await solve(a);
  await a.enter();
  await a.tap('Truyền bài');
  await a.tap('Truyền cho Mộc');
  await until(() => b.hero.journey.school.received, 'letter');
  await b.enter();
  await b.tap('Nhận bài của Thủy');
  await until(() => b.hero.journey.school.received.accepted);
  await wait(350);
  await b.shot('teaching-letter');
  await a.page.close();
  // The teacher is gone, but the letter still shows the lesson in their own time and under their name.
  await b.tap('Xem Thủy diễn');
  await until(() => b.frame.practice?.demo && b.frame.practice.by === 'Thủy', 'own timing of the teacher');
  await until(() => [...b.slots.values()].some((m) => m.name === 'Thủy'), 'figure of the teacher');
  await b.shot('teaching-own-timing');
  await b.press(/Thôi xem/);
  await until(() => !b.frame.practice, 'end of the own timing');
  await wait(1000);
  await b.enter();
  await solve(b);
  await b.enter();
  await b.tap('Gửi lời đáp');
  await until(() => b.hero.journey.school.received.shared);
  assert.equal(b.hero.xp, 0);
  assert.equal(b.hero.seals, 0);
  const { rows } = await f.db.connection.query(
    "select hero->'journey'->'school' as school from world_character where id=$1",
    [a.me],
  );
  assert.equal(rows[0].school.sent.solved, b.hero.journey.school.best[0]);
  console.log('Teaching, borrowed sword and pupil offline reply OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-4), p.frame?.practice);
    await p.shot('teaching-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
