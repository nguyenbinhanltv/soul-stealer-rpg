/** Expanded production UI against a disposable cluster. No modification of player saves. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { setTimeout as wait } from 'node:timers/promises';
const f = await launch({ features: 'all' });
const sizes = [
  [320, 568],
  [568, 320],
  [390, 844],
  [844, 390],
  [1100, 680],
  [1440, 900],
];
try {
  const guest = await f.server.create('Nguyệt Trúc Thanh', { x: 7, z: 74 });
  await f.db.connection.query(`UPDATE world_character SET hero=hero||'{"xp":12315,"ash":2000}'::jsonb WHERE id=$1`, [
    guest.id,
  ]);
  const p = await f.play(guest, { touch: true, width: 320, height: 568 });
  const page = p.page;
  // Desktop Chromium cannot emulate a new phone size inside native fullscreen.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  const button = (name) => page.getByRole('button', { name, exact: true });
  const view = async (label) => {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await wait(330);
      await p.shot('realm-' + label + '-' + width);
      const issues = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll(
          '.settings__list,.world-panel,.rank__title,.settings__part,.world-row,.world-actions',
        )) {
          // The wash behind an action is wider than its words on purpose, so there the buttons themselves are measured.
          const right = Math.max(0, ...[...el.children].map((c) => c.getBoundingClientRect().right));
          const wide = el.matches('.world-actions')
            ? Math.round(right - el.getBoundingClientRect().left)
            : el.scrollWidth;
          if (wide > el.clientWidth + 3) bad.push([el.className, wide, el.clientWidth]);
        }
        for (const el of document.querySelectorAll(
          '.world-panel .settings__foot button,.world:not(:has(.world-panel)) .world-actions button',
        )) {
          const b = el.getBoundingClientRect();
          if (
            b.x < -1 ||
            b.y < -1 ||
            b.right > innerWidth + 1 ||
            b.bottom > innerHeight + 1 ||
            !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          )
            bad.push(el.textContent);
        }
        return bad;
      });
      assert.deepEqual(issues, [], label + ' ' + width + ' ' + JSON.stringify(issues));
    }
  };
  await view('hud');
  await page.locator('.rank__name').click();
  await page.getByText(/Đã giữ 315 tu vi cho cảnh sau/).waitFor();
  await button('Võ cảnh').click();
  await view('trial');
  assert.match(await page.locator('.settings__part').innerText(), /Đã giữ 315/);
  await button('Đứng giữa hai vật').click();
  await page.locator('.world-alert').first().waitFor();
  await button('Dẫn đòn qua cọc').click();
  await button('Bước sang bên').click();
  await until(() => p.hero.journey.book.trials.bamboo.steps.length === 1, 'lesson did not persist');
  await button('Ghim bia đá').click();
  await page.locator('.world-panel').waitFor({ state: 'hidden' });
  assert.equal(p.hero.xp, 12315);
  const citizen = await f.server.create('Hoài Sơn', { x: -43, z: 13 }, []);
  await f.db.connection.query(`UPDATE world_character SET hero=$2 WHERE id=$1`, [citizen.id, p.hero]);
  await page.locator('.rank__name').click();
  await button('Theo đuổi').click();
  await wait(1050); // The three rapid quiz answers use this second's action allowance.
  await page.locator('.settings__part').getByRole('button', { name: 'Theo đuổi', exact: true }).first().click();
  await until(() => p.hero.journey.story.pinned === 'story', 'story pin', 3500).catch((e) => {
    console.log(p.messages);
    throw e;
  });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('.world-track').click();
  await page.getByRole('button', { name: /^Bến Đèn · [0-9]+ m/ }).click();
  await page.locator('.world-track').click();
  await button('Đi tới Bến Đèn').click();
  await until(() => p.frame.walking === 'dock', 'departure');
  await until(() => !p.frame.walking && Math.hypot(p.self.x, p.self.z - 78) < 0.6, 'arrival');
  await p.context.close();
  const other = await f.play(citizen);
  await other.page.locator('.rank__name').click();
  await other.page.getByRole('button', { name: 'Võ cảnh', exact: true }).click();
  await other.page.locator('.world-panel').getByRole('button', { name: 'Phá cảnh', exact: true }).click();
  await other.page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await until(() => other.hero.journey.book.passed === 1, 'door commit');
  await other.shot('realm-saved');
  await other.page.keyboard.press('Escape');
  if (!(await other.page.locator('.world-panel').isVisible())) await other.page.locator('.rank__name').click();
  await other.page.getByText('Khai Khiếu · Viên mãn → Tụ Nguyên · Sơ kỳ', { exact: true }).waitFor({timeout: 6000});
  await wait(600); // Wait for the same menu fade as the journal visible to the player.
  await other.shot('realm-journal');
  assert.equal(other.hero.xp, 12315);
  console.log('Realm training, retry, six layouts, transfer and confirmation OK');
} finally {
  await f.stop();
}
