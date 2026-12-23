import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { createApi } from './server/api.ts';

/** The headers nginx sends in production, so `vite preview` and the browser check run under the same policy. */
const securityHeaders = Object.fromEntries(
  [...readFileSync(new URL('./deploy/nginx/security-headers.conf', import.meta.url), 'utf8').matchAll(/^add_header (\S+) "(.*)" always;$/gm)].map(
    ([, name, value]) => [name, value],
  ),
);

/** Gives `vite` and `vite preview` a leaderboard of their own, kept in .data/ unless BOARD_FILE names another place. */
function board(): Plugin {
  const mount = async ({ middlewares }: { middlewares: Connect.Server }) => {
    if (process.env.VITEST) return;
    // node:sqlite came with Node 22.13. Without it the game plays on and says that the board is closed.
    const store = await import('./server/store.ts').then(({ Store }) => new Store(process.env.BOARD_FILE ?? '.data/board.sqlite')).catch(() => null);
    const answer = createApi(store);
    middlewares.use((request, response, next) => (request.url?.startsWith('/api/') ? void answer(request, response) : next()));
  };
  return { name: 'board', configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig({
  plugins: [react(), board()],
  preview: { headers: securityHeaders },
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
