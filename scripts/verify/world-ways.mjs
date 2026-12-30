/** The pages by one hand alone: from the lobby, in a run of the Tower and in the open world, with nothing but the keyboard,
 * nothing but a gamepad (a simulated one) and nothing but a thumb. Every time into each group, one level down and up
 * again, out of the last level, and from below straight back to the fight. The groups have to be the same and in the
 * same order in all three, and on a wide screen in the same place. Needs the bundles of `build:world` and `build:world:web`. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const GROUPS = ['Nhân vật', 'Phổ', 'Bản đồ', 'Đồng hành', 'Ghi chép', 'Trình đơn'];
/** He fights alone in the Tower. */
const ALONE = GROUPS.filter((name) => name !== 'Đồng hành');
const f = await launch({ features: 'all' });

/** What each hand does. `step` goes on to the next button, `press` presses the one that has the focus. */
const hands = {
  keyboard: { who: 'Khải Phím', size: [1280, 720], step: 'Tab', press: 'Enter', menu: 'Escape', back: 'Escape', key: (page, name) => page.keyboard.press(name) },
  // The text has fixed sizes, so whoever needs it larger enlarges the page: a window of 1280x720 at 200 %.
  'keyboard, at 200 %': { who: 'Khải Lớn', size: [640, 360], scale: 2, step: 'Tab', press: 'Enter', menu: 'Escape', back: 'Escape', key: (page, name) => page.keyboard.press(name) },
  gamepad: {
    ...{ who: 'Khải Nút', size: [1280, 720], step: 13, aside: 15, press: 0, menu: 9, back: 1, next: 5 },
    async key(page, button) {
      for (const pressed of [true, false]) {
        await page.evaluate(([at, pressed]) => Object.assign(window.pad.buttons[at], { pressed, value: +pressed }), [button, pressed]);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      }
      await wait(90);
    },
  },
  thumb: { who: 'Khải Ngón', size: [844, 390], touch: true },
  'thumb, upright': { who: 'Khải Dọc', size: [390, 844], touch: true },
};

async function visit(hand) {
  const [width, height] = hand.size;
  const guest = await f.server.create(hand.who, { x: -3, z: 75 }, ['shrine', 'bridge']);
  const context = await f.browser.newContext({ viewport: { width, height }, deviceScaleFactor: hand.scale ?? 1, hasTouch: !!hand.touch, isMobile: !!hand.touch, locale: 'vi-VN' });
  await context.addCookies([{ name: 'hk_world', value: guest.cookie.split('=')[1], domain: '127.0.0.1', path: '/world', httpOnly: true, sameSite: 'Strict' }]);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    // A phone that fills the screen cannot be resized, and a gamepad has to be there from the start.
    Element.prototype.requestFullscreen = async () => {};
    window.pad = { index: 0, id: 'Xbox Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  });
  if (hand.next) await page.addInitScript(() => Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] }));

  const sheet = page.locator('.hub-page:not([inert])');
  const current = () => sheet.locator('.hub-groups [aria-current]').innerText();
  const level = async (title) => {
    if (title) await sheet.locator('#hub-title').getByText(title, { exact: true }).waitFor({ state: 'attached' });
    else await page.locator('.hub-page').waitFor({ state: 'detached' });
    // A page that has just come up does not listen to a gamepad yet.
    await wait(450);
  };
  /** Goes to this button and presses it, by way of all that stand before it. The settings alone have about a hundred. */
  const use = async (button) => {
    if (hand.touch) return button.tap();
    const on = () => button.evaluate((e) => e === document.activeElement);
    // Up and down lead a gamepad from row to row, and only aside to the others of a row.
    const beside = () => button.evaluate((e) => e.closest('[role="group"]')?.contains(document.activeElement) && !!(e.compareDocumentPosition(document.activeElement) & Node.DOCUMENT_POSITION_PRECEDING));
    for (let i = 0; i < 160 && !(await on()); i++) await hand.key(page, hand.aside && (await beside()) ? hand.aside : hand.step);
    assert(await on(), 'It cannot be reached: ' + (await button.innerText()));
    await hand.key(page, hand.press);
  };
  const back = () => (hand.touch ? sheet.locator('.settings__foot button').first().tap() : hand.key(page, hand.back));
  const group = async (name) => {
    if (hand.next) for (let i = 0; i < GROUPS.length && (await current()) !== name; i++) await hand.key(page, hand.next);
    else await use(sheet.locator('.hub-groups').getByRole('button', { name, exact: true }));
    await until(async () => (await current()) === name, name + ' does not open');
    assert((await sheet.locator('.settings__list').innerText()).trim().length > 10, 'There is nothing on ' + name);
    if (!hand.touch) assert(await sheet.evaluate((e) => e.contains(document.activeElement)), 'The focus is lost on ' + name);
  };
  const places = () => sheet.locator('.hub-groups button').evaluateAll((all) => all.map((e) => [e.textContent, ...['x', 'y', 'height'].map((side) => Math.round(e.getBoundingClientRect()[side]))]));

  /** All of it in a fight. `there` stands on the screen as long as he fights, `title` over the menu. */
  const fight = async (names, there, title) => {
    const menu = () => (hand.touch ? page.locator('.hub-tools').getByRole('button', { name: 'Trình đơn', exact: true }).tap() : hand.key(page, hand.menu));
    await menu();
    await level(title);
    const row = await places();
    assert.deepEqual(row.map(([name]) => name), names);
    for (const name of names) await group(name);
    await back();
    await level();
    assert(await there.isVisible(), 'He is not back in the fight');
    await menu();
    await level(title);
    const settings = sheet.locator('.settings__list').getByRole('button', { name: /^Cài đặt/ });
    await use(settings);
    await level('Cài đặt');
    await back();
    await level(title);
    await use(settings);
    await level('Cài đặt');
    await use(sheet.locator('.hub-return'));
    await level();
    assert(await there.isVisible(), 'One button does not lead back to the fight');
    return row;
  };

  // The switches the pages hang on, which does no harm once they are open.
  await page.goto(f.origin + '/?try=hub,languages');
  const lobby = page.locator('.lobby:not([inert])');
  await lobby.locator('.button--primary').waitFor();
  const [tower, world] = ['Tháp Vô Hạn', 'Thế Giới Mở'].map((name) => lobby.locator('.lobby__modes').getByRole('button', { name: new RegExp('^' + name) }));
  await until(async () => (await world.getAttribute('data-shut')) === null, 'The server does not know him');
  await use(tower);
  const row = lobby.locator('.lobby__groups button');
  assert.deepEqual((await row.allInnerTexts()).map((text) => text.split('\n').at(-1)), GROUPS);
  for (const [i, name] of GROUPS.entries()) {
    await use(row.nth(i));
    // Whoever looks for company is told in the lobby itself where it is.
    if (name === 'Đồng hành') {
      await lobby.locator('.lobby__about').waitFor();
      continue;
    }
    await level(name);
    assert.equal(await current(), name);
    await back();
    await level();
    await lobby.waitFor();
  }
  await use(tower);
  await use(lobby.locator('.button--primary'));
  await lobby.waitFor({ state: 'detached' });
  const inTower = await fight(ALONE, page.locator('.tower .vitals'), 'Trình đơn');
  await (hand.touch ? page.locator('.hub-tools').getByRole('button', { name: 'Trình đơn', exact: true }).tap() : hand.key(page, hand.menu));
  await level('Trình đơn');
  await use(sheet.locator('.page-ways').getByRole('button', { name: /^Thế Giới Mở/ }));
  await lobby.waitFor();
  await wait(450);
  await use(lobby.locator('.button--primary'));
  await page.locator('.world .vitals').waitFor();
  await page.locator('.lobby').waitFor({ state: 'detached' });
  await wait(600);
  const inWorld = await fight(GROUPS, page.locator('.world .vitals'), 'Thế Giới Mở');
  // Those before the one that the Tower does without. On a small screen a page over a fight that goes on leaves room for the
  // fight or for his health, so there the row begins elsewhere and only its order and its height can be the same.
  const three = (all) => all.slice(0, 3).map(([name, x, y, high]) => (width < 1000 ? [name, high] : [name, x, y, high]));
  assert.deepEqual(three(inWorld), three(inTower), 'The groups stand elsewhere in the open world');
  assert.deepEqual(errors, []);
  await context.close();
}

try {
  const only = process.env.HK_PARTS?.split(',');
  for (const [name, hand] of Object.entries(hands)) {
    if (only && !only.includes(name)) continue;
    await visit(hand);
    console.log('All pages, back by one level and straight back to the fight with the ' + name + ' alone, from the lobby, in the Tower and in the open world');
  }
} finally {
  await f.stop();
}
