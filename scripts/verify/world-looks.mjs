/** What a fighter has made, earned and set up, seen by its owner and by somebody beside him, on both banks. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE });
const players = [];
/** Everything there is, or only what `change` leaves of it. */
const make = async (name, place, change = () => {}) => {
  const guest = await f.server.create(name, place, ['lake', 'ferry']);
  const {
    rows: [{ hero }],
  } = await f.db.connection.query('select hero from world_character where id=$1', [guest.id]);
  const j = hero.journey,
    piece = (id, model) => ({ id, model, level: 9, revision: 1, guarded: false, lines: ['plain'], bound: true });
  Object.assign(hero.presets[hero.active], { weapon: 'sun', charm: 'pearl' });
  hero.owned.push('sun', 'pearl');
  Object.assign(j.bench, {
    items: [piece('w', 'sun'), piece('c', 'pearl')],
    decor: { seat: 1, chime: 1, frame: 1, mold: 1 },
    pattern: 1,
    pure: ['w'],
  });
  j.bench.refs[hero.active] = { weapon: { id: 'w', line: 0 }, charm: { id: 'c', line: 0 } };
  j.runs.medals = ['Vân than', 'Nét chuông', 'Vượt hiểm · Lò chìm', 'Vượt hiểm · Điện Vọng Chuông'];
  Object.assign(j.stable, { owned: ['horse', 'deer', 'fox', 'bird'], mount: 'horse', pet: 'fox', footsteps: true });
  const roads = Array.from({ length: 40 }, (_, i) => 'x' + i);
  j.stable.visits = { horse: roads, deer: roads };
  j.story.choices = [0, 0, 1, 0];
  change(hero);
  await f.db.connection.query('update world_character set hero=$1 where id=$2', [hero, guest.id]);
  return guest;
};
const enter = async (guest, size) => {
  const prepare = (page) =>
    page.addInitScript(() => {
      const replace = history.replaceState.bind(history);
      history.replaceState = (data, title, url) => replace(data, title, url === '?world' ? '?world&automation' : url);
    });
  const p = await f.play(guest, { ...size, prepare });
  p.page.setDefaultTimeout(7000);
  /** Brings the camera closer for one picture. */
  p.near = async (name, distance) => {
    await p.page.evaluate(
      (distance) => {
        const { shot } = window.__HON_KIEM__.world;
        window.__far = { ...shot };
        for (const [k, v] of Object.entries({ distance, pitch: 0.5, lift: 1 }))
          Object.defineProperty(shot, k, { get: () => v, set() {}, configurable: true });
      },
      distance,
    );
    await wait(350);
    await p.shot(name);
    await p.page.evaluate(() => {
      const { shot } = window.__HON_KIEM__.world;
      for (const k of ['distance', 'pitch', 'lift'])
        Object.defineProperty(shot, k, { value: __far[k], writable: true, configurable: true, enumerable: true });
    });
    await wait(200);
  };
  /** The real finishing cut, caught while its stroke of ink is there. */
  p.finish = async (name) => {
    const ink = () => p.page.evaluate(() => window.__HON_KIEM__.world.effects.stroke.mesh.visible);
    let drawn = false;
    for (let i = 0; i < 40 && !drawn; i++) {
      await p.page.keyboard.press('j');
      for (let k = 0; k < 6 && !drawn; k++) {
        await wait(16);
        drawn = await ink();
      }
    }
    assert(drawn, 'no stroke of ink after a finishing cut');
    await p.shot(name);
    await until(async () => !(await ink()), 'the ink stays', 2000);
  };
  players.push(p);
  return p;
};
const act = async (p, arg) => {
  await p.page.locator('.rank__name').click();
  await p.page.getByRole('button', { name: 'Thú', exact: true }).click();
  await p.page.getByRole('button', { name: arg, exact: true }).click();
  await p.page.keyboard.press('Escape');
  await p.page.keyboard.press('Escape');
  await p.page.locator('.world-panel').waitFor({ state: 'hidden' });
};
const wide = { width: 1200, height: 720 },
  phone = { width: 844, height: 390, touch: true };
try {
  for (const area of ['shore', 'lake']) {
    const at = (x) => (area === 'shore' ? { area, x, z: 76.8 } : { area, x, z: 54 });
    const p = await enter(await make('Tuyết Lam ' + area[0], at(-1)), wide);
    const q = await enter(
      await make('Hàn Sơn ' + area[0], at(1.4), (h) => {
        h.journey.bench.pattern = 2;
        h.journey.stable.mount = 'deer';
        h.journey.stable.pet = 'bird';
      }),
      phone,
    );
    await until(() => [...p.slots.values()].some((a) => a.id === q.me), 'the two do not stand together');
    const looks = Object.fromEntries([...p.slots.values()].filter((a) => a.look).map((a) => [a.id, a.look]));
    assert.deepEqual(looks, { [p.me]: 255 - 8, [q.me]: 255 - 4 });
    await wait(1500);
    await p.shot('looks-' + area);
    await q.shot('looks-' + area + '-844');
    await p.near('looks-' + area + '-near', 5.5);
    await q.near('looks-' + area + '-near-844', 5.5);
    await p.finish('looks-' + area + '-ink');
    await q.finish('looks-' + area + '-ink-844');
    // Not while the sword is still out.
    await wait(5500);
    await act(p, 'Lên thú');
    await act(q, 'Lên thú');
    await until(() => p.frame.riding && q.frame.riding, 'nobody rides');
    await wait(900);
    await p.shot('looks-' + area + '-ride');
    await q.shot('looks-' + area + '-ride-844');
    await p.near('looks-' + area + '-ride-near', 6.5);
    const cost = await p.page.evaluate(() => {
      const { world } = window.__HON_KIEM__,
        { marks, scene } = world;
      let animals = 0;
      scene.traverse((o) => {
        if (o.isInstancedMesh && o.instanceMatrix.count === 130 && o.visible) animals += o.count;
      });
      return { marks: marks.mesh.count, animals };
    });
    console.log(area, 'marks', cost.marks, 'animal parts', cost.animals);
    if (area === 'shore') {
      const { decor } = await p.page.evaluate(() => window.__HON_KIEM__.world.seen());
      assert.deepEqual(decor, ['lamp frame', 'wind chime']);
    }
    for (const player of [p, q]) await player.context.close();
  }
  console.log('Looks on both banks, at both sizes, on foot and riding OK');
} catch (e) {
  for (const [i, p] of players.entries()) await p.shot('looks-stopped-' + i).catch(() => {});
  throw e;
} finally {
  await f.stop();
}
