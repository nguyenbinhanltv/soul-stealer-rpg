// Checks a running deployment over plain HTTP: the page, its scripts and styles,
// every 3D model, caching, security headers and the leaderboard. Needs nothing but Node.
//
//   node scripts/verify/http.mjs http://localhost:8080
//   node scripts/verify/http.mjs http://localhost:8080 --preview
//   node scripts/verify/http.mjs http://localhost:8080 --score
//
// --score also plays a run of ten seconds and enters it in the leaderboard, so it is not for the real one.
// --preview is for `vite preview`, which has no /healthz, never marks a file as
// cached for good, and answers an unknown path with the page. Only those checks are skipped.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const expected = Object.keys(JSON.parse(readFileSync(new URL('../assets/contract.json', import.meta.url), 'utf8'))).length;
const preview = process.argv.includes('--preview');
const base = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!base) {
  console.error('usage: node scripts/verify/http.mjs <url> [--preview] [--score]');
  process.exit(2);
}
const failures = [];
const expect = (ok, message) => ok || failures.push(message);

async function get(path, type) {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(20_000) });
  const body = Buffer.from(await response.arrayBuffer());
  expect(response.status === 200, `${path}: HTTP ${response.status}`);
  expect((response.headers.get('content-type') ?? '').includes(type), `${path}: content type ${response.headers.get('content-type')}, expected ${type}`);
  return { headers: response.headers, body };
}

try {
  if (!preview) {
    const health = await get('/healthz', 'text/plain');
    expect(health.body.toString().trim() === 'ok', '/healthz: unexpected body');
  }

  const page = await get('/', 'text/html');
  expect(/\bno-cache\b/.test(page.headers.get('cache-control') ?? ''), '/: must be revalidated');
  for (const name of ['content-security-policy', 'x-content-type-options', 'referrer-policy']) expect(page.headers.has(name), `/: header ${name} is missing`);

  const files = new Set([...page.body.toString().matchAll(/(?:src|href)="(\/static\/[^"]+)"/g)].map((match) => match[1]));
  expect([...files].some((file) => file.endsWith('.js')), '/: no script found');
  for (const file of files) {
    const { headers, body } = await get(file, file.endsWith('.css') ? 'text/css' : 'javascript');
    expect(preview || /immutable/.test(headers.get('cache-control') ?? ''), `${file}: not cached for good`);
    expect(headers.has('content-security-policy'), `${file}: security headers are missing`);
    // The engine is loaded by the first script, so follow the names inside each one. Adding to the set extends the loop.
    if (file.endsWith('.js')) for (const [name] of body.toString().matchAll(/\bstatic\/[\w-]+\.(?:js|css)\b/g)) files.add(`/${name}`);
  }

  const manifest = JSON.parse((await get('/assets/manifest.json', 'json')).body);
  const models = Object.values(manifest.assets);
  expect(models.length === expected, `manifest: ${models.length} models, expected ${expected}`);
  for (const { file, bytes, sha256 } of models) {
    const { headers, body } = await get(`/assets/${file}?v=${sha256.slice(0, 12)}`, 'model/gltf-binary');
    expect(body.length === bytes, `${file}: ${body.length} bytes, expected ${bytes}`);
    expect(preview || (/\bno-cache\b/.test(headers.get('cache-control') ?? '') && headers.has('etag')), `${file}: must be revalidated, and have an ETag for it`);
  }

  // The board starts beside the game and may take a moment longer.
  for (let tries = 0; tries < 20; tries++) {
    const { status } = await fetch(new URL('/api/healthz', base), { signal: AbortSignal.timeout(20_000) });
    if (status < 500) break;
    await new Promise((done) => setTimeout(done, 500));
  }
  const board = JSON.parse((await get('/api/scores?span=week', 'application/json')).body);
  expect(board.span === 'week' && Array.isArray(board.rows), '/api/scores: not a board');
  // The page and the leaderboard have to play by the same rules, or no run would count.
  const rules = await get('/rules.js', 'javascript');
  const version = createHash('sha256').update(rules.body).digest('hex').slice(0, 16);
  const { rules: judged } = JSON.parse((await get('/api/healthz', 'application/json')).body);
  expect(judged === version, `the leaderboard judges by the rules ${judged}, and the page plays by ${version}`);
  await get('/api/export', 'application/x-ndjson');
  if (process.argv.includes('--score')) {
    const ask = async (path, body) => {
      const headers = { 'X-Player': '00000000-0000-4000-8000-000000000001', ...(body && { 'Content-Type': 'application/json' }) };
      const response = await fetch(new URL(path, base), { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
      return { status: response.status, answer: await response.json() };
    };
    const { answer: ticket } = await ask('/api/runs', { rules: version });
    expect(ticket.run, `/api/runs: ${JSON.stringify(ticket)}`);
    // Ten seconds in the first season with the first arms and hands off, as src/game/tape.ts writes them: 600 ticks are 88 and 4 times 128.
    const tape = Buffer.from([0, 1, 0, 0, 88 | 128, 4]);
    const { replay } = await import(`data:text/javascript;base64,${rules.body.toString('base64')}`);
    const { details, ...result } = replay(tape, Number.parseInt(ticket.run.slice(0, 8), 16), 600);
    let entry = await ask('/api/scores', { run: ticket.run, name: 'Kiếm Khách', ...result, tape: deflateRawSync(tape).toString('base64') });
    for (let tries = 0; entry.answer.state === 'checking' && tries < 40; tries++) {
      await new Promise((done) => setTimeout(done, 500));
      entry = await ask(`/api/runs/${ticket.run}`);
    }
    expect(entry.status === 200 && entry.answer.all?.place >= 1, `/api/scores: ${entry.status} ${JSON.stringify(entry.answer)}`);
    const own = JSON.parse((await get('/api/scores', 'application/json')).body).rows?.find((row) => row.name === 'Kiếm Khách');
    expect(own?.wave === 1 && own.details?.season === details.season, `the run just entered is not on the board: ${JSON.stringify(own)}`);
  }

  if (!preview) {
    const missing = await fetch(new URL('/assets/none.glb?v=0', base), { signal: AbortSignal.timeout(20_000) });
    expect(missing.status === 404, `a missing model answers HTTP ${missing.status}, expected 404`);
    expect(!/immutable/.test(missing.headers.get('cache-control') ?? ''), 'a 404 must not be cached for good');
  }
  if (!failures.length) console.log(`ok   ${base}: page, ${files.size} bundles, ${models.length} models and the leaderboard served correctly`);
} catch (error) {
  failures.push(error.cause?.message ? `${error.message}: ${error.cause.message}` : error.message);
}
for (const failure of failures) console.error(`FAIL ${failure}`);
process.exit(failures.length ? 1 : 0);
