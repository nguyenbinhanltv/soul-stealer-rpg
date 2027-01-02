/** Films or pictures what a calling does in the Tower, or in a duel with a foe of the book:
 *   node scripts/verify/vfx/thap.mjs OUT sword|fist|seal male|female [--try=-shine] [--only cuts,quake] [--strip 4,8,12] [--quality high] [--port 5810] [--season autumn] [--crowd 6]
 * --strip: a sheet OUT.jpg with so many frames after each key instead of a film OUT.mp4
 * --ca: whole frames at the moments of nhip.mjs, one sheet for each play and each of --bien SEASON-BODY-SEED-CROWD,…, as chup.mjs asks for them */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { framesOf } from './nhip.mjs';
let tag = '';
const [out, calling, first, ...rest] = process.argv.slice(2), arg = (n, d) => { const i = rest.findIndex((r) => r === '--' + n || r.startsWith('--' + n + '=')); return i < 0 ? d : rest[i].includes('=') ? rest[i].slice(rest[i].indexOf('=') + 1) : rest[i + 1]; };
const strip = arg('strip', '').split(',').filter(Boolean).map(Number), port = +arg('port', 5810), only = arg('only', '').split(',').filter(Boolean), quality = arg('quality', 'high'), share = +arg('share', calling === 'seal' ? 0.72 : 0.52), flashes = arg('flashes', ''), ca = rest.includes('--ca');
const T0 = Date.now(), tick = (t) => process.env.GIO && console.log('giờ', t, ((Date.now() - T0) / 1000).toFixed(1));
process.env.BOARD_FILE = ':memory:';
const vite = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.vite-vfx-' + port, server: { host: '127.0.0.1', port, watch: null, hmr: false, ws: false } });
await vite.listen(); tick('vite');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'] });
const bad = [], PLAYS = 'q qfade qmiss cuts cuts2 narrow wide cast wheel issen myriad quake ward out thrust push whirl wind wind_f thunder thunder_f stone stone_f gwind gwind_f gthunder gthunder_f gstone gstone_f gboth gboth_f qslash qslash_f qpierce qpierce_f qcrush qcrush_f'.split(' ');
try {
  const [width, height] = ca ? [1920, 1080] : strip.length ? [1600, 900] : [2560, 1440];
  for (const [season, body, seed, crowd] of (arg('bien', '') || [arg('season', 'spring'), first, arg('seed', 3), arg('crowd', 0)].join('-')).split(',').map((v) => v.split('-').map((x, i) => (i > 1 ? +x : x)))) {
  tag = arg('bien', '') && [season, body, seed].join('-');
  const page = await (await browser.newContext({ viewport: { width, height }, locale: 'vi-VN' })).newPage();
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => (bad.push(e.message), bad.length < 4 && console.log('Page:', (e.stack ?? e.message).slice(0, 500))));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL|Three/i.test(m.text()) && bad.push(m.text().slice(0, 300)));
  await page.addInitScript(([calling, body, quality, flashes]) => {
    // As in profile.mjs: the title is held still from its first moment on, or what lies behind a fight would depend on how long the files took.
    Object.defineProperty(window, '__HON_KIEM__', { configurable: true, set(api) {
      Object.defineProperty(window, '__HON_KIEM__', { value: api, configurable: true });
      const { app, hud } = api, frame = app.frame.bind(app), set = hud.set.bind(hud);
      window.render = frame; app.frame = (...all) => (window.held ? undefined : frame(...all)); hud.set = (patch) => { set(patch); if (patch.screen === 'title') window.held = true; };
    } });
    let lots = 77; Math.random = () => (lots = (lots * 16807) % 2147483647) / 2147483647;
    localStorage.setItem('hon-kiem.calling', calling); localStorage.setItem('hon-kiem.body', body);
    localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, adaptive: false, ...(flashes && { flashes }) } }));
    // Nobody draws but this file.
    window.requestAnimationFrame = ((ask) => (f) => window.still ? 0 : ask.call(window, f))(window.requestAnimationFrame);
  }, [calling, body, quality, flashes]);
  const film = strip.length || ca ? null : spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', out + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = film && new Promise((go) => film.on('close', go));
  await page.exposeFunction('take', async (url, name) => { const b = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'); if (film) { if (!film.stdin.write(b)) await new Promise((go) => film.stdin.once('drain', go)); } else writeFileSync(out + (tag && '.' + tag) + (name ? '.' + name : '') + '.jpg', b); });
  await page.goto(vite.resolvedUrls.local[0] + '?automation&try=tower_classes' + (arg('try', '') && ',' + arg('try', ''))); tick('goto');
  await page.waitForFunction(() => window.__HON_KIEM__?.hud.get().screen === 'title' && window.__HON_KIEM__.app.complete, null, { timeout: 90000 }); tick('san sang');
  const said = await page.evaluate(async ({ strip, calling, only, share, season, crowd, seed, ca, moments }) => {
    const { app, sim, hud } = window.__HON_KIEM__, { state } = sim, { player } = state;
    window.still = true;
    cancelAnimationFrame(app.raf); let lots = 77; Math.random = () => (lots = (lots * 16807) % 2147483647) / 2147483647;
    sim.startRun({ seed, biome: season, calling }); app.start?.();
    // What a season has of its own is fetched as it begins. Once it is there, all begins anew with the same lots.
    for (let i = 0; i < 20; i++) { window.render(1 / 60, true); if (i === 9) await new Promise((go) => setTimeout(go, 2500)); }
    lots = 77; sim.startRun({ seed, biome: season, calling });
    const near = [[1.35, 0.35], [1.15, 1.25]], three = [[1.5, 0.6], [-1.7, 0.4], [0.5, 1.9]], away = [[3.6, 0.6], [4.6, -0.5]];
    const circle = (name, word, family) => [[name, `E · Bày Trận · ${word}`, 2.4, { press: 'e', foes: away, family }], [name + '_f', `F · Khai Trận · ${word}`, 1.8, { press: 'f', foes: away, keep: true, family }], ['g' + name, `E · Bày Trận · ${word}`, 1.1, { press: 'e', foes: away, family }], ['g' + name + '_f', `R · Đại Trận · ${word}`, 3, { press: 'r', foes: away, keep: true, family }]];
    const all = {
      fist: [['q', 'Q · Thốn Lôi', 2.2, { press: 'q', foes: [[2.2, 0.7], [3.3, 1.15], [1.9, 1.7]] }], ['qmiss', 'Q · Thốn Lôi, không trúng ai', 1.8, { press: 'q', foes: [[-2.6, -1.6]] }], ['cuts', 'Ba đấm thường', 2, { hold: 1.25, foes: near }], ['narrow', 'Đấm thường · nhánh dài', 2, { hold: 1.25, form: 'thrust', foes: near }], ['wide', 'Đấm thường · nhánh quét', 2, { hold: 1.25, form: 'whirl', foes: near }], ['quake', 'R · Địa Chấn', 3, { press: 'r', foes: three }],
        ['ward', 'E · Hộ Thể chặn ba đòn, rồi Phát Kình', 2.6, { presses: [[0.1, 'e'], [2, 'e']], blows: [0.5, 0.95, 1.5], foes: [[1.2, 0.5], [1.3, -0.3], [0.9, 1.1], [1.9, 0.3]] }], ['thrust', 'F · Xuyên Tâm', 1.8, { press: 'f', link: 'thunder', foes: [[1.5, 0.5], [2.5, 0.9], [3.5, 1.15]] }], ['push', 'F · Đẩy Sơn', 1.8, { press: 'f', link: 'ward_out', foes: [[1.5, 0.6], [1.9, -0.6], [1.2, 1.9]] }], ['whirl', 'F · Toàn Phong', 1.8, { press: 'f', link: 'quake', foes: [[1.5, 0.6], [-1.6, 0.4], [0.3, -1.8]] }]],
      seal: [...['slash:Phong', 'pierce:Lôi', 'crush:Thạch'].flatMap((w) => { const [fam, word] = w.split(':'); return [['q' + fam, `E · Bày Trận · ${word}`, 1.4, { press: 'e', foes: [[3, 1.1], [4.1, 0.2]], family: fam }], ['q' + fam + '_f', `Q · Điểm Tinh · ${word}`, 3.4, { press: 'q', foes: [[3, 1.1], [4.1, 0.2]], keep: true, family: fam }]]; }), ['cuts', 'Ba nét bút thường', 2, { hold: 1.35, foes: away }], ...circle('wind', 'Phong', 'slash'), ...circle('thunder', 'Lôi', 'pierce'), ...circle('stone', 'Thạch', 'crush')],
      sword: [['q', 'Q · Huyền Nguyệt, bấm lần nữa thì trăng khép', 3, { presses: [[0.1, 'q'], [1.5, 'q']], foes: [[3, 0.9], [4, 0.2], [3.6, 1.7]] }], ['cast', 'E · Phi Kiếm', 1.8, { press: 'e', foes: away }], ['cuts', 'Ba nhát chém', 2, { hold: 1.25, foes: near }], ['narrow', 'Chém · nhánh đâm', 2, { hold: 1.25, form: 'thrust', foes: near }], ['wide', 'Chém · nhánh quét', 2, { hold: 1.25, form: 'whirl', foes: near }], ['wheel', 'R · Kiếm Luân', 3.4, { presses: [[0.12, 'r'], [2, 'r']], heat: true, foes: three }], ['issen', 'Nhất Thiểm', 1.8, { press: 'd', opens: true, foes: [[2.4, 0.8], [3.2, 1.3]] }], ['myriad', 'Vạn Kiếm Quy Tông', 5.6, { press: 'x', intent: true, foes: [[3.3, 1.2], [4.4, 0.2], [3.9, 2]] }]],
    }[calling].filter(([name]) => !only.length || only.some((n) => name === n || name === n + '_f'));
    let at = 0; const RISE = 0.75, PLAY = all.map(([name, word, lasts, a]) => { if (!a.keep) at += RISE; const one = { name, word, at, lasts, a }; at += lasts; return one; }), END = at, now = (t) => PLAY.findLast((one) => t >= one.at - (one.a.keep ? 0 : RISE)), did = new Set(), seen = new Map();
    const [W, H] = strip.length ? [480, 480] : [960, 1080], across = strip.length, sheet = Object.assign(document.createElement('canvas'), { width: W * (across || 1), height: H * (across ? PLAY.length : 1) }), g = sheet.getContext('2d'); g.imageSmoothingQuality = 'high'; g.textAlign = 'center';
    const el = app.renderer.domElement; let of = null, mobs = [], mid = null, before = 0, calls = 0; const whole = {};
    const skipped = (p) => { let gone = 0; for (const one of PLAY) { if (!one.a.keep) gone += RISE; if (one === p) return gone; } };
    sim.debug.setInvulnerable?.(true); state.wave.timer = 1e9; player.autoSlash = false;
    const told = [], drain = sim.drainEvents.bind(sim); sim.drainEvents = (reuse) => { const all = drain(reuse); all.push(...told.splice(0)); return all; };
    let pressed = {}; const step = sim.step.bind(sim); sim.step = (input) => { const { q, e, r, f, d, x, slash, form } = pressed, way = d ? player.facing : form && player.nextCombo === 2 && player.slashFacing + (form === 'whirl' ? Math.PI : 0), far = d ? 1 : 0.12; step({ ...input, moveX: way === false || way === undefined ? 0 : far * Math.sin(way), moveZ: way === false || way === undefined ? 0 : far * Math.cos(way), dash: !!d, dashHeld: false, volleyHeld: false, thrust: !!q, myriad: !!x, slash: !!slash, volley: !!e, wheel: !!r, chain: !!f }); pressed = { slash, form }; };
    for (let i = 0; i < END * 60; i++) {
      const t = i / 60, one = now(t), since = one ? t - one.at : 0;
      if (one && of !== one) {
        of = one; const { a } = one; Object.assign(player, { x: 0, z: 2, px: 0, pz: 2, vx: 0, vz: 0, facing: Math.atan2(a.foes[0][0], a.foes[0][1]), combo: 0 });
        before = -99; if (!a.keep) { state.enemies.length = 0; state.telegraphs.length = 0; state.seal && (state.seal.circle = null); mobs = [...a.foes, ...Array.from({ length: crowd }, (_, k) => [3.2 + 0.7 * (k % 4), 1.5 + 0.8 * Math.floor(k / 4)])].map(([x, z]) => { sim.debug.spawn({ pierce: 'kasa', crush: 'spider' }[a.family] ?? 'husk', x, 2 + z); return state.enemies.at(-1); }); mobs.forEach((m, k) => (m.at = [...a.foes, ...Array.from({ length: crowd }, (_, k) => [3.2 + 0.7 * (k % 4), 1.5 + 0.8 * Math.floor(k / 4)])][k])); }
      }
      for (const m of mobs) Object.assign(m, one?.a.opens ? { hp: 400, maxHp: 400 } : { hp: 1e6, maxHp: 1e6 }, one?.a.awake ? {} : { stun: 1, x: m.at[0], z: 2 + m.at[1], px: m.at[0], pz: 2 + m.at[1], vx: 0, vz: 0 });
      if (i % 20 === 0) await new Promise((go) => setTimeout(go, 0));
      const keys = {};
      if (one) {
        const { a } = one;
        if (a.press && since > 0.1 && !did.has(one.name)) did.add(one.name), (keys[a.press] = true);
        if (a.hold && since > 0.1 && since < 0.1 + a.hold) keys.slash = true;
        // Nobody can hurt him here, so no blow would ever reach his ward. These are told as bearBlow in game/fist.ts tells them.
        for (const when of a.blows ?? []) if (since > when && !did.has(one.name + 'b' + when)) { did.add(one.name + 'b' + when); const w = state.fist.ward; if (w) { w.notches++; w.struck = 0; told.push({ type: 'act', skill: 'ward', stage: 1 + w.notches, x: player.x, z: player.z, toX: player.x, toZ: player.z, facing: player.slashFacing, family: 'crush', count: 0 }); } }
        for (const [when, k] of a.presses ?? []) if (since > when && !did.has(one.name + when)) did.add(one.name + when), (keys[k] = true);
        if (state.fist) Object.assign(state.fist, { blows: 100, thunderLeft: 0, wardLeft: state.fist.ward ? state.fist.wardLeft : 0, ...(a.link && since < 0.3 && { link: { by: a.link, left: 240 } }) });
        if (state.seal) Object.assign(state.seal, { charge: 100, drawLeft: 0, ...(a.family && !state.seal.circle && { family: a.family }) });
        // Which way he holds the stick as the third blow begins decides its form, see formOf in game/forms.ts.
        if (a.form) keys.form = a.form;
        if (a.heat) state.soul.fervor = 1;
        if (a.intent && since < 0.3) Object.assign(state.intent, { charge: 1, ready: true });
        player.moonLeft = calling === 'sword' && !did.has(one.name) ? 0 : player.moonLeft;
        if (a.opens && since < 0.3) for (const m of mobs) Object.assign(m, { anim: 'stagger', animTime: since * 0.8, animDuration: 1.6, trait: m.trait ?? 'shade' });
        if (state.seal && a.press === 'q') state.seal.starLeft = 0;
      }
      pressed = keys;
      window.render(1 / 60, true); calls = Math.max(calls, app.meter?.calls ?? 0);
      if (!one || since < 0) continue;
      const k = `${one.name}: ${player.action}`; seen.set(k, (seen.get(k) ?? 0) + 1);
      const frame = Math.round((since - 0.1) * 60), n = strip.findIndex((s) => frame >= s && before < s); before = ca ? before : frame;
      if (ca) { const list = moments[one.name], n = list.findIndex((s) => frame >= s && before < s); before = frame; if (n < 0) continue;
        const c = (whole[one.name] ??= Object.assign(document.createElement('canvas'), { width: 1440, height: 1620 })), q = c.getContext('2d'), x = (n % 2) * 720, y = (n >> 1) * 405; q.imageSmoothingQuality = 'high'; q.drawImage(el, x, y, 720, 405); q.font = '600 20px Segoe UI, sans-serif'; q.lineWidth = 5; q.strokeStyle = '#000a'; q.fillStyle = '#fff'; q.strokeText('+' + list[n], x + 12, y + 28); q.fillText('+' + list[n], x + 12, y + 28); continue; }
      const h = el.height * share, w = (h * W) / H, v = app.anchors.root.clone(); v.x += 2.1; v.y += 1.2; v.project(app.camera);
      const to = [((v.x + 1) / 2) * el.width, ((1 - v.y) / 2) * el.height]; mid = mid ? mid.map((m, j) => m + (to[j] - m) * 0.2) : to;
      if (strip.length && n < 0) continue;
      const x = strip.length ? n * W : 0, y = strip.length ? PLAY.indexOf(one) * H : 0;
      g.drawImage(el, Math.max(0, Math.min(el.width - w, mid[0] - w / 2)), Math.max(0, Math.min(el.height - h, mid[1] - h / 2)), w, h, x, y, W, H);
      g.font = `600 ${strip.length ? 17 : 34}px Segoe UI, sans-serif`; g.lineWidth = 6; g.strokeStyle = '#000a'; g.fillStyle = '#fff'; const line = strip.length ? `${one.name} ${frame}` : one.word;
      g.strokeText(line, x + W / 2, y + H - (strip.length ? 14 : 48)); g.fillText(line, x + W / 2, y + H - (strip.length ? 14 : 48));
      if (!strip.length) await window.take(sheet.toDataURL('image/jpeg', 0.92));
    }
    for (const [name, c] of Object.entries(whole)) await window.take(c.toDataURL('image/jpeg', 0.93), name);
    if (strip.length) await window.take(sheet.toDataURL('image/jpeg', 0.9));
    return [PLAY.map((p) => `${p.name}@${(p.at - skipped(p)).toFixed(2)}`).join(' '), ...[...seen].map(([k, v]) => k + ' ×' + v), hud.get().screen, 'calls ' + calls];
  }, { strip, calling, only, share, season, crowd, seed, ca, moments: Object.fromEntries(PLAYS.map((n) => [n, framesOf(calling, n, 'thap')])) });
  tick('xong ' + season); film?.stdin.end(); await done; await page.context().close();
  console.log(calling, season, body, said.join('\n  '), bad.slice(0, 5));
  }
} finally { await Promise.race([browser.close().then(() => vite.close()), new Promise((go) => setTimeout(go, 5000))]); }
process.exit(0);
