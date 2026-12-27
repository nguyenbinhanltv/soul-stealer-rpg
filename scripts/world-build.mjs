import { build } from 'vite';
await build({
  configFile: false,
  publicDir: false,
  build: {
    ssr: 'server/world/main.ts',
    target: 'node24',
    outDir: 'artifacts/world',
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'main.mjs' } },
  },
});
