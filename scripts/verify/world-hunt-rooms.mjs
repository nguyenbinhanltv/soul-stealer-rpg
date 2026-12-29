/** Two browsers go on a hunt, one of them on a phone: the page and its closed doors, the search for company, the way
 * through the five stages, the lord and the way home. Then the one in front starts another hunt, loses the connection,
 * comes back and leaves. `--part=party` and `--part=leave` do one half of it. `--part=solo --grade=2` lets the first one
 * go alone through a grade, with pictures of the way, and `--small` does so on a phone. */
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const { values } = parseArgs({
  options: {
    grade: { type: 'string', default: '0' },
    part: { type: 'string', default: 'all' },
    calling: { type: 'string', default: 'sword' },
    small: { type: 'boolean', default: false },
  },
});
const grade = Number(values.grade),
  names = ['Thường', 'Hiểm', 'Cực'];
const f = await launch({ features: 'all', provider: { WORLD_HUNT_LIMIT: '2' } });
const dock = { x: 0, z: 78, area: 'shore', auto: true };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
async function enter(name, hero, how) {
  const account = await f.server.create(name, dock, ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden']);
  await f.db.connection.query(
    "UPDATE world_character SET hero=jsonb_set(hero || $2::jsonb, '{journey,book,passed}', $3::jsonb) WHERE id=$1",
    [account.id, JSON.stringify(hero), String([12000, 33000].filter((xp) => hero.xp >= xp).length)],
  );
  const p = await f.play(account, how);
  p.page.setDefaultTimeout(8000);
  p.press = (label) => {
    const button = p.page.getByRole('button', { name: label, exact: true }).first();
    return how.touch ? button.tap() : button.click();
  };
  p.sees = (text) => p.page.getByText(text).first().waitFor();
  p.open = async () => {
    await p.press('Đồng hành');
    await p.press('Ải săn');
    await p.page.locator('.world-panel').getByText(/người · tối đa/).waitFor();
  };
  p.close = async () => {
    while (await p.page.locator('.world-panel').isVisible()) {
      await p.page.keyboard.press('Escape');
      await p.page.waitForTimeout(250);
    }
  };
  return p;
}
const codes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] };
/** Presses what the server is told anyway: a way to walk, and the guard when a blow is about to land. */
async function steer(p) {
  const { frame, self } = p,
    run = frame?.run;
  if (!run || !self) return;
  // A key that went down while the page of the hunts was still closing is not heard. It has to be pressed again.
  if (!p.at || far(p.at, self) > 0.2) Object.assign(p, { at: { x: self.x, z: self.z }, since: Date.now() });
  else if (p.held.size && Date.now() - p.since > 1500) {
    await free(p);
    p.since = Date.now();
  }
  const foes = [...p.slots.values()].filter((a) => a.kind !== 'ronin' && a.hp > 0 && far(a, self) < 24);
  foes.sort((a, b) => far(a, self) - far(b, self) + (b.style === 'leader' ? 8 : 0) - (a.style === 'leader' ? 8 : 0));
  const mark = run.phase === 'fight' ? run.marks.find((m) => !m.done) : undefined,
    hot = run.ground?.find((g) => far(g, self) < 2.6),
    to = mark ?? foes[0] ?? run.goal,
    d = far(to, self),
    aim = hot ? { x: 2 * self.x - hot.x, z: 2 * self.z - hot.z } : to,
    near = hot ? 0 : mark ? 1 : foes[0] ? 1.8 : 1;
  for (const axis of ['x', 'z']) {
    const way = aim[axis] - self[axis],
      go = d > near && Math.abs(way) > Math.max(0.3, far(aim, self) * 0.38);
    for (const [i, code] of codes[axis].entries()) {
      const wanted = go && way > 0 === !!i;
      if (wanted === p.held.has(code)) continue;
      wanted ? p.held.add(code) : p.held.delete(code);
      await p.page.keyboard[wanted ? 'down' : 'up'](code);
    }
  }
  if (foes.some((a) => a.warn > frame.tick && a.warn - frame.tick < 14)) await p.page.keyboard.press('KeyJ', { delay: 30 });
  else if (frame.cast <= 0 && foes[0] && d < 9) await p.page.keyboard.press('KeyK', { delay: 30 });
}
const free = async (p) => {
  for (const code of p.held) await p.page.keyboard.up(code);
  p.held.clear();
};
/** Plays until the hunt is over, with a picture of each thing that is seen for the first time. */
async function hunt(players, tag, stop = () => false) {
  const seen = new Set(),
    begun = Date.now();
  for (const p of players) p.held = new Set();
  while (players.some((p) => p.frame.run) && !stop()) {
    assert(Date.now() - begun < 420000, 'No end to the hunt');
    await Promise.all(players.map(steer));
    const run = players[0].frame.run;
    const now = run && run.step + '-' + run.phase;
    if (now && !seen.has(now) && [...seen].filter((s) => s === now + '?').length === 0) {
      seen.add(now + '?');
      setTimeout(() => seen.add(now + '!'), run.phase === 'fight' ? 4000 : 600);
    }
    for (const s of [...seen].filter((s) => s.endsWith('!') && !seen.has(s.slice(0, -1)))) {
      seen.add(s.slice(0, -1));
      for (const [i, p] of players.entries()) await p.shot([tag, s.slice(0, -1), i || values.small ? 'small' : 'wide'].join('-'));
    }
    await players[0].page.waitForTimeout(50);
  }
  await Promise.all(players.map(free));
}
const ended = (p) => until(() => p.messages.some((m) => / 5\/5|Giữ phần|^(Cả đội đã gục|Hết giờ)$/.test(m)), 'the last word');
/** A stranger looks for company, and the two of them go together. */
async function together(a) {
  const b = await enter('Đông', { calling: 'fist', xp: 900 }, { touch: true, width: 844, height: 390 });
  await b.open();
  await b.press('Hiểm');
  await b.sees(/Cần thêm 11.100 tu vi/);
  await b.shot('hunts-closed-small');
  await b.press('Thường');
  await b.press('Tìm người cùng ải');
  await b.sees(/Đang tìm người/);
  await b.shot('hunts-search-small');
  await a.press('Thường');
  await a.press('Tìm người cùng ải');
  await until(() => a.frame.lobby?.names.length === 2, 'the group');
  await a.shot('hunts-group');
  await b.press('Chốt nhóm');
  await until(() => a.frame.lobby && !a.frame.lobby.search, 'the vote');
  await b.shot('hunts-vote-small');
  await a.press('Sẵn sàng');
  await b.press('Sẵn sàng');
  await until(() => a.frame.run && b.frame.run, 'the hunt');
  assert.equal(a.frame.run.number, b.frame.run.number);
  const { number } = a.frame.run,
    before = [a, b].map((p) => p.hero.xp);
  await hunt([a, b], 'hunt');
  for (const [i, p] of [a, b].entries()) {
    await ended(p);
    const { last } = p.hero.journey.hunts;
    console.log(p.hero.name, last, '+' + (p.hero.xp - before[i]), p.messages.slice(-3));
    assert.equal(last.number, number);
    assert.ok(far(p.self, dock) < 8, 'Not at the dock');
  }
  await b.close();
  await b.open();
  await b.shot('hunts-after-small');
  await b.close();
}
async function alone(a) {
  await a.close();
  await a.open();
  await a.press(names[grade]);
  await a.press('Vào một mình');
  await until(() => a.frame.run, 'the hunt');
  return a.frame.run.number;
}
/** A short loss of the connection goes on where it was. Leaving ends it, and the way back is the same as after a win. */
async function leave(a) {
  const number = await alone(a);
  await hunt([a], 'second', () => a.frame.run?.step > 0);
  const { epochs } = a;
  await a.context.setOffline(true);
  await a.page.waitForTimeout(3000);
  await a.context.setOffline(false);
  await until(() => a.epochs > epochs && a.frame?.run, 'back in the hunt', 20000);
  assert.equal(a.frame.run.number, number);
  await a.page.locator('.world-track').click();
  await a.sees(/^Ải số/);
  await a.shot('hunts-under');
  await a.press('Rời ải');
  await a.sees(/vẫn là của bạn/);
  await a.shot('hunts-leave');
  await a.page.locator('.world-confirm .button--primary').click();
  await until(() => !a.frame.run, 'home again');
  return number;
}
try {
  const small = values.small ? { touch: true, width: 844, height: 390 } : {},
    a = await enter('Vân', { calling: values.calling, xp: 40000, forge: 8 }, small);
  await a.open();
  await a.shot('hunts-page');
  await a.press('Cực');
  await a.sees(/lửa trên đất/);
  await a.shot('hunts-page-cuc');
  if (['all', 'party'].includes(values.part)) await together(a);
  if (values.part !== 'party') {
    const number = values.part === 'solo' ? await alone(a) : await leave(a);
    if (values.part === 'solo') {
      await hunt([a], ['hunt', grade, number].join('-'));
      await ended(a);
    }
    await until(() => a.hero.journey.hunts.last?.number === number, 'the second in the book');
    console.log(a.hero.journey.hunts, a.messages.slice(-4));
    await a.page.waitForTimeout(500);
    await a.shot('hunts-home');
  }
  await until(async () => (await f.server.metrics()).hunts.on === 0, 'rooms given back');
} finally {
  await f.stop();
}
console.log('Hunts in the browser · done');
