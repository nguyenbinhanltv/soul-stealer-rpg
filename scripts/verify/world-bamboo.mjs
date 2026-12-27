/** A solo player baits the last bamboo camp and escapes the falling stalk on real inputs. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { bruteCamp, camps, distance, offset, toward, trees, underBamboo } from '../../src/world/shore.ts';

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
  return async () => {
    const right = { ...stick, x: stick.x + 54 };
    await send('touchStart', stick);
    try {
      await send('touchMove', right);
      await wait(65);
      await send('touchStart', right, dash);
      await wait(125);
    } finally {
      await send('touchEnd');
    }
  };
}

async function dodge(touch) {
  const f = await launch();
  try {
    const tree = trees[bruteCamp * 3 + 2];
    const start = offset(tree, toward(camps[bruteCamp], tree), 0.4);
    const guest = await f.server.create('Thanh Trúc', { ...start, auto: false }, ['shrine']);
    const p = await f.play(guest, {
      touch,
      width: touch ? 390 : 1280,
      height: touch ? 844 : 720,
      prepare: (page) =>
        page.addInitScript(() => {
          const fill = CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText = function (...args) {
            if (args[0] === 'Tre đổ · Lướt ngang') window.sawBamboo = true;
            return fill.apply(this, args);
          };
        }),
    });
    const { page } = p;
    const evade = touch
      ? await thumbControls(page)
      : async () => {
          await page.keyboard.down('d');
          await page.keyboard.press('Space', { delay: 75 });
          await page.keyboard.up('d');
        };
    const falling = () => p.frame.trees.find((s) => s.hostile && s.time > 0 && s.index === trees.indexOf(tree));
    const hazard = await until(falling, 'No hostile bamboo in the last camp', 10000, 15);
    assert(underBamboo(tree, hazard.angle, p.self));
    await page.waitForFunction(() => window.sawBamboo, undefined, { timeout: 2000 });
    await p.shot(touch ? 'bamboo-touch' : 'bamboo');
    await evade();
    // A well-timed dodge can immediately reset the cooldown. The short
    // directional input alone cannot cover three metres before impact.
    await until(() => distance(p.self, start) > 3 || !falling(), 'No movement or falling stalk', 2000);
    assert(falling() && !underBamboo(tree, hazard.angle, p.self), 'Did not clear the lane before impact');
    await until(() => !falling(), 'Stalk never landed', 2000);
    assert(!underBamboo(tree, hazard.angle, p.self));
    assert(distance(p.self, start) > 3);
    assert.equal(p.hero.xp, 0);
    assert.equal(p.epochs, 1);
    console.log(touch ? 'Two thumbs' : 'Keyboard', 'escaped the striped lane', hazard.time, 'ticks of warning');
  } finally {
    await f.stop();
  }
}
await dodge(false);
if (process.env.HK_BROWSER !== 'webkit') await dodge(true);
