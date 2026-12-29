/** One real event. The dock client stays put, even with routes disabled. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { drive, read } from './world-bots.mjs';
import { origin, places } from '../../src/world/shore.ts';

const losing = process.argv.includes('--loss');
const tag = losing ? 'lost' : 'won';
const f = await launch({features:'realm,classes',provider:{WORLD_AREA_PREVIEW:'shore'}});
let bot, timer;
try {
  const prepare = page => page.addInitScript(() => {
    if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({
      version:1,chosen:{quality:'low', sound:'off'},
    }));
  });
  const phone = {touch:true,width:568,height:320,prepare};
  const dock = await f.play(await f.server.create('Liên',origin),phone);
  const spot = places.gate;
  const account = await f.server.create('Bình',{x:spot.x,z:spot.z-21.5,auto:false},['shrine','bridge','bamboo']);
  // A beginner takes nearly all of the four minutes alone and now and then fails, which world-balance.mjs measures. What is
  // asked here is what the gate shows and pays, so where it is to open he comes as the swordsman of world-fights.mjs.
  if (!losing) await f.db.connection.query(
    `UPDATE world_character SET hero=jsonb_set(jsonb_set(hero||$1::jsonb,'{owned}',hero->'owned'||'["link","focus","sun","coal"]'),
     '{presets,0}',hero->'presets'->0||'{"root":"focus","weapon":"sun","charm":"coal"}') WHERE id=$2`,
    [{xp:108000,rootKnown:true,mastery:{slash:960,pierce:960,crush:960}},account.id],
  );
  bot = await f.server.connect(account,read);
  timer = setInterval(() => {
    const gate = bot.frame?.gate;
    if (gate?.phase !== 'fight' || (losing && gate.left > 65)) return;
    drive(bot,0,'gate');
  },50);
  await until(() => dock.frame.gate.phase === 'calling');
  const call = dock.page.locator('.world-gate');
  await call.getByText(/Đi bộ/).waitFor({timeout:4000});
  await wait(450);
  assert(!dock.frame.walking);
  await dock.shot('gate-call');
  const observer = await f.play(await f.server.create('Sương',{x:spot.x+24,z:spot.z,auto:false}),phone);
  assert.equal(observer.frame.gate.phase,'calling');
  await until(() => bot.frame.gate.phase === 'fight','Call timed out',40000);
  const seen = new Set();
  const start = bot.frame.tick;
  let rest = 0;
  while (bot.frame.gate.phase === 'fight' && bot.frame.tick-start < 242*60) {
    const n = observer.frame.gate.layer;
    if (!seen.has(n) && observer.frame.gate.phase === 'fight') {
      await observer.page.locator('.world-gate[data-layer="'+n+'"]').waitFor({timeout:3000});
      await wait(450);
      if (!losing) await observer.shot('gate-seal-'+n);
      seen.add(n);
      console.log(tag,'layer',n,'HP',observer.frame.gate.max,'after',Math.round((bot.frame.tick-start)/60),'s');
    }
    // The last word of the bot's own gate, if it does not open.
    rest = [...bot.slots.values()].find(m => m.kind === 'gate')?.hp ?? rest;
    await wait(120);
  }
  await until(() => dock.frame.gate.phase === 'rest','Gate still active');
  assert.equal(bot.frame.gate.result,tag,'The last layer still had '+rest+' HP');
  assert.equal(bot.frame.gate.share,losing?'effort':'full');
  assert.equal(dock.frame.gate.share,'missed');
  await call.getByText(/Lỡ cổng/).waitFor({timeout:3000});
  await dock.shot('gate-'+tag+'-dock');
  await until(() => bot.hero.ash >= (losing?4:12),'No gate reward',6000);
  assert.equal(bot.hero.quests.includes('gate'),!losing);
  assert.equal(observer.hero.xp,0);
  assert.equal(dock.hero.xp,0);
  const witness = await f.play(await f.server.create('Trúc', {...spot,z:spot.z+3}),{...phone,width:844,height:390});
  await wait(700);
  assert.equal(witness.frame.gate.result,tag);
  await witness.shot('gate-'+tag+'-trace');
  await call.waitFor({state:'hidden',timeout:12000});
  if (!losing) assert.deepEqual([...seen],[1,2,3]);
  console.log('HUD, participation, payment, brief announcement and persistent trace OK',tag);
} finally {
  clearInterval(timer);
  bot?.ws.terminate();
  await f.stop();
}
