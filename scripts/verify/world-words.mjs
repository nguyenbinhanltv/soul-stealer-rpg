/** The open world in English (switch `languages`). Somebody of each calling fights at a camp and changes to Vietnamese and
 * back in the middle of it. Another one opens every page at the dock and every tab of it. Fails on a Vietnamese word that is
 * no name, whether it stands on a page, is read out to somebody who cannot see it or is drawn on the ground, and on what
 * does not fit. `HK_CALLINGS=fist` walks one of them, `HK_SIZE=390x844` on another screen. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { inspect } from './world-inspect.mjs';
import { camps, origin } from '../../src/world/shore.ts';
import { foreign } from '../../tests/names.ts';

process.env.HK_TRY ??= 'languages';
const callings = (process.env.HK_CALLINGS || 'sword,fist,seal').split(',');
const [width, height] = (process.env.HK_SIZE || '844x390').split('x').map(Number);
const f = await launch({ features: 'all' });
const wrong = new Set();

/** Writes down every word that has been on the screen, also the short ones between two looks. */
const listen = () => {
  if (location.protocol !== 'http:') return;
  localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language: 'en', quality: 'low', sound: 'off' } }));
  window.__words = new Set();
  const add = (text) => document.documentElement.lang === 'en' && window.__words.add(text);
  const { fillText } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
    add('drawn · ' + text);
    return fillText.call(this, text, ...rest);
  };
  setInterval(() => {
    const walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const e = walk.currentNode.parentElement;
      if (!e.closest('script, style, title, .title__name') && e.checkVisibility()) add(walk.currentNode.data);
    }
    for (const e of document.querySelectorAll('[aria-label], [title], [placeholder]'))
      for (const name of ['aria-label', 'title', 'placeholder']) if (e.checkVisibility()) add(e.getAttribute(name) ?? '');
  }, 100);
};

/** Somebody for whom nearly every door is open, in the realm with the longest name. */
async function enter(name, calling, place) {
  const guest = await f.server.create(name + ' ' + calling, { auto: true, ...place }, ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace']);
  await f.db.connection.query(
    "UPDATE world_character SET hero=jsonb_set(hero || $2::jsonb, '{journey,book,passed}', '3') WHERE id=$1",
    [guest.id, JSON.stringify({ calling, xp: 60000, ash: 500, linked: true, rootKnown: true, owned: ['link', 'focus', 'sun', 'coal'], mastery: { slash: 960, pierce: 240, crush: 960 } })],
  );
  const p = await f.play(guest, { touch: true, width: 844, height: 390, prepare: (page) => page.addInitScript(listen) }),
    { page } = p;
  page.setDefaultTimeout(5000);
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.setViewportSize({ width, height });
  const panel = page.locator('.world-panel');
  const title = () => panel.locator('.menu__title').first().textContent({ timeout: 1000 }).catch(() => '');
  const shut = async () => {
    for (let i = 0; i < 6 && (await panel.count()); i++) {
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached', timeout: 600 }).catch(() => {});
    }
  };
  return Object.assign(p, { panel, title, shut });
}
async function fits(p, where) {
  // A page fades in, and halfway it lies under itself.
  await p.page.waitForTimeout(260);
  // Some buttons send him on his way, and the page closes.
  if (where !== 'play' && !(await p.panel.count())) return;
  for (const fault of await p.page.evaluate(inspect, where === 'play')) wrong.add(p.hero.name + ' · ' + where + ' · ' + fault);
}
async function read(p) {
  const words = await p.page.evaluate(() => [...window.__words]);
  for (const text of words) for (const word of foreign(text)) wrong.add(p.hero.name + ' · ' + word + ' · ' + text.slice(0, 120));
  await p.page.context().close();
  return words.length;
}

async function fight(calling) {
  const p = await enter('An', calling, camps[0]),
    { page, epochs } = p,
    slash = page.locator('.thumb--slash .thumb__label'),
    said = await slash.textContent();
  await until(() => p.frame.combat, calling + ' finds nobody', 20000);
  await fits(p, 'play');
  const change = async (language) => {
    await page.locator('.hub-tools button').nth(2).click();
    await p.panel.locator('.settings__list button', { hasText: /^(Settings|Cài đặt)$/ }).click();
    await page.getByText(language, { exact: true }).first().click();
    await p.shut();
  };
  await change('Tiếng Việt');
  assert.notEqual(await slash.textContent(), said, 'Still English');
  await change('English');
  assert.equal(await slash.textContent(), said);
  assert.equal(p.epochs, epochs, 'It connected again');
  return read(p);
}

async function browse(calling) {
  const p = await enter('Lam', calling, origin),
    { page, panel, title, shut } = p,
    opened = new Set();
  const tabs = async (name) => {
    const choice = panel.locator('.settings__list .choice').first().locator('button');
    await fits(p, name);
    for (let i = 1; i < Math.min(7, await choice.count()); i++) {
      await choice.nth(i).click({ timeout: 1500 }).catch(() => {});
      await fits(p, name + ' ' + (i + 1));
    }
  };
  const doors = page.locator('.rank__name, .quick button, .hub-tools button');
  for (let d = 0; d < (await doors.count()); d++) {
    const open = async () => {
      await shut();
      await doors.nth(d).click({ timeout: 1500 }).catch(() => {});
      await panel.waitFor({ timeout: 1500 }).catch(() => {});
      return panel.count();
    };
    if (!(await open())) continue;
    const links = await panel.locator('.settings__list button').evaluateAll((all) => all.map((b) => !b.disabled && !b.closest('.choice') && b.textContent.trim()));
    await tabs(await title());
    for (const [i, name] of links.entries()) {
      // What leaves this world, or this character, is not opened.
      if (!name || opened.has(name) || /^(Back|Leave|Enter|Delete|Exit)/.test(name) || !(await open())) continue;
      opened.add(name);
      const before = await title();
      await panel.locator('.settings__list button').nth(i).click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(150);
      if ((await panel.count()) && (await title()) !== before) await tabs(name);
    }
  }
  assert.ok(opened.size > 15, 'Only ' + [...opened]);
  await shut();
  return read(p);
}

try {
  for (const calling of callings) console.log('Read as', calling, await fight(calling), 'texts in a fight,', await browse(calling), 'on the pages');
} finally {
  await f.stop();
}
assert.deepEqual([...wrong], []);
console.log('English all through', callings.join(', '));
