/** Render the same frozen camera both ways: every piece of the scenery by itself, then those of one kind in one draw.
 * Neither gameplay nor lighting advances between the two draws. */
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { launch, watched } from './world-browser.mjs';
import { places } from '../../src/world/shore.ts';

async function prepare(page) {
  await watched(page);
  await page.addInitScript(() => {
    if (location.protocol !== 'http:') return;
    const chosen = { quality: 'low', adaptive: false, sound: 'off', shake: 'off' };
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen }));
    const gl = WebGL2RenderingContext.prototype;
    window.nDraw = 0;
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const fn = gl[name];
      gl[name] = function (...args) {
        window.nDraw++;
        return fn.apply(this, args);
      };
    }
  });
}

async function compare(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const v = window.__HON_KIEM__.world;
        const pipe = v.pipeline;
        const render = pipe.render;
        const source = v.canvas.domElement;
        const canvas = document.createElement('canvas');
        canvas.width = source.width;
        canvas.height = source.height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const timeout = setTimeout(() => {
          pipe.render = render;
          reject(Error('No frame to compare'));
        }, 5000);
        pipe.render = function (...args) {
          clearTimeout(timeout);
          pipe.render = render;
          try {
            const expected = !v.map.apart;
            const draw = (enabled) => {
              v.map.apart = !enabled;
              v.map.arrange(v.camera, v.light);
              window.nDraw = 0;
              render.apply(this, args);
              const n = window.nDraw;
              context.drawImage(source, 0, 0);
              const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
              return { n, pixels, image: canvas.toDataURL('image/png').split(',')[1] };
            };
            const a = draw(false),
              b = draw(true);
            let changed = 0,
              max = 0,
              sum = 0,
              large = 0,
              lit = 0;
            for (let i = 0; i < a.pixels.length; i += 4) {
              if (a.pixels[i] || a.pixels[i + 1] || a.pixels[i + 2]) lit++;
              let d = 0;
              for (let j = i; j < i + 3; j++) d = Math.max(d, Math.abs(a.pixels[j] - b.pixels[j]));
              max = Math.max(max, d);
              sum += d;
              if (d) changed++;
              if (d > 2) large++;
            }
            resolve({
              expected,
              before: a.n,
              after: b.n,
              width: canvas.width,
              height: canvas.height,
              lit,
              changed,
              large,
              max,
              sum,
              off: a.image,
              on: b.image,
            });
          } catch (e) {
            reject(e);
          }
        };
      }),
  );
}

const f = await launch({ features: 'realm,classes', provider: { WORLD_AREA_PREVIEW: '' } });
const folder = 'artifacts/world-play/rocks';
mkdirSync(folder, { recursive: true });
try {
  const results = [];
  for (const [place, name] of [
    ['gate', 'Mai'],
    ['boss', 'Nguyệt'],
    ['shrine', 'Vũ'],
    ['forge', 'Hà'],
  ]) {
    for (const [width, height] of [
      [844, 390],
      [568, 320],
    ]) {
      const player = await f.server.create(name + (width === 568 ? ' An' : ' Dạ'), { ...places[place], auto: false }, [
        'shrine',
        'bamboo',
        'bridge',
      ]);
      const p = await f.play(player, { width, height, touch: true, prepare });
      assert(!p.frame.areaPreview);
      await wait(650);
      const { off, on, ...result } = await compare(p.page);
      const id = place + '-' + width;
      console.log(id, JSON.stringify(result));
      for (const [suffix, img] of [
        ['single', off],
        ['grouped', on],
      ])
        writeFileSync(folder + '/' + id + '-' + suffix + '.png', Buffer.from(img, 'base64'));
      results.push({ id, ...result });
      await p.context.close();
    }
  }
  writeFileSync(folder + '/seen.json', JSON.stringify(results, null, 2));
  for (const r of results) {
    assert(r.lit > (r.width * r.height) / 2, r.id + ' blank camera');
    assert(r.expected && r.after < r.before, r.id + ' did not reduce draw calls');
    // Instancing changes floating-point rounding on triangle edges. Fail if more
    // than one pixel in a thousand moves by over two levels on any RGB channel.
    assert(r.large * 1000 <= r.width * r.height, r.id + ' image changed');
  }
} finally {
  await f.stop();
}
