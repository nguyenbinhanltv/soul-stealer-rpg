/** Real incoming blow, then an isolated presentation replay over the same landscape viewport. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch({features: 'all', provider: {WORLD_AREA_PREVIEW:'shore'}});
try {
  const g = await f.server.create('Trúc Ảnh', {x: places.dummy.x, z: places.dummy.z + 2.52, auto:false});
  const p = await f.play(g, {
    touch:true, width:844, height:390,
    prepare: page => page.addInitScript(() => {
      if (location.protocol !== 'http:') return;
      const update = history.replaceState.bind(history);
      history.replaceState = (data, title, path) => update(data, title, path === '?world' ? '?world&automation' : path);
      localStorage.setItem('hon-kiem.settings', JSON.stringify({
        version:1, chosen:{quality:'low', warning:'yellow', sound:'full', effects:100, others:0, flashes:'off'},
      }));
      let lastFrame = 0;
      window.warnings = [];
      const Socket = window.WebSocket;
      window.WebSocket = class extends Socket {
        constructor(...args) {
          super(...args);
          this.addEventListener('message', () => { lastFrame = performance.now(); });
        }
      };
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (lastFrame && Math.abs(this.buffer?.duration - 0.62) < 0.001)
          window.warnings.push(performance.now() - lastFrame);
        return play.apply(this, args);
      };
    })
  });
  const { page } = p;
  assert(p.frame.areaPreview);
  const volley = page.locator('.touch__buttons .thumb--volley');
  await volley.tap();
  await until(() => p.frame.noTarget, 'No private miss on a free cast', 2500);
  assert.equal(p.frame.cast, 0);
  await page.getByText('Cần mục tiêu', {exact:true}).waitFor({ timeout:2000 });
  await p.shot('field-empty');
  await page.locator('.world-actions button').filter({ hasText:'Hình nhân' }).tap();
  await page.getByRole('button', { name:/Luyện đỡ đòn/ }).tap();
  await until(() => p.frame.held, 'No training');
  await page.waitForFunction(() => window.warnings.length, null, { timeout:6000 });
  const delays = await page.evaluate(() => window.warnings);
  console.log('Incoming frame to Web Audio start, ms', delays);
  assert(delays.every(t => t >= 0 && t <= 50));
  await p.shot('field-warning');
  await page.evaluate(() => {
    window.places = [];
    new MutationObserver(() => {
      const phases = Array.from(document.querySelectorAll('.world .hub-blades .hub-blade')).map(e => e.className);
      if (phases.length === 2) window.places.push(phases);
    }).observe(document.querySelector('.world .hub-blades'), {subtree:true,attributes:true,attributeFilter:['class']});
  });
  await volley.tap();
  await until(() => p.frame.cast > 0, 'The second button should now be cooling');
  await page.waitForFunction(() => window.places.some(row => row.every(s => s.includes('slot--home'))), null, {timeout:3000})
    .catch(async cause => {
      console.log(await page.evaluate(() => ({ phases: window.places.slice(0, 15),
        slots: Array.from(document.querySelectorAll('.world .hub-blades .hub-blade')).map(s => s.className),
        model: window.__HON_KIEM__.world.blades.states.map(s => s.phase) })));
      throw cause;
    });
  const phases = await page.evaluate(() => window.places);
  for (const i of [0,1]) {
    assert(phases.some(row => row[i].includes('slot--away')), JSON.stringify(phases));
    assert(phases.some(row => row[i].includes('slot--returning')), JSON.stringify(phases));
  }
  assert(p.frame.cast > 0);
  console.log('Both blades flew, returned and arrived before cooldown end');

  // Replace only the renderer inputs. The three runs share identical poses, clock and effect geometry.
  await page.evaluate(() => {
    const view = window.__HON_KIEM__.world;
    const ground = view.threats, effect = view.effects;
    const draw = ground.draw.bind(ground);
    ground.draw = (_, frame, me, since, dt, time, patterns) => {
      const warden = {id:'m91', kind:'warden', hp:4000, x:me.x, z:me.z-2, radius:5, warn:frame.tick+24, face:0};
      draw([warden], {...frame, warden:undefined, transit:0}, me, 0, dt, time, patterns);
    };
    window.replay = mode => {
      view.settings = {...view.settings, allyFx:mode};
      effect.setField(mode);
      effect.clear();
      const {x,z} = view.predicted, to = {x, z:z-2};
      effect.receive([
        {type:'cast', x, z, family:'pierce', to},
        {type:'cast', x:x+3, z, remote:true, family:'crush', to},
        {type:'cast', x:x-3, z, remote:true, by:'seal', family:'slash', to},
        {type:'rush', x:x+1, z, remote:true, by:'fist', to},
        {type:'hit', x, z:z-2, amount:12},
      ], {x,z});
    };
  });
  const fields = [];
  for (const mode of ['full','soft','off']) {
    await page.evaluate(mode => window.replay(mode), mode);
    await wait(130);
    const trace = await page.evaluate(() => {
      const { threats, effects, scene } = window.__HON_KIEM__.world;
      return {fields:threats.fields, rings:effects.seals.circles.length,
        order:scene.getObjectByName('vfx.telegraphs').renderOrder,
        marks:scene.getObjectByName('vfx.marks').renderOrder};
    });
    assert.equal(trace.rings,1);
    assert(trace.order > trace.marks);
    assert.equal(trace.fields.length,1);
    fields.push(trace.fields);
    await p.shot('field-' + mode);
  }
  assert.deepEqual(fields[0],fields[1]);
  assert.deepEqual(fields[0],fields[2]);
  console.log('Replayed sword, fist and circle preserve the same sector across three ally settings');
} finally {
  await f.stop();
}
