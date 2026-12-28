/** One thumb viewport and three real party sockets. Only landscape is used for play. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { origin, places } from '../../src/world/shore.ts';

const f = await launch({features:'realm,classes', provider:{WORLD_AREA_PREVIEW:'shore'}});
const bots = [];
try {
  const prepare = page => page.addInitScript(() => {
    if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
      version:1,chosen:{quality:'low', sound:'off', largeText:true},
    }));
  });
  const touch = {touch:true,width:568,height:320,prepare};
  const p = await f.play(await f.server.create('Minh', origin), touch);
  const {page} = p;
  assert(p.frame.areaPreview);
  await page.locator('.world-track').getByText('Xem đường').waitFor({timeout:4000});
  await page.keyboard.press('c');
  await page.getByText(/Dẫn đường tự động chưa mở/).waitFor({timeout:3500});
  assert(!p.frame.walking);
  await page.getByRole('button',{name:'Đóng', exact:true}).tap();
  await page.locator('.quick [aria-label="Đồng hành"]').tap();
  for (const [i,name] of ['Bạch Liên','Hoàng Phong','Hà'].entries()) {
    const b = await f.server.connect(await f.server.create(name,{ x:origin.x+1+i, z:origin.z+1, auto:false }));
    bots.push(b);
    const candidate = page.locator('.world-recipe').filter({hasText:name});
    await candidate.getByRole('button',{name:'Mời'}).click({ timeout:9000 });
    await until(() => b.team?.invite);
    b.act('team:accept');
    await until(() => p.team?.members.length === i+2);
    await wait(420);
  }
  await page.getByRole('button',{name:'Đóng', exact:true}).tap();
  await page.locator('.world-crew li').nth(2).waitFor({timeout:4000});
  await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
  for (const [width,height] of [[568,320],[844,390]]) {
    await page.setViewportSize({width,height});
    await wait(450);
    await p.shot('hub-party-'+width);
    const positions = await page.evaluate(() => {
      const group = document.querySelector('.world-crew').getBoundingClientRect();
      const buttons = document.querySelector('.touch__buttons').getBoundingClientRect();
      return {bottom:group.bottom, right:group.right, top:buttons.top, width:innerWidth,
        combat:document.querySelectorAll('.touch__buttons button').length};
    });
    assert(positions.bottom <= positions.top && positions.right <= positions.width, JSON.stringify(positions));
    assert.equal(positions.combat,4);
  }
  bots[1].ws.terminate();
  await page.getByText('Mất mạng',{exact:true}).waitFor({timeout:6000});
  await p.shot('hub-lost');
  await p.context.close();

  const a = await f.play(await f.server.create('Hạ Vũ', {
    x:places.dummy.x, z:places.dummy.z+2.52, auto:false,
  }),touch);
  const q = a.page;
  await q.locator('.world-actions button').filter({hasText:'Hình nhân'}).tap();
  await q.getByRole('button',{name:/Luyện đỡ đòn/}).tap();
  await until(() => a.frame.held);
  await q.keyboard.press('q');
  const watch = q.locator('.world-watch');
  await watch.waitFor({timeout:3000});
  await wait(320); // Let the sheet finish sliding into view before capturing its first warning.
  await q.waitForFunction(() => document.querySelector('.world-watch')?.innerText.includes('Né ngay'),null,{timeout:5000});
  await a.shot('hub-guard');
  const hp = a.self.hp;
  await q.keyboard.press('j');
  await until(() => a.self.hp < hp, 'Menu paused the world or the control escaped', 3500);
  assert(!a.self.anim.startsWith('slash'));
  await q.waitForFunction(n => document.querySelector('.world-watch b')?.innerText.startsWith(n+' /'),a.self.hp,{timeout:2000});
  await q.keyboard.press('Escape');
  await watch.waitFor({state:'hidden', timeout:3000});
  await wait(350);
  await q.keyboard.press('j');
  await until(() => a.self.anim.startsWith('slash') || a.self.anim === 'guard', 'Still locked after closing', 1500, 5);
  console.log('Dock, map, party of four, lost member, live direction and HP under a large sheet, release and resume OK');
} finally {
  for (const b of bots) b.ws.terminate();
  await f.stop();
}
