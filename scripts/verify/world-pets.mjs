import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' });
let p;
try {
  const guest = await f.server.create('Tuyết Lam');
  const {
    rows: [{ hero }],
  } = await f.db.connection.query('select hero from world_character where id=$1', [guest.id]);
  const b = hero.journey.stable;
  b.owned = ['horse', 'deer', 'fox', 'bird'];
  b.mount = 'horse';
  b.pet = 'fox';
  b.footsteps = true;
  hero.journey.story.choices = [0, 0, 1, 0];
  await f.db.connection.query('update world_character set hero=$1 where id=$2', [hero, guest.id]);
  p = await f.play(guest, { width: 1200, height: 720 });
  const page = p.page;
  page.setDefaultTimeout(6500);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const panel = page.locator('.world-panel');
  const show = async () => {
    await page.locator('.rank__name').click();
    await btn('Thú').click();
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'hidden' });
  };
  await show();
  await btn('Lên thú').click();
  await until(() => p.frame.riding, 'horse');
  await close();
  await wait(1100);
  await p.shot('pet-horse');
  assert.equal(p.frame.animals[0][1], 'horse');
  await show();
  await btn('Chọn Hươu tuyết').click();
  await until(() => p.hero.journey.stable.mount === 'deer');
  await btn('Bạn đường').click();
  await btn('Chọn Chim đèn').click();
  await until(() => p.hero.journey.stable.pet === 'bird');
  await btn('Thú cưỡi').click();
  await wait(950);
  await p.shot('pet-book');
  await btn('Lên thú').click();
  await until(() => p.frame.riding && p.frame.animals[0][1] === 'deer', 'deer');
  await close();
  await wait(800);
  await p.shot('pet-deer');
  await page.keyboard.down('d');
  await wait(540);
  await p.shot('pet-deer-moving');
  await page.keyboard.up('d');
  await page.keyboard.press('Space');
  await until(() => !p.frame.riding, 'dismount on dash');
  assert(p.hero.journey.stable.visits.horse.includes('shore/dock'));
  console.log('Stable, riding, travel credit, both gaits and dismount OK');
} catch (e) {
  await p?.shot('pet-stopped').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
