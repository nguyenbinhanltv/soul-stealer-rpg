/** Everything that somebody can open once a group is open (`--group=story`, by itself the last one): from the buttons of the
 * screen through every button of every page, for a fighter of the first minute, for one in the middle of the road and for one
 * who has been everywhere. Fails on a way to a page that rests, on a word of a feature that is closed, on what does not fit, and
 * in English on a Vietnamese word that is no name. Says which buttons it saw and could not press again. `--language=en`,
 * `--size=844x390` (a phone), `--who=new,middle,far`. Pictures in artifacts/world-reach. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { inspect } from './world-inspect.mjs';
import { has, setOf } from './world-sets.mjs';
import { origin } from '../../src/world/shore.ts';
import { foreign } from '../../tests/names.ts';

const { values } = parseArgs({
  options: {
    group: { type: 'string', default: 'hunts' },
    language: { type: 'string', default: 'vi' },
    size: { type: 'string', default: '1280x720' },
    who: { type: 'string', default: 'new,middle,far' },
  },
});
const features = (process.env.HK_FEATURES ??= setOf(values.group));
// The page as it is by the time these groups open.
process.env.HK_TRY ??= 'languages,hub,tower,tower_classes,keys,feel,footwork,clips,scenery';
const { language } = values,
  [width, height] = values.size.split('x').map(Number),
  touch = height < 500,
  folder = ['artifacts/world-reach/' + values.group, language, values.size].join('-');
mkdirSync(folder, { recursive: true });

/** What only a closed feature is about. A sword is ridden too, and that is no animal. */
const about = [
  ['guild', /(?<!\p{L})(bang|bang hội|bang chủ|phó bang|tân binh)(?!\p{L})|\bguilds?\b/iu],
  ['market', /(?<!\p{L})(chợ|đấu giá)(?!\p{L})|\b(market|auction)/iu],
  ['pvp', /tranh đèn|chiến bang|lantern war|contest of lanterns/iu],
  ['runs', /phụ bản|lò chìm|điện vọng chuông|\bdungeons?\b/iu],
  ['arts', /sở trường|tá lực|truy ảnh|trấn lộ|\bspecialit(y|ies)\b/iu],
  ['pets', /(?<!\p{L})(thú|yên thêu)(?!\p{L})|\b(animals?|mounts?|mounted|saddles?)\b/iu],
  ['auto', /tự săn/iu],
  ['hunts', /ải săn/iu],
].filter(([feature]) => !has(feature, features));
/** It may be spoken of by whoever says in the same breath that it has to wait: on that line, or two at most below, under the
 * name of a thing and what it asks for. */
const waits = /chưa mở|not open yet/i;
const rests = /đang tạm nghỉ\. Những gì|is closed for now\. What|Máy chủ chưa mở|server has not opened/i;
/** Out of the world, or away from this character. */
const out = /^(Rời|Về sảnh|Về Tháp|Vào Tháp|Vào Võ Đài|Xóa|Đăng xuất|Thoát|Leave|To the lobby|Back to|Enter the|Delete|Sign out|Exit|Reload|Tải lại|Lấy lại|Recover|English$|Tiếng Việt$|Đặt lại|Reset)/i;

/** Into a dungeon or a hunt. From in there the rest cannot be pressed, so these come last. */
const inside = /một mình|alone/i;

const people = {
  new: { quests: [], hero: {}, passed: 0 },
  middle: {
    quests: ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'],
    hero: { xp: 9000, ash: 300, rootKnown: true, owned: ['link', 'focus', 'sun', 'coal'], mastery: { slash: 260, pierce: 250, crush: 40 } },
    passed: 1,
    choices: [0, 1, 0],
  },
  far: {
    quests: ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace'],
    hero: { xp: 60000, ash: 900, rootKnown: true, owned: ['link', 'focus', 'sun', 'coal', 'form'], mastery: { slash: 960, pierce: 960, crush: 500 } },
    passed: 3,
    choices: [0, 1, 0, 1, 0, 1],
  },
};
// Nobody has told the last two chapters before there are dungeons.
if (!has('runs', features))
  Object.assign(people.far, { quests: people.middle.quests, choices: people.far.choices.slice(0, 4) });
const names = { new: 'An', middle: 'Lan', far: 'Mai' };
const f = await launch();
const wrong = [];

async function enter(who) {
  const { quests, hero, passed, choices } = people[who],
    guest = await f.server.create(names[who], { auto: false, ...origin }, quests);
  await f.db.connection.query(
    "UPDATE world_character SET hero=jsonb_set(hero || $2::jsonb, '{journey,book,passed}', $3::jsonb) WHERE id=$1",
    [guest.id, JSON.stringify({ ...hero, linked: true }), String(passed)],
  );
  if (choices && has('story', features))
    await f.db.connection.query("UPDATE world_character SET hero=jsonb_set(hero, '{journey,story}', hero#>'{journey,story}' || $2::jsonb) WHERE id=$1", [guest.id, JSON.stringify({ choices, lamp: choices.length === 6 ? 1 : 0 })]);
  const p = await f.play(guest, {
    touch,
    width,
    height,
    prepare: (page) =>
      page.addInitScript((language) => {
        if (location.protocol === 'http:')
          localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language, quality: 'low', sound: 'off' } }));
      }, language),
  });
  p.board = true;
  p.page.setDefaultTimeout(4000);
  await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await p.page.setViewportSize({ width, height });
  return Object.assign(p, { who });
}

async function walk(p) {
  const { page, who } = p,
    panel = page.locator('.world-panel'),
    list = panel.locator('.settings__list').filter({ visible: true }).last(),
    buttons = list.locator('button').filter({ visible: true }),
    tabs = list.locator('.choice').filter({ visible: true }).first().locator('button');
  const title = () => panel.locator('.menu__title').filter({ visible: true }).last().textContent({ timeout: 800 }).then((s) => s.trim(), () => '');
  const shut = async () => {
    // One button closes every page at once. The key goes back page by page, for where there is no such button.
    await panel.getByRole('button', { name: /^(Về trận|Back to the fight)$/ }).click({ timeout: 250 }).catch(() => {});
    await panel.waitFor({ state: 'detached', timeout: 400 }).catch(() => {});
    for (let i = 0; i < 8 && (await panel.count()); i++) {
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached', timeout: 500 }).catch(() => {});
    }
  };
  const doors = page.locator('.rank__name, .quick button, .hub-tools button, .hub-map, .world-actions button');
  /** Opens the first door and presses what is written on the others, one after the other. */
  const go = async ([door, ...presses]) => {
    const chosen = ([kind, name]) => kind === 'tab' && tabs.and(page.locator('[aria-pressed=true]')).filter({ hasText: name }).count();
    await shut();
    await doors.nth(door).click({ timeout: 1500 }).catch(() => {});
    await panel.waitFor({ timeout: 1200 }).catch(() => {});
    if (!(await panel.count())) return false;
    for (const step of presses) {
      if (await chosen(step)) continue;
      const [kind, name] = step;
      const target = kind === 'group' ? panel.locator('.hub-groups button', { hasText: name }) : (kind === 'tab' ? tabs : buttons).filter({ hasText: name }).first();
      const good = await target.click({ timeout: 1200 }).then(() => true, () => false);
      if (!good) {
        lost.push(presses.map(([, text]) => text).join(' > '));
        return false;
      }
      await page.waitForTimeout(140);
      // On the map a choice points somewhere and the map goes away.
      if (kind === 'tab' && !(await panel.count())) return go([door, ...presses.filter((other) => other !== step)]);
    }
    return (await panel.count()) > 0;
  };
  const pages = new Map(),
    lost = [];
  let shots = 0;
  const look = async (where, path) => {
    // A page fades in, and halfway it lies under itself.
    await page.waitForTimeout(240);
    if (!(await panel.count())) return;
    for (const fault of await page.evaluate(inspect, false)) wrong.push([who, where, fault, path]);
    const text = await panel.innerText().catch(() => ''),
      lines = text.split('\n').filter((line) => line.trim());
    if (rests.test(text) && text.length < 700) wrong.push([who, where, 'rests: ' + text.slice(0, 160).replace(/\s+/g, ' '), path]);
    for (const [feature, word] of about)
      for (const [i, line] of lines.entries())
        if (word.test(line) && !waits.test(lines.slice(i, i + 3).join(' '))) wrong.push([who, where, feature + ' is closed: ' + line.trim().slice(0, 160), path]);
    if (language === 'en') for (const word of new Set(foreign(text))) wrong.push([who, where, 'Vietnamese: ' + word, path]);
    await page.screenshot({ path: `${folder}/${who}-${String(++shots).padStart(2, '0')}-${where.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40)}.jpg`, quality: 80 });
  };
  const faults = async (where) => {
    for (const fault of await page.evaluate(inspect, true)) wrong.push([who, where, fault]);
    const text = await page.locator('.world').innerText();
    for (const [feature, word] of about) if (word.test(text)) wrong.push([who, where, feature + ' is closed: ' + word.exec(text)[0]]);
    await page.screenshot({ path: `${folder}/${who}-00-play.jpg`, quality: 80 });
  };
  await shut();
  await page.waitForTimeout(600);
  await faults('play');
  const paths = Array.from({ length: await doors.count() }, (_, d) => [d]);
  const pressed = new Set();
  let presses = 0;
  while (paths.length) {
    presses++;
    const [path] = paths.splice(Math.max(0, paths.findIndex((way) => !inside.test(way.at(-1)[1]))), 1);
    if (!(await go(path))) {
      // A walk that a button began ends with the first step of his own.
      if (p.frame.walking || p.frame.trip) await page.keyboard.press('KeyS', { delay: 60 });
      continue;
    }
    const name = await title();
    if (!name || pages.has(name)) continue;
    pages.set(name, path);
    await look(name, path);
    // A page opens where it was left, so the way to a button names the tab that it is on.
    const links = [];
    const collect = async (tab) => {
      const all = await buttons.evaluateAll((all) =>
        all.map((b) => [b.disabled || b.getAttribute('aria-disabled') === 'true', !!b.closest('.choice'), b.textContent.trim()]),
      );
      for (const [off, choice, text] of all) if (!off && !choice && text && !out.test(text)) links.push([tab, text]);
    };
    const first = tabs.and(page.locator('[aria-pressed=true]')).first();
    await collect((await first.count()) ? (await first.textContent({ timeout: 800 }).catch(() => '')).trim() : '');
    for (let i = 1; i < Math.min(7, await tabs.count()); i++) {
      const tab = (await tabs.nth(i).textContent({ timeout: 800 }).catch(() => '')).trim();
      if (out.test(tab)) continue;
      await tabs.nth(i).click({ timeout: 1000 }).catch(() => {});
      await look(name + ' ' + tab, path);
      await collect(tab);
    }
    if (path.slice(1).filter(([kind]) => kind !== 'tab').length < 3) {
      for (const group of await panel.locator('.hub-groups button').allTextContents())
        if (!pressed.has('·' + group)) pressed.add('·' + group), paths.push([path[0], ['group', group.trim()]]);
      for (const [tab, text] of links) {
        if (pressed.has(name + '·' + text)) continue;
        pressed.add(name + '·' + text);
        paths.push([...path, ...(tab ? [['tab', tab]] : []), ['button', text]]);
      }
    }
  }
  return { pages, presses, lost };
}

try {
  const all = await Promise.all(
    values.who.split(',').map(async (who) => {
      const p = await enter(who);
      await until(() => p.frame, 'nothing to see');
      return [who, await walk(p)];
    }),
  );
  for (const [who, { pages, presses, lost }] of all) {
    console.log(who, pages.size, 'pages after', presses, 'ways:', [...pages.keys()].join(', '));
    if (lost.length) console.log(who, 'could not press again:', lost.join(' | '));
  }
  const said = [...new Set(wrong.map(([who, where, fault]) => who + ' · ' + where + ' · ' + fault))];
  writeFileSync(folder + '/faults.json', JSON.stringify(wrong, null, 1));
  assert.deepEqual(said, []);
  console.log('Every way leads somewhere,', values.group, language, values.size);
} finally {
  await f.stop();
}
