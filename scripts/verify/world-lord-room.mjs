/** What the scripts have in common that go into the room of a lord of the Tower: somebody who may enter, three others of all
 * three callings who join him, and hands for all of them that see no more than every player is shown. */
import { createServer } from 'vite';
import { watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const [{ hands }, lords, { expeditions, fights }, { key }] = await Promise.all(
  ['/tests/world/lordPlayer.ts', ...['lords', 'runs', 'protocol'].map((f) => '/src/world/' + f + '.ts')].map((f) => loader.ssrLoadModule(f)),
).finally(() => loader.close());
const { isLord } = lords;
export const { lordKinds } = lords;
export const lordName = (kind) => fights[kind];

const codes = { x: ['KeyA', 'KeyD'], z: ['KeyW', 'KeyS'] };
const lordOf = (all) => all.filter((a) => isLord(a.kind)).sort((a, b) => a.id.slice(1) - b.id.slice(1))[0];
/** Somebody who can take a few blows, so that every one of them is seen. */
async function account(f, kind, name, x, calling = 'sword') {
  const quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace', ...lordKinds.slice(0, lordKinds.indexOf(kind))];
  const made = await f.server.create(name, { x, z: 78, area: 'shore', auto: false }, quests);
  await f.db.connection.query(
    "UPDATE world_character SET hero=jsonb_set(hero || $2::jsonb, '{journey,book,passed}', '3'::jsonb) WHERE id=$1",
    [made.id, JSON.stringify({ calling, xp: 50000 })],
  );
  return made;
}

/** Goes in on a page at this quality, by the buttons a player has, alone or as four. `look` hears of the door and the lobby. */
export async function visit(f, { kind, level, hard = false, party = false, small = false, size = {}, script, look = () => {} }) {
  const p = await f.play(await account(f, kind, 'An', 0), {
    ...(small ? { touch: true, width: 844, height: 390 } : {}),
    ...size,
    prepare: async (page) => {
      await watched(page);
      if (script) await page.addInitScript(script);
      await page.addInitScript((quality) => {
        if (location.protocol !== 'http:') return;
        localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality, adaptive: false } }));
      }, level);
    },
  });
  const held = new Set(),
    bots = [];
  const press = (name) => {
    const button = p.page.getByRole('button', { name, exact: true }).first();
    return small ? button.tap() : button.click();
  };
  const stop = async () => {
    for (const code of held) await p.page.keyboard.up(code).catch(() => {});
    held.clear();
    for (const bot of bots.splice(0)) bot.ws.terminate();
  };
  try {
    await press('Đồng hành');
    await press('Tìm nhóm');
    await press(expeditions[kind].name);
    if (hard) await press('Hiểm');
    await p.page.waitForTimeout(700);
    await look('door', p);
    if (party) {
      for (const [i, calling] of ['fist', 'seal', 'sword'].entries())
        bots.push(
          await f.server.connect(await account(f, kind, 'Bạn ' + (i + 1), i - 1, calling), (bot, m) => {
            if (m.op !== 'frame') return;
            bot.slots ??= new Map();
            if (m.full) bot.slots.clear();
            for (const s of m.removed) bot.slots.delete(s);
          }),
        );
      await press('Tìm người cùng ải');
      for (const bot of bots) bot.act(`run:${kind}:${hard ? 1 : 0}:seek:blade:vi`);
      await until(() => p.frame.lobby && !p.frame.lobby.search && p.frame.lobby.names.length === 4, 'no group of four');
      await look('lobby', p);
      for (const bot of bots) bot.act('run:ready');
      await press('Sẵn sàng');
    } else await press('Vào một mình');
    await until(() => p.frame.run?.kind === kind, 'nobody behind the door');
  } catch (e) {
    await stop();
    throw e;
  }
  async function steer() {
    const { frame, self } = p,
      run = frame?.run,
      lord = lordOf([...p.slots.values()]);
    if (!run?.lord || !self || !lord) return;
    const want = hands(run.lord, lord, self, frame.tick + 4, frame.cast <= 0);
    for (const axis of ['x', 'z'])
      for (const [i, code] of codes[axis].entries()) {
        const wanted = Math.abs(want[axis]) > 0.38 && want[axis] > 0 === !!i;
        if (wanted === held.has(code)) continue;
        wanted ? held.add(code) : held.delete(code);
        await p.page.keyboard[wanted ? 'down' : 'up'](code);
      }
    if (want.keys) await p.page.keyboard.press(want.keys === key.slash ? 'KeyJ' : 'KeyK', { delay: 25 });
  }
  /** What everybody does for the next few ticks. */
  async function step() {
    await steer();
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
  /** Home before he has fallen, by the button that asks first. */
  async function leave() {
    for (const code of held) await p.page.keyboard.up(code);
    held.clear();
    for (const bot of bots) bot.act('run:leave');
    for (let i = 0; i < 5 && p.frame.run; i++) {
      if (!i) await p.page.locator('.world-track').click();
      await press('Rời ải').catch(() => {});
      await p.page.getByRole('button', { name: 'Xác nhận rời ải', exact: true }).click({ timeout: 1500 }).catch(() => {});
      await p.page.waitForTimeout(400);
    }
  }
  return { p, bots, step, leave, stop };
}
