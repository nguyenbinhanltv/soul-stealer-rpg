// Checks a running deployment over plain HTTP: the page, its scripts and styles,
// every 3D model, caching and security headers. Needs nothing but Node.
//
//   node scripts/verify/http.mjs http://localhost:8080
//   node scripts/verify/http.mjs http://localhost:8080 --preview
//
// --preview is for `vite preview`, which has no /healthz, never marks a file as
// cached for good, and answers an unknown path with the page. Only those checks are skipped.
const preview = process.argv.includes('--preview');
const base = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!base) {
  console.error('usage: node scripts/verify/http.mjs <url> [--preview]');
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
  expect(models.length === 9, `manifest: ${models.length} models, expected 9`);
  for (const { file, bytes, sha256 } of models) {
    const { headers, body } = await get(`/assets/${file}?v=${sha256.slice(0, 12)}`, 'model/gltf-binary');
    expect(body.length === bytes, `${file}: ${body.length} bytes, expected ${bytes}`);
    expect(preview || (/\bno-cache\b/.test(headers.get('cache-control') ?? '') && headers.has('etag')), `${file}: must be revalidated, and have an ETag for it`);
  }

  if (!preview) {
    const missing = await fetch(new URL('/assets/none.glb?v=0', base), { signal: AbortSignal.timeout(20_000) });
    expect(missing.status === 404, `a missing model answers HTTP ${missing.status}, expected 404`);
    expect(!/immutable/.test(missing.headers.get('cache-control') ?? ''), 'a 404 must not be cached for good');
  }
  if (!failures.length) console.log(`ok   ${base}: page, ${files.size} bundles and ${models.length} models served correctly`);
} catch (error) {
  failures.push(error.cause?.message ? `${error.message}: ${error.cause.message}` : error.message);
}
for (const failure of failures) console.error(`FAIL ${failure}`);
process.exit(failures.length ? 1 : 0);
