import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' });
const riders = [];
let p;
try {
  const tame = async (name, mount, pet, place, quests) => {
    const guest = await f.server.create(name, place, quests);
    const {
      rows: [{ hero }],
    } = await f.db.connection.query('select hero from world_character where id=$1', [guest.id]);
    const b = hero.journey.stable;
    b.owned = ['horse', 'deer', 'fox', 'bird'];
    b.mount = mount;
    b.pet = pet;
    b.footsteps = true;
    hero.journey.story.choices = [0, 0, 1, 0];
    await f.db.connection.query('update world_character set hero=$1 where id=$2', [hero, guest.id]);
    return guest;
  };
  p = await f.play(await tame('Tuyết Lam', 'horse', 'fox'), { width: 1200, height: 720 });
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
  await p.context.close();
  // Two riders beside each other on the road over the lake, one of them on a phone.
  for (const [name, mount, pet, x, size] of [
    ['Hàn Sơn', 'horse', 'bird', -1.2, { width: 1200, height: 720 }],
    ['Bạch Vân', 'deer', 'fox', 1.2, { width: 844, height: 390, touch: true }],
  ]) {
    const rider = await f.play(await tame(name, mount, pet, { area: 'lake', x, z: 64 }, ['lake', 'ferry']), size);
    riders.push(rider);
    rider.page.setDefaultTimeout(6500);
    await rider.page.locator('.rank__name').click();
    for (const label of ['Thú', 'Lên thú'])
      await rider.page.getByRole('button', { name: label, exact: true }).click();
    await until(() => rider.frame.riding, name + ' does not ride');
    await rider.page.keyboard.press('Escape');
    await rider.page.keyboard.press('Escape');
    await rider.page.locator('.world-panel').waitFor({ state: 'hidden' });
  }
  const herd = (rider) => (rider.frame.animals ?? []).map((row) => row[1] + ' ' + row[2]).sort();
  await until(() => riders.every((rider) => herd(rider).length === 2), 'the riders do not see each other');
  for (const rider of riders) assert.deepEqual(herd(rider), ['deer fox', 'horse bird']);
  assert(riders.every((rider) => rider.frame.area === 'lake'));
  // Long enough for the waiting pose.
  await wait(2600);
  await riders[0].shot('pet-lake-road');
  await riders[1].shot('pet-lake-road-844');
  await Promise.all(riders.map((rider) => rider.page.keyboard.down('w')));
  await wait(650);
  await Promise.all(riders.map((rider, i) => rider.shot('pet-lake-moving' + (i ? '-844' : ''))));
  await Promise.all(riders.map((rider) => rider.page.keyboard.up('w')));
  for (const rider of riders) assert(rider.frame.riding && rider.self.z < 62, 'the road carries a rider');
  console.log('Stable, riding, travel credit, both gaits, dismount and the road over the lake OK');
} catch (e) {
  for (const [i, player] of [p, ...riders].entries()) await player?.shot('pet-stopped-' + i).catch(() => {});
  throw e;
} finally {
  await f.stop();
}
