/** Somebody new plays the first chapter of the story: from the dock to the tablet, to the last camp, where a stalk of bamboo has
 * to fall on an enemy and three wicks have to be won, and back to Mrs Tầm. He goes only where the line on the screen leads, by
 * its own button, and does what stands on the button of the place. `--language=en`, `--size=844x390` (a phone). Writes the
 * times down and leaves a picture of every stop in artifacts/world-play. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { setOf } from './world-sets.mjs';
import { bruteCamp, camps, distance, toward, trees } from '../../src/world/shore.ts';

const { values } = parseArgs({
  options: { language: { type: 'string', default: 'vi' }, size: { type: 'string', default: '1280x720' } },
});
const { language, size } = values,
  [width, height] = size.split('x').map(Number);
const words = {
  vi: { tablet: 'Thắp bia hồi sinh', giver: 'Bà Tầm', choice: 'Để đèn cho bến', agree: 'Xác nhận', follow: 'Theo đuổi', walk: /^Đi tới /, rise: /^(Về bia|Hồi sinh ở bến)$/ },
  en: { tablet: 'Light the stone tablet', giver: 'Mrs Tầm', choice: 'Leave the light to the dock', agree: 'Confirm', follow: 'Follow', walk: /^Go to /, rise: /^(Back to the tablet|Come back at the dock)$/ },
}[language];
// The page as it is by the time the story opens.
process.env.HK_TRY ??= 'languages,hub,tower,tower_classes,keys,feel,footwork,clips,scenery';
const f = await launch({ features: setOf('story') });
let p;
try {
  const guest = await f.server.create('Tân Trúc');
  p = await f.play(guest, {
    width,
    height,
    touch: height < 500,
    prepare: (page) =>
      page.addInitScript((language) => {
        if (location.protocol === 'http:')
          localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language, quality: 'low', sound: 'off' } }));
      }, language),
  });
  const { page } = p,
    keys = page.keyboard,
    story = () => p.hero.journey.story,
    began = performance.now(),
    seconds = () => Math.round((performance.now() - began) / 1000),
    held = new Set();
  let falls = 0,
    pictures = 0,
    slashed = 0,
    cast = 0;
  const log = [];
  const record = async (step) => {
    log.push([step, seconds()]);
    console.log(step, seconds(), 's', { xp: p.hero.xp, hp: p.self.hp, falls, trees: story().trees, wicks: story().reeds });
    await p.shot(`tale-${language}-${size}-${++pictures}-${step}`);
  };
  const steer = async (goal, reach = 1) => {
    const x = goal ? goal.x - p.self.x : 0,
      z = goal ? goal.z - p.self.z : 0;
    let move = '';
    if (Math.hypot(x, z) > reach) {
      if (Math.abs(x) > 0.41 * Math.abs(z)) move += x > 0 ? 'd' : 'a';
      if (Math.abs(z) > 0.41 * Math.abs(x)) move += z > 0 ? 's' : 'w';
    }
    for (const k of [...held]) if (!move.includes(k)) (await keys.up(k), held.delete(k));
    for (const k of move) if (!held.has(k)) (await keys.down(k), held.add(k));
  };
  const foes = () =>
    [...p.slots.values()]
      .filter((a) => a.hp > 0 && ['husk', 'wisp', 'brute'].includes(a.kind) && distance(a, p.self) < 11)
      .sort((a, b) => distance(a, p.self) - distance(b, p.self));
  /** Guards what is about to strike and cuts at the nearest. With `tree` he first gets that stalk between himself and the foe. */
  const fight = async (tree) => {
    const [foe] = foes(),
      { frame } = p;
    if (!foe) return false;
    const danger = foes().some((a) => a.warn > frame.tick && a.warn - frame.tick <= 9 && distance(a, p.self) < a.radius + 4);
    // On the far side of the stalk from the foe, near enough to cut it.
    const angle = tree && toward(foe, tree),
      behind = tree && { x: tree.x + 1.3 * Math.sin(angle), z: tree.z + 1.3 * Math.cos(angle) };
    await steer(behind ?? foe, behind ? 0.4 : 1.6);
    const close = distance(p.self, foe) < 2.4,
      through = tree && distance(p.self, tree) < 1.9 && distance(tree, foe) < 5.5;
    if ((danger || close || through) && frame.tick - slashed > (danger ? 14 : 20)) {
      slashed = frame.tick;
      await keys.press('j', { delay: 35 });
    } else if (!tree && !frame.cast && frame.tick - cast > 22) {
      cast = frame.tick;
      await keys.press('e', { delay: 35 });
    }
    return true;
  };
  const rise = async () => {
    if (!p.frame.dead) return;
    await steer();
    falls++;
    assert(falls < 6, 'Falls again and again');
    await until(() => p.frame.dead === 1, 'The time on the ground does not end', 20000);
    await page.getByRole('button', { name: words.rise }).first().click();
    await until(() => !p.frame.dead && p.self.hp > 0, 'Did not rise');
  };
  const track = page.locator('.world-track');
  /** The line on the screen opens the map, and the map has the button that walks there. */
  const setOut = async () => {
    await track.click({ timeout: 3000 }).catch(() => {});
    await page.locator('.world-panel').getByRole('button', { name: words.walk }).click({ timeout: 2000 }).catch(() => {});
    await wait(350);
    if (await page.locator('.world-panel').count()) await keys.press('Escape');
  };
  /** Goes where the line on the screen leads, by the button on it, and fights what stands in the way. */
  const follow = async (what, there, ms = 150000) => {
    const end = performance.now() + ms;
    let told = 0;
    while (!there()) {
      if (process.env.HK_TELL && performance.now() - told > 5000) {
        told = performance.now();
        console.log(seconds(), Math.round(p.self.x), Math.round(p.self.z), 'hp', p.self.hp, 'xp', p.hero.xp, p.frame.walking, p.frame.combat, await track.innerText().catch(() => ''));
      }
      assert(performance.now() < end, 'Never came to ' + what);
      await rise();
      if (p.frame.combat || foes().some((a) => distance(a, p.self) < 5)) await fight();
      else {
        await steer();
        if (!p.frame.walking) await setOut();
      }
      await wait(60);
    }
    await steer();
  };
  await wait(1500);
  await record('dock');
  // Mrs Tầm stands where he wakes. Whoever wants the line to lead along her tale tells her so.
  await p.use(words.giver);
  const panel = page.locator('.world-panel');
  await panel.getByRole('button', { name: words.follow, exact: true }).first().click();
  await until(() => story().pinned === 'story', 'The tale is not followed');
  await record('asked');
  for (let i = 0; i < 6 && (await panel.count()); i++) (await keys.press('Escape'), await wait(200));
  await follow('the tablet', () => distance(p.self, { x: -43, z: 13 }) < 6 && !p.frame.combat);
  await p.use(words.tablet);
  await until(() => p.hero.quests.includes('shrine'), 'The tablet stays dark');
  await record('tablet');
  await follow('the last camp', () => distance(p.self, camps[bruteCamp]) < 9, 240000);
  await record('camp');
  const mine = trees.slice(bruteCamp * 3, bruteCamp * 3 + 3),
    late = performance.now() + 360000;
  let heard = '';
  while (!story().trees || story().reeds < 3) {
    assert(performance.now() < late, 'The bamboo asks too much: ' + JSON.stringify([story().trees, story().reeds]));
    await rise();
    const now = JSON.stringify({ felled: story().trees, wicks: story().reeds, down: p.frame.trees.map((t) => t.index), foes: foes().map((a) => a.kind), falls });
    if (process.env.HK_TELL && now !== heard) console.log(seconds(), 'hp', p.self.hp, (heard = now));
    const tree = !story().trees && mine.sort((a, b) => distance(a, p.self) - distance(b, p.self))[0];
    if (distance(p.self, camps[bruteCamp]) > 11) await follow('the camp again', () => distance(p.self, camps[bruteCamp]) < 9, 240000);
    else if (!(await fight(tree))) await steer(camps[bruteCamp], 3);
    await wait(60);
  }
  await record('wicks');
  await follow('Mrs Tầm', () => distance(p.self, { x: 0, z: 76 }) < 6 && !p.frame.combat, 240000);
  await record('back');
  await p.use(words.giver);
  await panel.getByRole('button', { name: words.choice, exact: true }).waitFor();
  await record('question');
  await panel.getByRole('button', { name: words.choice, exact: true }).click();
  await panel.getByRole('button', { name: words.agree, exact: true }).click();
  await until(() => story().choices.length === 1, 'The answer was not kept');
  await wait(500);
  await record('told');
  console.log('The first chapter by hand,', language, size, Object.fromEntries(log), falls, 'falls');
} catch (e) {
  console.error(p?.self, p?.messages.slice(-4));
  await p?.shot('tale-failed-' + language).catch(() => {});
  throw e;
} finally {
  await f.stop();
}
