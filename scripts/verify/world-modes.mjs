/** One page that goes through all three modes: a run in the Tower, the open world, a match hall of the arena and back to the
 * world, several times. It counts what the graphics card was asked for and has not been told to forget, for every canvas there
 * has been. What the Tower held is gone once the world is there, and no round through the arena leaves anything behind.
 * `--rounds=5` goes round more often. */
import { strict as assert } from 'node:assert';
import { parseArgs } from 'node:util';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const { values } = parseArgs({ options: { rounds: { type: 'string', default: '4' } } });
const kinds = ['Texture', 'Buffer', 'Program', 'Framebuffer', 'Renderbuffer', 'VertexArray'];
/** Counts at the door of the card itself, so that nothing the page has forgotten about is missed. */
const counted = (page) =>
  page.addInitScript((kinds) => {
    const all = (window.__cards = []),
      held = new WeakMap(),
      gl = WebGL2RenderingContext.prototype;
    for (const kind of kinds) {
      const create = gl['create' + kind],
        forget = gl['delete' + kind];
      gl['create' + kind] = function () {
        const made = create.call(this);
        if (!held.has(this)) {
          const sets = Object.fromEntries(kinds.map((k) => [k, new Set()]));
          held.set(this, sets);
          all.push({ gl: this, sets });
        }
        held.get(this)[kind].add(made);
        return made;
      };
      gl['delete' + kind] = function (it) {
        held.get(this)?.[kind].delete(it);
        return forget.call(this, it);
      };
    }
  }, kinds);
/** One row for every canvas whose card still stands. */
const cards = (page) =>
  page.evaluate(() =>
    window.__cards.filter(({ gl }) => !gl.isContextLost()).map(({ sets }) => Object.fromEntries(Object.entries(sets).map(([kind, set]) => [kind, set.size]))),
  );

const f = await launch({ features: 'all' }),
  rows = [];
const note = (where, held) => rows.push({ where, ...held });
try {
  const guest = await f.server.create('Ba Cõi', { area: 'lake', x: -71, z: 43, auto: false }, ['lake', 'ferry']);
  await f.db.connection.query('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', [guest.id, { linked: true }]);
  const p = await f.play(guest, { lobby: true, prepare: counted }),
    { page } = p,
    press = (name) => page.getByRole('button', { name, exact: true }).click();
  const mode = (name) => page.locator('.lobby:not([inert]) .lobby__modes').getByRole('button', { name }).click();
  await mode(/^(Tháp Vô Hạn|Infinite Tower)/);
  await page.locator('.lobby .button--primary').click();
  await page.locator('.lobby').waitFor({ state: 'detached' });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'artifacts/world-play/modes-tower.jpg' });
  const tower = await cards(page);
  assert.equal(tower.length, 1, 'The Tower draws on one canvas');
  note('Tower', tower[0]);
  await page.keyboard.press('Escape');
  // The run ends for it, and the page may ask whether that is meant.
  await page.getByRole('button', { name: /^Thế Giới Mở/ }).click();
  const sure = page.getByRole('button', { name: /^(Xác nhận|Kết thúc|Bỏ lượt|Đồng ý)/ });
  await sure.or(page.locator('.lobby:not([inert]) .button--primary')).or(page.locator('.world .vitals')).first().waitFor({ timeout: 30000 });
  if (await sure.count()) await sure.first().click();
  const go = page.locator('.lobby:not([inert]) .button--primary');
  await go.or(page.locator('.world .vitals')).first().waitFor({ timeout: 30000 });
  if (await go.count()) await go.click();
  await page.locator('.world .vitals').waitFor({ timeout: 60000 });
  await until(() => p.self, 'Nobody in the world');
  await page.waitForTimeout(6000);
  const first = await cards(page);
  assert.equal(first.length, 1, 'The canvas of the Tower is still there: ' + JSON.stringify(first));
  note('World', first[0]);
  const seen = { World: [], Arena: [] };
  const look = async (where) => {
    await page.waitForTimeout(5000);
    const all = await cards(page);
    assert.equal(all.length, 1);
    seen[where].push(all[0]);
    note(where, all[0]);
  };
  for (let i = 0; i < +values.rounds; i++) {
    await page.locator('.hub-page').waitFor({ state: 'detached' });
    await press('Đồng hành');
    await press('Vào Võ Đài');
    await until(() => p.frame?.arena, 'Not in the arena');
    await look('Arena');
    await press('Rời Võ Đài');
    await until(() => !p.frame.arena && p.self, 'Not home again');
    await look('World');
  }
  await page.screenshot({ path: 'artifacts/world-play/modes-world.jpg' });
  // The first round may bring what stays. After it nothing grows from round to round.
  for (const [where, [, second, ...later]] of Object.entries(seen))
    for (const kind of kinds)
      assert(later.at(-1)[kind] <= second[kind] + Math.max(2, second[kind] * 0.02), where + ' holds more and more: ' + kind + ' ' + second[kind] + ' → ' + later.at(-1)[kind]);
} finally {
  console.table(rows);
  await f.stop();
}
