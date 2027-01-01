import { build } from 'vite';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const outDir = 'artifacts/tu-nghe/runner';
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    ssr: true,
    outDir,
    minify: false,
    target: 'node20',
    rolldownOptions: { input: 'scripts/verify/workshop-runs.ts', output: { entryFileNames: 'runs.mjs' } },
  },
});
await import(pathToFileURL(resolve(outDir, 'runs.mjs')).href);
