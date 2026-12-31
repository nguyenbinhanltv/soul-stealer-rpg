/** Exercise the real HUD inside a disposable World. Requires the VITE_WORLD web build. */
import assert from 'node:assert/strict';
import { launch, watched } from './world-browser.mjs';
import { read } from './world-bots.mjs';
import { inspect } from './world-inspect.mjs';
import { until } from './world-fixture.mjs';
import { places, offset } from '../../src/world/shore.ts';

// The fixture decodes the same stream in Node. Match its frame number to the instant of receipt here.
// Hold the inbound stream only, without changing the server, input timing or simulation.
function recordHits(delay) {
  const Native = window.WebSocket;
  const times = (window.hubTiming = { received: [], delivered: [], loss: 0 });
  window.WebSocket = class extends Native {
    set onmessage(handle) {
      if (!handle || !this.url.includes('/world/live')) {
        super.onmessage = handle;
        return;
      }
      super.onmessage = (e) => {
        const received = performance.now();
        const deliver = () => {
          if (e.data instanceof ArrayBuffer || JSON.parse(e.data).op === 'frame') {
            times.received.push(received);
            times.delivered.push(performance.now());
          }
          handle.call(this, e);
        };
        if (delay) setTimeout(deliver, delay);
        else deliver();
      };
    }
  };
  function read() {
    if (document.querySelector('.hub-safety .hub-seals b')) {
      times.loss = performance.now();
      times.hp = document.querySelector('.hub-safety .hub-health strong').innerText;
    } else requestAnimationFrame(read);
  }
  requestAnimationFrame(read);
}
const lag = Number(process.env.HK_HUB_DELAY ?? 0);
const game = await launch({ features: 'realm,classes' });
const screens = [
  [1280, 720],
  [1440, 900],
  [1100, 680],
  [568, 320],
  [844, 390],
  [932, 430],
  [320, 568],
  [390, 844],
  [430, 932],
];
// Windows that a computer is also played in: half of a wide screen, a narrow strip and a short one.
const windows = [
  [960, 1070],
  [720, 770],
  [520, 800],
  [800, 600],
  [760, 500],
];
const role = (where, name) => where.getByRole('button', { name, exact: true });
const close = async (page) => {
  await role(page, 'Về trận').click();
  await page.locator('.world-page').waitFor({ state: 'detached' });
};
const check = async (page, hud) => {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  assert.deepEqual(await page.evaluate(inspect, hud), [], JSON.stringify(page.viewportSize()));
};
/** A blow lands in every window: the warning has to stand clear of his portrait, the tools and the hexagons. */
async function lesson() {
  const guest = await game.server.create('Lam', { x: places.dummy.x, z: places.dummy.z + 2.52, auto: false }, []);
  const p = await game.play(guest, { touch: false, width: 1280, height: 720 });
  const { page } = p;
  page.setDefaultTimeout(12000);
  await page.locator('.world-actions button').filter({ hasText: 'Hình nhân' }).click();
  await page.getByRole('button', { name: /^Luyện/ }).first().click();
  const alert = page.locator('.hub-alert').filter({ hasText: 'Trúng đòn' });
  for (const [width, height] of windows) {
    await page.setViewportSize({ width, height });
    await alert.waitFor({ state: 'detached' });
    await alert.waitFor();
    await check(page, true);
    await p.shot('hub-blow-' + width);
  }
  await p.context.close();
}
async function companions(p) {
  const bots = [];
  const { page } = p;
  try {
    for (const name of ['Nguyễn Thượng Uyển', 'Hoa', 'Phong']) {
      const guest = await game.server.create(name, places.dock, []);
      bots.push(await game.server.connect(guest, read));
    }
    const [leader, second, last] = bots;
    for (const ally of [second, last]) {
      leader.act('team:invite-' + ally.me);
      await until(() => ally.team?.invite, 'missing invitation');
      ally.act('team:accept');
      await until(() => leader.team?.members.some((m) => m.id === ally.me), 'missing teammate');
    }
    leader.act('team:invite-' + p.me);
    await page.locator('.hub-invite').tap();
    await role(page.locator('.world-page'), 'Đồng ý').tap();
    await until(() => p.team?.members.length === 4, 'not a full group');
    await close(page);
    const rows = page.locator('.hub-team button');
    await rows.nth(2).waitFor();
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await check(page, true);
      await p.shot('hub-team-' + width);
    }
    await rows.filter({ hasText: 'Phong' }).tap();
    const panel = page.locator('.world-page');
    await panel.locator('[data-selected=true]').filter({ hasText: 'Phong' }).waitFor();
    last.act('team:leave');
    await panel.getByText('Người này đã rời nhóm.', { exact: true }).waitFor();
    await close(page);
    assert.equal(await rows.count(), 2);
  } finally {
    for (const peer of bots) peer.ws.terminate();
  }
}
try {
  for (const touch of lag ? [] : [false, true]) {
    const guest = await game.server.create(touch ? 'Vân' : 'Tùng', places.dock, []);
    const p = await game.play(guest, { touch, width: touch ? 844 : 1280, height: touch ? 390 : 720 });
    const { page } = p;
    page.setDefaultTimeout(6000);
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    const sheet = page.locator('.world-page');
    for (const [width, height] of screens.filter(([w]) => w < 1000 === touch)) {
      await page.setViewportSize({ width, height });
      await check(page, true);
      const size = await page.evaluate(() => {
        const boxes = [
          ...document.querySelectorAll(
            '.hud__status,.quick,.vitals,.hub-tools,.hub-keys,.touch__buttons,.stick__base,.world-actions,.hub-team,.boss,.hub-alert,.note',
          ),
        ].map((e) => e.getBoundingClientRect());
        return +((100 * boxes.reduce((n, b) => n + b.width * b.height, 0)) / innerWidth / innerHeight).toFixed(2);
      });
      console.log(width, height, size + '%');
      if (width === 1280) assert(size <= 10);
      if (touch) assert((await page.locator('.rank__name').boundingBox()).y < 60);
      await page.locator('.rank__name').click();
      await role(sheet, 'Võ kỹ').click();
      await check(page, false);
      await sheet.locator('.hub-skills button').last().click();
      await role(sheet, 'Mạch tu luyện').click();
      await check(page, false);
      await role(sheet, 'Xem chỉ số').click();
      await check(page, false);
      await sheet.locator('.hub-orb button').filter({ hasText: 'HP tối đa' }).click();
      await sheet.locator('.hub-compare').first().waitFor();
      await check(page, false);
      await page.keyboard.press('Escape');
      await sheet.locator('.hub-orb').waitFor();
      await close(page);
      if (width === 844 || width === 1280) {
        await page.locator('.hud').getByRole('button', { name: 'Bản đồ', exact: true }).first().waitFor();
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect.getTiming().iterations === 1)
              .map((a) => a.finished.catch(() => {})),
          ),
        );
        await p.shot('hub-dock-' + width);
      }
    }
    await page.setViewportSize(touch ? { width: 844, height: 390 } : { width: 1280, height: 720 });
    for (let i = 0; i < 20; i++) {
      if (touch) await role(page.locator('.hub-tools'), 'Kiếm phổ').tap();
      else if (i % 2) await p.ask('book');
      else await role(page.locator(':is(.hub-keys, .hub-tools)'), 'Kiếm phổ').click();
      await sheet.waitFor();
      if (i % 2) await page.keyboard.press('Escape');
      else await role(sheet, 'Về trận').click();
      await sheet.waitFor({ state: 'detached' });
    }
    if (touch) await companions(p);
    else await lesson();
    assert.equal(p.epochs, 1);
    await p.context.close();
  }
  // A real tell and local HP change must both get through the inert HUD.
  const guest = await game.server.create('Thử đòn', offset(places.boss, 0, 3.4), [
    'shrine',
    'bridge',
    'bamboo',
    'gate',
    'ferry',
    'lake',
  ]);
  const p = await game.play(guest, {
    touch: true,
    width: 844,
    height: 390,
    prepare: async (page) => {
      await watched(page);
      await page.addInitScript(recordHits, lag);
    },
  });
  let hit;
  p.onFrame = (m) => {
    if (!hit && m.events.some((e) => e.type === 'hit' && e.hurt && !e.remote && e.amount > 0))
      hit = { index: p.frames - 1, hp: p.self.hp + ' / ' + p.self.max };
  };
  const { page } = p;
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  page.setDefaultTimeout(12000);
  await role(page, 'Gọi Thạch Vệ').tap();
  await until(() => [...p.slots.values()].some((a) => a.kind === 'warden'), 'Thạch Vệ');
  const hp = p.self.hp;
  await role(page.locator('.hub-tools'), 'Kiếm phổ').tap();
  const sheet = page.locator('.world-page');
  await role(sheet, 'Trang bị').tap();
  await sheet.locator('.hub-compare').first().scrollIntoViewIfNeeded();
  await sheet.getByText('Đòn sắp tới', { exact: true }).waitFor();
  assert(
    await page.evaluate(() => {
      const world = window.__HON_KIEM__.world;
      const [feet] = world.project(world.predicted, 0.05);
      return (
        Math.abs(feet - document.querySelector('.world-page .settings__sheet').getBoundingClientRect().left / 2) < 20
      );
    }),
    'the sheet crowds the player',
  );
  await p.shot('hub-warning');
  await sheet.locator('.hub-seals b').waitFor();
  assert(p.self.hp < hp);
  assert.equal(await sheet.locator('.hub-health strong').innerText(), p.self.hp + ' / ' + p.self.max);
  await page.waitForFunction(() => window.hubTiming.loss);
  assert(hit);
  const times = await page.evaluate(() => window.hubTiming);
  assert.equal(times.hp, hit.hp);
  const sinceReceipt = times.loss - times.received[hit.index],
    sinceDelivery = times.loss - times.delivered[hit.index];
  console.log({ lag, sinceReceipt, sinceDelivery });
  assert(sinceDelivery >= 0 && sinceReceipt < 200, 'late HP or damage indication');
  await p.shot('hub-hit');
  await close(page);
  assert.equal(await page.locator('.hud').getAttribute('inert'), null);
  console.log('World sheets, repeated returns and real incoming damage OK');
} finally {
  await game.stop();
}
