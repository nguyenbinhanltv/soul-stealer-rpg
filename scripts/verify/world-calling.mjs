/** From choosing a calling to the first door, on a computer and on a phone at the same time. The road between the last
 * two kills and the first ones is skipped: the new fighter is given its tu vi in the moment it is saved. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';
import { keyOf, launch, thumbOf } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const { routeTo } = await loader.ssrLoadModule('/src/world/navigation.ts');
await loader.close();
const f = await launch({ features: 'all' });
const seats = [
  { name: 'Lâm Bàn', width: 1280, height: 720, touch: false, xp: 11998, spot: { x: -20, z: 40 } },
  { name: 'Lâm Tay', width: 844, height: 390, touch: true, xp: 11998, spot: { x: 33, z: 31 } },
];
const count = async (name) =>
  (await f.db.connection.query(`SELECT count(*)::int n FROM world_character WHERE hero->>'name'=$1`, [name])).rows[0].n;
async function walk({ name, width, height, touch, xp, spot }) {
  const tag = touch ? 'phone' : 'desk';
  const posts = [];
  const p = await f.play(null, { width, height, touch });
  const { page } = p;
  const button = (label) => page.getByRole('button', { name: label });
  await page.route('**/world/session', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    posts.push(JSON.parse(route.request().postData()));
    const response = await route.fetch();
    await f.db.connection.query(
      `UPDATE world_character SET hero=hero||$1::jsonb,place=place||$2::jsonb WHERE hero->>'name'=$3`,
      [{ xp }, spot, name],
    );
    await route.fulfill({ response });
  });
  await button('Chọn lớp').click();
  await page.getByRole('heading', { name: 'Chọn lớp' }).waitFor();
  assert.equal(await button('Chưa chọn lớp').isDisabled(), true, 'A calling was chosen for him');
  await button(/^Võ phu/).click();
  await button('Đánh thử').click();
  await page.locator('.world .vitals').waitFor();
  // Everything a trial can press, and none of it reaches the server.
  const punch = () => (touch ? page.locator('.thumb--slash').tap() : page.keyboard.press('j'));
  for (let i = 0; i < 4; i++) (await punch(), await wait(260));
  await (touch ? page.locator(thumbOf('fist')).tap() : page.keyboard.press(await keyOf(page, 'second', 'fist')));
  await wait(500);
  assert.equal(await page.locator('.quick button:visible').count(), 2, 'Pages of a fighter who does not exist');
  await p.shot('calling-trial-' + tag);
  assert.deepEqual([posts.length, p.epochs], [0, 0], 'The trial spoke to the server');
  await button('Thôi thử').click();
  await button('Làm Võ phu').click();
  await page.getByLabel('Tên nhân vật').fill(name);
  assert.equal(await count(name), 0);
  await button('Vào thế giới').click();
  await until(() => p.self?.calling === 'fist' && p.hero?.xp === xp, name + ' did not arrive');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].calling, 'fist');
  // The last two kills are his own.
  const foe = () =>
    [...p.slots.values()]
      .filter((a) => a.kind !== 'ronin' && a.kind !== 'dummy' && a.hp > 0)
      .sort((m, n) => Math.hypot(m.x - p.self.x, m.z - p.self.z) - Math.hypot(n.x - p.self.x, n.z - p.self.z))[0];
  const held = new Set();
  const steer = async (to) => {
    const want = new Set();
    if (to) {
      const dx = to.x - p.self.x,
        dz = to.z - p.self.z,
        d = Math.hypot(dx, dz) || 1;
      if (dx / d > 0.38) want.add('d');
      if (dx / d < -0.38) want.add('a');
      if (dz / d > 0.38) want.add('s');
      if (dz / d < -0.38) want.add('w');
    }
    for (const k of held) if (!want.has(k)) (held.delete(k), await page.keyboard.up(k));
    for (const k of want) if (!held.has(k)) (held.add(k), await page.keyboard.down(k));
  };
  await until(
    async () => {
      const a = foe();
      const near = a && Math.hypot(a.x - p.self.x, a.z - p.self.z) < 2.2;
      await steer(near ? undefined : a);
      if (near) await punch();
      return p.hero.xp >= 12000;
    },
    name + ' did not win ' + p.hero.xp,
    25000,
  );
  await steer();
  await p.shot('calling-won-' + tag);
  // Away from the camp, then by the map to the dummy.
  const interrupted = /^((Coi chừng đòn đánh|Giao tranh) · Đã dừng|Hãy thoát giao tranh trước)$/;
  const go = async (label, id, range) => {
    const left = () => Math.hypot(p.self.x - range[0], p.self.z - range[1]);
    // The walk ends by itself when an enemy near the road is about to strike. Whoever plays steps aside and asks for it
    // again. It may end for no other reason, and not for ever.
    for (let stops = 0; ; stops++) {
      await until(
        async () => {
          const a = foe(),
            close = a && (p.frame.combat || (stops && Math.hypot(a.x - p.self.x, a.z - p.self.z) < 11));
          await steer(close ? { x: 2 * p.self.x - a.x, z: 2 * p.self.z - a.z } : undefined);
          return !close && !p.frame.combat;
        },
        'No way out of the fight',
        20000,
      );
      await steer();
      for (let i = 0; i < 4 && (await page.locator('.world-panel').count()); i++)
        (await page.keyboard.press('Escape'), await wait(220));
      await page.keyboard.press('Tab').catch(() => {});
      if (!(await page.locator('.world-atlas__goal').count()))
        await page.locator('.quick').getByRole('button', { name: 'Bản đồ' }).click();
      const row = page.getByRole('button', { name: new RegExp('^' + label + ' · [0-9]+ m') });
      await row.click();
      await wait(250);
      if (
        !(await page
          .locator('.world-atlas__goal')
          .isVisible()
          .catch(() => false))
      )
        await page.locator('.quick').getByRole('button', { name: 'Bản đồ' }).click();
      if (!p.hero.journey.features.includes('routes')) break;
      const told = p.messages.length,
        danger = () => p.messages.slice(told).some((m) => interrupted.test(m));
      await button('Đi tới ' + label).click();
      await until(() => p.frame.walking === id || danger(), 'Did not set out to ' + label);
      await until(() => !p.frame.walking, 'Did not arrive at ' + label, 30000);
      if (left() < 3) return;
      assert(danger() && stops < 5, 'Stopped short of ' + label + ' · ' + p.messages.slice(told).at(-1));
      console.log(name, 'was stopped', Math.round(left()), 'm before', label);
    }
    // Without the walk that the map offers, he follows the pin himself.
    for (let i = 0; i < 4 && (await page.locator('.world-panel').count()); i++)
      (await page.keyboard.press('Escape'), await wait(220));
    await until(
      async () => {
        const [next] = routeTo(p.self, id, p.frame).filter((q) => Math.hypot(q.x - p.self.x, q.z - p.self.z) > 0.8);
        await steer(left() > 2 ? next : undefined);
        return left() <= 2;
      },
      'Did not walk to ' + label,
      40000,
    );
    await steer();
    assert(left() < 3, 'Stopped short of ' + label);
  };
  await go('Hình nhân', 'dummy', [7, 74]);
  await page.locator('.rank__name').click();
  await button('Võ cảnh').click();
  await button('Dẫn đòn qua cọc').click();
  await button('Bước sang bên').click();
  await until(() => p.hero.journey.book.trials.bamboo.steps.length === 1, 'The lesson was not saved');
  await wait(600);
  await go('Bia đá', 'shrine', [-43, 13]);
  await page.locator('.rank__name').click();
  await button('Võ cảnh').click();
  await page.locator('.world-panel').getByRole('button', { name: 'Phá cảnh', exact: true }).click();
  await button('Xác nhận').click();
  await until(() => p.hero.journey.book.passed === 1, 'The door stayed closed');
  for (let i = 0; i < 4 && (await page.locator('.world-panel').count()); i++)
    (await page.keyboard.press('Escape'), await wait(200));
  await p.shot('calling-door-' + tag);
  assert.match(await page.locator('.rank__meaning').innerText(), /Nội Kình/);
  const { rows } = await f.db.connection.query(`SELECT hero FROM world_character WHERE hero->>'name'=$1`, [name]);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].hero.calling, rows[0].hero.journey.book.passed], ['fist', 1]);
  // Second thoughts, at the same stone. From 480 on the next change has to wait.
  await page.locator('.rank__name').click();
  const exact = (name) => page.locator('.world-panel').getByRole('button', { name, exact: true });
  await exact('Lớp').click();
  await exact('Trận sư').click();
  await p.shot('calling-change-' + tag);
  await button('Làm Trận sư').click();
  await button('Xác nhận').click();
  await until(() => p.hero.calling === 'seal' && p.self.calling === 'seal', 'The calling did not change');
  await page.getByText('Đổi lớp được sau 30 ngày.').waitFor();
  assert.equal(p.hero.shelves.fist.presets.length, 3);
  assert(p.hero.xp >= 12000 && p.hero.journey.book.passed === 1, 'The change cost something that is shared');
  await p.shot('calling-changed-' + tag);
}
try {
  for (const calling of ['toString', '', null, {}])
    assert.equal((await f.server.session({ name: 'Lâm Lạ', calling })).status, 400, 'Took the calling ' + calling);
  assert.equal(await count('Lâm Lạ'), 0);
  const ends = await Promise.allSettled(seats.map(walk));
  for (const [i, end] of ends.entries()) if (end.reason) console.error(seats[i].name, end.reason);
  assert(ends.every((e) => e.status === 'fulfilled'));
  console.log('Choosing, trying, fighting, learning and the first door on a computer and a phone OK');
} finally {
  await f.stop();
}
