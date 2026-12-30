/** Two callings in one ring: a rush and a circle as both players see them, a guard against each, and what is written down. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { allBut, until } from './world-fixture.mjs';
// The ring as it is while the arena is closed.
const f = await launch({ features: allBut('arena') }),
  players = [];
try {
  const enter = async (name, calling, width, height) => {
    const acc = await f.server.create(name, { area: 'lake', x: -71, z: 43, auto: false }, ['lake', 'ferry']);
    await f.db.connection.query('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', [
      acc.id,
      JSON.stringify({ linked: true, xp: 12000, calling }),
    ]);
    const p = await f.play(acc, { touch: true, width, height });
    p.page.setDefaultTimeout(6500);
    p.tap = (name) => p.page.getByRole('button', { name, exact: true }).tap();
    p.seen = [];
    p.onFrame = ({ events }) => p.seen.push(...events.map((e) => e.type + (e.by ? ' ' + e.by : '')));
    players.push(p);
    return p;
  };
  const a = await enter('Vân', 'fist', 1100, 700),
    b = await enter('Đông', 'seal', 844, 390);
  await until(() => a.self.calling === 'fist' && b.self.calling === 'seal', 'callings');
  for (const p of [a, b]) {
    await p.tap('Đồng hành');
    await p.tap('Tranh đèn');
  }
  await b.shot('bouts-panel');
  await a.tap('Thách đấu Đông');
  await b.tap('Nhận lời tỉ thí');
  await until(() => a.frame.duel?.count === 0 && b.frame.duel?.count === 0, 'start', 15000);
  assert.deepEqual([a.self.max, b.self.max], [300, 300]);
  const rival = (p) => [...p.slots.values()].find((x) => p.frame.duel.opponents.includes(x.id));
  const gap = () => Math.hypot(rival(a).x - a.self.x, rival(a).z - a.self.z);
  /** Asks for a move once the fighter is done with his last move. */
  const press = async (p, command) => {
    await until(() => p.self.until <= p.frame.tick, 'Still busy', 3000, 4);
    await p.ask(command);
  };
  /** Waits for a blow to come within so many ticks, on the clock of whoever it is meant for. */
  const due = (p, ticks) =>
    until(() => rival(p).warn > p.frame.tick && rival(p).warn - p.frame.tick <= ticks, 'No blow due', 3000, 4);
  // He walks up to her until a rush would reach.
  await a.page.keyboard.down('d');
  await until(() => gap() < 6, 'closer', 4000, 5);
  await a.page.keyboard.up('d');
  // First a rush nobody answers.
  const from = { ...a.self };
  await press(a, 'second');
  await due(b, 26);
  await b.shot('bouts-rush-seen');
  await until(() => a.seen.includes('rush fist'), 'He never set off', 3000, 4);
  await a.shot('bouts-rush');
  await until(() => a.seen.includes('palm fist'), 'His palm never landed', 3000, 4);
  await until(() => b.self.hp < 300, 'She was not hit', 1500, 5);
  assert.ok(Math.hypot(a.self.x - from.x, a.self.z - from.z) > 2.5, 'He did not get to her');
  // Then a circle he stays in.
  await press(b, 'second');
  await due(a, 26);
  await a.shot('bouts-circle-seen');
  await until(() => b.seen.includes('pulse seal'), 'The circle never went off', 3000, 4);
  await b.shot('bouts-circle');
  await until(() => a.self.hp < 300, 'He was not hit', 1500, 5);
  await until(() => a.seen.includes('fade seal'), 'The circle never went out', 3000, 5);
  // Each guards against the other, once.
  const hp = [a.self.hp, b.self.hp];
  await until(() => !a.frame.cast && !b.frame.cast, 'ready again', 9000);
  await press(a, 'second');
  await due(b, 9);
  await press(b, 'slash');
  await until(() => b.seen.includes('parry seal'), 'She did not turn the rush away', 2000, 5);
  await press(b, 'second');
  await due(a, 9);
  await press(a, 'slash');
  await until(() => a.seen.includes('parry fist'), 'He did not turn the circle away', 2000, 5);
  assert.deepEqual([a.self.hp, b.self.hp], hp);
  await b.page.locator('.world-track').tap();
  await b.tap('Bỏ cuộc');
  await b.tap('Xác nhận bỏ cuộc');
  await until(() => players.every((p) => p.hero.journey.record.last.length && !p.frame.duel), 'record');
  assert.deepEqual([a.self.calling, b.self.calling], ['fist', 'seal']);
  const { rows } = await f.db.connection.query('SELECT detail FROM world_match');
  assert.deepEqual([...rows[0].detail.callings].sort(), ['fist', 'seal']);
  console.log('A fist and an array master fight in one ring, see each other’s blows coming and guard against them', hp);
} catch (e) {
  for (const p of players) {
    console.log(p.seen.slice(-12), p.self, p.frame?.tick, p.frame?.duel);
    await p.shot('bouts-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
