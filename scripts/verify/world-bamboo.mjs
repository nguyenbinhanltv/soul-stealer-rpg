/** A solo player baits the last bamboo camp and escapes the falling stalk on real inputs. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { bruteCamp, camps, distance, offset, toward, trees, underBamboo } from '../../src/world/shore.ts';

const rejoin = process.argv.includes('--rejoin');

async function thumbControls(page) {
  const client = await page.context().newCDPSession(page);
  const at = async (selector, id) => {
    const box = await page.locator(selector).boundingBox();
    assert(box);
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const stick = await at('.stick__base', 1);
  const dash = await at('.touch .thumb--dash', 2);
  const send = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  return async (direction, hold) => {
    const aim = direction === 's' ? { ...stick, y: stick.y + 54 } : { ...stick, x: stick.x - 54 };
    await send('touchStart', stick);
    try {
      await send('touchMove', aim);
      await wait(65);
      await send('touchStart', aim, dash);
      await hold();
    } finally {
      await send('touchEnd');
    }
  };
}

async function dodge(touch) {
  const f = await launch();
  try {
    const tree = trees[bruteCamp * 3 + 2];
    // Start outside aggro. Spawning in the lane spends most of the warning
    // compiling the first WebGL frame, especially on touch devices.
    const brute = offset(camps[bruteCamp], 2 * 1.57, 2.4);
    const bait = offset(tree, toward(brute, tree), 1.7);
    const guest = await f.server.create('Thanh Trúc', { ...bait, z: bait.z - 9, auto: false }, ['shrine']);
    const p = await f.play(guest, {
      touch,
      width: touch ? 844 : 1280,
      height: touch ? 390 : 720,
      prepare: (page) =>
        page.addInitScript((rejoin) => {
          if (rejoin) {
            const Native = window.WebSocket;
            window.WebSocket = class extends Native {
              constructor(...args) {
                super(...args);
                if (this.url.includes('/world/live')) window.cutBamboo = () => this.close(3999, 'rejoin under bamboo');
              }
            };
          }
          const fill = CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText = function (...args) {
            if (args[0] === 'Tre đổ · Lướt ngang') window.sawBamboo = true;
            return fill.apply(this, args);
          };
        }, rejoin),
    });
    const { page } = p;
    const dash = touch
      ? await thumbControls(page)
      : async (direction, hold) => {
          await page.keyboard.down(direction);
          try {
            await page.keyboard.press('Space', { delay: 75 });
            await hold();
          } finally {
            await page.keyboard.up(direction);
          }
        };
    await dash('s', () => until(() => p.self.z > bait.z - 0.45, 'Did not reach the bamboo', 4000, 10));
    await until(() => !p.frame.dash, 'Approach dash did not recover', 3000);
    const falling = () => p.frame.trees.find((s) => s.hostile && s.time > 0 && s.index === trees.indexOf(tree));
    const hazard = await until(falling, 'No hostile bamboo in the last camp', 10000, 15);
    const start = { x: p.self.x, z: p.self.z };
    assert(underBamboo(tree, hazard.angle, p.self));
    await page.waitForFunction(() => window.sawBamboo, undefined, { timeout: 2000 });
    if (rejoin) {
      const me = p.me;
      const landing = p.frame.tick + falling().time;
      await page.evaluate(() => window.cutBamboo());
      await until(() => p.epochs === 2 && p.self, 'No return under the stalk', 2000, 10);
      assert.equal(p.me, me);
      assert(falling() && underBamboo(tree, hazard.angle, p.self), 'Lost the danger on rejoin');
      assert.equal(p.frame.tick + falling().time, landing, 'A reconnect moved the impact');
      // Only a fresh canvas draw after the server gave us our actor again counts.
      await page.evaluate(() => { window.sawBamboo = false; });
      await page.waitForFunction(() => window.sawBamboo, undefined, { timeout: 2000 });
      assert(falling(), 'No warning rendered before impact');
      console.log('Rejoined under the same stalk with', falling().time, 'ticks to impact');
    }
    await p.shot((touch ? 'bamboo-touch' : 'bamboo') + (rejoin ? '-rejoin' : ''));
    await dash('a', () => wait(touch ? 125 : 0));
    // A well-timed dodge can immediately reset the cooldown. The short
    // directional input alone cannot cover three metres before impact.
    await until(() => distance(p.self, start) > 3 || !falling(), 'No movement or falling stalk', 2000);
    assert(falling() && !underBamboo(tree, hazard.angle, p.self), 'Did not clear the lane before impact');
    await until(() => !falling(), 'Stalk never landed', 2000);
    assert(!underBamboo(tree, hazard.angle, p.self));
    assert(distance(p.self, start) > 3);
    assert.equal(p.hero.xp, 0);
    assert.equal(p.epochs, rejoin ? 2 : 1);
    console.log(touch ? 'Two thumbs' : 'Keyboard', 'escaped the striped lane', hazard.time, 'ticks of warning');
  } finally {
    await f.stop();
  }
}
await dodge(false);
if (process.env.HK_BROWSER !== 'webkit') await dodge(true);
