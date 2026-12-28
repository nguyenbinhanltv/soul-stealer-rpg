/** Real changes at the shrine, legacy heroes and disabled switches. Keep each trial in its own temporary world. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const off = process.argv.includes('--off');
const none = process.argv.includes('--none');
const realm = process.argv.includes('--realm');
const restricted = none || realm;
const tag = (off ? 'off' : 'on') + (none ? '-none' : realm ? '-realm' : '-classes');
const f = await launch({
  features: none ? '' : realm ? 'realm' : 'realm,classes',
  provider: { WORLD_AREA_PREVIEW: off ? '' : 'shore' },
});
const guest = async (name, xp, calling) => {
  const user = await f.server.create(name, { ...places.shrine, auto: false }, ['shrine']);
  await f.db.connection.query('UPDATE world_character SET hero=hero||$2::jsonb WHERE id=$1', [
    user.id, { xp, ash: 66, owned: ['link'], rootKnown: true, ...(calling && { calling }) },
  ]);
  return user;
};
const phone = {
  width: 568, height: 320, touch: true,
  prepare: page => page.addInitScript(() => {
    if (location.protocol !== 'http:') return;
    const update = history.replaceState.bind(history);
    history.replaceState = (data, title, path) => update(data, title, path === '?world' ? '?world&automation' : path);
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: {
      quality: 'low', sound: 'off', largeText: true,
    } }));
  }),
};
// Movement uses the normal input stream while the sheet stays up. Also replay
// a combat flag on the client to exercise the independent second cancellation.
async function interrupt(p, button) {
  const { page } = p;
  await page.evaluate(() => new Promise(resolve => {
    const view = window.__HON_KIEM__.world;
    const draw = view.draw;
    view.draw = function (link, ...args) {
      view.draw = draw;
      window.changeTrial = link;
      resolve();
      return draw.call(this, link, ...args);
    };
  }));
  const walk = (x, edge) => page.evaluate(async ([x, edge]) => {
    const link = window.changeTrial;
    try {
      for (let i = 0; i < 90; i++) {
        if ((link.actors.get(link.me).x - edge) * x >= 0) return;
        link.input({ x, z: 0, keys: 0 });
        await new Promise(r => setTimeout(r, 50));
      }
      throw new Error('Did not cross the edge of the shrine');
    } finally {
      link.input({ x: 0, z: 0, keys: 0 });
    }
  }, [x, edge]);
  const again = button('Làm Trận sư');
  const accept = button('Xác nhận · Trận sư');
  await walk(1, places.shrine.x + 10);
  await button('Ghim bia đá').waitFor();
  assert.equal(await accept.count(), 0);
  await page.evaluate(() => window.changeTrial.action('path:class:seal'));
  await until(() => p.messages.some(s => s.includes('Đến bia đá để đổi lớp')), 'No refusal away from stele');
  await walk(-1, places.shrine.x + 1);
  await again.waitFor();
  assert.equal(await accept.count(), 0);
  await again.tap();
  await accept.waitFor();
  await page.evaluate(() => {
    const link = window.changeTrial;
    const take = link.take;
    link.take = m => take.call(link, m.op === 'frame' ? { ...m, combat: true } : m);
    window.restoreTrial = () => { link.take = take; };
  });
  await page.getByText('Hãy rời giao tranh trước.', { exact: true }).waitFor();
  assert.equal(await accept.count(), 0);
  await page.evaluate(() => {
    window.restoreTrial();
    delete window.changeTrial;
    delete window.restoreTrial;
  });
  await again.waitFor();
  assert.equal(await accept.count(), 0);
  assert.equal(p.hero.calling, 'sword');
  await again.tap();
}

const clients = [];
try {
  const p = await f.play(await guest('Hạ', 479, restricted ? 'seal' : 'sword'), phone);
  const { page } = p;
  page.setDefaultTimeout(5500);
  assert.equal(!!p.frame.areaPreview, !off);
  const blades = async expected => {
    await page.waitForFunction(n => window.__HON_KIEM__?.world?.blades?.views.filter(v => v.mesh.visible).length === n, expected);
  };
  const role = async (calling, hp) => {
    await until(() => p.self?.max === hp && (p.self.calling ?? 'sword') === calling, 'Unexpected calling', 5000);
    await blades(calling === 'sword' ? 2 : 0);
    assert.deepEqual([p.hero.xp, p.hero.ash, p.hero.owned], [479, 66, ['link']]);
  };
  const button = name => page.locator('.world-panel').getByRole('button', { name, exact: true });
  await role('sword', 120);
  await wait(480);
  await p.shot('switch-' + tag + '-sword');
  await page.locator('.rank__name').tap();
  await page.locator('.world-panel').waitFor();
  if (restricted) {
    assert.equal(await button('Lớp').count(), 0);
    assert.equal(p.hero.calling, 'seal');
    const old = await f.server.connect(await guest('Mai', 480, 'fist'));
    clients.push(old);
    old.act('path:class:seal');
    await until(() => old.message || old.receipts, 'Missing class refusal');
    assert.match(old.message ?? '', /Chưa mở|chưa mở/);
    assert.equal(old.hero.calling, 'fist');
    console.log(tag, 'Kept the saved calling, used the sword pair, rejected a class request');
  } else {
    await button('Lớp').tap();
    for (const [id, name, hp] of [['seal','Trận sư',105], ['fist','Võ phu',140], ['sword','Kiếm tu',120]]) {
      await button(name).tap();
      await button('Làm ' + name).tap();
      const accept = button('Xác nhận · ' + name);
      await accept.scrollIntoViewIfNeeded();
      if (id === 'seal') {
        await wait(240);
        await p.shot('switch-' + tag + '-choice');
        // Picking a different class invalidates the agreement on screen.
        await button('Võ phu').tap();
        assert.equal(await accept.count(), 0);
        assert.equal(p.hero.calling, 'sword');
        await button(name).tap();
        await button('Làm ' + name).tap();
        if (!off) await interrupt(p, button);
      }
      await accept.tap();
      await role(id, hp);
      assert.equal(p.hero.turned, undefined);
    }
    // Exactly 480 and an older character who has never been asked.
    for (const [name, original] of [['Lâm','sword'], ['Đào', undefined]]) {
      const a = await f.server.connect(await guest(name, 480, original));
      clients.push(a);
      a.act('path:class:seal');
      await until(() => a.hero.calling === 'seal', 'First change refused');
      if (!original) {
        assert.equal(a.hero.turned, undefined);
        a.act('path:class:fist');
        await until(() => a.hero.calling === 'fist', 'The old hero lost the free choice');
      }
      assert(a.hero.turned);
      const copy = structuredClone(a.hero);
      a.act('path:class:sword');
      await until(() => a.message?.includes('30 ngày'), 'No thirty-day limit');
      assert.deepEqual(a.hero, copy);
      assert.deepEqual([a.hero.ash, a.hero.xp, a.hero.owned], [66, 480, ['link']]);
    }
    console.log(tag, 'Three classes, two blades on return, new choice, levels 479 and 480 and a legacy hero OK');
  }
} finally {
  for (const bot of clients) bot.ws.terminate();
  await f.stop();
}
