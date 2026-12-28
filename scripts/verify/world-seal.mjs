/** An array master and a swordsman share a dock: her own model, her moves at a camp and what the other one sees. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { camps, offset, places, toward } from '../../src/world/shore.ts';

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
  const a = await f.play(seal);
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
  const foe = () =>
    [...a.slots.values()]
      .filter((p) => p.kind !== 'ronin' && p.hp > 0)
      .sort((m, n) => Math.hypot(m.x - a.self.x, m.z - a.self.z) - Math.hypot(n.x - a.self.x, n.z - a.self.z))[0];
  const gap = () => (foe() ? Math.hypot(foe().x - a.self.x, foe().z - a.self.z) : 99);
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
  const seen = { pulse: [], touch: 0, stroke: 0 };
  let last;
  const poll = setInterval(() => {
    if (a.frame === last) return;
    for (const e of (last = a.frame).events) {
      if (e.type === 'pulse') seen.pulse.push(!!e.chained);
      if (e.type === 'swing' && e.by === 'seal') seen.stroke++;
      if (e.type === 'hit') seen.touch++;
    }
  }, 5);
  let ran = false;
  await until(
    async () => {
      await steer(foe() ?? camp);
      if (!ran && a.self.anim === 'run') {
        ran = true;
        await wait(250);
        await near(a, 'seal-run');
      }
      return gap() < 8.2;
    },
    'Never reached the camp',
    9000,
    40,
  );
  await steer();
  await a.page.keyboard.press('k');
  await until(() => a.self.anim === 'inscribe', 'She draws no circle', 2500, 5);
  await near(a, 'seal-inscribe');
  await until(() => seen.pulse.length, 'The circle never opened', 2500, 5);
  await near(b, 'seal-circle-seen', 900, 560);
  assert.equal(seen.pulse[0], true, 'The first beat is the opening one');
  for (const i of [1, 2, 3]) {
    await until(
      async () => {
        await steer(gap() > 6.4 ? foe() : undefined);
        return a.self.anim === 'slash_' + i || !foe();
      },
      'No stroke ' + i + ' ' + JSON.stringify([gap(), a.self, a.frame.tick]),
      9000,
      8,
    );
    await near(a, 'seal-stroke-' + i, 900, 560);
  }
  await steer();
  await until(() => seen.touch > 0, 'Nothing was hit', 3000);
  await until(() => seen.pulse.length >= 4, 'The circle went out early ' + seen.pulse.length, 6000);
  clearInterval(poll);
  console.log('An array master wears her own model, sets a circle on the camp and writes from afar, and the swordsman beside her sees it', JSON.stringify({ beats: seen.pulse.length, hits: seen.touch }));
} finally {
  await f.stop();
}
