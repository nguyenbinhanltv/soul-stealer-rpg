// Checks a running deployment over plain HTTP: the page, its scripts and styles,
// every 3D model, caching and security headers. Needs nothing but Node.
//
//   node scripts/verify/http.mjs http://localhost:8080
const base = process.argv[2];
if (!base) {
  console.error('usage: node scripts/verify/http.mjs <url>');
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
  const health = await get('/healthz', 'text/plain');
  expect(health.body.toString().trim() === 'ok', '/healthz: unexpected body');

  const page = await get('/', 'text/html');
  expect(page.headers.get('cache-control') === 'no-cache', '/: must be revalidated');
  for (const name of ['content-security-policy', 'x-content-type-options', 'referrer-policy']) expect(page.headers.has(name), `/: header ${name} is missing`);

  const files = [...page.body.toString().matchAll(/(?:src|href)="(\/static\/[^"]+)"/g)].map((match) => match[1]);
  expect(files.some((file) => file.endsWith('.js')), '/: no script found');
  for (const file of files) {
    const { headers } = await get(file, file.endsWith('.css') ? 'text/css' : 'javascript');
    expect(/immutable/.test(headers.get('cache-control') ?? ''), `${file}: not cached for good`);
    expect(headers.has('content-security-policy'), `${file}: security headers are missing`);
  }

  const manifest = JSON.parse((await get('/assets/manifest.json', 'json')).body);
  const models = Object.values(manifest.assets);
  expect(models.length === 9, `manifest: ${models.length} models, expected 9`);
  for (const { file, bytes, sha256 } of models) {
    const { headers, body } = await get(`/assets/${file}?v=${sha256.slice(0, 12)}`, 'model/gltf-binary');
    expect(body.length === bytes, `${file}: ${body.length} bytes, expected ${bytes}`);
    expect(/immutable/.test(headers.get('cache-control') ?? ''), `${file}: not cached for good`);
  }

  const missing = await fetch(new URL('/assets/none.glb?v=0', base), { signal: AbortSignal.timeout(20_000) });
  expect(missing.status === 404, `a missing model answers HTTP ${missing.status}, expected 404`);
  expect(!/immutable/.test(missing.headers.get('cache-control') ?? ''), 'a 404 must not be cached for good');
  if (!failures.length) console.log(`ok   ${base}: page, ${files.length} bundles and ${models.length} models served correctly`);
} catch (error) {
  failures.push(error.cause?.message ? `${error.message}: ${error.cause.message}` : error.message);
}
for (const failure of failures) console.error(`FAIL ${failure}`);
process.exit(failures.length ? 1 : 0);
