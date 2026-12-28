/** A full solo bell fight on the private build, with 50 ms in either direction. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch({features:'realm,classes',provider:{WORLD_AREA_PREVIEW:'shore'}});
try {
  const prepare = page => page.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      set onmessage(handler) {
        super.onmessage = event => setTimeout(() => handler.call(this,event),50);
      }
      send(data) {
        setTimeout(() => {if (this.readyState === Native.OPEN) super.send(data);},50);
      }
    };
    if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
      version:1,chosen:{quality:'low', sound:'off', warning:'yellow', patterns:true},
    }));
  });
  const guest = await f.server.create('Minh', {...places.boss,z:places.boss.z + 2,auto:true}, ['shrine','lake']);
  const a = await f.play(guest, {touch:true,width:568,height:320,prepare});
  const {page} = a;
  page.setDefaultTimeout(6000);
  await page.getByRole('button',{name:'Gọi Thạch Vệ'}).tap();
  await until(() => a.frame.warden?.phase === 1);
  if (process.argv.includes('--down')) {
    await until(() => !!a.frame.dead,'Expected a lethal fan',30000);
    await page.getByText('Quét rộng · Lướt qua mép quạt', {exact:true}).waitFor();
    await wait(420);
    await a.shot('warden-down');
    assert(a.frame.dead > 6 * 60, 'Tip appeared later than two seconds after the fall');
    console.log('Tip visible at', 8 - a.frame.dead / 60, 'seconds after a lethal fan');
  } else await answer(a);

  async function answer(a) {
    const start = a.frame.tick;
    const foe = () => [...a.slots.values()].find(p => p.kind === 'warden');
    const shots = new Set();
    let hits = 0, last = 0, attempts = 0;
    a.onFrame = frame => {
      hits += frame.events.filter(e => e.type === 'parry' && !e.remote).length;
    };
    const capture = async name => {
      if (shots.has(name)) return;
      await wait(170);
      await a.shot('warden-'+name);
      shots.add(name);
    };
    while (a.frame.warden?.joined && a.frame.tick - start < 180 * 60 && !a.frame.dead) {
      const w = foe();
      if (w?.warn && w.warn !== last) {
        last = w.warn;
        const ring = w.anim === 'field_quake';
        const label = ring ? 'Chấn địa' : 'Quét rộng';
        await page.locator('.boss__line').filter({hasText:label}).waitFor({timeout:1600});
        await capture(ring ? 'ring' : 'fan');
        while ((a.frame.warden?.joined && last - a.frame.tick > 12) && !a.frame.dead) await wait(8);
        await page.keyboard.press('j');
        attempts++;
      } else if (a.frame.warden.opening > 150 && !shots.has('opening')) {
        await page.locator('.boss__line').filter({hasText:'Đánh trả'}).waitFor({timeout:1600});
        await capture('opening');
      }
      await wait(18);
    }
    if (a.frame.dead) await capture('down');
    console.log({attempts,hits,seconds:(a.frame.tick-start)/60,hp:a.self.hp,foe:foe()?.hp,shots:[...shots]});
    assert(!a.frame.dead);
    assert(hits > 1);
    assert.deepEqual([...shots],['fan','ring','opening']);
    await until(() => a.hero.quests.includes('warden'), 'Missing receipt', 6000);
    assert.equal(a.hero.ash,12);
    assert.equal(a.hero.xp,60);
    console.log('Bell, both attacks, opening and receipt OK');
  }
} finally {
  await f.stop();
}
