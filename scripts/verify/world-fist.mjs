/** A fist fighter and a swordsman share a dock: his own model, his moves in a camp and what the other one sees. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { allBut, until } from './world-fixture.mjs';
import { camps, offset, places, toward } from '../../src/world/shore.ts';

// With the Q of the Arena, which carries him. What the open world has in its place: world-still.mjs.
const f = await launch({ features: allBut('skills_still') });
try {
  const camp = camps[0];
  // Between the dock and the camp, out of sight of its husks.
  const way = toward(camp, places.dummy);
  const spot = (far, side = 0) => {
    const { x, z } = offset(offset(camp, way, far), way + Math.PI / 2, side);
    return { x, z };
  };
  const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden'];
  const fist = await f.server.create('Lâm', spot(13), quests);
  const sword = await f.server.create('Hà', spot(15, 2.5), quests);
  await f.db.connection.query(`UPDATE world_character SET hero=hero || '{"xp":12000,"calling":"fist"}'::jsonb WHERE id=$1`, [fist.id]);
  // Nobody pays for the model before somebody of that calling is about.
  const asked = [];
  const watch = (page) => page.on('request', (r) => r.url().includes('/assets/vophu') && asked.push(r.url()));
  const b = await f.play(sword, { prepare: watch });
  await wait(700);
  assert.deepEqual(asked, []);
  const a = await f.play(fist);
  await until(() => a.self.calling === 'fist', 'Calling not sent');
  await until(() => asked.length === 1, 'The swordsman never fetched the model of the other one');
  await wait(900);
  const seen = () => [...b.slots.values()].find((p) => p.id === a.me);
  const near = async (p, name, w = 460, h = 420) => {
    const { width, height } = p.page.viewportSize();
    await p.page.screenshot({
      path: 'artifacts/world-play/' + name + '.jpg',
      quality: 94,
      clip: { x: (width - w) / 2, y: (height - h) / 2 - 20, width: w, height: h },
    });
  };
  await a.shot('fist-dock');
  await b.shot('fist-seen');
  await near(a, 'fist-idle');
  // He walks up to the camp with the keys of a player, and shows how he runs on the way.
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
  const palms = [],
    anims = new Set();
  a.onFrame = ({ events }) => {
    anims.add(a.self.anim);
    palms.push(...events.filter((e) => e.type === 'palm' && !e.remote));
  };
  let ran = false;
  await until(
    async () => {
      await steer(foe() ?? camp);
      if (!ran && a.self.anim === 'run') {
        ran = true;
        await wait(250);
        await near(a, 'fist-run');
      }
      return gap() < 5.8;
    },
    'Never reached the camp',
    9000,
    40,
  );
  const before = { x: a.self.x, z: a.self.z };
  await a.ask('second');
  await until(() => a.self.anim === 'rush', 'No rush', 2500, 5);
  await steer();
  await near(a, 'fist-rush');
  await near(b, 'fist-rush-seen', 900, 560);
  await until(() => a.self.anim !== 'rush', 'The rush never ended', 2500);
  assert(Math.hypot(a.self.x - before.x, a.self.z - before.z) > 1.2, 'He did not close in');
  await until(() => palms.length === 2, 'Both blows of a rush are shown', 1500);
  for (const i of [1, 2, 3]) {
    await until(
      async () => {
        await steer(gap() > 1.9 ? foe() : undefined);
        return a.self.anim === 'slash_' + i || !foe();
      },
      'No blow ' + i + ' ' + JSON.stringify([gap(), a.self]),
      9000,
      8,
    );
    await near(a, 'fist-blow-' + i);
  }
  await steer();
  console.log('A fist fighter wears his own model, closes in on the camp and lands both blows, and the swordsman beside him sees it');
} finally {
  await f.stop();
}
