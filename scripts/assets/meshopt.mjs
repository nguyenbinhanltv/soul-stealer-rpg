// Generate the optional production profile or standalone test build. Keep buffer views, accessor order and index sequences
// exactly as authored. Never re-quantize normals, UVs, animation or skin data.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { strict as assert } from 'node:assert';

// Validate with the exact JS decoder used by the browser under script-src 'self'.
const { MeshoptDecoder } = await import(new URL('meshopt_decoder_reference.js', import.meta.resolve('meshoptimizer')));
const extension = 'EXT_meshopt_compression';
const word = (value) => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(value);
  return bytes;
};
const padding = (length, value = 0) => Buffer.alloc((4 - length % 4) % 4, value);

function pack(glb) {
  const length = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + length));
  assert.equal(json.buffers.length, 1);
  assert(!json.extensionsUsed?.includes(extension));
  const source = glb.subarray(28 + length);
  const pieces = [];
  let offset = 0, fallback = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    const start = view.byteOffset ?? 0;
    const raw = source.subarray(start, start + view.byteLength);
    assert.equal(raw.length, view.byteLength);
    let data = raw;
    const indices = view.target === 34963;
    const accessors = indices ? json.accessors.filter(a => a.bufferView === i) : [];
    const width = indices ? ({5123: 2, 5125: 4})[accessors[0]?.componentType] : view.byteStride;
    const mode = indices ? 'INDICES' : 'ATTRIBUTES';
    if (width && raw.length % width === 0 && raw.length >= 512 &&
        accessors.every(a => a.componentType === accessors[0].componentType)) {
      const count = raw.length / width;
      const encoded = MeshoptEncoder.encodeGltfBuffer(raw, count, width, mode, 0);
      if (encoded.length < raw.length) {
        const decoded = Buffer.alloc(raw.length);
        MeshoptDecoder.decodeGltfBuffer(decoded, count, width, encoded, mode);
        assert.deepEqual(decoded, raw);
        data = encoded;
        (view.extensions ??= {})[extension] = { buffer: 0, byteOffset: offset, byteLength: data.length, byteStride: width, mode, count };
        view.buffer = 1;
        view.byteOffset = fallback;
        fallback += raw.length + padding(raw.length).length;
      }
    }
    if (data === raw) view.byteOffset = offset;
    const pad = padding(data.length);
    pieces.push(data, pad);
    offset += data.length + pad.length;
  }
  if (!fallback) return glb;
  (json.extensionsUsed ??= []).push(extension);
  (json.extensionsRequired ??= []).push(extension);
  json.buffers = [{ byteLength: offset }, { byteLength: fallback, extensions: { [extension]: { fallback: true } } }];
  const bytes = Buffer.from(JSON.stringify(json));
  const header = Buffer.concat([bytes, padding(bytes.length, 32)]);
  return Buffer.concat([glb.subarray(0, 8), word(28 + header.length + offset), word(header.length),
    Buffer.from('JSON'), header, word(offset), Buffer.from('BIN\0'), ...pieces]);
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const sidecar = process.argv.includes('--sidecar');
const dir = sidecar ? 'dist/assets/' : 'artifacts/meshopt/assets/';
if (sidecar) await mkdir(dir + 'packed/', { recursive: true });
const manifest = JSON.parse(await readFile(dir + 'manifest.json'));
let original = 0, packed = 0, changed = 0;
for (const entry of Object.values(manifest.assets)) {
  const path = dir + entry.file;
  const bytes = await readFile(path);
  const result = pack(bytes);
  const before = gzipSync(bytes).length, after = gzipSync(result).length;
  original += before;
  packed += Math.min(before, after);
  if (after >= before) continue;
  if (sidecar) entry.file = 'packed/' + entry.file;
  await writeFile(dir + entry.file, result);
  entry.bytes = result.length;
  entry.sha256 = createHash('sha256').update(result).digest('hex');
  changed++;
}
await writeFile(dir + (sidecar ? 'packed.json' : 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log({ changed, original, packed });
