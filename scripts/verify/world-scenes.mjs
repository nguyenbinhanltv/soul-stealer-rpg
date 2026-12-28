/** Capture actual world gameplay. Location presets are inserted only in the disposable database. */
import { launch } from './world-browser.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import { camps, lakePlaces, places, origin } from '../../src/world/shore.ts';
import { until } from './world-fixture.mjs';
const fixture = await launch();
const modes = (process.env.HK_SCENES || 'dock,hunt,gate,lake,return,forge').split(',');
try {
  for (const mode of modes) {
    const index = modes.indexOf(mode);
    const at = {
      dock: origin,
      hunt: camps[0],
      gate: places.gate,
      lake: { ...lakePlaces.ice, area: 'lake' },
      return: places.ferry,
      forge: places.forge,
      watch: camps[6],
      shrine: places.shrine,
      warden: places.boss,
      bridge: { ...lakePlaces.crossing, area: 'lake', z: -7 },
      snow: { ...origin, area: 'lake' },
      forest: camps[1],
    }[mode];
    const touch = (process.env.HK_TOUCH ?? '').split(',').includes(mode);
    const quests = ['return', 'lake', 'warden'].includes(mode) ? ['shrine', 'bridge', 'bamboo', 'gate', 'ferry'] : ['shrine'];
    if (mode === 'watch') quests.push('bridge', 'bamboo', 'watch-east0', 'watch-east1');
    if (mode === 'warden') quests.push('lake');
    const guest = await fixture.server.create(
      ['Thanh Trúc', 'Bình An', 'Lam', 'Liễu', 'Kiều', 'Linh', 'Tùng', 'Bách', 'Vân', 'An', 'Trà', 'Tuyết'][index],
      at,
      quests,
    );
    if (['forge', 'shrine', 'warden'].includes(mode)) {
      await fixture.db.connection.query(
        `UPDATE world_character SET hero=hero||'{"xp":180,"ash":36,"rootKnown":true}'::jsonb WHERE id=$1`,
        [guest.id],
      );
    }
    const width = Number(process.env.HK_TOUCH_WIDTH || 390),
      height = Number(process.env.HK_TOUCH_HEIGHT || 844);
    const b = await fixture.play(guest, touch ? { touch, width, height } : {});
    const shot = b.shot;
    if (touch && process.env.HK_TOUCH_WIDTH) b.shot = (name) => shot(width + '-' + name);
    const { page } = b;
    console.log('Joined', mode, b.enterMs, 'ms');
    await wait(1000);
    await b.shot(mode);
    if (mode === 'hunt' || mode === 'watch') {
      for (let i = 1; i <= 3; i++) {
        await page.keyboard.press(i === 2 ? 'e' : 'j');
        await wait(240);
        await b.shot(mode + '-' + i);
      }
      await until(() => b.hero.xp > 0, 'No kills', 13000);
      if (mode === 'watch') {
        await until(() => b.hero.quests.includes('watch-east3'), 'Lanterns did not light', 14000);
        await wait(600);
        await b.shot('watch-lit');
      }
      await page.getByRole('button', { name: 'Nhân vật · ' + guest.name }).click();
      await wait(800);
      await b.shot(mode + '-journal');
    } else if (mode === 'gate') {
      await until(() => b.frame.gate.phase === 'fight', 'Gate did not wake up', b.frame.areaPreview ? 40000 : 25000);
      await wait(360);
      await b.shot('gate-fight');
    } else if (mode === 'return') {
      await page.getByRole('button', { name: 'Sang Băng Hồ' }).click();
      await until(() => b.frame.area === 'lake', 'Ferry did not activate');
      await wait(1300);
      await b.shot('lake-dock');
    } else if (mode === 'forge') {
      await page.getByRole('button', { name: 'Lò rèn', exact: true }).click();
      await wait(750);
      await b.shot('forge-ready');
    } else if (mode === 'warden') {
      await page.getByRole('button', { name: 'Gọi Thạch Vệ' }).click();
      await wait(1500);
      await b.shot('warden-awake');
    }
    await b.page.goto('about:blank');
    await b.context.close();
  }
} finally {
  await fixture.stop();
}
