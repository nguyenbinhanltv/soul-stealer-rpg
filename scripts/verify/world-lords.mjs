/** A lord of the Tower in the open world, seen by somebody who plays against him: a picture of every blow while it is
 * announced, while it lands and after it, his door on the page, and the way home with what he left behind.
 *
 * `--lord=dragon`, `--level=low`, `--small` on a phone, `--hard`, `--party` with three others of all three callings. Without
 * a graphics card add `HK_SOFTWARE=1`. */
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const { values } = parseArgs({
  options: {
    lord: { type: 'string', default: 'dragon' },
    level: { type: 'string', default: 'high' },
    small: { type: 'boolean', default: false },
    hard: { type: 'boolean', default: false },
    party: { type: 'boolean', default: false },
    /** Seconds after which it is enough, although he still stands. */
    seconds: { type: 'string', default: '400' },
  },
});
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ hands }, { isLord, lordKinds }, { expeditions, fights }, { key }] = await Promise.all(
  ['/tests/world/lordPlayer.ts', ...['lords', 'runs', 'protocol'].map((f) => '/src/world/' + f + '.ts')].map((f) => loader.ssrLoadModule(f)),
).finally(() => loader.close());
const { lord: kind, level } = values;
assert(lordKinds.includes(kind), 'No such lord');
const tag = ['lord', kind, level, values.small && 'small', values.hard && 'hard', values.party && 'four'].filter(Boolean).join('-');

const f = await launch({ features: 'all' });
const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace', ...lordKinds.slice(0, lordKinds.indexOf(kind))];
/** Somebody who can take a few blows, so that every one of them is seen. */
async function account(name, x, calling = 'sword') {
  const made = await f.server.create(name, { x, z: 78, area: 'shore', auto: false }, quests);
  await f.db.connection.query(
    "UPDATE world_character SET hero=jsonb_set(hero || $2::jsonb, '{journey,book,passed}', '3'::jsonb) WHERE id=$1",
    [made.id, JSON.stringify({ calling, xp: 50000 })],
  );
  return made;
}
const lordOf = (all) => all.filter((a) => isLord(a.kind)).sort((a, b) => a.id.slice(1) - b.id.slice(1))[0];
const codes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] };
async function steer(p) {
  const { frame, self } = p,
    run = frame?.run,
    lord = lordOf([...p.slots.values()]);
  if (!run?.lord || !self || !lord) return;
  const want = hands(run.lord, lord, self, frame.tick + 4, frame.cast <= 0);
  for (const axis of ['x', 'z'])
    for (const [i, code] of codes[axis].entries()) {
      const wanted = Math.abs(want[axis]) > 0.38 && want[axis] > 0 === !!i;
      if (wanted === p.held.has(code)) continue;
      wanted ? p.held.add(code) : p.held.delete(code);
      await p.page.keyboard[wanted ? 'down' : 'up'](code);
    }
  if (want.keys) await p.page.keyboard.press(want.keys === key.slash ? 'KeyJ' : 'KeyK', { delay: 25 });
}
const bots = [];
try {
  const p = await f.play(await account('An', 0), {
    ...(values.small ? { touch: true, width: 844, height: 390 } : {}),
    prepare: async (page) => {
      await watched(page);
      await page.addInitScript((quality) => {
        if (location.protocol !== 'http:') return;
        localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, adaptive: false } }));
      }, level);
    },
  });
  p.held = new Set();
  const press = (name) => {
    const button = p.page.getByRole('button', { name, exact: true }).first();
    return values.small ? button.tap() : button.click();
  };
  const place = expeditions[kind].name;
  await press('Đồng hành');
  await press('Tìm nhóm');
  await press(place);
  if (values.hard) await press('Hiểm');
  await p.page.waitForTimeout(700);
  await p.shot(tag + '-door');
  if (values.party) {
    for (const [i, calling] of ['fist', 'seal', 'sword'].entries()) {
      const bot = await f.server.connect(await account('Bạn ' + (i + 1), i - 1, calling), (bot, m) => {
        if (m.op !== 'frame') return;
        bot.slots ??= new Map();
        if (m.full) bot.slots.clear();
        for (const s of m.removed) bot.slots.delete(s);
      });
      bots.push(bot);
    }
    await press('Tìm người cùng ải');
    for (const bot of bots) bot.act(`run:${kind}:${values.hard ? 1 : 0}:seek:blade:vi`);
    await until(() => p.frame.lobby && !p.frame.lobby.search && p.frame.lobby.names.length === 4, 'no group of four');
    await p.shot(tag + '-lobby');
    for (const bot of bots) bot.act('run:ready');
    await press('Sẵn sàng');
  } else await press('Vào một mình');
  await until(() => p.frame.run?.kind === kind, 'nobody behind the door');
  const seen = new Set(),
    begun = Date.now();
  const picture = async (name, after = 0) => {
    if (seen.has(name)) return;
    seen.add(name);
    await p.page.waitForTimeout(after);
    await p.shot(tag + '-' + name);
  };
  let looking = Promise.resolve();
  const timer = setInterval(() => {
    const run = p.frame?.run?.lord;
    if (!run) return;
    const name = [run.act || run.motion, run.act ? run.motion : ''].filter(Boolean).join('-'),
      goes = run.strokes.find((s) => s.run && p.frame.tick > s.lands + 8 && p.frame.tick < s.ends - 20),
      about = run.strokes.find((s) => s.lands > p.frame.tick && p.frame.tick - s.from > (s.lands - s.from) * 0.6);
    const shot = goes ? name + '-runs' : about ? name + '-shown' : p.frame.tick - run.since > 8 ? name : '';
    if (shot) looking = looking.then(() => picture(shot));
  }, 40);
  while (p.frame.run && Date.now() - begun < values.seconds * 1000) {
    await steer(p);
    for (const bot of bots) {
      const run = bot.frame?.run,
        actors = [...(p.slots?.values() ?? [])],
        self = actors.find((a) => a.id === bot.me),
        lord = lordOf(actors);
      if (!run?.lord || !self || !lord) continue;
      const { x, z, keys } = hands(run.lord, lord, self, bot.frame.tick + 3, bot.frame.cast <= 0);
      bot.send({ op: 'input', data: { x, z, keys } });
    }
    await p.page.waitForTimeout(40);
  }
  clearInterval(timer);
  await looking;
  for (const code of p.held) await p.page.keyboard.up(code);
  console.log(tag, Math.round((Date.now() - begun) / 1000) + ' s', [...seen].join(' '), p.messages.slice(-2));
  assert(!p.frame.run, 'He still stands');
  await p.page.waitForTimeout(1500);
  await p.shot(tag + '-after');
  assert(p.messages.some((m) => m.includes(fights[kind])), 'Not a word about him');
} finally {
  for (const bot of bots) bot.ws.terminate();
  await f.stop();
}
