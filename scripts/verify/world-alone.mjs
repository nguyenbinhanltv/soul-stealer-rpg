/** The open world for one page, with nothing beside it: the gateway and the region of the server run in this process, their store holds
 * nothing and nobody needs Docker or a database. The page is the last that `pnpm build:world:web` has made. What is written is forgotten, so nothing is earned here and no quest moves on. For
 * whatever has to do with rewards, accounts, rooms or a second visit take `launch` of world-browser.mjs.
 *
 *   const world = await alone({ port: 5930, folder: 'artifacts/world-fell', hero: (h) => h.quests.push('lake') });
 *   const page = await world.enter(await browser.newContext(…));
 *   world.region.zone.people.get(world.me).hp = 1;
 *   await world.close(); */
import { WebSocketServer } from 'ws';
import { createServer, preview } from 'vite';

export async function alone({ port, folder, web = 'artifacts/world-web', features = process.env.HK_FEATURES, areaPreview = '', place = {}, hero: dress = () => {} }) {
  const me = 'alone';
  let game;
  const regions = {},
    clocks = [];
  // Only reads the sources of the server. The page is the one that `pnpm build:world:web` has made, which draws in a fraction of the time.
  const vite = await createServer({ logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, hmr: false, ws: false } });
  const load = (file) => vite.ssrLoadModule('/' + file + '.ts');
  const [{ WorldGame }, { Region }, { initial }, { freshHero }, { features: all, spokenTo, unlock }, { HZ }] = await Promise.all(
    ['server/world/game', 'server/world/region', 'server/world/store', 'src/world/build', 'src/world/journey', 'src/world/protocol'].map(load),
  );
  const hero = freshHero('Lam');
  hero.linked = true;
  unlock(hero, features ? features.split(',') : [...all], 0);
  dress(hero);
  const nothing = async () => null;
  const store = { restore: nothing, restoreGate: nothing, save: nothing, keepRoad: nothing, close: nothing, maintain: nothing, persist: async () => [] };
  /** Keeps the time of the wall. After a pause it goes on from there instead of running after it. */
  const keep = (region) => {
    let next = performance.now();
    clocks.push(
      setInterval(() => {
        const now = performance.now();
        if (now - next > 250) next = now;
        for (; next <= now; next += 1000 / HZ) region.step();
      }, 4),
    );
  };
  game = new WorldGame(
    store,
    (error) => {
      throw error;
    },
    4,
    async (boot, emit) => {
      const region = (regions[boot.area] = new Region(boot, emit));
      keep(region);
      return { send: (m) => region.handle(m), ask: async (q) => region.ask(q), dispose: () => {} };
    },
    areaPreview,
  );
  await game.open();
  const people = new WebSocketServer({ noServer: true });
  const site = await preview({
    configFile: false,
    build: { outDir: web },
    preview: { host: '127.0.0.1', port, strictPort: true },
    plugins: [
      {
        name: 'world-alone',
        configurePreviewServer({ middlewares, httpServer }) {
          middlewares.use('/world/session', (_, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ name: hero.name, v: spokenTo(hero), linked: true, invite: false }));
          });
          httpServer.on('upgrade', (req, socket, head) => {
            const { pathname, searchParams: asked } = new URL(req.url, 'http://alone');
            if (pathname !== '/world/live') return socket.destroy();
            people.handleUpgrade(req, socket, head, (ws) =>
              game.join(ws, { id: me, hero, place: { ...initial(), ...place }, receipt: '' }, true, asked.get('resume') ?? ''),
            );
          });
        },
      },
    ],
  });
  const origin = 'http://127.0.0.1:' + port;
  return {
    me,
    hero,
    origin,
    load,
    region: regions.shore,
    lake: regions.lake,
    /** Opens a page and goes into the world with it. */
    async enter(context) {
      const page = await context.newPage();
      page.setDefaultTimeout(25000);
      try {
        const into = page.locator('form .button--primary'),
          again = page.getByRole('button', { name: /^(Tải lại|Reload)$/ });
        await page.goto(origin + '/?world');
        await into.or(again).first().waitFor();
        // On a busy machine a file of the page may not arrive. A player would press the same button.
        if (await again.count()) await again.click();
        await into.click();
        await page.locator('.world .vitals').waitFor();
      } catch (error) {
        await page.screenshot({ path: folder + '/stuck.jpg' });
        throw error;
      }
      return page;
    },
    async close() {
      clocks.forEach(clearInterval);
      for (const ws of people.clients) ws.terminate();
      await site.close();
      await vite.close();
    },
  };
}
