/** Open every page of the world menu at every supported size and look for clipped, covered or unreachable controls,
 * then play what a page has to do: go back, lock, refuse, take a question back, keep what was typed, change a setting.
 * Every part has its own swordsman and window, side by side in one browser. HK_PARTS picks some of them, HK_PAGES
 * some of the pages. Emulated screens only, no substitute for a phone in the hand. */
import assert from 'node:assert/strict';
import { approved, launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { inspect } from './world-inspect.mjs';
import { places } from '../../src/world/shore.ts';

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
const sizes = [...phones, ...phones.map(([w, h]) => [h, w]), [1024, 768], [768, 1024], [1100, 680], [1440, 900]];
/** The tightest of each kind, for the passes that come on top. */
const few = [
  [568, 320],
  [844, 390],
  [390, 844],
  [1100, 680],
];
const pictures = new Set(process.env.HK_PICTURES?.split(',') ?? approved.map((size) => size.join('x')));
const only = process.env.HK_PAGES?.split(',');
const now = Date.now();
const f = await launch({ features: 'all' });
const problems = [];
const db = f.db.connection;
/** The parts share one connection to the database, and that takes one question at a time. */
let queue = Promise.resolve();
const inTurn = (job) => (queue = queue.then(job, job));
/** Somebody who has seen most of it, with the widest numbers and names there are. */
const seasoned = (name, place = { x: -3, z: 75 }) => inTurn(() => veteran(name, place));
async function veteran(name, place) {
  const guest = await f.server.create(name, place, [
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
      pouch: Array.from({ length: 23 }, (_, i) => ({ source: 's' + i, pattern: i })),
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
  j.hunt.known = [0, 1, 2, 3];
  Object.assign(j.wallet, {
    coins: 1987654,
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
  // The market stops when a single coin is not accounted for.
  await db.query(
    `UPDATE world_hall SET state=jsonb_set(state,'{exchange,issued}',
      to_jsonb((state#>>'{exchange,issued}')::bigint + $1::bigint)) WHERE state ? 'exchange'`,
    [j.wallet.coins],
  );
  await db.query(
    "INSERT INTO world_identity(issuer,subject,owner,created) VALUES('fixture',$1,$2,now()-interval '9 days')",
    [guest.id, guest.id],
  );
  return guest;
}
/** Somebody halfway: he may do most things, has nothing to pay them with, and the rest is still ahead of him. */
const halfway = (name, place) =>
  inTurn(async () => {
    const guest = await f.server.create(name, place, [
      ...['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'test-slash'],
    ]);
    const { hero: h } = (await db.query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0];
    const j = h.journey;
    const change = { xp: 12800, ash: 3, seals: 0, linked: true, rootKnown: true, owned: ['link', 'sun', 'coal'] };
    Object.assign(h, change, { mastery: { slash: 200, pierce: 30, crush: 0 } });
    Object.assign(h.presets[h.active], { root: 'focus', weapon: 'sun', charm: 'coal' });
    j.book.passed = 1;
    Object.assign(j.bench, {
      ...{ learned: true, proof: true, skill: [30, 5, 0], grades: [1, 0, 0] },
      items: ['sun', 'coal'].map((k) => ({
        ...{ id: k, model: k, level: 2, revision: 2, bound: true },
        lines: ['plain', 'plain'],
      })),
    });
    j.arts.lessons = { body: 1, breath: 0, ward: 0 };
    j.wallet.coins = 5;
    await db.query('UPDATE world_character SET hero=$1 WHERE id=$2', [h, guest.id]);
    await db.query(
      `UPDATE world_hall SET state=jsonb_set(state,'{exchange,issued}',
        to_jsonb((state#>>'{exchange,issued}')::bigint + 5)) WHERE state ? 'exchange'`,
    );
    await db.query(
      "INSERT INTO world_identity(issuer,subject,owner,created) VALUES('fixture',$1,$2,now()-interval '9 days')",
      [guest.id, guest.id],
    );
    return guest;
  });
async function stalls() {
  const { id, name } = await seasoned('Hoài Sơn Bạch Vân'),
    other = { id, name };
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
    format: i < 3 ? (i ? 'bid' : 'buy') : i % 2 ? 'bid' : 'buy',
    good: 'inscription',
    // The cheapest come first: one lot to buy and two to bid for, whose prices leave room to type another.
    n: i < 3 ? 2 : 99,
    price: i < 3 ? 40 + i * 30 : 1000000 - i,
    opens: now,
    expires: now + 80000000,
    revision: 1,
  });
  await db.query('UPDATE world_hall SET state=$1', [
    {
      guilds: Array.from({ length: 40 }, (_, i) => guild(i)),
      cases: [],
      exchange: { issued: 1987654, fees: 0, deals: [], sales: Array.from({ length: 30 }, (_, i) => sale(i)) },
    },
  ]);
}
const names = (e) => ({ name: e, exact: true });
/** A window of its own for one swordsman, with the words and moves that the parts share. */
async function visit(guest, options = {}) {
  const p = await f.play(guest, { touch: true, width: 844, height: 390, ...options });
  const { page } = p,
    panel = page.locator('.world-panel');
  // A phone that plays is in full screen, and that window cannot be given another size.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  const t = {
    p,
    page,
    panel,
    /** Extra passes look at fewer sizes, and may prepare the page at each of them. */
    screens: sizes,
    pass: '',
    shape: async () => {},
    size: (width, height) => page.setViewportSize({ width, height }),
    /** Two frames for the layout, then whatever fades in, but not what goes on for as long as a page is open. */
    settle: () =>
      page.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const fades = [...document.querySelectorAll('.world-panel, .touch')]
          .flatMap((e) => e.getAnimations({ subtree: true }))
          .filter((a) => a.effect.getComputedTiming().endTime <= 1000);
        await Promise.race([
          Promise.allSettled(fades.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
      }),
    async look(name, hud = false) {
      const label = t.pass + name;
      if (only && !only.includes(label)) return;
      for (const [width, height] of t.screens) {
        await t.size(width, height);
        await t.settle();
        await t.shape();
        const at = label + ' ' + width + 'x' + height + ' · ';
        for (const issue of new Set(await page.evaluate(inspect, hud))) problems.push(at + issue);
        if (pictures.has(width + 'x' + height)) await p.shot('page-' + label + '-' + width);
      }
      await t.size(844, 390);
      console.log('Looked at', label);
    },
    button: (name) => page.getByRole('button', names(name)).first(),
    press: (name) => panel.getByRole('button', names(name)).first().click(),
    async shut() {
      while (await panel.isVisible()) {
        await panel.locator('.settings__foot button').click();
        // The last page fades out, and one on the way back stays.
        await panel.waitFor({ state: 'detached', timeout: 700 }).catch(() => {});
      }
    },
    choose: (name) => panel.locator('.choice').first().getByRole('button', names(name)).click(),
    async tabs(label, list) {
      for (const [i, name] of list.entries()) {
        await t.choose(name);
        await t.look(label + '-' + (i + 1));
      }
    },
    async journal(name) {
      await page.locator('.rank__name').click();
      if (name) await t.press(name);
    },
    async party(name) {
      await t.button('Đồng hành').click();
      if (name) await t.press(name);
    },
    /** What is open, and where its reader is. */
    held: () =>
      page.evaluate(() => {
        const open = [...document.querySelectorAll('.menu:not([inert])')];
        return {
          open: open.length,
          inside: !!open[0]?.contains(document.activeElement),
          title: open[0]?.querySelector('.menu__title')?.textContent ?? '',
          top: open[0]?.querySelector('.settings__list')?.scrollTop,
          focus: document.activeElement?.textContent.trim().slice(0, 40),
          tab: [...(open[0]?.querySelectorAll('.choice__option[aria-pressed=true]') ?? [])].find((e) => e.offsetParent)
            ?.textContent,
        };
      }),
    async titled(title) {
      await panel.locator('.menu__title').getByText(title, { exact: true }).waitFor({ timeout: 4000 });
      return t.held();
    },
    async leave() {
      await until(() => p.self, 'lost ' + guest.name);
      await p.context.close();
    },
  };
  return t;
}

const parts = {
  async person(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Thanh'));
    await t.look('hud', true);
    await t.journal();
    await t.look('journal');
    await t.tabs('journal', ['Nhật ký', 'Khôi phục']);
    await t.shut();
    for (const [label, name, list] of [
      ['plan', 'Việc kế', ['60 phút']],
      ['realm', 'Võ cảnh'],
      ['story', 'Theo đuổi', ['Chuyện bến', 'Việc lặp', 'Hồi tưởng']],
      ['memories', 'Hồi tưởng'],
      ['hunt', 'Tự săn'],
      ['stable', 'Thú', ['Thú cưỡi', 'Bạn đường']],
    ]) {
      await t.journal(name);
      if (list) await t.tabs(label, list);
      else await t.look(label);
      if (label === 'hunt') {
        await t.panel.locator('.world-options summary').click();
        await t.look('hunt-options');
      }
      await t.shut();
    }
    await t.leave();
  },
  async sword(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Khanh', places.forge));
    await t.journal('Võ cảnh');
    await t.press('Dấu ghi công');
    await t.tabs('merits', ['Mục tiêu', 'Tự luyện', 'Trang ghi', 'Nét dấu']);
    await t.choose('Tự luyện');
    await t.press('Lưu bộ 1');
    await t.panel.locator('.world-confirm').waitFor();
    await t.look('merits-confirm');
    await t.shut();
    await t.button('Kiếm phổ').click();
    await t.tabs('forge', ['Kiếm kỹ', 'Trang bị', 'Phi kiếm', 'Kho bến', 'Nét mực']);
    await t.choose('Kiếm kỹ');
    await t.press('Sở trường');
    await t.look('arts');
    await t.shut();
    await t.button('Bản đồ').click();
    await t.look('map');
    await t.leave();
  },
  async dock(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Hoành'));
    await t.party();
    await t.look('party');
    await t.shut();
    for (const [label, name, list] of [
      ['market', 'Chợ bến', ['Đơn thợ', 'Mua', 'Bán', 'Trao tay', 'Sổ ví']],
      ['community', 'Nhà đèn', ['Bang hội', 'Quanh đây', 'Riêng tư']],
      ['runs', 'Tìm nhóm'],
      ['teaching', 'Truyền dạy'],
      ['versus', 'Tranh đèn'],
    ]) {
      await t.party(name);
      await t.panel.locator('.choice').first().waitFor();
      if (list) await t.tabs(label, list);
      else await t.look(label);
      if (label === 'market') {
        await t.press('Mua');
        await t.panel.locator('.world-options summary').click();
        await t.look('market-kinds');
        await t.panel.getByRole('button', { name: /^Mua cả lô/ }).first().click();
        await t.panel.locator('.button--primary').first().waitFor();
        await t.look('market-confirm');
      }
      await t.shut();
    }
    await t.leave();
  },
  /** One page after another by keyboard. One key does one thing, and neither listeners nor sounds pile up. */
  async rounds(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Chanh', places.dummy), { prepare: listening });
    const { page, panel } = t;
    await t.size(568, 320);
    await t.journal('Theo đuổi');
    await t.choose('Hồi tưởng');
    const link = panel.getByRole('button', names('Bốn hồi chuông'));
    await link.focus();
    await panel.locator('.settings__list').evaluate((list) => (list.scrollTop += 24));
    await t.settle();
    const left = await t.held();
    assert(left.top > 0, 'The list is too short to say anything about its place');
    await page.keyboard.press('Enter');
    await t.titled('Hồi tưởng');
    await page.keyboard.press('Escape');
    assert.deepEqual(await t.titled('Theo đuổi'), left, 'The way back leads to another tab, place or button');
    await t.shut();
    const heard = [];
    for (let i = 0; i < 20; i++) {
      const before = await page.evaluate(() => ({ ...window.counted }));
      await page.locator('.rank__name').focus();
      await page.keyboard.press('Enter');
      const steps = [await t.titled('Nhân vật')];
      await panel.getByRole('button', names('Võ cảnh')).focus();
      await page.keyboard.press('Enter');
      steps.push(await t.titled('Võ cảnh'));
      await page.keyboard.press('Escape');
      steps.push(await t.titled('Nhân vật'));
      for (const [k, at] of steps.entries())
        assert(at.open === 1 && at.inside, 'Round ' + i + ' step ' + k + ' lost the focus ' + JSON.stringify(at));
      assert.equal(steps[2].focus, 'Võ cảnh');
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached', timeout: 4000 });
      assert.equal(await page.locator('.menu').count(), 0, 'One key did more than close the page');
      const after = await page.evaluate(() => ({ ...window.counted, listeners: window.listening() }));
      heard.push({ sounds: after.sounds - before.sounds, keys: after.keys - before.keys, listeners: after.listeners });
    }
    const [one, last] = [heard[1], heard.at(-1)];
    const counts = [...new Set(heard.map((r) => [r.sounds, r.keys, r.listeners].join('/')))];
    console.log('Sounds, keys and listeners of each round: ' + counts.join(' '));
    console.log('Twenty rounds by keyboard, and back to the same tab, place and button');
    assert(heard.every((r) => r.keys === 4), 'A key came through twice');
    assert.equal(last.listeners, one.listeners, 'Listeners pile up from round to round');
    // The world goes on meanwhile and may add a sound of its own to a round, never one more with every round.
    const most = (rows) => Math.max(...rows.map((r) => r.sounds));
    assert(most(heard.slice(10)) <= most(heard.slice(0, 10)) + 1, 'Sounds pile up from round to round');
    assert(most(heard) <= 6, 'A round of four keys makes ' + most(heard) + ' sounds');
    // Proof that the counter hears at all: a cut makes one.
    const quiet = await page.evaluate(() => window.counted.sounds);
    await page.keyboard.press('KeyJ');
    await until(() => page.evaluate((n) => window.counted.sounds > n, quiet), 'The counter hears nothing', 5000);
    await t.leave();
  },
  /** Five busy pages for someone who asked for less motion and reads larger text. */
  async large(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Oanh'));
    t.screens = few;
    t.pass = 'large-';
    await t.page.emulateMedia({ reducedMotion: 'reduce' });
    t.shape = () =>
      t.page.evaluate(() => {
        const words = [...document.querySelectorAll('.world-panel *')].filter(
          (e) => !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()),
        );
        for (const e of words) e.style.fontSize = '';
        const sizes = words.map((e) => parseFloat(getComputedStyle(e).fontSize));
        words.forEach((e, i) => (e.style.fontSize = sizes[i] * 1.2 + 'px'));
      });
    await t.journal('Việc kế');
    await t.look('plan');
    await t.shut();
    await t.journal('Võ cảnh');
    await t.look('realm');
    await t.shut();
    await t.button('Kiếm phổ').click();
    await t.press('Trang bị');
    await t.look('forge');
    await t.shut();
    await t.party('Chợ bến');
    await t.press('Mua');
    await t.look('market');
    await t.shut();
    await t.party('Nhà đèn');
    await t.look('community');
    await t.leave();
  },
  /** Someone who has nothing yet, under the longest name there is room for. */
  async fresh(enter) {
    const t = await enter(await inTurn(() => f.server.create('Nguyễn Thượng Uyển', { x: -3, z: 75 })));
    const { panel } = t;
    t.pass = 'new-';
    await t.look('hud', true);
    await t.journal();
    await t.tabs('journal', ['Nhật ký', 'Khôi phục']);
    await t.press('Tạo mã khôi phục');
    await t.press('Tạo mã mới');
    await panel.locator('.world-confirm .button--primary').waitFor();
    await t.look('journal-confirm');
    await t.shut();
    for (const name of ['Việc kế', 'Võ cảnh', 'Theo đuổi', 'Hồi tưởng', 'Tự săn', 'Thú']) {
      await t.journal();
      const door = panel.getByRole('button', names(name));
      if (await door.count()) {
        await door.first().click();
        await t.look(name.toLowerCase().replaceAll(' ', '-'));
      }
      await t.shut();
    }
    await t.button('Kiếm phổ').click();
    for (const [i, name] of (await panel.locator('.choice').first().getByRole('button').allInnerTexts()).entries()) {
      await t.press(name);
      await t.look('forge-' + (i + 1));
    }
    await t.shut();
    await t.button('Bản đồ').click();
    await t.look('map');
    await t.shut();
    await t.party();
    await t.look('party');
    for (const [i, name] of ['Chợ bến', 'Nhà đèn', 'Tìm nhóm', 'Truyền dạy', 'Tranh đèn'].entries()) {
      const door = panel.getByRole('button', names(name));
      if (!(await door.count())) continue;
      await door.first().click();
      await t.look('party-' + (i + 1));
      await panel.locator('.settings__foot button').click();
      await t.titled('Đồng hành');
    }
    await t.shut();
    await t.button('Trình đơn').click();
    await t.look('help');
    await t.press('Cài đặt');
    await t.look('settings');
    await t.leave();
  },
  /** Someone who lacks something on every page: ash, coins, materials, rank or years. */
  async lacking(enter) {
    const t = await enter(await halfway('Nguyễn Trúc Uyển', { x: places.forge.x + 1, z: places.forge.z + 2 }));
    const { panel } = t,
      told = {};
    t.screens = approved;
    t.pass = 'low-';
    /** Looks at the page, and keeps what it says is missing. */
    const look = async (name) => {
      told[name] = await panel.locator('.world-unmet:visible').allInnerTexts();
      await t.look(name);
    };
    const tabs = async (label, list) => {
      for (const [i, name] of list.entries()) {
        await t.choose(name);
        await look(label + '-' + (i + 1));
      }
    };
    await t.button('Kiếm phổ').click();
    await tabs('forge', ['Kiếm kỹ', 'Trang bị', 'Phi kiếm', 'Kho bến']);
    await t.press('Cường hóa');
    await tabs('workshop', ['Rèn', 'Nghề', 'Vật liệu']);
    await t.press('Mua 1 Đốt trúc · 5 tro');
    await look('workshop-price');
    await t.press('Quay lại');
    await t.shut();
    await t.button('Kiếm phổ').click();
    await t.choose('Kiếm kỹ');
    await t.press('Sở trường');
    // The other two belong to other callings, and world-arts.mjs looks at them.
    await tabs('arts', ['Truy Ảnh']);
    await t.shut();
    for (const [label, name] of [
      ['plan', 'Việc kế'],
      ['realm', 'Võ cảnh'],
      ['story', 'Theo đuổi'],
      ['memories', 'Hồi tưởng'],
      ['hunt', 'Tự săn'],
      ['stable', 'Thú'],
    ]) {
      await t.journal(name);
      await look(label);
      if (label === 'realm') {
        await t.press('Dấu ghi công');
        await look('merits');
      }
      await t.shut();
    }
    for (const [label, name, list] of [
      ['market', 'Chợ bến', ['Đơn thợ', 'Mua', 'Bán', 'Trao tay', 'Sổ ví']],
      ['community', 'Nhà đèn', ['Bang hội', 'Quanh đây']],
      ['runs', 'Tìm nhóm'],
      ['teaching', 'Truyền dạy', ['Tập một mình', 'Nhận bài', 'Truyền bài']],
      ['versus', 'Tranh đèn'],
    ]) {
      await t.party(name);
      await panel.locator('.choice').first().waitFor();
      if (list) await tabs(label, list);
      else await look(label);
      await t.shut();
    }
    if (!only)
      for (const label of [
        ...['workshop-1', 'workshop-2', 'workshop-3', 'workshop-price', 'arts-1'],
        ...['merits', 'hunt', 'stable', 'market-2', 'market-5', 'community-1', 'teaching-3'],
      ])
        assert(told[label].length, label + ' does not say what is missing');
    await t.leave();
  },
  /** What a page does between the tap and the answer, when there is none, and when the answer is no. */
  async answers(enter) {
    const guest = await seasoned('Nguyệt Trúc Sinh');
    const t = await enter(guest, { prepare: wire });
    const { p, page, panel } = t,
      ink = '.button--primary';
    const states = async (name) => {
      for (const [width, height] of [[320, 568], ...few, [1440, 900]]) {
        await t.size(width, height);
        await t.settle();
        for (const issue of await page.evaluate(inspect, false))
          problems.push('state-' + name + ' ' + width + 'x' + height + ' · ' + issue);
        await p.shot('state-' + name + '-' + width);
      }
    };
    await t.size(568, 320);
    await t.party('Chợ bến');
    await t.choose('Mua');
    const buy = panel.getByRole('button', { name: /^Mua cả lô/ }).first();
    await buy.waitFor();
    await t.settle();
    await p.shot('state-shelf-568');
    // What it is, what it costs, who sells it and for how long.
    const lot = panel.locator('.world-recipe').first().locator('p');
    const [list, last] = await Promise.all([panel.locator('.settings__list').boundingBox(), lot.nth(1).boundingBox()]);
    assert.equal(await panel.locator('.settings__list').evaluate((e) => e.scrollTop), 0);
    assert(last.y + last.height <= list.y + list.height + 1, 'The first lot can only be read after scrolling');
    // A price belongs to the lot it was typed for.
    const typed = panel.locator('input[aria-label^="Giá từ"]');
    const next = await typed.nth(1).inputValue();
    await typed.nth(0).fill('333');
    assert.deepEqual([await typed.nth(0).inputValue(), await typed.nth(1).inputValue()], ['333', next]);
    await panel.getByRole('button', names('Đặt 333 đồng')).waitFor();
    // On its way: the button that commits is locked, the way out is not.
    await buy.click();
    await panel.locator('.world-confirm').waitFor();
    await page.evaluate(() => (window.late = true));
    const coins = p.hero.journey.wallet.coins;
    await panel.locator(ink).click();
    await panel.locator('.hub-sending').waitFor();
    await panel.locator('.world-confirm').getByRole('button', names('Đang gửi…')).waitFor({ timeout: 1000 });
    assert.equal(await panel.locator(ink + ':enabled').count(), 0, 'Two of the same can be sent');
    assert(await panel.locator('.settings__foot button').isEnabled());
    await states('sending');
    await page.evaluate(() => window.arrive());
    await until(() => p.hero.journey.wallet.coins === coins - 40, 'The lot was not bought once');
    // Somebody else was faster, so the server says no.
    await t.size(568, 320);
    await panel.getByRole('button', { name: /^Đặt 333/ }).click();
    await page.evaluate(() => (window.outdated = true));
    await panel.locator(ink).click();
    await panel.locator('.hub-refused').waitFor({ timeout: 4000 });
    assert.equal(p.hero.journey.wallet.coins, coins - 40);
    await panel.locator('.world-confirm').waitFor({ state: 'detached', timeout: 1000 });
    assert.equal(await typed.nth(0).inputValue(), '333', 'The price has to be typed again after a refusal');
    await states('refused');
    await page.evaluate(() => (window.outdated = false));
    // The connection breaks under an open page with something typed in it.
    await t.size(568, 320);
    await t.choose('Bán');
    const price = panel.getByLabel('Giá cả lô', { exact: true });
    await price.fill('777');
    const { epochs } = p;
    await page.evaluate(() => window.cut());
    await panel.getByText('Đang đối chiếu…', { exact: true }).waitFor({ timeout: 4000 });
    await p.shot('state-waiting-568');
    await until(() => p.epochs > epochs && p.self, 'The connection did not come back');
    await panel.getByText('Đang đối chiếu…', { exact: true }).waitFor({ state: 'detached', timeout: 6000 });
    const back = await t.held();
    assert.deepEqual([back.title, back.tab, await price.inputValue()], ['Chợ bến', 'Bán', '777']);
    await t.leave();
  },
  /** The price and both answers of a question stay on the screen, whatever is scrolled, pressed or turned. */
  async foot(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Quân'), { prepare: wire });
    const { p, page, panel } = t;
    const question = panel.locator('.world-confirm'),
      list = panel.locator('.settings__list');
    const wheel = await p.context.newCDPSession(page);
    /** What is wrong with where it stands. Runs in the page. */
    const wrong = () => {
      const box = (e) => e.getBoundingClientRect();
      const asked = document.querySelector('.hub-foot .world-confirm'),
        sheet = document.querySelector('.settings__list');
      if (!asked) return ['no question at the foot'];
      const close = box(document.querySelector('.settings__foot')),
        price = asked.querySelector('.world-confirm__price');
      return [...asked.querySelectorAll('p, button')].flatMap((e) => {
        let b = box(e);
        const name = e.textContent.slice(0, 30);
        // A long price scrolls above its answers (`reads` below asks for all of it), so only the part in sight counts.
        if (price?.contains(e)) {
          const [top, bottom] = [Math.max(b.top, box(price).top), Math.min(b.bottom, box(price).bottom)];
          if (bottom - top < 4) return price.scrollHeight > price.clientHeight ? [] : [name + ' is cut away'];
          b = new DOMRect(b.x, top, b.width, bottom - top);
        }
        const at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return [
          (b.top < box(sheet).bottom || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth) &&
            name + ' is off',
          !e.contains(at) && name + ' is covered',
          b.bottom > close.top + 1 && close.top > box(sheet).top && name + ' lies on the way out',
        ].filter(Boolean);
      });
    };
    // A synthetic 4000px fling can send just touchstart and touchend on Windows.
    // Swipe inside the viewport, starting on the list each time. Never set scrollTop.
    // The question stands at the foot of the screen, so a finger that pulls it down has to begin at its upper edge.
    const drag = async (locator, by, end) => {
      const b = await locator.boundingBox();
      const x = b.x + b.width / 2, y = b.y + (end === undefined && by > 0 ? 8 : b.height / 2);
      const room = (by > 0 ? page.viewportSize().height - y : y) - 8;
      assert(room > 32, 'No room to swipe the sheet');
      const touch = (type, at) => wheel.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at, id: 1 }],
      });
      for (let left = Math.abs(by); left >= 32; left -= room) {
        const step = Math.sign(by) * Math.min(left, room) / 6;
        await touch('touchStart', y);
        try {
          for (let i = 1; i <= 6; i++) {
            await page.waitForTimeout(16);
            await touch('touchMove', y + step * i);
          }
          await page.waitForTimeout(60);
        } finally {
          await touch('touchEnd');
        }
        if (end === undefined || Math.abs(await locator.evaluate(e => e.scrollTop) - end) < 3) break;
      }
    };
    /** What the answer costs can be read from its first word to its last: a finger brings either end into sight. */
    const reads = async (where) => {
      const price = question.locator('.world-confirm__price'),
        long = await price.isVisible();
      for (const [by, end] of [[-300, 'bottom'], [300, 'top']]) {
        await drag(long ? price : question, by);
        await stands(where + 'a drag of ' + by + ' on the question itself');
        if (!long) continue;
        const far = await price.evaluate((e, end) => {
          const words = document.createRange();
          words.selectNodeContents(e);
          return Math.abs(words.getBoundingClientRect()[end] - e.getBoundingClientRect()[end]);
        }, end);
        assert(far < 3, where + 'the ' + end + ' of the price is ' + far + ' px out of sight');
      }
    };
    const stands = async (after) => assert.deepEqual(await page.evaluate(wrong), [], 'After ' + after);
    const ask = async (name, open, safe) => {
      for (const [width, height] of [[568, 320], [320, 568], [844, 390]]) {
        const where = name + ' at ' + width + 'x' + height + ' ';
        await t.size(width, height);
        await t.settle();
        await open();
        await question.waitFor();
        await t.settle();
        await stands(where + 'opened');
        await p.shot('foot-' + name + '-' + width);
        // What it is about can still be read, and the keyboard goes on from the answer that costs nothing.
        const about = await page.evaluate(() => {
          const gap = [...document.querySelectorAll('.world-asked')].find((e) => e.getClientRects().length),
            [l, g] = [document.querySelector('.settings__list'), gap].map((e) => e.getBoundingClientRect());
          return [g.top >= l.top - 1 && g.bottom <= l.bottom + 1, document.activeElement.textContent];
        });
        assert.deepEqual(about, [true, safe], where);
        const top = () => list.evaluate((e) => Math.round(e.scrollTop));
        const reach = await list.evaluate((e) => e.scrollHeight - e.clientHeight);
        for (const [by, end] of [[4000, 0], [-4000, reach]]) {
          await drag(list, by, end);
          assert(Math.abs((await top()) - end) < 3, where + 'the list does not scroll by touch');
          await stands(where + 'a drag of ' + by);
        }
        await reads(where);
        await list.focus();
        for (const [key, end] of [['Home', 0], ['End', reach]]) {
          await page.keyboard.press(key);
          await until(async () => Math.abs((await top()) - end) < 3, where + 'the list does not scroll by ' + key);
          await stands(where + key);
        }
        await t.size(height, width);
        await t.settle();
        await stands(where + 'turned');
        await t.size(width, height);
        await t.settle();
        await stands(where + 'turned back');
        await question.getByRole('button', names(safe)).focus();
        await page.keyboard.press('ArrowUp');
        assert(await question.locator('.button--primary').evaluate((e) => e === document.activeElement));
        await page.keyboard.press('ArrowUp');
        assert(await list.evaluate((e) => e.contains(document.activeElement)), where + 'no way back to the list');
        await question.getByRole('button', names(safe)).click();
        await question.waitFor({ state: 'detached' });
        // Nothing is left of its place.
        assert.equal(await panel.locator('.hub-foot').isVisible(), false);
      }
    };
    await t.journal();
    await t.choose('Khôi phục');
    await ask('erase', () => t.press('Xóa nhân vật'), 'Giữ nhân vật');
    await t.shut();
    await t.party('Chợ bến');
    await t.choose('Mua');
    await ask('lot', () => panel.getByRole('button', { name: /^Mua cả lô/ }).first().click(), 'Quay lại');
    await t.shut();
    await t.journal('Hồi tưởng');
    await t.choose('Bến nhà');
    const lamp = panel.getByRole('button', { name: /^Thả đèn · / });
    await ask('lamp', () => lamp.click(), 'Quay lại');
    // A page that opens above it covers its question as well, and the way back finds none.
    await lamp.click();
    await question.waitFor();
    await t.press('Tập Tam thức');
    await t.titled('Truyền dạy');
    assert.equal(await question.isVisible(), false, 'The question stays under another page');
    await panel.locator('.settings__foot button').click();
    await t.titled('Hồi tưởng');
    await question.waitFor({ state: 'detached', timeout: 1000 });
    // On its way: the question is locked, and what was pressed is sent once.
    const { ash } = p.hero;
    await lamp.click();
    await page.evaluate(() => (window.late = true));
    await question.locator('.button--primary').click();
    await question.getByRole('button', names('Đang gửi…')).waitFor({ timeout: 1000 });
    assert.equal(await question.locator('.button--primary').isEnabled(), false);
    await panel.locator('.hub-sending').waitFor();
    await page.evaluate(() => window.arrive());
    await until(() => p.hero.ash < ash, 'No lamp was set out');
    await question.waitFor({ state: 'detached', timeout: 2000 });
    assert.equal(p.hero.ash, ash - 240);
    // A button with a command of its own waits alone and keeps the focus.
    const { version } = p.hero;
    const put = panel.getByRole('button', names('Cất kỷ vật'));
    await page.evaluate(() => (window.late = true));
    await put.focus();
    await page.keyboard.press('Enter');
    await panel.locator('[aria-disabled=true]').waitFor({ timeout: 1000 });
    await page.keyboard.press('Enter');
    const locked = await panel.locator('button:visible').evaluateAll((all) =>
      all.filter((e) => e.disabled || e.ariaDisabled === 'true').map((e) => e.textContent),
    );
    assert.deepEqual(locked, ['Cất kỷ vật', 'Thả đèn · 480 tro']);
    assert(await put.evaluate((e) => e === document.activeElement), 'The pressed button lost the focus');
    await panel.locator('.hub-sending').waitFor();
    await p.shot('foot-pressed-844');
    await page.evaluate(() => window.arrive());
    await put.waitFor({ state: 'detached', timeout: 3000 });
    assert.equal(p.hero.version, version + 1);
    await t.leave();
  },
  /** A question waits for its answer only as long as nothing happens. */
  async taken(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Danh', { x: -20, z: 58 }), { prepare: wire });
    const { p, page, panel } = t;
    await t.size(568, 320);
    await t.journal('Võ cảnh');
    await t.press('Dấu ghi công');
    await t.choose('Mục tiêu');
    await t.press('Đổi sang Đường nghề');
    const question = panel.locator('.world-confirm');
    await question.waitFor();
    assert(!p.frame.combat, 'The fight was there before the question');
    await t.settle();
    await p.shot('state-asked-568');
    await page.evaluate(() => window.march(-0.41, -0.91));
    await until(() => p.frame.combat, 'Nobody attacked', 25000);
    await question.waitFor({ state: 'detached', timeout: 1500 });
    assert.equal((await t.held()).title, 'Dấu ghi công', 'The fight closed the page as well');
    await page.close();
    await p.context.close();
  },
  /** Every setting can be changed inside the world, is seen or heard to take hold, and is kept. */
  async settings(enter) {
    const t = await enter(await seasoned('Nguyệt Trúc Vinh'), { prepare: tuned });
    const { page, panel } = t;
    // Privacy and the list of blocked people are one step from the menu.
    await t.button('Trình đơn').click();
    await t.press('Riêng tư');
    assert.equal((await t.titled('Nhà đèn')).title, 'Nhà đèn');
    await until(async () => (await t.held()).tab === 'Riêng tư', 'The menu opened another tab');
    await t.look('privacy');
    await page.keyboard.press('Escape');
    await t.titled('Thế Giới Mở');
    await t.press('Cài đặt');
    await t.titled('Cài đặt');
    const state = () =>
      page.evaluate(() => {
        const { settings, canvas, pipeline } = window.__HON_KIEM__.world;
        const kept = JSON.parse(localStorage.getItem('hon-kiem.settings') ?? '{}').chosen ?? {};
        return {
          settings: { ...settings },
          kept,
          ratio: canvas.getPixelRatio(),
          yellow: pipeline.feedback.yellow,
          warning: document.querySelector('.ui.world').dataset.warning,
          gains: window.gains.splice(0),
        };
      });
    const choose = async (label, name) => {
      await state();
      await panel.getByRole('group', names(label)).getByRole('button', names(name)).click();
      await page.waitForTimeout(120);
      assert.equal(
        await panel.getByRole('group', names(label)).getByRole('button', names(name)).getAttribute('aria-pressed'),
        'true',
      );
      return state();
    };
    const wanted = {},
      heard = (s) => s.gains.join();
    for (const [label, field, values, shows] of [
      ['Chất lượng', 'quality', { Thấp: 'low', Vừa: 'medium', Cao: 'high' }, (s) => s.ratio],
      ['Tự điều chỉnh', 'adaptive', { Bật: true, Tắt: false }],
      ['Tất cả', 'sound', { Nhẹ: 'soft', Đủ: 'full', Tắt: 'off' }, heard],
      ['Kiếm và quái', 'effects', { '25%': 25, '75%': 75, Tắt: 0 }, heard],
      ['Nghe bằng', 'output', { 'Điện thoại': 'phone', Gốc: 'flat', 'Tai nghe': 'headphones' }, heard],
      ['Màu cảnh báo', 'warning', { Đỏ: 'vermilion', Vàng: 'yellow' }, (s) => s.warning + s.yellow],
      ['Thêm nét hoa văn', 'patterns', { Tắt: false, Bật: true }],
      ['Chớp sáng', 'flashes', { Đủ: 'full', Tắt: 'off', Nhẹ: 'soft' }],
      ['Đổi góc nhìn khi về bến', 'looks', { Bật: true, Tắt: false }],
      ['Rung máy', 'rumble', { Bật: true, Tắt: false }],
    ]) {
      const seen = new Set();
      for (const [name, value] of Object.entries(values)) {
        const now = await choose(label, name);
        assert.equal(now.kept[field], value, label + ' is not kept as ' + name);
        // The speaker is silenced by the sound itself, not by the picture.
        assert.equal(now.settings[field], value, label + ' does not reach the world as ' + name);
        if (shows) seen.add(shows(now));
        wanted[field] = [label, name, value];
      }
      const same = label + ' changes nothing: ' + [...seen].join(' | ');
      if (shows) assert.equal(seen.size, Object.keys(values).length, same);
    }
    // The camera comes closer at the dock only for whoever wants it to.
    const from = () => page.evaluate(() => JSON.stringify(window.__HON_KIEM__.world.shot));
    const far = await from();
    await choose('Đổi góc nhìn khi về bến', 'Bật');
    await until(async () => (await from()) !== far, 'The camera stays where it is');
    await choose('Đổi góc nhìn khi về bến', 'Tắt');
    await page.reload();
    await page.locator('form .button--primary').click();
    await page.locator('.world .vitals').waitFor();
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await t.button('Trình đơn').click();
    await t.press('Cài đặt');
    const after = await state();
    for (const [field, [label, name, value]] of Object.entries(wanted)) {
      assert.equal(after.settings[field], value, label + ' is forgotten by the next visit');
      const option = panel.getByRole('group', names(label)).getByRole('button', names(name));
      assert.equal(await option.getAttribute('aria-pressed'), 'true');
    }
    console.log('Privacy from the menu, and ten settings changed, taken over and kept');
    await t.leave();
  },
};
/** Counts what sounds, which keys arrive, and who listens to the window. */
const listening = (page) =>
  page.addInitScript(() => {
    window.counted = { sounds: 0, keys: 0 };
    for (const type of [AudioBufferSourceNode, AudioScheduledSourceNode]) {
      const { start } = type.prototype;
      type.prototype.start = function (...args) {
        window.counted.sounds++;
        return start.apply(this, args);
      };
    }
    const live = new Set();
    const { addEventListener: add, removeEventListener: drop } = EventTarget.prototype;
    const shared = (e) => e === window || e === document || e === window.visualViewport;
    EventTarget.prototype.addEventListener = function (type, call, options) {
      const at = this ?? window;
      if (call && shared(at) && ![...live].some((l) => l.at === at && l.type === type && l.call === call)) {
        const one = { at, type, call, gone: () => options?.signal?.aborted };
        live.add(one);
      }
      return add.call(at, type, call, options);
    };
    EventTarget.prototype.removeEventListener = function (type, call, options) {
      const at = this ?? window;
      for (const l of live) if (l.at === at && l.type === type && l.call === call) live.delete(l);
      return drop.call(at, type, call, options);
    };
    window.listening = () => [...live].filter((l) => !l.gone()).length;
    window.addEventListener('keydown', () => window.counted.keys++, true);
  });
/** Answers can be kept back, a command can reach the server too late, and the connection can break. */
const wire = (page) =>
  page.addInitScript(() => {
    const Native = window.WebSocket,
      kept = [];
    let last = 0,
      more = 0;
    window.arrive = () => {
      window.late = false;
      for (const go of kept.splice(0)) go();
    };
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args);
        if (this.url.includes('/world/live')) window.cut = () => this.close(3999, 'test transport interrupted');
      }
      send(data) {
        const sent = JSON.parse(data);
        // As if the lot had changed between the last look and this tap.
        if (window.outdated) sent.arg = sent.arg?.replace(/^(hall:market:(?:buy|bid):[\w-]+:)\d+/, '$199');
        // A page holds the hero still, so his steps are added to what it sends.
        window.march = (x, z) =>
          setInterval(() => {
            more++;
            super.send(JSON.stringify({ epoch: sent.epoch, seq: last + more, op: 'input', data: { x, z, keys: 0 } }));
          }, 66);
        last = sent.seq;
        super.send(JSON.stringify({ ...sent, seq: last + more }));
      }
      set onmessage(handler) {
        super.onmessage = (event) => {
          const go = () => handler?.call(this, event);
          if (window.late && typeof event.data === 'string' && !event.data.includes('"op":"ping"')) kept.push(go);
          else go();
        };
      }
    };
  });
/** A fine screen, so that every quality has a sharpness of its own, an ear for what is turned up or down, and a look
 * into the picture, as the checks of the lake game have it. */
const tuned = (page) =>
  page.addInitScript(() => {
    const replace = history.replaceState.bind(history);
    history.replaceState = (data, title, url) => replace(data, title, url === '?world' ? '?world&automation' : url);
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 2 });
    window.gains = [];
    const { setTargetAtTime } = AudioParam.prototype;
    AudioParam.prototype.setTargetAtTime = function (value, ...rest) {
      window.gains.push(Math.round(value * 1000) / 1000);
      return setTargetAtTime.call(this, value, ...rest);
    };
  });
const chosen = process.env.HK_PARTS?.split(',') ?? Object.keys(parts);
const started = performance.now();
try {
  await stalls();
  const failed = [];
  await Promise.all(
    chosen.map(async (name) => {
      let seat;
      try {
        await parts[name](async (...who) => (seat = await visit(...who)));
        console.log('Done with ' + name + ' after ' + Math.round((performance.now() - started) / 1000) + ' s');
      } catch (e) {
        failed.push(name);
        console.error('Part ' + name + ' failed', e, seat?.p.messages.slice(-4), seat?.p.self);
        await seat?.p.shot('stopped-' + name).catch(() => {});
        await seat?.p.context.close().catch(() => {});
      }
    }),
  );
  if (problems.length) console.error(problems.join('\n'));
  assert.deepEqual(failed, []);
  assert.equal(problems.length, 0, problems.length + ' layout problems');
  if (chosen.length === Object.keys(parts).length && !only)
    console.log('Every page fits ' + sizes.length + ' emulated screens');
} finally {
  await f.stop();
}
