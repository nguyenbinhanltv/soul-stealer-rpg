/** A master of seals and a swordsman share a dock: her own model, her moves at a camp and what the other one sees. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { camps, offset, places, toward } from '../../src/world/shore.ts';
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ array }, { skills, stages }] = await Promise.all(['/src/world/callings.ts', '/src/world/crafts/seal.ts'].map((file) => loader.ssrLoadModule(file))).finally(() => loader.close());

const f = await launch({ features: 'all' });
try {
  const camp = camps[0];
  // Between the dock and the camp, out of sight of its husks.
  const way = toward(camp, places.dummy);
  const spot = (far, side = 0) => {
    const { x, z } = offset(offset(camp, way, far), way + Math.PI / 2, side);
    return { x, z };
  };
  const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
  const seal = await f.server.create('Sen', spot(13), quests);
  const sword = await f.server.create('Hà', spot(15, 2.5), quests);
  await f.db.connection.query(`UPDATE world_character SET hero=hero || '{"xp":12000,"calling":"seal"}'::jsonb WHERE id=$1`, [seal.id]);
  // Nobody pays for the model before somebody of that calling is about.
  const asked = [];
  const watch = (page) => page.on('request', (r) => r.url().includes('/assets/transu') && asked.push(r.url()));
  const b = await f.play(sword, { prepare: watch });
  await wait(700);
  assert.deepEqual(asked, []);
  // With the keys that have a place for all four skills.
  const a = await f.play(seal, { prepare: (page) => page.addInitScript(() => location.protocol === 'http:' && sessionStorage.setItem('hon-kiem.try', 'keys')) });
  await until(() => a.self.calling === 'seal', 'Calling not sent');
  await until(() => asked.length === 1, 'The swordsman never fetched the model of the other one');
  await wait(900);
  const near = async (p, name, w = 460, h = 420) => {
    const { width, height } = p.page.viewportSize();
    await p.page.screenshot({
      path: 'artifacts/world-play/' + name + '.jpg',
      quality: 94,
      clip: { x: (width - w) / 2, y: (height - h) / 2 - 20, width: w, height: h },
    });
  };
  await a.shot('seal-dock');
  await b.shot('seal-seen');
  await near(a, 'seal-idle');
  // She walks up to the camp with the keys of a player, and shows how she runs on the way.
  const far = (p) => Math.hypot(p.x - a.self.x, p.z - a.self.z);
  // Only of this camp, or the camp itself once nobody is left. At the next one the swordsman would not hear of her any more.
  const foe = () =>
    [...a.slots.values()].filter((p) => p.kind !== 'ronin' && p.hp > 0 && Math.hypot(p.x - camp.x, p.z - camp.z) < 12).sort((m, n) => far(m) - far(n))[0] ?? camp;
  const gap = () => far(foe());
  const held = new Set();
  const steer = async (to) => {
    const want = new Set();
    if (to) {
      const dx = to.x - a.self.x,
        dz = to.z - a.self.z,
        d = Math.hypot(dx, dz);
      if (dx / d > 0.38) want.add('d');
      if (dx / d < -0.38) want.add('a');
      if (dz / d > 0.38) want.add('s');
      if (dz / d < -0.38) want.add('w');
    }
    for (const k of held) if (!want.has(k)) (held.delete(k), await a.page.keyboard.up(k));
    for (const k of want) if (!held.has(k)) (held.add(k), await a.page.keyboard.down(k));
  };
  // What is judged is all that the region has said, frame by frame. A picture may take longer than the thing it is to show.
  // `beats`: of each circle, by how many are still to come.
  const told = { anims: new Set(), hits: 0, beats: new Map(), acts: [] },
    shown = { beats: new Set(), acts: [] };
  a.onFrame = ({ tick, events }) => {
    told.anims.add(a.self.anim);
    for (const e of events) {
      if (e.type === 'pulse' && !e.remote) told.beats.set(e.ring, (told.beats.get(e.ring) ?? new Map()).set(e.amount, { tick, opening: !!e.chained }));
      if (e.type === 'hit' && !e.hurt) told.hits++;
      if (e.type === 'act' && !e.remote) told.acts.push(e);
    }
  };
  b.onFrame = ({ events }) => {
    for (const e of events) {
      if (e.type === 'pulse' && e.remote) shown.beats.add(e.ring);
      if (e.type === 'act' && e.remote) shown.acts.push(e);
    }
  };
  await steer(places.dummy);
  await until(() => a.self.anim === 'run', 'She does not run', 5000, 5);
  await near(a, 'seal-run');
  await steer();
  const free = () => /^(idle|run|slash_)/.test(a.self.anim);
  /** Uses a skill until this has come of it: a blow of the camp may break it off, and then nothing has. */
  const use = async (key, done, message) => {
    let pressed = 0;
    await until(
      async () => {
        await steer(gap() > 7.4 ? foe() : undefined);
        const ready = !a.frame.rests[key] && free() && gap() < 8.2 && performance.now() - pressed > 700;
        if (ready) (pressed = performance.now()), await a.page.keyboard.press(key);
        return done();
      },
      message + ' ' + JSON.stringify([gap(), a.self, a.frame.rests, a.frame.craft, a.frame.refused]),
      45000,
      8,
    );
  };
  await use('e', () => told.beats.size, 'No circle ever opened');
  await near(a, 'seal-circle');
  const [[first, beats]] = told.beats;
  await until(() => shown.beats.has(first), 'The swordsman never saw it');
  await near(b, 'seal-circle-seen', 900, 560);
  assert.deepEqual([...beats].slice(0, 2).map(([left, { opening }]) => [left, opening]), [[array.beats - 1, true], [array.beats - 2, false]].slice(0, beats.size), 'The first beat is the opening one');
  for (const i of [1, 2, 3]) {
    await until(
      async () => {
        await steer(gap() > 6.4 ? foe() : undefined);
        return told.anims.has('slash_' + i);
      },
      'No stroke ' + i + ' ' + JSON.stringify([gap(), a.self, a.frame.tick]),
      30000,
      8,
    );
    await near(a, 'seal-stroke-' + i, 900, 560);
  }
  await until(() => told.hits > 0, 'Nothing was hit', 5000);
  await until(() => beats.size >= array.beats, 'The circle went out early', 12000);
  // One after the other at the pace of the rules, whoever is still there, give or take the few ticks that one message covers.
  const ticks = [...beats.values()].map(({ tick }) => tick);
  assert(Math.abs(ticks.at(-1) - ticks[0] - (array.beats - 1) * skills.inscribe.echo) <= 12, 'Not in time ' + ticks);

  await until(() => !a.frame.craft?.circles?.length, 'The circle never went out', 5000);
  assert.equal(beats.size, array.beats);

  // Once more, and this time she changes places with it, and then ends it.
  const did = (list, skill) => list.find((e) => e.skill === skill && e.amount === Math.max(...Object.values(stages[skill])));
  await use('e', () => a.frame.craft?.circles?.length, 'No second circle');
  await steer();
  const [circle] = a.frame.craft.circles;
  /** Presses this for as long as there is a circle to use it on. */
  const spend = (key, skill) =>
    until(
      async () => {
        if (free() && !a.frame.rests[key]) await a.page.keyboard.press(key);
        return did(told.acts, skill) || !a.frame.craft?.circles?.length;
      },
      'Nothing came of ' + skill,
      15000,
      100,
    );
  await spend('q', 'shift');
  const went = did(told.acts, 'shift');
  assert(went, 'The circle went out before she could change places with it ' + JSON.stringify([a.self, a.frame.refused]));
  assert(Math.hypot(went.to.x - circle.x, went.to.z - circle.z) < 0.1, 'She did not go where it lay');
  await spend('f', 'unseal');
  const burst = did(told.acts, 'unseal');
  assert(burst, 'The circle went out before she could burst it ' + JSON.stringify([a.self, a.frame.refused]));
  // It burst where she had stood before.
  assert(Math.hypot(burst.x - went.x, burst.z - went.z) < 0.1, 'It did not burst where she had stood');
  await near(a, 'seal-unsealed', 900, 560);
  await until(() => ['shift', 'unseal'].every((skill) => did(shown.acts, skill)), 'The swordsman did not see both');
  await until(() => !a.frame.craft?.circles?.length, 'The circle still burns', 4000);
  console.log(
    'A master of seals wears her own model, sets a circle on the camp, writes from afar, changes places with her circle and bursts it, and the swordsman beside her sees it',
    JSON.stringify({ beats: beats.size, hits: told.hits }),
  );
} finally {
  await f.stop();
}
