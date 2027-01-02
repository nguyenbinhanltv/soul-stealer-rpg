/** Films or pictures blows and skills one after another, with a flag or without:
 *   node scripts/verify/vfx/mo.mjs OUT sword|fist|seal male|female [--try shine] [--only cuts,quake] [--strip 4,8,12] [--quality high] [--port 5710] [--set flashes=soft]
 * --strip: a sheet OUT.jpg with so many frames after each key instead of a film OUT.mp4
 * --ca: whole frames at the moments of nhip.mjs, one sheet for each play and each of --bien spring-male,snow-female, as chup.mjs asks for them */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { modules } from '../world-motion-stage.mjs';
import { framesOf } from './nhip.mjs';
let tag = '';
const [out, calling, first, ...rest] = process.argv.slice(2), arg = (n, d) => (rest.includes('--' + n) ? rest[rest.indexOf('--' + n) + 1] : d);
const strip = arg('strip', '').split(',').filter(Boolean).map(Number), port = +arg('port', 5710), only = arg('only', '').split(',').filter(Boolean), quality = arg('quality', 'high'), share = +arg('share', 0.66), foe = arg('foe', 'husk') , ca = rest.includes('--ca');
const set = Object.fromEntries(arg('set', '').split(',').filter(Boolean).map((p) => p.split('=')));
const crypto = { name: 'crypto-in-a-page', enforce: 'pre', resolveId: (id, _, { ssr }) => (id === 'node:crypto' && !ssr ? '\0crypto' : null), load: (id) => (id === '\0crypto' ? `export const randomUUID = () => crypto.randomUUID(), randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n)), randomInt = (a, b) => Math.floor(a + Math.random() * (b - a)), createHash = () => { throw new Error('none'); };` : null) };
const T0 = Date.now(), tick = (t) => process.env.GIO && console.log('giờ', t, ((Date.now() - T0) / 1000).toFixed(1));
process.env.BOARD_FILE = ':memory:';
const vite = await createServer({ logLevel: 'error', cacheDir: 'node_modules/.vite-vfx-' + port, plugins: [crypto], server: { host: '127.0.0.1', port, watch: null, hmr: false, ws: false } });
await vite.listen(); tick('vite');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'] });
const bad = [], PLAYS = 'q qfade qmiss cuts cuts2 narrow wide cast wheel issen myriad quake ward out thrust push whirl wind wind_f thunder thunder_f stone stone_f gwind gwind_f gthunder gthunder_f gstone gstone_f gboth gboth_f qslash qslash_f qpierce qpierce_f qcrush qcrush_f'.split(' ');
try {
  const [width, height] = ca ? [1920, 1080] : strip.length ? [1600, 900] : [2560, 1440];
  const page = await (await browser.newContext({ viewport: { width, height }, locale: 'vi-VN' })).newPage();
  page.setDefaultTimeout(180000);
  process.env.GIO && page.on('console', (m) => /^(view|dau|cuoi)/.test(m.text()) && tick(m.text())); page.on('pageerror', (e) => (bad.push(e.message), bad.length < 4 && console.log('Page:', e.message.slice(0, 300))));
  page.on('console', (m) => m.type() === 'error' && /shader|WebGL|Three/i.test(m.text()) && bad.push(m.text().slice(0, 300)));
  await page.addInitScript(() => { const now = performance.now.bind(performance); performance.now = () => window.clock ?? now(); let lots = 77; Math.random = () => (lots = (lots * 16807) % 2147483647) / 2147483647; });
  await page.route('**/stage?automation*', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>*{margin:0}#host{position:fixed;inset:0}#host canvas{position:absolute;inset:0;width:100%;height:100%}</style><div id=host></div>' }));
  const film = strip.length || ca ? null : spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', out + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = film && new Promise((go) => film.on('close', go));
  await page.exposeFunction('take', async (url, name) => { const b = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'); if (film) { if (!film.stdin.write(b)) await new Promise((go) => film.stdin.once('drain', go)); } else writeFileSync(out + (tag && '.' + tag) + (name ? '.' + name : '') + '.jpg', b); });
  await page.goto(vite.resolvedUrls.local[0] + 'stage?automation&try=' + arg('try', '')); tick('goto');
  for (const [ground, body] of (arg('bien', '') || `${arg('ground', 'spring')}-${first}`).split(',').map((v) => v.split('-'))) {
  tag = arg('bien', '') && `${ground}-${body}`;
  const said = await page.evaluate(async ({ modules, strip, calling, body, only, quality, set, share, foe, ground, ca, moments }) => {
    const load = (file) => import(file);
    const kept = (window.kept ??= await (async () => {
    const { gather, Stage } = await load('/scripts/verify/world-motion-stage.mjs');
    const [{ WorldView }, { LoadedAssets }, { settingsOf }] = await Promise.all(['src/render/worldView', 'src/render/assets', 'src/engine/settings'].map((f) => load('/' + f + '.ts')));
    if (set.off) { const gone = set.off.split('+'); delete set.off; for (const [f, c] of [['glints', 'Glints'], ['walls', 'Walls'], ['marks', 'Marks'], ['arcs', 'Arcs']]) { const own = (await load(`/src/render/vfx/${f}.ts`))[c]?.prototype, add = own?.add; if (add) own.add = function (...a) { if (gone.includes(a[0]) || gone.includes(f)) { const o = add.apply(this, a); setTimeout(() => {}, 0); Object.assign(o, { life: 1e-6 }); return o; } return add.apply(this, a); }; } if (gone.includes('env')) { const own = (await load('/src/render/environment.ts')).Environment?.prototype; if (own?.flash) own.flash = () => {}; } }
    const never = new AbortController().signal, assets = await LoadedAssets.load('/', () => {}, never);
    await assets.loadLate(never, () => {}, (await load('/src/render/figures.ts')).FIGURES.filter((n) => !assets.has(n)));
    const view = await WorldView.start(document.getElementById('host'), assets, never, () => {}, settingsOf({ quality, adaptive: false, looks: true, weather: false, ...set }, { quality, calm: false }));
    console.log('view', performance.now() | 0); const M = await gather(load, { ...modules, slotKeys: 'src/world/protocol', features: 'src/world/journey', camps: 'src/world/shore', winterCamps: 'src/world/shore' });
    return { Stage, view, M }; })());
    const { Stage, view, M } = kept; view.actors.forEach((a) => view.remove(a)); view.actors.clear(); view.restart(); view.motion.reset();
    const paint = { receive: (link, now) => ((window.clock = now), view.receive(link.frame, link.actors.get('me'), [...link.actors.values()])), press: (seq, data, now, link) => view.motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()), draw: (link, dt, stick, now) => ((window.clock = now), view.draw(link, dt, stick, '')) };
    const world = { ...M, unlock: (hero) => { hero.body = body; M.unlock(hero, M.features, 0); } };
    const { q, e, r, f } = M.slotKeys, { slash } = M.key, near = [[1.35, 0.35], [1.15, 1.25]], three = [[1.5, 0.6], [-1.7, 0.4], [0.5, 1.9]], away = [[3.3, 1.2], [4.4, 0.2]];
    const circle = (name, word, pair) => [[name, `Bày Trận · ${word}`, 3.3, { keys: e, needs: { charge: 100 }, pair, foes: away }], [name + '_f', `Khai Trận · ${word}`, 1.9, { keys: f, pair, foes: away, keep: true }]];
    const great = (name, word, pair) => [[name, `Bày Trận · ${word}`, 1.3, { keys: e, needs: { charge: 100 }, pair, foes: away }], [name + '_f', `R · Đại Trận · ${word}`, 3.2, { keys: r, pair, foes: away, keep: true }]];
    // Name, what is written, how long, what he does.
    const all = {
      fist: [['q', 'Q · Thốn Lôi', 2.4, { keys: q, foes: [[2.6, 0.9], [3.1, 1.9], [-1.2, 1.2]] }], ['qmiss', 'Q · Thốn Lôi, không trúng ai', 2, { keys: q, foes: [[-2.4, -1.5]] }], ['cuts', 'Ba đấm thường', 2, { hold: 1.25, form: 'crush', foes: near }], ['narrow', 'Đấm thường · nhánh dài', 2, { hold: 1.25, form: 'pierce', foes: near }], ['wide', 'Đấm thường · nhánh quét', 2, { hold: 1.25, form: 'slash', foes: near }], ['quake', 'R · Địa Chấn', 3.3, { keys: r, foes: three }], ['warned', 'Cạnh đòn báo trước của địch', 2, { hold: 1.25, form: 'crush', foes: near, warns: true }],
        ['ward', 'E · Hộ Thể chặn ba đòn, rồi Phát Kình', 2.7, { presses: [[0.12, e], [1.45, e]], blows: [0.5, 0.8, 1.1], foes: [[1.5, 0.7], [2.2, -0.2], [0.9, 2.1]] }], ['out', 'E · Phát Kình khi chưa chặn đòn nào', 1.6, { presses: [[0.12, e], [0.5, e]], foes: [[1.5, 0.7], [2.1, 0.1]] }],
        ['thrust', 'F · Xuyên Tâm', 1.9, { keys: f, link: 'rush', foes: [[1.5, 0.5], [2.5, 0.9], [3.5, 1.15]] }], ['push', 'F · Đẩy Sơn', 1.9, { keys: f, link: 'ward_out', foes: [[1.5, 0.6], [1.9, -0.6], [1.2, 1.9]] }], ['whirl', 'F · Toàn Phong', 1.9, { keys: f, link: 'quake', foes: [[1.5, 0.6], [-1.6, 0.4], [0.3, -1.8], [0.2, 1.9]] }]],
      seal: [['q', 'Q · Điểm Tinh, chưa có trận', 2.6, { keys: q, pair: ['slash', 'slash'], foes: away }], ...['slash:Phong', 'pierce:Lôi', 'crush:Thạch'].flatMap((w) => { const [fam, word] = w.split(':'); return [['q' + fam, `E · Bày Trận · ${word}`, 1.4, { keys: e, needs: { charge: 100 }, pair: [fam, fam], foes: [[3, 1.1], [4.1, 0.2]] }], ['q' + fam + '_f', `Q · Điểm Tinh nối trận · ${word}`, 4.2, { keys: q, pair: [fam, fam], foes: [[3, 1.1], [4.1, 0.2]], keep: true }]]; }), ['cuts', 'Ba nét bút · Lôi, Thạch', 2, { hold: 1.35, form: 'crush', pair: ['pierce', 'crush'], foes: away }], ['cuts2', 'Ba nét bút · Phong, Lôi', 2, { hold: 1.35, form: 'crush', pair: ['slash', 'pierce'], foes: away }], ...circle('wind', 'Phong', ['slash', 'slash']), ...circle('thunder', 'Lôi', ['pierce', 'pierce']), ...circle('stone', 'Thạch', ['crush', 'crush']), ...great('gwind', 'Phong', ['slash', 'slash']), ...great('gthunder', 'Lôi', ['pierce', 'pierce']), ...great('gstone', 'Thạch', ['crush', 'crush']), ...great('gboth', 'Phong và Lôi', ['slash', 'pierce'])],
      sword: [['q', 'Q · Huyền Nguyệt, rồi Khép Nguyệt', 3.4, { presses: [[0.12, q], [1.7, q]], foes: [[2.9, 1.9], [3.9, 1.3], [-1.5, 0.8]] }], ['qfade', 'Q · Huyền Nguyệt, để tự tàn', 5.4, { keys: q, foes: [[2.9, 1.9], [3.9, 1.3]] }], ['cuts', 'Ba nhát chém', 2, { hold: 1.25, form: 'crush', foes: near }], ['narrow', 'Chém · nhánh đâm', 2, { hold: 1.25, form: 'pierce', foes: near }], ['wide', 'Chém · nhánh quét', 2, { hold: 1.25, form: 'slash', foes: near }], ['cast', 'E · Phi Kiếm', 1.8, { keys: e, foes: away }], ['wheel', 'R · Kiếm Luân', 3.4, { presses: [[0.12, r], [2, r]], needs: { heat: 100, intent: 0 }, foes: three }], ['issen', 'F · Nhất Thiểm', 1.8, { keys: f, opens: true, foes: [[2.4, 0.8], [3.2, 1.3]] }], ['myriad', 'R · Vạn Kiếm Quy Tông', 5.6, { keys: r, needs: { intent: 100 }, foes: [[3.3, 1.2], [4.4, 0.2], [3.9, 2]] }]],
    }[calling].filter(([name]) => !only.length || only.some((n) => name === n || name === n + '_f'));
    let at = 2; const PLAY = all.map(([name, word, lasts, a]) => { const one = { name, word, at, lasts, a }; at += lasts; return one; }), END = at;
    // The pictures it draws with are fetched for the first who needs them, so one of everything goes before it.
    const now = (t) => PLAY.findLast((one) => t >= one.at), done = new Set(); let mobs = [], home = null, of = null;
    const stage = new Stage({ ...world, Zone: class { constructor(_, epoch, preview) { return new M.Zone(ground === 'snow' ? 'lake' : 'shore', epoch, preview); } } }, paint, {
      callings: [calling], home: ground === 'snow' ? { x: M.winterCamps[1].x, z: M.winterCamps[1].z } : ground === 'camp' ? { x: M.camps[2].x, z: M.camps[2].z } : { x: 0, z: 40 }, delay: 40,
      script(t) {
        if (t > 0.5 && t < 0.9 && !done.has('warm')) return done.add('warm'), { keys: calling === 'seal' ? e : q, x: 0, z: 0 };
        const one = now(t); if (!one) return { keys: 0, x: 0, z: 0 };
        const since = t - one.at, k = one.a.keys && since > 0.12 && !done.has(one.name) ? (done.add(one.name), one.a.keys) : one.a.hold && since > 0.12 && since < 0.12 + one.a.hold && since % 0.16 < 0.08 ? slash : 0;
        const nth = one.a.presses?.findLastIndex(([when]) => since > when) ?? -1, id = one.name + nth;
        if (nth >= 0 && !done.has(id)) return done.add(id), { keys: one.a.presses[nth][1], x: 0, z: 0 };
        return { keys: k, x: 0, z: 0 };
      },
      turned(zone, p, t) {
        home ??= { x: p.x - (ground === 'spring' ? 24 : 14), z: p.z + 2 }; const one = now(t);
        if (one && of !== one) {
          of = one; p.combo = 0; const { a } = one; Object.assign(p, home, { face: Math.atan2(a.foes[0][0], a.foes[0][1]) });
          if (!a.keep) { mobs.forEach((m) => zone.mobs.delete(m.id)); mobs = a.foes.map(([x, z]) => Object.assign(zone.spawn(foe, { x: p.x + x, z: p.z + z }), { hp: 99999, max: 99999, spot: { x: p.x + x, z: p.z + z } })); }
        }
        mobs.forEach((m, k) => Object.assign(m, { next: zone.t + 9999, hp: m.max }, m.spot, one?.a.warns && k === 1 ? { target: p.id, warn: zone.t + 30, radius: 1.6, face: Math.atan2(p.x - m.x, p.z - m.z) } : { warn: 0 }));
        p.rests = {}; p.immune = zone.t + 9999;
        if (p.craft && one?.a.link && t < one.at + 0.3) p.craft.link = { by: one.a.link, until: zone.t + 240, family: 'pierce' };
        for (const when of one?.a.blows ?? []) if (t > one.at + when && !done.has(one.name + when)) { done.add(one.name + when); const w = p.craft.ward; if (w) { w.notches++; zone.animate(p, 'ward_hit', 14); zone.act(p, 'ward', w.began, 1 + w.notches, p, undefined, 'pierce'); } }
        if (!one) return;
        const { a } = one, preset = p.hero.presets[p.hero.active];
        if (a.pair) preset.pair = a.pair;
        if (a.form) { const own = p.hero.owned.filter((n) => n !== 'form'); p.hero.owned = a.form === 'crush' ? own : [...own, 'form']; preset.sweep = a.form === 'slash'; }
        if (a.opens) for (const m of mobs) zone.stances.of(m).open = zone.t + 90;
        if (p.craft) { p.cast = 0; if (a.needs && t < one.at + 0.2) Object.assign(p.craft, a.needs); if (calling === 'fist') p.craft.blows = 100; if (calling === 'seal') p.craft.charge = 100; }
      },
    });
    const [W, H] = strip.length ? [480, 480] : [960, 1080], across = strip.length, sheet = Object.assign(document.createElement('canvas'), { width: W * (across || 1), height: H * (across ? PLAY.length : 1) }), g = sheet.getContext('2d'), seen = new Map();
    g.imageSmoothingQuality = 'high'; g.textAlign = 'center'; let mid = null, before = 0; const whole = {}; console.log('dau');
    for (let i = 0; i < END * 60; i++) {
      if (i % 30 === 0) await new Promise((go) => setTimeout(go, i === 90 ? 1500 : 0));
      stage.step(1 / 60);
      const t = stage.second, me = view.actors.get('me'), one = now(t);
      if (!one || !me) continue;
      const k = `${one.name}: ${me.actor.last}`; seen.set(k, (seen.get(k) ?? 0) + 1);
      const frame = Math.round((t - one.at - 0.12) * 60), n = strip.findIndex((s) => frame >= s && before < s); before = ca ? before : frame;
      const el = view.canvas.domElement;
      if (ca) { const list = moments[one.name], n = list.findIndex((s) => frame >= s && before < s); before = frame; if (n < 0) continue;
        const c = (whole[one.name] ??= Object.assign(document.createElement('canvas'), { width: 1440, height: 1620 })), q = c.getContext('2d'), x = (n % 2) * 720, y = (n >> 1) * 405; q.imageSmoothingQuality = 'high'; q.drawImage(el, x, y, 720, 405); q.font = '600 20px Segoe UI, sans-serif'; q.lineWidth = 5; q.strokeStyle = '#000a'; q.fillStyle = '#fff'; q.strokeText('+' + list[n], x + 12, y + 28); q.fillText('+' + list[n], x + 12, y + 28); continue; }
      const h = el.height * (/^(q|cast|wheel|issen|myriad|wind|thunder|stone|gwind|gthunder|gstone|gboth|ward|out|thrust|push|whirl)/.test(one.name) ? Math.max(share, 0.8) : share), w = (h * W) / H;
      const v = me.root.position.clone(), aside = one.a.foes === away ? 2.05 : 0.6; v.x += aside; v.z += 0.4; v.y += one.a.foes === away || one.name === 'quake' ? 1.5 : 0.9; v.project(view.camera);
      const to = [((v.x + 1) / 2) * el.width, ((1 - v.y) / 2) * el.height]; mid = mid ? mid.map((m, j) => m + (to[j] - m) * 0.2) : to;
      if (strip.length && n < 0) continue;
      const x = strip.length ? n * W : 0, y = strip.length ? PLAY.indexOf(one) * H : 0, cut = [Math.max(0, Math.min(el.width - w, mid[0] - w / 2)), Math.max(0, Math.min(el.height - h, mid[1] - h / 2)), w, h, x, y, W, H];
      g.drawImage(el, ...cut); const s = view.hud.width / el.width; g.drawImage(view.hud, cut[0] * s, cut[1] * s, w * s, h * s, x, y, W, H);
      g.font = `600 ${strip.length ? 17 : 34}px Segoe UI, sans-serif`; g.lineWidth = 6; g.strokeStyle = '#000a'; g.fillStyle = '#fff'; const line = strip.length ? `${one.name} ${frame}` : one.word;
      g.strokeText(line, x + W / 2, y + H - (strip.length ? 14 : 48)); g.fillText(line, x + W / 2, y + H - (strip.length ? 14 : 48));
      if (!strip.length) await window.take(sheet.toDataURL('image/jpeg', 0.92));
    }
    for (const [name, c] of Object.entries(whole)) await window.take(c.toDataURL('image/jpeg', 0.93), name);
    if (strip.length) await window.take(sheet.toDataURL('image/jpeg', 0.9));
    stage.close();
    return [PLAY.map((p) => `${p.name}@${(p.at - 2).toFixed(2)}`).join(' '), ...[...seen].map(([k, v]) => k + ' ×' + v)];
  }, { modules, strip, calling, body, only, quality, set, share, foe, ground, ca, moments: Object.fromEntries(PLAYS.map((n) => [n, framesOf(calling, n)])) });
  tick('xong ' + ground); film?.stdin.end(); await done;
  console.log(calling, ground, body, said.join('\n  '), bad.slice(0, 5));
  }
} finally { await Promise.race([browser.close().then(() => vite.close()), new Promise((go) => setTimeout(go, 5000))]); }
process.exit(0);
