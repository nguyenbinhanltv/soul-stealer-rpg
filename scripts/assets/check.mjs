// Checks the exported GLB files against scripts/assets/contract.json, the
// manifest, and the Khronos glTF validator. Exits 1 on any problem.
//
//   pnpm assets:check               everything
//   pnpm assets:check --only ronin  just these
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import validator from 'gltf-validator';
import { ASSET_DIR, CONTRACT, MANIFEST, describe, io, kb } from './lib.mjs';

const { values } = parseArgs({ options: { only: { type: 'string' } } });
const names = values.only ? values.only.split(',') : Object.keys(CONTRACT);
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
let problems = 0;
let total = 0;

for (const name of names) {
  const want = CONTRACT[name];
  const issues = [];
  const file = `${name}.glb`;
  if (!want) issues.push('not in contract.json');
  if (!existsSync(join(ASSET_DIR, file))) issues.push('file is missing');
  if (issues.length) {
    problems += issues.length;
    console.log(`FAIL ${name}\n${issues.map((i) => `     - ${i}`).join('\n')}`);
    continue;
  }

  const got = await describe(file);
  total += got.bytes;
  const missing = (kind, wanted = [], have) => {
    const lost = wanted.filter((w) => !have.includes(w));
    if (lost.length) issues.push(`missing ${kind}: ${lost.join(', ')}`);
  };
  missing('nodes', want.nodes, got.nodes);
  missing('bones', want.bones, got.bones);
  missing('clips', Object.keys(want.clips ?? {}), Object.keys(got.clips));
  for (const [clip, seconds] of Object.entries(want.clips ?? {})) {
    if (got.clips[clip] !== undefined && Math.abs(got.clips[clip] - seconds) > 0.03) {
      issues.push(`clip ${clip} lasts ${got.clips[clip]}s, expected ${seconds}s`);
    }
  }
  for (const [prefix, count] of Object.entries(want.anchors ?? {})) {
    const have = got.nodes.filter((n) => n.startsWith(prefix)).length;
    if (have < count) issues.push(`only ${have} ${prefix}* nodes, expected at least ${count}`);
  }
  if (want.extras) {
    const doc = await io.read(join(ASSET_DIR, file));
    const { keys, prefix } = want.extras;
    // A number, or a list of them.
    const numeric = (value) => value !== undefined && [value].flat().every(Number.isFinite);
    for (const node of doc.getRoot().listNodes().filter((n) => n.getName().startsWith(prefix))) {
      const lost = keys.filter((k) => !numeric(node.getExtras()[k]));
      if (lost.length) issues.push(`${node.getName()} has no numeric extras: ${lost.join(', ')}`);
    }
  }
  if (got.triangles > want.maxTriangles) issues.push(`${got.triangles} triangles, budget is ${want.maxTriangles}`);
  if (got.drawCalls > want.maxDrawCalls) issues.push(`${got.drawCalls} draw calls, budget is ${want.maxDrawCalls}`);
  if (want.height) {
    const top = got.bounds.max[1];
    if (top < want.height[0] || top > want.height[1]) issues.push(`stands ${top} m tall, expected ${want.height.join('-')} m`);
  }
  const recorded = manifest?.assets?.[name];
  if (!recorded) issues.push('not in manifest.json');
  else if (recorded.sha256 !== got.sha256) issues.push('file differs from the hash in manifest.json');

  const report = await validator.validateBytes(new Uint8Array(readFileSync(join(ASSET_DIR, file))), { maxIssues: 50 });
  if (report.issues.numErrors) {
    const first = report.issues.messages.filter((m) => m.severity === 0).slice(0, 3);
    issues.push(`glTF validator: ${report.issues.numErrors} errors, e.g. ${first.map((m) => `${m.code} at ${m.pointer}`).join('; ')}`);
  }

  problems += issues.length;
  const size = `${String(got.triangles).padStart(6)} tris  ${String(got.drawCalls).padStart(2)} draws  ${kb(got.bytes).padStart(8)}`;
  const notes = report.issues.numWarnings ? `  (${report.issues.numWarnings} validator warnings)` : '';
  console.log(`${issues.length ? 'FAIL' : 'ok  '} ${name.padEnd(8)} ${size}  ${Object.keys(got.clips).length} clips${notes}`);
  for (const issue of issues) console.log(`     - ${issue}`);
}

console.log(`${problems ? `${problems} problem(s)` : 'All assets match the contract'}, ${kb(total)} in total`);
process.exit(problems ? 1 : 0);
