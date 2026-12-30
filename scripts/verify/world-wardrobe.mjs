/** The robes, the jades and the souls of the lords as a player sees them: on the figures of all three callings, on their page,
 * on the card before a change, and in the scene of a soul. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch, watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const only = process.argv.find((a) => a.startsWith('--part='))?.slice(7);

const f = await launch({ features: 'all' });
const robes = ['leaf', 'cloud', 'ember', 'shade', 'ferry', 'bone'],
  jades = ['drop', 'calm', 'twin', 'bell', 'tide', 'veil'];
const make = async (name, place, change) => {
  const guest = await f.server.create(name, place, ['warden']);
  const {
    rows: [{ hero }],
  } = await f.db.connection.query('select hero from world_character where id=$1', [guest.id]);
  change(hero);
  await f.db.connection.query('update world_character set hero=$1 where id=$2', [hero, guest.id]);
  return guest;
};
const wear = (h, calling, robe, jade) => {
  h.calling = calling;
  h.xp = 480;
  h.ash = 900;
  h.owned.push('sun', 'coal');
  Object.assign(h.presets[h.active], { weapon: 'sun', robe, jade });
  Object.assign(h.journey.relics, { won: [0, 1, 2, 3, 4], own: ['leaf', 'cloud', 'drop', 'calm'], forest: 200 });
};
/** One picture from close by, as in world-looks.mjs. */
const near = async (p, name, distance) => {
  await p.page.evaluate((distance) => {
    const { shot } = window.__HON_KIEM__.world;
    for (const [k, v] of Object.entries({ distance, pitch: 0.42, lift: 1 }))
      Object.defineProperty(shot, k, { get: () => v, set() {}, configurable: true });
  }, distance);
  await wait(700);
  await p.shot(name);
};
/** To the smith. With little open he is the only one there, and otherwise the first of a list. */
const smith = async ({ page }) => {
  const several = page.getByRole('button', { name: 'Lò rèn…', exact: true }),
    alone = page.getByRole('button', { name: 'Lò rèn', exact: true });
  await several.or(alone).first().waitFor();
  if (await several.count()) await several.first().click();
  await alone.first().click();
};
const players = [];
const sizes = { 1280: { width: 1280, height: 720 }, 844: { width: 844, height: 390, touch: true } };
const parts = {
  async look() {
    // Whoever has left stays on the ground for a while, so each calling has a place of its own.
    const spots = { sword: ['shore', 0, 76.6], fist: ['lake', 0, 54], seal: ['lake', 0, 62] };
    for (const [calling, [area, x, z]] of Object.entries(spots)) {
      const others = [];
      for (const [i, robe] of robes.entries())
        others.push(
          await f.server.connect(
            await make('Áo ' + calling.slice(0, 2) + i, { area, x: x + (i - 2.6) * 1.25, z: z - 1.2 - 1.2 * (i % 2) }, (h) => wear(h, calling, robe, jades[i])),
          ),
        );
      const p = await f.play(await make('An ' + calling.slice(0, 2), { area, x, z: z + 0.6 }, (h) => wear(h, calling)), { ...sizes[1280], prepare: watched });
      players.push(p);
      await until(() => [...p.slots.values()].filter((a) => a.look && a.name.startsWith('Áo ' + calling.slice(0, 2))).length === robes.length, 'all others with a look');
      await wait(2500);
      await p.shot('wardrobe-' + calling);
      const models = await p.page.evaluate(() => {
        const { world } = window.__HON_KIEM__;
        return [...world.actors.values()]
          .filter(({ target }) => target.kind === 'ronin')
          .map(({ actor }) => [actor.model, actor.body.mesh.geometry.uuid]);
      });
      for (const model of new Set(models.map(([name]) => name)))
        assert.equal(new Set(models.filter(([name]) => name === model).map(([, id]) => id)).size, 1, 'A robe has changed the model');
      await near(p, 'wardrobe-' + calling + '-near', 6.4);
      for (const o of others) o.ws.close();
      await p.context.close();
      await wait(300);
    }
    console.log('Robes and jades on all three figures OK');
  },
  async page() {
    /** Everything about them that is read or pressed, on a wide screen and on a phone. */
    for (const [width, size] of Object.entries(sizes)) {
      const guest = await make('Hồn ' + width, { area: 'shore', x: places.forge.x + (width === '844' ? 2.5 : 4.5), z: places.forge.z + 3 }, (h) => {
        wear(h, 'sword', 'leaf', 'drop');
        h.owned = h.owned.filter((id) => id !== 'coal');
        Object.assign(h.journey.relics, { won: [0, 1], own: ['leaf', 'drop'] });
      });
      const p = await f.play(guest, { ...size, prepare: watched });
      p.page.setDefaultTimeout(6000);
      players.push(p);
      const press = (name) => p.page.getByRole('button', { name, exact: true }).first().click();
      const shot = async (name) => {
        await wait(700);
        await p.shot('relics-' + name + '-' + width);
      };
      await wait(1500);
      await smith(p);
      await shot('forge');
      await press('Áo và ngọc');
      await shot('page');
      const row = p.page.locator('.world-recipe', { hasText: 'Áo Giữ Than' });
      await row.scrollIntoViewIfNeeded();
      await shot('treasures');
      await row.getByRole('button', { name: 'Mang vào' }).click();
      await p.page.getByText('Không còn: Quái ngoài bãi').waitFor();
      await shot('card');
      await press('Xác nhận');
      await until(() => p.hero.presets[p.hero.active].robe === 'ember', 'the robe is not worn');
      await shot('worn');
      const before = p.self.max;
      await press('Hấp thụ');
      await p.page.locator('.hub-soul').waitFor();
      await wait(1100);
      await p.shot('relics-soul-' + width);
      await press('Bỏ qua');
      await p.page.locator('.hub-soul').waitFor({ state: 'detached' });
      assert.deepEqual(p.hero.journey.relics.taken, [0]);
      await until(() => p.self.max > before, 'the soul gave no health');
      // The other soul waits, so its page is back.
      await shot('next');
      await press('Hấp thụ');
      await p.page.locator('.hub-soul').waitFor();
      await p.page.keyboard.press('Escape');
      await p.page.locator('.hub-soul').waitFor({ state: 'detached' });
      assert.deepEqual(p.hero.journey.relics.taken, [0, 1]);
      await near(p, 'relics-own-' + width, 6);
      await p.context.close();
    }
    console.log('Page, card, change and souls at both sizes OK');
  },
  async card() {
    // The same card wherever gear is bought, forged or changed, on a phone.
    const enter = async (name, place, change) => {
      const p = await f.play(await make(name, { area: 'shore', ...place }, change), sizes[844]);
      p.page.setDefaultTimeout(6000);
      players.push(p);
      p.press = (label) => p.page.getByRole('button', { name: label, exact: true }).first().tap();
      /** The card is there and says in words what goes. */
      p.card = async (name, gone) => {
        const lost = p.page.locator('.world-compare :is(.world-alert, [data-loss="true"])', { hasText: gone }).first();
        await lost.waitFor();
        await lost.scrollIntoViewIfNeeded();
        await wait(700);
        await p.shot('relics-card-' + name);
      };
      return p;
    };
    const forge = { x: places.forge.x + 6.5, z: places.forge.z + 3 };
    const buyer = await enter('Mua', forge, (h) => {
      wear(h, 'sword', 'leaf', 'drop');
      h.owned = ['sun', 'coal'];
      h.presets[h.active].charm = 'coal';
    });
    await smith(buyer);
    // She has chosen no branch yet, so the book opens there.
    await buyer.press('Trang bị');
    await buyer.page.locator('.world-recipe', { hasText: 'Vũ kiếm' }).getByRole('button').tap();
    await buyer.card('buy', 'Mất');
    await buyer.context.close();

    const old = { pair: ['pierce', 'crush'], root: 'pursuit', charm: 'cord', sweep: false, third: false, spread: false };
    const writer = await enter('Ghi', { x: forge.x + 2, z: forge.z }, (h) => {
      wear(h, 'sword', 'leaf', 'drop');
      h.xp = 20000;
      h.rootKnown = true;
      h.journey.merits = {
        v: 1,
        focus: 'pierce',
        spare: { preset: { ...old, weapon: 'reed', robe: 'cloud' } },
        won: [],
        goals: [],
        pages: [],
      };
    });
    await writer.page.locator('.rank__name').tap();
    await writer.press('Võ cảnh');
    await writer.press('Dấu ghi công');
    await writer.page.getByText('Tự luyện', { exact: true }).tap();
    await writer.press('Đổi với bộ 1');
    await writer.card('set', 'Không còn: Nhặt hồn');
    await writer.context.close();

    const turner = await enter('Lớp', { ...places.shrine }, (h) => {
      wear(h, 'sword', 'leaf', 'drop');
      h.quests.push('shrine');
    });
    await turner.page.locator('.rank__name').tap();
    await turner.press('Lớp');
    await turner.press('Võ phu');
    await turner.press('Làm Võ phu');
    await turner.page.locator('.world-compare').scrollIntoViewIfNeeded();
    await wait(700);
    await turner.shot('relics-card-class');
    await turner.context.close();
    console.log('One card for buying, sets and class OK');
  },
  async lord() {
    // The rules of a victory are tested in tests/world/relics.test.ts. Here the page only hears of one.
    for (const [width, size] of Object.entries(sizes)) {
      const guest = await make('Than ' + width, { area: 'shore', x: width === '844' ? 0 : 3, z: 76.6 }, (h) => {
        wear(h, 'fist', 'leaf', 'drop');
        Object.assign(h.journey.relics, { won: [], own: ['leaf', 'drop'] });
      });
      const p = await f.play(guest, {
        ...size,
        prepare: (page) =>
          page.addInitScript(() => {
            const Plain = WebSocket;
            window.WebSocket = class extends Plain {
              constructor(...args) {
                super(...args);
                window.__socket = this;
              }
            };
          }),
      });
      p.page.setDefaultTimeout(6000);
      players.push(p);
      const hero = structuredClone(p.hero);
      hero.journey.relics.won.push(0);
      hero.version++;
      const message = 'Vượt ải · Nhận Áo Giữ Than và Hồn Thợ giữ than';
      await p.page.evaluate(
        (m) => window.__socket.onmessage(new MessageEvent('message', { data: JSON.stringify(m) })),
        { op: 'hero', hero, message },
      );
      await p.page.getByRole('heading', { name: 'Thợ giữ than để lại cho bạn' }).waitFor();
      await wait(700);
      await p.shot('relics-lord-' + width);
      await p.context.close();
    }
    console.log('What a beaten lord leaves OK');
  },
};
try {
  for (const [name, part] of Object.entries(parts)) if (!only || only === name) await part();
} catch (e) {
  console.log(e.message);
  for (const [i, p] of players.entries()) await p.shot('wardrobe-stopped-' + i).catch(() => {});
  throw e;
} finally {
  await f.stop();
}
