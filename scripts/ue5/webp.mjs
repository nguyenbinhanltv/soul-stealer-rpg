// Stage the pinned Ronin, sword or brush atlas. All original mesh, skin, inverse bind and animation
// buffers keep their offsets. No retargeting or texture resampling.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const folder = process.argv[2];
const id = process.argv[3] ?? 'ronin';
assert(['ronin', 'blades', 'brush', 'onesword'].includes(id));
const bytes = readFileSync(join(folder, 'Input', id + '.glb'));
const recipe = JSON.parse(readFileSync(join(folder, 'recipe.json'), 'utf8'));
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
assert.equal(sha256(bytes), recipe.assets.find((a) => a.id === id).sha256);
const jsonEnd = 20 + bytes.readUInt32LE(12);
const document = JSON.parse(bytes.subarray(20, jsonEnd));
const bin = bytes.subarray(jsonEnd + 8);
assert.equal(bytes.readUInt32LE(jsonEnd), bin.length);
assert.equal(document.buffers.length, 1);
assert.equal(document.images.length, 1);
assert.equal(document.textures.length, 1);
const [image] = document.images;
const [texture] = document.textures;
assert.deepEqual(texture.extensions, { EXT_texture_webp: { source: 0 } });
assert.equal(image.mimeType, 'image/webp');
const view = document.bufferViews[image.bufferView];
const start = view.byteOffset ?? 0;
const webp = bin.subarray(start, start + view.byteLength);
assert.equal(webp.length, view.byteLength);

// Give the decoders regular files. A blocked stdin socket can otherwise
// stall an entire unattended import before Unreal has even started.
function convert() {
  const dir = mkdtempSync(join(folder, 'Derived', 'atlas-'));
  const source = join(dir, 'texture.webp'), copy = join(dir, 'texture.png');
  const opts = { maxBuffer: 64 << 20, timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] };
  const decode = (...args) => execFileSync('dwebp', ['-quiet', ...args, '-o', '-', '--', source], opts);
  const files = [];
  try {
    writeFileSync(source, webp, { flag: 'wx' });
    files.push(source);
    const png = decode();
    const pam = decode('-pam');
    const end = pam.indexOf('ENDHDR\n');
    assert.ok(end > 0);
    const pixels = pam.subarray(end + 7);
    writeFileSync(copy, png, { flag: 'wx' });
    files.push(copy);
    const rgba = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', copy, '-pix_fmt', 'rgba',
      '-f', 'rawvideo', 'pipe:1'], opts);
    return { png, pixels, rgba };
  } finally {
    for (const file of files) unlinkSync(file);
    rmdirSync(dir);
  }
}
const { png, pixels, rgba } = convert();
assert.ok(pixels.length && pixels.equals(rgba), 'RGBA differs after conversion');
if (id === 'brush' || id === 'onesword') {
  writeFileSync(join(folder, 'Derived', id === 'brush' ? 'BladeBrush.png' : 'OneAtlas.png'), png, { flag: 'wx' });
  console.log(JSON.stringify({ pixelCount: rgba.length / 4, pixels: sha256(rgba) }));
  process.exit(0);
}
const align = (buffer, pad) => Buffer.concat([buffer, Buffer.alloc((-buffer.length) & 3, pad)]);
const binary = Buffer.concat([bin, align(png, 0)]);
document.buffers[0].byteLength = binary.length;
image.mimeType = 'image/png';
image.bufferView = document.bufferViews.length;
document.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: png.length });
texture.source = 0;
delete texture.extensions;
for (const key of ['extensionsRequired', 'extensionsUsed']) {
  document[key] = document[key].filter((e) => e !== 'EXT_texture_webp');
}
// Keep the joint hierarchy and mesh indices. The Interchange GLTF pipeline
// merges rigid children into the skeleton. Import them as independent scene
// roots and preserve their exact parent-local transforms for attachment.
const attachments = [];
for (const [i, node] of document.nodes.entries()) {
  if (id === 'blades') break;
  if (node.mesh === undefined || node.skin !== undefined) continue;
  const parents = document.nodes.filter((n) => n.children?.includes(i));
  assert.equal(parents.length, 1);
  const [parent] = parents;
  assert.ok(!node.children && !node.matrix);
  attachments.push({
    name: node.name, parent: parent.name, translation: node.translation ?? [0, 0, 0],
    rotation: node.rotation ?? [0, 0, 0, 1], scale: node.scale ?? [1, 1, 1],
  });
  parent.children = parent.children.filter((j) => j !== i);
  if (!parent.children.length) delete parent.children;
  delete node.translation;
  delete node.rotation;
  delete node.scale;
  document.scenes[document.scene].nodes.push(i);
}
assert.equal(attachments.length, id === 'ronin' ? 5 : 0);
const json = align(Buffer.from(JSON.stringify(document)), 32);
const header = Buffer.from(bytes.subarray(0, 20));
header.writeUInt32LE(28 + json.length + binary.length, 8);
header.writeUInt32LE(json.length, 12);
const binHeader = Buffer.from(bytes.subarray(jsonEnd, jsonEnd + 8));
binHeader.writeUInt32LE(binary.length);
const result = Buffer.concat([header, json, binHeader, binary]);
writeFileSync(join(folder, 'Derived', id + '.glb'), result, { flag: 'wx' });
console.log(JSON.stringify({ attachments, rgba: sha256(rgba), pixelCount: rgba.length / 4, derived: sha256(result) }));
