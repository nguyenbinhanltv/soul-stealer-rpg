/** Compare the same preview with the receipt and a neighbour's decoded pose. No public flags. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch({features:'all',provider:{WORLD_AREA_PREVIEW:'shore'}});
try {
  const prepare = page => page.addInitScript(() => {
    if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
      version:1,chosen:{quality:'low', sound:'off', largeText:true},
    }));
  });
  const phone = { touch:true, width:844, height:390, prepare };
  const guest = await f.server.create('Thanh Trúc', {...places.forge, auto:false}, ['shrine']);
  await f.db.connection.query(
    `UPDATE world_character SET hero=jsonb_set(hero,'{journey,bench,supply,blank}','{"free":1,"bound":0}')||'{"xp":12000,"ash":600,"rootKnown":true,"owned":["link"]}'::jsonb WHERE id=$1`,
    [guest.id],
  );
  const a = await f.play(guest, phone);
  const b = await f.play(await f.server.create('Lan', {...places.forge, x:places.forge.x+1.6, auto:false}), phone);
  const {page} = a;
  page.setDefaultTimeout(7000);
  // A tap can take the page to full screen, where a browser refuses another size.
  const windowed = page => page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
  const button = name => page.getByRole('button',{name,exact:true});
  const card = page.locator('.world-compare');
  const readCard = () => card.evaluate(el => {
    const copy = el.cloneNode(true);
    for (const mark of copy.querySelectorAll('svg[data-of="next"][aria-label="thành"]')) mark.replaceWith('→');
    return [...copy.querySelectorAll('p')].map(p => p.textContent).join('\n');
  });
  const near = () => [...b.slots.values()].find(p => p.id === a.me);
  await page.keyboard.press('q');
  await page.locator('.world-panel .choice').first().getByText('Trang bị', {exact:true}).tap();
  const pinned = async () => {
    const foot = page.locator('.world-foot .world-confirm');
    assert(await foot.isVisible(), 'Price and answers did not stay under the list');
    const box = await foot.boundingBox();
    const { width, height } = page.viewportSize();
    assert(box.y >= 0 && box.x >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1,
      'The answer is outside the landscape viewport');
  };
  const offer = async name => {
    await page.locator('.world-recipe').filter({hasText:name}).locator('button').tap();
    await card.waitFor({timeout:4000});
    await card.scrollIntoViewIfNeeded();
    await wait(260);
    await pinned();
    return readCard();
  };
  const accept = async bill => {
    const version = a.hero.version;
    await button('Xác nhận').tap();
    await until(() => a.hero.version !== version, 'No forge receipt · '+a.messages.slice(-2), 6000);
    assert.equal(a.hero.ash, bill);
    await wait(350);
  };
  assert.match(await offer('Vũ kiếm'), /60 tro/);
  await button('Giữ đồ').tap();
  await wait(550);
  assert.equal(a.hero.ash,600);
  assert.equal(a.hero.presets[0].weapon,'reed');
  await offer('Vũ kiếm');
  await accept(540);
  assert.match(await offer('Ngọc trai'), /30 → 33 \(\+3\)/);
  await a.shot('gear-mist');
  await accept(420);
  // 12.000 tu vi wait at the first door, so the third realm still counts: +2% power and +3% health.
  await until(() => a.self.max === 138);
  await page.getByText(/Tư thế 33/).first().waitFor({timeout:3000});
  await until(() => near()?.weapon === 'mist' && near().charm === 'pearl', 'Unchanged on peer');
  await b.shot('gear-near');
  await windowed(page);
  await page.setViewportSize({width:568,height:320});
  await page.addStyleTag({content:'html {filter:grayscale(1)}'});
  const lines = await offer('Bùa lửa');
  assert.match(lines, /Vỡ bộ Sương Mai/);
  assert.match(lines, /138 → 124 \(−14\)/);
  assert.match(lines, /102 → 108,12 \(\+6,12\)/);
  assert.match(lines, /Lực chiến 1\.173 → 1\.117 \(−56\)/);
  assert(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Overflow at 568px');
  await a.shot('gear-loss-568');
  await accept(300);
  await until(() => a.self.max === 124);
  await page.getByText(/Lực 108/).first().waitFor({timeout:3000});
  await until(() => near()?.charm === 'coal');
  await b.shot('gear-coal');
  await button('Cường hóa').tap();
  await button('Cường hóa +1').tap();
  await card.waitFor({timeout:4000});
  const text = await readCard();
  assert.match(text,/108,12 → 108,66/);
  await card.scrollIntoViewIfNeeded();
  await wait(280);
  await pinned();
  await a.shot('gear-workshop');
  await button('Quay lại').tap();
  assert.equal(a.hero.ash,300);
  assert(a.hero.journey.bench.items.every(i => !i.level));
  await button('Cường hóa +1').tap();
  await accept(276);
  assert.equal(a.hero.journey.bench.items.find(i => i.model === 'mist').level,1);
  await page.getByText(/Thiếu 1 phôi/).first().waitFor({timeout:3000});
  assert.equal(await button('Cường hóa +2').count(),0);
  // The charm's trade-off must be legible before spending anything, including at the smallest landscape size.
  const smith = await f.server.create('Linh', {...places.forge, auto:false}, ['shrine']);
  const {hero} = (await f.db.connection.query('select hero from world_character where id=$1', [smith.id])).rows[0];
  Object.assign(hero, { xp:12000, ash:600, rootKnown:true, owned:['link','coal'] });
  hero.presets[0].charm = 'coal';
  hero.journey.bench.items = [
    {id:'coal', model:'coal', level:3, revision:0, guarded:false, bound:true, lines:['plain']},
  ];
  await f.db.connection.query('update world_character set hero=$2 where id=$1', [smith.id, hero]);
  const smithView = await f.play(smith, phone);
  const screen = smithView.page;
  screen.setDefaultTimeout(6000);
  await screen.keyboard.press('q');
  await screen.locator('.world-panel .choice').first().getByText('Trang bị', {exact:true}).tap();
  await screen.getByRole('button',{name:'Cường hóa',exact:true}).tap();
  const note = screen.getByText(/Nhẹ chân · Chuyên né/);
  await note.waitFor();
  assert.match(await note.innerText(), /không tăng khả năng đỡ đòn.*0,15 giây.*−5 HP tối đa/s);
  await windowed(screen);
  for (const [width, height] of [[844,390],[568,320]]) {
    await screen.setViewportSize({width,height});
    await note.evaluate(el => el.scrollIntoView({block:'center'}));
    await wait(340);
    assert(await note.evaluate(el => {
      const r = el.getBoundingClientRect();
      const visible = y => el.contains(document.elementFromPoint(r.x + r.width / 2, y));
      // The letters of the next line reach a pixel above their own box and would be hit there.
      return el.scrollWidth <= el.clientWidth + 1 && visible(r.top+2) && visible(r.bottom-2);
    }), 'Clipped engraving advice at ' + width);
    await smithView.shot('gear-light-'+width);
  }
  assert.equal(smithView.hero.ash,600);
  assert.deepEqual(smithView.hero.journey.bench.items[0].lines,['plain']);
  console.log('Forge cancel, gain, break, receipts, neighbour, workshop, light engraving and grey landscape checks OK');
} finally {
  await f.stop();
}
