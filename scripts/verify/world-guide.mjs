/** The guide is a real browser. Two first visits, a distant member and a nearby spectator use the same public socket. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { lakePlaces } from '../../src/world/shore.ts';

const f = await launch(),
  bots = [];
const visit = async (name, delta, experienced = false) => {
  const place = { area: 'lake', z: lakePlaces.shrine.z, x: lakePlaces.shrine.x + delta };
  return f.server.create(name, place, experienced ? ['ferry', 'lake', 'warden'] : ['ferry']);
};
let guide;
try {
  guide = await f.play(await visit('Minh', -2, true));
  const { page } = guide;
  await page.keyboard.press('x');
  await page.getByText(/Bạn có thể hướng dẫn/).waitFor();
  for (const [i, name] of ['Liên', 'Bạch', 'Phong', 'Khách'].entries()) {
    const guest = await visit(name, [1, -4, 12, 3][i], i > 1);
    const b = await f.server.connect(guest);
    bots.push(b);
    if (i === 3) break;
    await page.locator('.world-recipe').filter({ hasText: name }).getByRole('button', { name: 'Mời' }).click();
    await until(() => b.team?.invite);
    b.act('team:accept');
    await until(() => guide.team?.members.length === i + 2);
    await wait(410);
  }
  assert.equal(guide.hero.seals, 0);
  assert.equal(guide.frame.online, 5);
  for (const b of bots.slice(0, 2)) b.act('lake');
  await until(() => bots.slice(0, 2).every((b) => b.hero.quests.includes('lake')) && guide.hero.seals === 1);
  await page.getByText(/Đã nhận ấn hướng dẫn tuần này/).waitFor();
  await page.getByText('Dẫn lối qua hồ').scrollIntoViewIfNeeded();
  await guide.shot('guide-party');
  assert.equal(guide.hero.xp, 0);
  assert.equal(guide.hero.ash, 0);
  assert.equal(guide.hero.version, 1);
  for (const b of bots) assert.equal(b.hero.seals, 0);
  // An explicit pin at the far bank must lead to the seasonal pass before
  // pointing to the boat. A direct bearing hits the closed stretch of water.
  await page.getByRole('button', { name: /Ghim thuyền/ }).click();
  await page
    .locator('.world-track')
    .getByText(guide.frame.winter ? 'Khe băng' : 'Cầu đá')
    .waitFor({ timeout: 5000 });
  await page.keyboard.press('r');
  await page.getByText('Đã ghim · Về Bến Đèn').waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Nhân vật · Minh' }).click();
  await page
    .locator('.world-journal')
    .getByText(/Dẫn bạn đến Miếu cổ/)
    .waitFor();
  await wait(550);
  await guide.shot('guide-journal');
  const { rows } = await f.db.connection.query('SELECT command, character_id FROM world_receipt');
  assert.equal(rows.length, 3);
  assert.equal(rows.filter((r) => r.command === 'lake').length, 2);
  assert.equal(rows.find((r) => r.command === 'guide')?.character_id, guide.me);
  console.log('Two bells, one guide receipt. Distant companion and nearby spectator excluded.');
} catch (e) {
  await guide?.shot('guide-failed').catch(() => {});
  throw e;
} finally {
  for (const b of bots) b.ws.close();
  await f.stop();
}
