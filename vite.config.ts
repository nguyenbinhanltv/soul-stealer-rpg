/// <reference types="vitest/config" />
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { bundleRules } from './scripts/rules.ts';
import { styles } from './scripts/styles.ts';
import { follow } from './server/almanac.ts';
import { createApi } from './server/api.ts';
import { Judge } from './server/judge.ts';
import { Signer } from './server/receipt.ts';
import { Shelf } from './server/shelf.ts';

/** The headers nginx sends in production, so `vite preview` and the browser check run under the same policy. */
const securityHeaders = Object.fromEntries(
  [...readFileSync(new URL('./deploy/nginx/security-headers.conf', import.meta.url), 'utf8').matchAll(/^add_header (\S+) "(.*)" always;$/gm)].map(
    ([, name, value]) => [name, value],
  ),
);

const RULES = 'virtual:rules';

/**
 * Two things about the leaderboard. The page has to know the name of its rules, and the board server needs the rules
 * themselves: `vite build` writes them to rules.js beside the page.
 *
 * And it gives `vite` and `vite preview` a leaderboard of their own, kept in .data/ unless BOARD_FILE names another place.
 */
function board(): Plugin {
  const { VITEST, BOARD_FILE = '.data/board.sqlite', RECEIPT_KEY, WORLD_URL } = process.env;
  let shelf: Shelf | null = null;

  const mount = async ({ middlewares }: { middlewares: Connect.Server }, rules?: string) => {
    if (VITEST) return;
    const own = new Shelf(BOARD_FILE === ':memory:' ? undefined : join(dirname(BOARD_FILE), 'rules'));
    if (rules) own.own = own.put(rules);
    shelf = own;
    // node:sqlite came with Node 22.13. Without it the game plays on and says that the board is closed.
    const store = await import('./server/store.ts').then(({ Store }) => new Store(BOARD_FILE)).catch(() => null);
    const answer = createApi(store && { store, judge: new Judge(store, own), signer: RECEIPT_KEY ? new Signer(RECEIPT_KEY) : null });
    middlewares.use((request, response, next) => (request.url?.startsWith('/api/') ? void answer(request, response) : next()));
    if (store && WORLD_URL) follow(store, WORLD_URL);
  };
  return {
    name: 'board',
    resolveId: (id) => (id === RULES ? `\0${RULES}` : null),
    async load(id) {
      if (id !== `\0${RULES}`) return null;
      const { name, code, sources } = await bundleRules();
      if (this.environment.mode === 'build') this.emitFile({ type: 'asset', fileName: 'rules.js', source: code });
      else if (shelf) {
        // While the game is being worked on, every change to its rules is a new version of them.
        for (const source of sources) this.addWatchFile(source);
        shelf.own = shelf.put(code);
      }
      return `export const RULES = ${JSON.stringify(name)};`;
    },
    configureServer: (server) => mount(server),
    async configurePreviewServer(server) {
      const { root, build } = server.config;
      const file = resolve(root, build.outDir, 'rules.js');
      if (!existsSync(file)) console.warn('rules.js is missing from the build, so the leaderboard gives out no tickets');
      await mount(server, existsSync(file) ? readFileSync(file, 'utf8') : undefined);
    },
  };
}

/**
 * vitest reads every imported name again from an object at each use, which costs a long simulation as much as its own work.
 * V8 keeps the fields of an object that serves as a prototype in the fast form, so that is what every module is made here.
 */
const quickModules: Plugin = {
  name: 'quick-modules',
  enforce: 'post',
  transform: (code, id) => (/\/(src|server|tests)\/.*\.tsx?$/.test(id) ? { code: `${code}\nObject.create(__vite_ssr_exports__);`, map: null } : null),
};

export default defineConfig({
  plugins: [react(), board(), process.env.VITEST ? quickModules : null],
  css: styles,
  server: {
    proxy: process.env.WORLD_URL ? { '/world/': { target: process.env.WORLD_URL, ws: true } } : undefined,
    // Setting deny replaces Vite's built-ins. Keep them and exclude the board and world stores.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/.data/**'] },
    watch: { ignored: ['**/.data/**', '**/artifacts/**'] },
  },
  // The optional compact profile uses this CSP-compatible reference decoder.
  resolve: { alias: { 'virtual:meshopt-reference': join(dirname(createRequire(import.meta.url).resolve('meshoptimizer')), 'meshopt_decoder_reference.js') } },
  preview: { headers: securityHeaders },
  test: { setupFiles: ['./tests/setup.ts'] },
  build: {
    target: 'es2022',
    // The GLB files already live under /assets, so hashed bundles get their own folder.
    assetsDir: 'static',
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        // three.js changes far less often than the game, so returning players keep it cached.
        codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] },
      },
    },
  },
});
