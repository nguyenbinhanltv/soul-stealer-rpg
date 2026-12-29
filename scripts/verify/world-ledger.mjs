/** Lets an earlier release play the first day of tests/world/ledger.ts and keeps its rows for the tests, which play the next
 * day with the release of today: node scripts/verify/world-ledger.mjs <commit> */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { temporaryDatabase } from './world-fixture.mjs';

assert(process.argv[2], 'Which release?');
const commit = execFileSync('git', ['rev-parse', process.argv[2]], { encoding: 'utf8' }).trim(),
  dir = resolve('artifacts/ledger', commit);
mkdirSync(dir + '/tests/world', { recursive: true });
const files = execFileSync('git', ['archive', commit, '--', 'server', 'src', 'package.json', 'tsconfig.json', ':!*.test.*'], {
  maxBuffer: 256 * 1024 * 1024,
});
execFileSync('tar', ['-x'], { cwd: dir, input: files });
if (!existsSync(dir + '/node_modules')) symlinkSync(resolve('node_modules'), dir + '/node_modules', 'junction');
copyFileSync('tests/world/ledger.ts', dir + '/tests/world/ledger.ts');
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  root: dir,
  build: { ssr: 'tests/world/ledger.ts', target: 'node24', outDir: 'out', rollupOptions: { output: { entryFileNames: 'ledger.mjs' } } },
});
const { checkWallets, gather, play, rowsOf, WorldStore } = await import(pathToFileURL(dir + '/out/ledger.mjs').href);
const place = await temporaryDatabase(),
  db = place.connection;
const store = new WorldStore(place.url, (e) => {
  throw e;
}, 'all');
try {
  await store.open();
  const ids = await gather(store, db);
  await store.reconcile();
  await play(store, db, ids, 0);
  const audit = await checkWallets(db);
  assert.deepEqual([audit.unbalanced, audit.wrongReceipts], [false, 0]);
  const name = `tests/world/ledger-${commit.slice(0, 7)}.json`;
  writeFileSync(name, JSON.stringify({ commit, ids, audit, rows: await rowsOf(db) }) + '\n');
  console.log(name, audit.receipts, 'receipts');
} finally {
  await store.close();
  await place.dispose();
}
