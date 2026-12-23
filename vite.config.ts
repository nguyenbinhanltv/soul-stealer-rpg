import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** The headers nginx sends in production, so `vite preview` and the browser check run under the same policy. */
const securityHeaders = Object.fromEntries(
  [...readFileSync(new URL('./deploy/nginx/security-headers.conf', import.meta.url), 'utf8').matchAll(/^add_header (\S+) "(.*)" always;$/gm)].map(
    ([, name, value]) => [name, value],
  ),
);

export default defineConfig({
  plugins: [react()],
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
