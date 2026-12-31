/** One thumb viewport and three real party sockets. Only landscape is used for play. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { origin, places } from '../../src/world/shore.ts';

// Bound the contrast over bright snow using the actual theme, without counting
// glyph shadows. Both stops share the same ink, so the lighter one is the limit.
function crewContrast(crew) {
  const ui = crew.closest('.world');
  const row = crew.querySelector('button');
  const stops = getComputedStyle(row).backgroundImage.match(/rgba?\([^)]+\)/g);
  if (!stops?.length) throw Error('Check the crew backing');
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function light(color) {
    pen.fillStyle = 'white';
    pen.fillRect(0, 0, 1, 1);
    pen.fillStyle = color;
    pen.fillRect(0, 0, 1, 1);
    const channels = pen.getImageData(0, 0, 1, 1).data;
    return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const x = channels[i] / 255;
      return sum + weight * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    }, 0);
  }
  const bg = Math.max(...stops.map(light));
  const danger = row.dataset.danger, warning = ui.dataset.warning;
  const ratio = () => (light(getComputedStyle(row).color) + 0.05) / (bg + 0.05);
  try {
    row.dataset.danger = 'false';
    const normal = ratio();
    row.dataset.danger = 'true';
    ui.dataset.warning = 'vermilion';
    const vermilion = ratio();
    ui.dataset.warning = 'yellow';
    return { normal, vermilion, yellow: ratio() };
  } finally {
    row.dataset.danger = danger;
    ui.dataset.warning = warning;
  }
}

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
  await page.locator('.hub-tools [aria-label="Đồng hành"]').tap();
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
  await page.locator('.hub-team button').nth(2).waitFor({timeout:4000});
  await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
  for (const [width,height] of [[568,320],[844,390]]) {
    await page.setViewportSize({width,height});
    await wait(450);
    await p.shot('hub-party-'+width);
    // The party stands on the left between the player's own health and the stick. The stick rises from its place under
    // the thumb, so the list may not touch it, and nothing else that is pressed or read may lie under the list.
    const positions = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const group = box(document.querySelector('.hub-team'));
      const others = ['.vitals', '.hub-tools', '.stick__base', '.touch__buttons', '.world-actions', '.hub-goal', '.hub-map'];
      const on = (b) => Math.min(group.right, b.right) > Math.max(group.left, b.left)
        && Math.min(group.bottom, b.bottom) > Math.max(group.top, b.top);
      return {
        missing: others.slice(0, 4).filter((q) => !document.querySelector('.world ' + q)),
        covered: others.filter((q) => [...document.querySelectorAll('.world ' + q)].some((e) => on(box(e)))),
        inside: group.left >= 0 && group.top >= 0 && group.right <= innerWidth && group.bottom <= innerHeight,
        rows: [...document.querySelectorAll('.hub-team button')].map((e) => Math.round(box(e).height)),
        // The circle at the top has taken the place of the one for the map, where every skill has a button.
        combat: document.querySelectorAll('.touch__buttons button').length + document.querySelectorAll('.world[data-keys] .hub-map button').length,
      };
    });
    assert.deepEqual({...positions, rows: positions.rows.filter((height) => height < 44)},
      {missing:[], covered:[], inside:true, rows:[], combat:4}, 'The party list at ' + width + 'x' + height);
    assert.equal(positions.rows.length,3);
    const contrast = await page.locator('.hub-team').evaluate(crewContrast);
    console.log('Crew text on white at', width, contrast);
    assert(Math.min(...Object.values(contrast)) >= 4.5, JSON.stringify(contrast));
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
  await a.ask('book');
  const watch = q.locator('.world-watch');
  await watch.waitFor({timeout:3000});
  await wait(320); // Let the sheet finish sliding into view before capturing its first warning.
  await q.waitForFunction(() => {
    const watch = document.querySelector('.world-watch');
    return watch?.innerText.includes('Né ngay') && !!watch.querySelector('svg[data-of="next"][aria-label]');
  },null,{timeout:5000});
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
