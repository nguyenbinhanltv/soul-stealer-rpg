/** Open every page of the world menu at every supported size and look for clipped, covered or unreachable controls.
 * One seasoned swordsman in a disposable database. Emulated screens only, no substitute for a phone in the hand. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { setTimeout as wait } from 'node:timers/promises';

const phones = [
  [568, 320],
  [667, 375],
  [740, 360],
  [812, 375],
  [844, 390],
  [896, 414],
  [915, 412],
  [932, 430],
];
const sizes = [...phones, ...phones.map(([w, h]) => [h, w]), [1024, 768], [768, 1024], [1440, 900]];
const pictures = new Set((process.env.HK_PICTURES ?? '568x320,844x390,390x844,1440x900').split(','));
const only = process.env.HK_PAGES?.split(',');
const now = Date.now();
const f = await launch({ features: 'all' });
const problems = [];
try {
  const db = f.db.connection;
  const guest = await f.server.create('Nguyệt Trúc Thanh', { x: -3, z: 75 }, [
    ...['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace', 'seal'],
    ...['slash', 'pierce', 'crush'].flatMap((k) => ['test-' + k, 'master-' + k]),
  ]);
  const h = (await db.query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0].hero;
  const j = h.journey;
  const preset = {
    root: 'focus',
    third: true,
    pair: ['slash', 'crush'],
    weapon: 'sun',
    charm: 'coal',
    spread: true,
    sweep: true,
  };
  Object.assign(h, {
    xp: 219315,
    ash: 123456,
    seals: 12,
    linked: true,
    rootKnown: true,
    owned: ['link', 'sun', 'mist', 'coal', 'pearl', 'anchor', 'form', 'ink', 'dye', 'shrine'],
    mastery: { slash: 12345, pierce: 960, crush: 4210 },
    presets: [preset, { ...preset, weapon: 'mist', charm: 'pearl', pair: ['pierce', 'crush'] }, preset],
    bag: {
      pouch: Array.from({ length: 24 }, (_, i) => ({ source: 's' + i, pattern: i })),
      waiting: [{ source: 'w', pattern: 27 }],
      petals: 9,
    },
  });
  const trial = (steps) => ({ steps: Array(steps).fill('lesson'), stage: 0, at: now, set: 0 });
  Object.assign(j.book, { passed: 3, trials: { bamboo: trial(1), rhythm: trial(2), return: trial(3) } });
  Object.assign(j.story, {
    choices: [0, 1, 0, 1, 0, 1],
    side: [0, 1, 2],
    oath: 'bell',
    marks: 41,
    records: [12, 8, 5, 13],
    lamp: 2,
    pinned: 'work0',
  });
  Object.assign(j.bench, {
    learned: true,
    proof: true,
    skill: [240, 212, 88],
    grades: [3, 3, 2],
    orders: [4, 2, 1],
    supply: Object.fromEntries(
      ['reed', 'ore', 'blank', 'reins', 'frame', 'seat', 'silver', 'gem', 'chime', 'spare', 'inscription', 'mold'].map(
        (k) => [k, { free: 12, bound: 34 }],
      ),
    ),
    items: ['sun', 'mist', 'pearl', 'coal'].map((k) => ({
      id: k,
      model: k,
      level: 9,
      revision: 9,
      guarded: true,
      bound: true,
      lines: ['plain', 'plain'],
    })),
  });
  Object.assign(j.arts, {
    lessons: { body: 3, breath: 5, ward: 3 },
    alternate: ['body', 'breath', 'ward'],
    bonds: ['slash'],
    situations: { body: 1 },
  });
  Object.assign(j.stable, { owned: ['horse', 'deer', 'bird', 'fox'], mount: 'horse', pet: 'bird', footsteps: true });
  Object.assign(j.heritage, { keeps: [0, 1, 2, 3], display: 1, returned: now });
  Object.assign(j.wallet, {
    coins: 987654,
    cosmetics: [0, 1, 2, 3],
    history: Array.from({ length: 24 }, (_, i) => ({
      id: 'receipt-' + i,
      at: now,
      note: 'Bán Bản khắc · +94321 đồng · phí 4965',
    })),
  });
  j.merits = {
    v: 1,
    focus: 'pierce',
    spare: { preset },
    won: [3, 1, 2],
    goals: [...Array.from({ length: 5 }, () => ({ path: 'dock', from: 0, done: 1 })), { path: 'hunt', from: 17000 }],
    pages: Array.from({ length: 24 }, (_, i) => ({ mark: 36 - i, verse: i % 9, at: now, preset })),
  };
  await db.query('UPDATE world_character SET hero=$1 WHERE id=$2', [h, guest.id]);
  await db.query(
    "INSERT INTO world_identity(issuer,subject,owner,created) VALUES('fixture',$1,$2,now()-interval '9 days')",
    [guest.id, guest.id],
  );
  const other = { id: '00000000-0000-4000-8000-000000000001', name: 'Hoài Sơn Bạch Vân' };
  const guild = (i) => ({
    id: '00000000-0000-4000-8000-' + String(i + 10).padStart(12, '0'),
    name: 'Hội Đèn Trúc Lâm ' + i,
    crest: i % 4,
    owner: other.id,
    active: now,
    members: Array.from({ length: 24 }, (_, k) => ({
      id: other.id.slice(0, -2) + String(k + 10),
      name: 'Thành viên ' + k,
      rank: 1,
      since: now,
      points: 9,
    })),
    requests: [],
    invited: [],
    log: [],
    message: 0,
    points: 0,
    stage: 1,
    flags: 0,
  });
  const sale = (i) => ({
    id: '00000000-0000-4000-9000-' + String(i).padStart(12, '0'),
    seller: other,
    format: i % 2 ? 'bid' : 'buy',
    good: 'inscription',
    n: 99,
    price: 1000000 - i,
    opens: now,
    expires: now + 80000000,
    revision: 1,
  });
  await db.query('UPDATE world_hall SET state=$1', [
    {
      guilds: Array.from({ length: 40 }, (_, i) => guild(i)),
      cases: [],
      exchange: { issued: 987654, fees: 0, deals: [], sales: Array.from({ length: 30 }, (_, i) => sale(i)) },
    },
  ]);

  const p = await f.play(guest, { touch: true, width: 844, height: 390 });
  const { page } = p;
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  const inspect = (hud) =>
    page.evaluate((hud) => {
      const bad = [],
        box = (e) => e.getBoundingClientRect(),
        name = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 40);
      const seen = (e) => {
        const b = box(e),
          s = getComputedStyle(e);
        return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0';
      };
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page scrolls sideways');
      if (hud) {
        const parts = ['.hud__status', '.quick', '.vitals', '.fan ol', '.stick__base', '.touch__buttons', '.world-actions'];
        const all = parts.flatMap((q) => [...document.querySelectorAll('.world ' + q)].filter(seen).map((e) => [q, box(e)]));
        for (const [q, b] of all)
          if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
            bad.push(q + ' leaves the screen');
        for (let i = 0; i < all.length; i++)
          for (let k = i + 1; k < all.length; k++) {
            const [a, x] = all[i],
              [b, y] = all[k];
            const w = Math.min(x.right, y.right) - Math.max(x.left, y.left),
              v = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
            if (w > 3 && v > 3) bad.push(a + ' covers ' + b + ' by ' + Math.round(w) + '×' + Math.round(v));
          }
        // The joystick answers on the whole left half, so a control must win at its edges as well as in its middle.
        const taps = '.touch__buttons button, .quick button, .world-actions button, .rank__name, .world-track';
        for (const e of document.querySelectorAll(taps))
          if (seen(e)) {
            const b = box(e);
            const lost = [0.1, 0.3, 0.5, 0.7, 0.9].filter(
              (k) => !e.contains(document.elementFromPoint(b.x + b.width * k, b.y + b.height / 2)),
            );
            if (lost.length) bad.push(name(e) + ' loses the tap at ' + lost.map((k) => k * 100 + '%').join(' '));
          }
        return bad;
      }
      const sheet = document.querySelector('.world-panel'),
        list = sheet.querySelector('.settings__list'),
        frame = box(list);
      if (list.scrollWidth > list.clientWidth + 2)
        bad.push('list scrolls sideways by ' + (list.scrollWidth - list.clientWidth));
      for (const e of list.querySelectorAll('button, p, h3, input, span')) {
        if (!seen(e)) continue;
        const b = box(e);
        // The tap area may reach past the column. What is written may not.
        const text = document.createRange();
        text.selectNodeContents(e);
        const t = text.getBoundingClientRect();
        if (t.width && (t.left < frame.left - 3 || t.right > frame.right + 3))
          bad.push(e.tagName + ' ' + name(e) + ' is cut off');
        if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden')
          bad.push(name(e) + ' is clipped');
        if (e.tagName === 'BUTTON' && b.height < 32) bad.push(name(e) + ' is only ' + Math.round(b.height) + ' px high');
      }
      const close = sheet.querySelector('.settings__foot button'),
        c = box(close);
      if (c.left < 0 || c.top < 0 || c.right > innerWidth || c.bottom > innerHeight)
        bad.push('the close button leaves the screen');
      if (!close.contains(document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2)))
        bad.push('the close button is covered');
      if (frame.height < 120) bad.push('only ' + Math.round(frame.height) + ' px left to read');
      return bad;
    }, hud);
  const look = async (label, hud = false) => {
    if (only && !only.includes(label)) return;
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((r) => setTimeout(r, 60)));
      for (const issue of new Set(await inspect(hud))) problems.push(label + ' ' + width + 'x' + height + ' · ' + issue);
      if (pictures.has(width + 'x' + height)) await p.shot('page-' + label + '-' + width);
    }
    await page.setViewportSize({ width: 844, height: 390 });
    console.log('Looked at', label);
  };
  const panel = page.locator('.world-panel');
  const press = (name) => panel.getByRole('button', { name, exact: true }).first().click();
  const shut = async () => {
    while (await panel.isVisible()) {
      await panel.locator('.settings__foot button').click();
      await wait(120);
    }
  };
  const tabs = async (label, names) => {
    for (const [i, name] of names.entries()) {
      await panel.locator('.choice').first().getByRole('button', { name, exact: true }).click();
      await look(label + '-' + (i + 1));
    }
  };
  await look('hud', true);
  const journal = async (name) => {
    await page.locator('.rank__name').click();
    if (name) await press(name);
  };
  const party = async (name) => {
    await page.getByRole('button', { name: 'Đồng hành', exact: true }).click();
    if (name) await press(name);
  };
  await journal();
  await look('journal');
  await tabs('journal', ['Nhật ký', 'Khôi phục']);
  await shut();
  for (const [label, name, names] of [
    ['plan', 'Việc kế', ['60 phút']],
    ['realm', 'Võ cảnh'],
    ['story', 'Theo đuổi', ['Chuyện bến', 'Việc lặp', 'Hồi tưởng']],
    ['memories', 'Hồi tưởng'],
    ['hunt', 'Tự săn'],
    ['stable', 'Thú', ['Thú cưỡi', 'Bạn đường']],
  ]) {
    await journal(name);
    if (names) await tabs(label, names);
    else await look(label);
    await shut();
  }
  await journal('Võ cảnh');
  await press('Dấu ghi công');
  await tabs('merits', ['Mục tiêu', 'Tự luyện', 'Trang ghi', 'Nét dấu']);
  await shut();
  await page.getByRole('button', { name: 'Kiếm phổ', exact: true }).click();
  await tabs('forge', ['Kiếm kỹ', 'Trang bị', 'Phi kiếm', 'Kho bến', 'Nét mực']);
  await shut();
  await page.getByRole('button', { name: 'Bản đồ', exact: true }).first().click();
  await look('map');
  await shut();
  await party();
  await look('party');
  await shut();
  for (const [label, name, names] of [
    ['market', 'Chợ bến', ['Đơn thợ', 'Mua', 'Bán', 'Trao tay', 'Sổ ví']],
    ['community', 'Nhà đèn', ['Bang hội', 'Quanh đây', 'Riêng tư']],
    ['runs', 'Tìm nhóm'],
    ['teaching', 'Truyền dạy'],
    ['versus', 'Tranh đèn'],
  ]) {
    await party(name);
    await panel.locator('.choice').first().waitFor();
    if (names) await tabs(label, names);
    else await look(label);
    await shut();
  }
  await until(() => p.self, 'lost the swordsman');
  if (problems.length) console.error(problems.join('\n'));
  assert.equal(problems.length, 0, problems.length + ' layout problems');
  console.log('Every page fits ' + sizes.length + ' emulated screens');
} finally {
  await f.stop();
}
