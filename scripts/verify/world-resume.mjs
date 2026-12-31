/** Test the browser's reconnect loop in a private context. The workstation remains online. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { distance, origin } from '../../src/world/shore.ts';

const prepare = (page) =>
  page.addInitScript(() => {
    const pad = {
      index: 0,
      id: 'Xbox Controller',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    window.pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args);
        if (!this.url.includes('/world/live')) return;
        window.cut = () => this.close(3999, 'test transport interrupted');
        // Keep the socket open but drop all inbound messages on this connection.
        window.stall = () => {
          this.stalled = true;
          window.skipped = 0;
        };
        window.unstall = () => {
          this.stalled = false;
        };
        // The answer of the server never arrives, and it hears nothing of the end either.
        if (window.losing) {
          window.losing = false;
          this.stalled = true;
          this.close = () => {};
        }
      }
      set onmessage(handler) {
        super.onmessage = (event) => {
          if (this.stalled) window.skipped++;
          else handler?.call(this, event);
        };
      }
    };
  });

const f = await launch();
let p;
try {
  const account = await f.server.create('Diệp');
  p = await f.play(account, { prepare });
  const { context, page } = p;
  const press = async (i) => {
    await page.evaluate((n) => {
      window.pad.buttons[n].pressed = true;
    }, i);
    await wait(180);
    await page.evaluate((n) => {
      window.pad.buttons[n].pressed = false;
    }, i);
    await wait(460);
  };
  const menu = page.getByRole('dialog');
  // With four skills on it the gamepad has one button for the last page, and goes on from there to the next group.
  const four = (await page.locator('.ui.world').getAttribute('data-keys')) !== null;
  const open = async (button, shown) => {
    await press(four ? 8 : button);
    for (let i = 0; four && i < 7 && !(await shown.isVisible()); i++) await press(5);
    await shown.waitFor({ timeout: 5000 });
  };
  await open(3, page.locator('.world-atlas'));
  await p.shot('pad-map');
  await press(1);
  await menu.waitFor({ state: 'hidden', timeout: 4000 });
  await open(4, page.getByText('Chọn đường tu luyện'));
  await press(1);
  await menu.waitFor({ state: 'hidden', timeout: 4000 });
  await page.evaluate(() => {
    window.pad.axes[0] = 1;
  });
  await until(() => p.self.x > 3);
  await page.evaluate(() => {
    window.pad.axes[0] = 0;
  });
  await wait(500);
  const at = { ...p.self },
    hero = p.hero,
    id = p.me;
  assert(distance(at, origin) > 2);
  await p.shot('pad-hud');
  console.log('Gamepad input, map and forge OK', at.x, at.z);
  await page.evaluate(() => {
    window.pad.connected = false;
  });
  await page.keyboard.down('w');
  await until(() => p.self.z < at.z - 1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await wait(850);
  const lostFocus = { ...p.self };
  await wait(500);
  assert(distance(lostFocus, p.self) < 0.05);
  await page.keyboard.up('w');
  const beforeReset = p.epochs;
  const restore = await page.evaluateHandle(() => {
    const gl = document.querySelector('.world-stage canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_lose_context');
    if (!ext) throw Error('WebGL recovery test unsupported');
    ext.loseContext();
    return () => ext.restoreContext();
  });
  await page.getByRole('alert').filter({ hasText: 'Đang khôi phục hình ảnh' }).waitFor({ timeout: 3500 });
  await p.shot('world-graphics-lost');
  await page.keyboard.press('Space');
  await wait(420);
  await restore.evaluate((f) => f());
  await restore.dispose();
  await page.locator('.world .vitals').waitFor({ timeout: 10000 });
  await wait(1050);
  assert.equal(p.epochs, beforeReset);
  assert.equal(p.me, id);
  assert(distance(lostFocus, p.self) < 0.1, 'Control leaked during graphics loss');
  assert.equal(
    await page.evaluate(() => document.querySelector('.world-stage canvas').getContext('webgl2').isContextLost()),
    false,
  );
  await p.shot('world-graphics-back');
  console.log('Graphics restored without joining a new session');
  const reconnecting = page.getByRole('status').filter({ hasText: 'Đang nối lại…' });
  // Exercise the same visibility handler as a background tab. Chromium in
  // headless mode otherwise treats every page as the foreground page.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hiddenAt = p.frame.tick;
  await page.keyboard.press('Space');
  await wait(500);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(600);
  assert(p.frame.tick > hiddenAt, 'Backgrounding a tab froze the region');
  assert(distance(lostFocus, p.self) < 0.1, 'An action leaked out of a hidden tab');
  await page.evaluate(() => window.stall());
  await wait(2000);
  await page.evaluate(() => window.unstall());
  await wait(1200);
  assert((await page.evaluate(() => window.skipped)) > 0);
  assert.equal(p.epochs, beforeReset);
  assert.equal(await reconnecting.isVisible(), false);
  assert.equal(p.frame.online, 1);
  console.log('Tab visibility and a two-second interruption kept the current actor');
  await page.evaluate(() => window.stall());
  // This message can disappear after 500 ms, before Playwright's next backoff poll.
  await until(() => reconnecting.isVisible(), 'Silent connection did not display a warning', 4500);
  await until(() => p.epochs > beforeReset && p.self, 'Silent connection not recovered', 6000);
  assert.equal(p.epochs, beforeReset + 1);
  assert((await page.evaluate(() => window.skipped)) > 0);
  assert.equal(p.me, id);
  assert.equal(p.frame.online, 1);
  assert(distance(lostFocus, p.self) < 0.1);
  await reconnecting.waitFor({ state: 'hidden', timeout: 3000 });
  console.log('Silent connection recovered at the original position');
  const heard = p.epochs;
  await page.evaluate(() => {
    window.losing = true;
    window.stall();
  });
  await until(() => reconnecting.isVisible(), 'No warning after another silent connection', 4500);
  await until(() => p.epochs > heard, 'No welcome was lost', 6000);
  const blocked = page.getByText('Nhân vật đang chơi ở tab khác.');
  // The page waits ten seconds for a welcome. After fifteen the server would drop the lost connection by itself.
  const again = async () => (p.epochs > heard + 1 && p.self) || (await blocked.isVisible());
  await until(again, 'No other try after a lost welcome', 14000);
  assert.equal(await blocked.isVisible(), false, 'Shut out by its own lost connection');
  await reconnecting.waitFor({ state: 'hidden', timeout: 3000 });
  assert.equal(p.me, id);
  assert.equal(p.frame.online, 1);
  assert(distance(lostFocus, p.self) < 0.1);
  console.log('Came back after a welcome that was lost on the way');
  for (const seconds of [5, 35]) {
    const epochs = p.epochs,
      position = { ...p.self };
    const start = performance.now();
    await context.setOffline(true);
    try {
      await reconnecting.waitFor({ timeout: 2500 });
      await wait(600);
      if (seconds === 5) await p.shot('reconnecting');
      await wait(Math.max(0, 1000 * seconds - (performance.now() - start)));
      assert.equal(p.epochs, epochs, 'Unexpected online connection during outage');
    } finally {
      await context.setOffline(false);
    }
    await until(() => p.epochs > epochs && p.self, 'No reconnect', 12000);
    assert.equal(p.me, id);
    assert.deepEqual(p.hero, hero);
    assert.equal([...p.slots.values()].filter((a) => a.id === id).length, 1);
    assert.equal(p.frame.online, 1);
    const expected = seconds <= 30 ? position : origin;
    assert(distance(p.self, expected) < 0.6, 'Wrong return point after ' + seconds + 's');
    if (seconds > 30) assert.equal(p.frame.souls, 0);
    // The WebSocket event precedes React rendering the first playable frame.
    await page.locator('.world .hud:not([inert]) .vitals').waitFor({ timeout: 3000 });
    await page.keyboard.down('s');
    await until(() => p.self.z > expected.z + 1, 'No movement from the first key after ' + seconds + 's offline', 3000);
    await page.keyboard.up('s');
    await wait(450);
    console.log('Returned after', seconds, 'seconds', 'joined', p.epochs, 'times, one actor');
  }
  await p.shot('rejoined');
  // HTTP upgrade failures all look the same in the browser. Verify that a dead
  // session stops reconnecting but does not silently create a new character.
  const joins = p.epochs;
  await f.db.connection.query('UPDATE world_character SET session_until=now() WHERE id=$1', [account.id]);
  await page.evaluate(() => window.cut());
  const ended = page.getByRole('dialog').filter({ hasText: 'Phiên đã hết hạn' });
  await ended.waitFor({ timeout: 15000 });
  assert.equal(p.epochs, joins);
  await p.shot('expired');
  await ended.getByRole('button', { name: 'Vào lại' }).click();
  await page.getByRole('button', { name: 'Dùng mã khôi phục' }).click();
  await page.getByLabel('Mã khôi phục', { exact: true }).waitFor();
  assert.equal((await f.db.connection.query('SELECT count(*)::int AS total FROM world_character')).rows[0].total, 1);
  console.log('Expired session returned to recovery without an extra character');
} catch (e) {
  if (p) {
    console.error({
      epochs: p.epochs,
      messages: await p.page
        .getByRole('status')
        .allTextContents()
        .catch(() => []),
    });
    await p.shot('resume-failed').catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
