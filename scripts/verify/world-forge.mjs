/** The whole road of the two pieces on the real page: from +0 to +9, the lesson, the proof at the dummy and both
 * engravings. Every price, every preview and the page Chỉ số have to say what the server then saves and fights with.
 * Trades are in world-market.mjs. Only fresh characters in the temporary fixture are used. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ resolveHero, strength }] = await Promise.all(['/src/world/build.ts'].map((f) => loader.ssrLoadModule(f))).finally(() =>
  loader.close(),
);
const figure = (n) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
/** As the card writes it, which hides no part of a change. */
const exact = (n) => n.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
/** The numbers that the card of comparison can name. */
const numbers = (h) => {
  const { power, tempo, max, poise } = resolveHero(h);
  return { 'Lực chiến': strength(h).total, Lực: power, Tốc: tempo, 'HP tối đa': max, 'Tư thế': poise };
};
const f = await launch({ features: 'all' });
const db = f.db.connection;
let p;
try {
  const who = await f.server.create('Khúc Lò', { ...places.forge, auto: false }, ['shrine']);
  const { hero } = (await db.query('select hero from world_character where id=$1', [who.id])).rows[0];
  Object.assign(hero, { xp: 73200, ash: 10400, rootKnown: true, owned: ['link', 'sun', 'coal', 'anchor'] });
  hero.journey.book.passed = 2;
  for (const set of hero.presets) Object.assign(set, { weapon: 'sun', charm: 'coal' });
  await db.query('update world_character set hero=$2 where id=$1', [who.id, hero]);
  p = await f.play(who, { touch: true, width: 844, height: 390 });
  p.page.setDefaultTimeout(8000);
  await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  /** The forge and the dummy stand on one line, thirteen metres apart. */
  const walk = async (x) => {
    for (let i = 0; i < 2; i++) await p.page.keyboard.press('Escape');
    await wait(400);
    const side = Math.sign(x - p.self.x),
      key = side > 0 ? 'd' : 'a';
    await p.page.keyboard.down(key);
    await until(() => (x - p.self.x) * side < 0.4, 'The road is blocked', 9000, 8).finally(() => p.page.keyboard.up(key));
    await wait(300);
  };
  const panel = () => p.page.locator('.world-panel');
  const btn = (name) => panel().getByRole('button', { name, exact: typeof name === 'string' });
  const both = async (name) => {
    for (const [width, height] of [
      [1280, 720],
      [844, 390],
    ]) {
      await p.page.setViewportSize({ width, height });
      await wait(300);
      const wide = await p.page.evaluate(() =>
        [...document.querySelectorAll('.world-panel,.settings__part,.settings__list,.hub-might')]
          .filter((e) => e.scrollWidth > e.clientWidth + 3)
          .map((e) => e.className),
      );
      assert.deepEqual(wide, [], name + ' ' + width);
      await p.shot('forge-' + name + '-' + width);
    }
  };
  const workshop = async () => {
    await p.page.keyboard.press('q');
    await panel().locator('.choice').first().getByText('Trang bị', { exact: true }).tap();
    await btn('Cường hóa').tap();
  };
  const levels = () => Object.fromEntries(p.hero.journey.bench.items.map((i) => [i.id, i.level]));
  /** Takes what is on offer. The card has to name every number that changes, as the hero that comes back has it, and what
   * is given up. Says how many numbers there were. */
  const accept = async () => {
    const { version } = p.hero,
      was = numbers(p.hero),
      card = panel().locator('.world-compare');
    await btn('Xác nhận').waitFor();
    const lines = await card.locator('p').allInnerTexts(),
      told = lines.flatMap((line) => {
        const [, label, value] = /^(Lực chiến|Lực|Tốc|HP tối đa|Tư thế)\s+\S+\s+(\S+) \(/.exec(line) ?? [];
        return label ? [[label, value]] : [];
      });
    const lost = lines.filter((line) => /^(Mất|Không mất gì|Ngoài chi phí thì không mất gì)/.test(line)),
      { ash } = p.hero;
    assert.equal(lost.length, 1, 'The card does not say what is lost');
    await btn('Xác nhận').tap();
    await until(() => p.hero.version > version, 'No receipt · ' + p.messages.slice(-2), 6000);
    assert(!lost[0].startsWith('Không') || p.hero.ash >= ash, 'Nothing is lost, says the card, and he paid ' + (ash - p.hero.ash) + ' ash');
    const now = Object.entries(numbers(p.hero)).map(([label, n]) => [label, exact(n)]);
    assert.deepEqual(
      Object.fromEntries(told),
      Object.fromEntries(now.filter(([label, n]) => n !== exact(was[label]))),
    );
    await until(() => p.self.max === resolveHero(p.hero).max, 'The server fights with another health');
    // The hall takes one change after another, not two at once.
    await wait(260);
    return told.length;
  };
  const choose = (name) =>
    panel().getByRole('group', { name: 'Chọn món' }).getByRole('button').filter({ hasText: name }).tap();

  await workshop();
  await btn('Vật liệu').tap();
  await btn('10').tap();
  for (let i = 0; i < 5; i++) {
    await btn('Mua 10 Phôi · 150 tro').tap();
    await accept();
  }
  await btn('Rèn').tap();
  const totals = [strength(p.hero).total];
  const raise = async (name, id, from, to) => {
    await choose(name);
    for (let n = from; n <= to; n++) {
      if (n === 3 && !p.hero.journey.bench.learned) {
        await btn('Để trống').tap();
        await until(() => p.hero.journey.bench.learned, 'lesson of the smith');
        await wait(260);
      }
      await btn('Cường hóa +' + n).tap();
      assert(await accept(), name + ' +' + n + ' shows no change');
      assert.equal(levels()[id], n);
      totals.push(strength(p.hero).total);
    }
  };
  await raise('Nhật kiếm', 'sun', 1, 8);
  await raise('Bùa lửa', 'coal', 1, 8);
  assert.equal(await btn('Cường hóa +9').count(), 0, '+9 before the proof');
  await panel().getByText('Mang món đang đeo đến hình nhân', { exact: false }).waitFor();
  await both('proof');

  // The proof at the dummy, with the keys and the eyes of a player: guard when the ring has closed.
  await walk(places.dummy.x - 1.7);
  await p.page.setViewportSize({ width: 1280, height: 720 });
  const dummy = () => [...p.slots.values()].find((a) => a.kind === 'dummy');
  for (let i = 0; i < 14 && !p.hero.journey.bench.proof; i++) {
    if (!p.frame.held) {
      await p.page.keyboard.press('c', { delay: 40 });
      await btn('Luyện đỡ đòn').click();
      await until(() => p.frame.held, 'No training');
    }
    const seen = await until(
      () => {
        const left = (dummy()?.warn ?? 0) - p.frame.tick;
        return left > 2 && left <= 8;
      },
      'no lesson',
      2500,
      4,
    ).catch(() => false);
    if (seen) await p.page.keyboard.press('j', { delay: 30 });
    await wait(900);
  }
  assert(p.hero.journey.bench.proof, 'No perfect guard at the dummy · ' + p.messages.slice(-3));

  await walk(places.forge.x);
  await workshop();
  await raise('Nhật kiếm', 'sun', 9, 9);
  await raise('Bùa lửa', 'coal', 9, 9);
  assert.deepEqual(levels(), { sun: 9, coal: 9 });
  assert(totals.every((n, i) => !i || n >= totals[i - 1]), 'A step at the forge took strength away: ' + totals);
  await both('nine');

  const bare = strength(p.hero).total;
  await panel().getByRole('button', { name: /^Khắc · / }).first().tap();
  await accept();
  await panel().getByText('Mất 5 HP', { exact: false }).waitFor({ state: 'detached' });
  await choose('Nhật kiếm');
  await panel().getByRole('button', { name: /^Khắc · / }).first().tap();
  await accept();
  const { gear, max, power } = resolveHero(p.hero);
  assert.deepEqual([gear.wide, gear.light], [true, true]);
  assert(strength(p.hero).total < bare, 'Nhẹ chân costs nothing');

  // What the page says is what the blow is made of.
  await p.page.keyboard.press('Escape');
  await p.page.keyboard.press('Escape');
  await wait(400);
  await p.page.locator('.rank__name').click();
  await p.page.getByRole('button', { name: 'Võ kỹ', exact: true }).first().click();
  await p.page.getByRole('button', { name: 'Chỉ số', exact: true }).first().click();
  const might = p.page.locator('.hub-might');
  await might.waitFor();
  const { total, parts } = strength(p.hero);
  assert.equal(await might.locator('h3 b').innerText(), figure(total));
  const shown = (await might.locator('td').allInnerTexts()).map((s) => Number(s.replace('.', '').replace('−', '-')));
  assert.equal(shown.reduce((a, b) => a + b, 0), total, 'The parts do not add up: ' + shown);
  assert.equal(shown.length, 1 + parts.filter((x) => x.source === 'realm' || x.power || x.max || x.tempo || x.poise).length);
  const orb = await p.page.locator('.hub-orb').innerText();
  assert(orb.includes('HP tối đa · ' + max) && orb.includes('Lực · ' + figure(power)), orb);
  assert.equal(p.self.max, max);
  await both('might');
  console.log('From +0 to +9 on both pieces, proof, both engravings and Lực chiến OK', JSON.stringify(totals), total);
} catch (e) {
  console.log(p?.messages.slice(-6));
  await p?.shot('forge-stopped').catch(() => {});
  throw e;
} finally {
  await f.stop();
}
